const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { getFullCatalog } = require('./catalogSync');

function readRegValue(regPath, valueName) {
  return new Promise((resolve) => {
    execFile(
      'reg.exe',
      ['query', regPath, '/v', valueName],
      { windowsHide: true, timeout: 4000 },
      (err, stdout) => {
        if (err || !stdout) return resolve(null);
        const match = stdout.match(/REG_\w+\s+(.+)/);
        resolve(match ? match[1].trim() : null);
      }
    );
  });
}

function queryRegSubkeys(regPath) {
  return new Promise((resolve) => {
    execFile(
      'reg.exe',
      ['query', regPath],
      { windowsHide: true, timeout: 4000 },
      (err, stdout) => {
        if (err || !stdout) return resolve([]);
        const lines = stdout
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.startsWith('HKEY_'));
        resolve(lines);
      }
    );
  });
}

function safeExists(p) {
  try {
    return Boolean(p) && fs.existsSync(p);
  } catch {
    return false;
  }
}

/**
 * Parse Valve VDF/ACF simple key-value files (libraryfolders.vdf, appmanifest_*.acf)
 */
function parseSimpleVdfKeyValues(content) {
  const result = {};
  const regex = /"([^"]+)"\s+"([^"]*)"/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const key = match[1];
    const val = match[2].replace(/\\\\/g, '\\');
    if (result[key] === undefined) {
      result[key] = val;
    }
  }
  return result;
}

function parseSteamLibraryPaths(vdfContent) {
  const paths = new Set();
  const pathRegex = /"path"\s+"([^"]+)"/gi;
  let match;
  while ((match = pathRegex.exec(vdfContent)) !== null) {
    paths.add(match[1].replace(/\\\\/g, '\\'));
  }
  return Array.from(paths);
}

/**
 * 1. Détecter les jeux Steam installés (tous disques confondus)
 */
async function detectSteamGames() {
  const games = [];
  const candidateSteamDirs = new Set();

  const regSteam1 = await readRegValue('HKCU\\Software\\Valve\\Steam', 'SteamPath');
  const regSteam2 = await readRegValue('HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath');
  const regSteam3 = await readRegValue('HKLM\\SOFTWARE\\Valve\\Steam', 'InstallPath');

  for (const dir of [
    regSteam1,
    regSteam2,
    regSteam3,
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    'D:\\Steam',
    'D:\\SteamLibrary',
    'E:\\SteamLibrary',
  ]) {
    if (dir && safeExists(dir)) {
      candidateSteamDirs.add(path.normalize(dir));
    }
  }

  const libraryRoots = new Set();
  for (const steamDir of candidateSteamDirs) {
    libraryRoots.add(steamDir);
    const vdfPath = path.join(steamDir, 'steamapps', 'libraryfolders.vdf');
    if (safeExists(vdfPath)) {
      try {
        const content = fs.readFileSync(vdfPath, 'utf8');
        for (const libPath of parseSteamLibraryPaths(content)) {
          if (safeExists(libPath)) libraryRoots.add(path.normalize(libPath));
        }
      } catch {
        // ignore unreadable file
      }
    }
  }

  const seenAppIds = new Set();
  for (const libRoot of libraryRoots) {
    const steamappsDir = path.join(libRoot, 'steamapps');
    if (!safeExists(steamappsDir)) continue;

    let files = [];
    try {
      files = fs.readdirSync(steamappsDir);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.startsWith('appmanifest_') || !file.endsWith('.acf')) continue;
      try {
        const raw = fs.readFileSync(path.join(steamappsDir, file), 'utf8');
        const kv = parseSimpleVdfKeyValues(raw);
        const appId = Number(kv.appid);
        if (!appId || seenAppIds.has(appId)) continue;
        // Ignorer Steamworks Common Redistributables & Proton/tools génériques
        if (appId === 228980) continue;

        seenAppIds.add(appId);
        const installDir = kv.installdir ? path.join(steamappsDir, 'common', kv.installdir) : null;
        const sizeBytes = Number(kv.SizeOnDisk || 0);

        games.push({
          uid: `steam-${appId}`,
          platform: 'Steam',
          name: kv.name || `Steam App ${appId}`,
          steamAppId: appId,
          installPath: installDir,
          sizeGb: sizeBytes ? +(sizeBytes / 1024 ** 3).toFixed(1) : null,
          launchUri: `steam://rungameid/${appId}`,
          bannerUrl: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`,
        });
      } catch {
        // ignore broken manifest
      }
    }
  }

  return games;
}

/**
 * 2. Détecter les jeux Epic Games Store
 */
function detectEpicGames() {
  const games = [];
  const manifestsDir = 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests';
  if (!safeExists(manifestsDir)) return games;

  try {
    const files = fs.readdirSync(manifestsDir).filter((f) => f.endsWith('.item'));
    for (const file of files) {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(manifestsDir, file), 'utf8'));
        if (!data.DisplayName || !data.InstallLocation) continue;
        if (!safeExists(data.InstallLocation)) continue;

        const catalogNs = data.CatalogNamespace || '';
        const catalogItem = data.CatalogItemId || '';
        const appName = data.AppName || '';
        const launchUri =
          catalogNs && catalogItem && appName
            ? `com.epicgames.launcher://apps/${encodeURIComponent(
                `${catalogNs}:${catalogItem}:${appName}`
              )}?action=launch&silent=true`
            : null;

        games.push({
          uid: `epic-${appName || data.DisplayName}`,
          platform: 'Epic Games',
          name: data.DisplayName,
          steamAppId: null,
          installPath: data.InstallLocation,
          sizeGb: data.InstallSize ? +(data.InstallSize / 1024 ** 3).toFixed(1) : null,
          launchUri,
          bannerUrl: null,
        });
      } catch {
        // ignore invalid json
      }
    }
  } catch {
    // ignore
  }
  return games;
}

/**
 * 3. Détecter Minecraft (Officiel, Prism, Modrinth, CurseForge, Lunar, Bedrock)
 */
function detectMinecraftInstallations() {
  const games = [];
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');

  const javaPaths = [
    { name: 'Minecraft Officiel', dir: path.join(appData, '.minecraft') },
    { name: 'Prism Launcher', dir: path.join(appData, 'PrismLauncher') },
    { name: 'Modrinth App', dir: path.join(appData, 'ModrinthApp') },
    { name: 'CurseForge', dir: path.join(os.homedir(), 'curseforge', 'minecraft') },
    { name: 'Lunar Client', dir: path.join(os.homedir(), '.lunarclient') },
  ];

  const foundJava = javaPaths.find((p) => safeExists(p.dir));
  const officialLauncherExe = [
    'C:\\XboxGames\\Minecraft Launcher\\Content\\Minecraft.exe',
    'C:\\Program Files (x86)\\Minecraft Launcher\\MinecraftLauncher.exe',
  ].find((exe) => safeExists(exe));

  if (foundJava || officialLauncherExe) {
    games.push({
      uid: 'minecraft-java-detected',
      platform: foundJava ? foundJava.name : 'Minecraft Launcher',
      name: 'Minecraft Java Edition',
      steamAppId: null,
      catalogGameId: 'minecraft-java',
      installPath: foundJava ? foundJava.dir : path.dirname(officialLauncherExe),
      sizeGb: null,
      launchPath: officialLauncherExe || null,
      launchUri: officialLauncherExe ? null : 'minecraft://',
      bannerUrl: null,
    });
  }

  // Détection Minecraft Bedrock Windows (UWP)
  const bedrockDir = path.join(
    localAppData,
    'Packages',
    'Microsoft.MinecraftUWP_8wekyb3d8bbwe'
  );
  if (safeExists(bedrockDir)) {
    games.push({
      uid: 'minecraft-bedrock-detected',
      platform: 'Microsoft Store',
      name: 'Minecraft Bedrock',
      steamAppId: null,
      catalogGameId: 'minecraft-bedrock',
      installPath: bedrockDir,
      sizeGb: null,
      launchUri: 'minecraft://',
      bannerUrl: null,
    });
  }

  return games;
}

/**
 * 4. Détecter les jeux GOG Galaxy
 */
async function detectGogGames() {
  const games = [];
  const subkeys = await queryRegSubkeys('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games');
  for (const key of subkeys) {
    const name = await readRegValue(key, 'gameName');
    const dir = await readRegValue(key, 'path');
    const exe = await readRegValue(key, 'exe');
    if (name && dir && safeExists(dir)) {
      games.push({
        uid: `gog-${path.basename(key)}`,
        platform: 'GOG',
        name,
        steamAppId: null,
        installPath: dir,
        sizeGb: null,
        launchPath: exe && safeExists(exe) ? exe : null,
        launchUri: null,
        bannerUrl: null,
      });
    }
  }
  return games;
}

/**
 * 5. Détecter les jeux Xbox / PC Game Pass (C:\XboxGames, D:\XboxGames, etc.)
 */
function detectXboxGames() {
  const games = [];
  const drives = ['C:', 'D:', 'E:', 'F:'];
  for (const drive of drives) {
    const xboxDir = path.join(drive, 'XboxGames');
    if (!safeExists(xboxDir)) continue;
    try {
      const folders = fs.readdirSync(xboxDir, { withFileTypes: true });
      for (const entry of folders) {
        if (!entry.isDirectory()) continue;
        if (entry.name.toLowerCase().includes('minecraft launcher')) continue;
        games.push({
          uid: `xbox-${entry.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          platform: 'Xbox / Game Pass',
          name: entry.name,
          steamAppId: null,
          installPath: path.join(xboxDir, entry.name),
          sizeGb: null,
          launchUri: null,
          bannerUrl: null,
        });
      }
    } catch {
      // ignore
    }
  }
  return games;
}

function normalizeName(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[™®:'’\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Associe chaque jeu détecté à une fiche du catalogue SquadHost (si serveur dédié supporté)
 */
function matchCatalogGame(detected) {
  const catalog = getFullCatalog();
  if (detected.catalogGameId) {
    return catalog.find((g) => g.id === detected.catalogGameId) || null;
  }
  if (detected.steamAppId) {
    const byId = catalog.find((g) => g.steamClientAppId === detected.steamAppId);
    if (byId) return byId;
  }
  const norm = normalizeName(detected.name);
  for (const game of catalog) {
    const catNorm = normalizeName(game.name);
    if (norm === catNorm || norm.includes(catNorm) || catNorm.includes(norm)) {
      // Éviter les faux positifs courts (ex: "eco")
      if (catNorm.length <= 4 && norm !== catNorm) continue;
      return game;
    }
  }
  return null;
}

/**
 * Scan complet du PC
 */
async function scanInstalledGames(customFolders = []) {
  const [steamGames, gogGames] = await Promise.all([detectSteamGames(), detectGogGames()]);
  const epicGames = detectEpicGames();
  const mcGames = detectMinecraftInstallations();
  const xboxGames = detectXboxGames();

  // Dossiers personnalisés ajoutés par l'utilisateur
  const customGames = [];
  for (const folder of customFolders) {
    if (!safeExists(folder)) continue;
    try {
      const entries = fs.readdirSync(folder, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        customGames.push({
          uid: `custom-${entry.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          platform: 'Dossier perso',
          name: entry.name,
          steamAppId: null,
          installPath: path.join(folder, entry.name),
          sizeGb: null,
          launchUri: null,
          bannerUrl: null,
        });
      }
    } catch {
      // ignore
    }
  }

  const allRaw = [...mcGames, ...steamGames, ...epicGames, ...gogGames, ...xboxGames, ...customGames];
  const enriched = allRaw.map((item) => {
    const catalogMatch = matchCatalogGame(item);
    return {
      ...item,
      catalogGameId: catalogMatch ? catalogMatch.id : null,
      supportsServer: Boolean(catalogMatch),
      bannerUrl: item.bannerUrl || (catalogMatch ? catalogMatch.bannerUrl : null),
      emoji: catalogMatch ? catalogMatch.emoji : '🎮',
      accent: catalogMatch ? catalogMatch.accent : '#6366f1',
    };
  });

  // Trier : jeux avec serveur supporté d'abord, puis alphabétique
  enriched.sort((a, b) => {
    if (a.supportsServer !== b.supportsServer) return a.supportsServer ? -1 : 1;
    return a.name.localeCompare(b.name, 'fr');
  });

  const installedCatalogIds = Array.from(
    new Set(enriched.filter((g) => g.catalogGameId).map((g) => g.catalogGameId))
  );

  return {
    scannedAt: new Date().toISOString(),
    totalDetected: enriched.length,
    serverReadyCount: installedCatalogIds.length,
    installedCatalogIds,
    games: enriched,
  };
}

module.exports = {
  scanInstalledGames,
};
