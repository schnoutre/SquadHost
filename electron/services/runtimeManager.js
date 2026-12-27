const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const http = require('http');
const { execFile, spawn } = require('child_process');

function getBaseDataDir() {
  if (process.env.SQUADHOST_DATA_DIR) {
    fs.mkdirSync(process.env.SQUADHOST_DATA_DIR, { recursive: true });
    return process.env.SQUADHOST_DATA_DIR;
  }
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const dir = path.join(localAppData, 'SquadHost');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getToolsDir() {
  const dir = path.join(getBaseDataDir(), 'tools');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getServersDir(customOverride = null) {
  if (customOverride && typeof customOverride === 'string' && customOverride.trim()) {
    try {
      const target = customOverride.trim();
      fs.mkdirSync(target, { recursive: true });
      return target;
    } catch {}
  }
  const dir = path.join(getBaseDataDir(), 'servers');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getBackupsDir() {
  const dir = path.join(getBaseDataDir(), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Requête JSON HTTP(S) avec suivi de redirections
 */
function fetchJson(url, headers = {}, redirects = 5) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(
      url,
      {
        headers: {
          'User-Agent': 'SquadHost-Launcher/1.0',
          Accept: 'application/json',
          ...headers,
        },
        timeout: 20000,
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          if (redirects <= 0) return reject(new Error('Trop de redirections'));
          const nextUrl = new URL(res.headers.location, url).toString();
          return resolve(fetchJson(nextUrl, headers, redirects - 1));
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`HTTP ${res.statusCode} sur ${url}`));
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(new Error(`Réponse JSON invalide depuis ${url}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Délai dépassé pour ${url}`));
    });
  });
}

/**
 * Télécharge un fichier avec suivi de redirections et pourcentage de progression
 */
function downloadFile(url, destPath, onProgress = () => {}, redirects = 8) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const client = url.startsWith('https') ? https : http;
    const req = client.get(
      url,
      {
        headers: { 'User-Agent': 'SquadHost-Launcher/1.0' },
        timeout: 60000,
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          if (redirects <= 0) return reject(new Error('Trop de redirections'));
          const nextUrl = new URL(res.headers.location, url).toString();
          return resolve(downloadFile(nextUrl, destPath, onProgress, redirects - 1));
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Erreur téléchargement HTTP ${res.statusCode}`));
        }

        const totalBytes = Number(res.headers['content-length'] || 0);
        let downloaded = 0;
        const tmpPath = `${destPath}.downloading`;
        const fileStream = fs.createWriteStream(tmpPath);

        res.on('data', (chunk) => {
          downloaded += chunk.length;
          if (totalBytes > 0) {
            onProgress(Math.min(99, Math.round((downloaded / totalBytes) * 100)), downloaded, totalBytes);
          }
        });

        res.pipe(fileStream);
        fileStream.on('finish', () => {
          fileStream.close(() => {
            try {
              if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
              fs.renameSync(tmpPath, destPath);
              onProgress(100, downloaded, totalBytes || downloaded);
              resolve(destPath);
            } catch (e) {
              reject(e);
            }
          });
        });

        fileStream.on('error', (err) => {
          try { fs.unlinkSync(tmpPath); } catch {}
          reject(err);
        });
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Téléchargement trop long (timeout)'));
    });
  });
}

/**
 * Décompresse une archive ZIP via PowerShell (natif Windows 10/11)
 */
function extractZip(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(destDir, { recursive: true });
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`,
      ],
      { windowsHide: true, timeout: 180000 },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error(`Impossible d'extraire l'archive : ${stderr || err.message}`));
        }
        resolve(destDir);
      }
    );
  });
}

/**
 * 1. Assure que SteamCMD est prêt (téléchargé automatiquement si absent)
 */
async function ensureSteamCmd(onStatus = () => {}) {
  const steamCmdDir = path.join(getToolsDir(), 'steamcmd');
  const steamCmdExe = path.join(steamCmdDir, 'steamcmd.exe');

  if (fs.existsSync(steamCmdExe)) {
    return steamCmdExe;
  }

  onStatus('Téléchargement de SteamCMD (outil officiel Valve)...', 10);
  const zipPath = path.join(getToolsDir(), 'steamcmd.zip');
  await downloadFile(
    'https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip',
    zipPath,
    (pct) => onStatus(`Téléchargement de SteamCMD... ${pct}%`, Math.round(pct * 0.7))
  );

  onStatus('Extraction de SteamCMD...', 75);
  await extractZip(zipPath, steamCmdDir);
  try { fs.unlinkSync(zipPath); } catch {}

  // Première initialisation silencieuse de SteamCMD (pour qu'il télécharge ses DLL avant le premier jeu)
  onStatus('Initialisation de SteamCMD (première fois uniquement)...', 85);
  await new Promise((resolve) => {
    const proc = spawn(steamCmdExe, ['+quit'], {
      cwd: steamCmdDir,
      windowsHide: true,
      stdio: 'ignore',
    });
    proc.on('exit', () => resolve());
    proc.on('error', () => resolve());
  });

  onStatus('SteamCMD prêt !', 100);
  return steamCmdExe;
}

/**
 * 2. Assure qu'un Java 25 LTS est disponible pour Minecraft 26+ (télécharge Temurin JRE 25 portable si absent)
 */
async function ensureJava(onStatus = () => {}) {
  const javaToolDir = path.join(getToolsDir(), 'java25');

  // Chercher un java.exe déjà installé dans SquadHost/tools/java25
  if (fs.existsSync(javaToolDir)) {
    const entries = fs.readdirSync(javaToolDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const candidate = path.join(javaToolDir, entry.name, 'bin', 'java.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
    const direct = path.join(javaToolDir, 'bin', 'java.exe');
    if (fs.existsSync(direct)) return direct;
  }

  // Vérifier si Java 25+ existe déjà sur le système
  const sysJava = await new Promise((resolve) => {
    execFile('java.exe', ['-version'], { windowsHide: true, timeout: 4000 }, (err, stdout, stderr) => {
      if (err) return resolve(null);
      const output = `${stdout}\n${stderr}`;
      const m = output.match(/version "(\d+)/);
      if (m && Number(m[1]) >= 25) return resolve('java.exe');
      resolve(null);
    });
  });

  if (sysJava) return sysJava;

  // Téléchargement automatique de Java 25 LTS portable (Adoptium Temurin)
  onStatus('Installation automatique de Java 25 LTS (nécessaire pour Minecraft)...', 5);
  const zipPath = path.join(getToolsDir(), 'temurin-jre25.zip');
  await downloadFile(
    'https://api.adoptium.net/v3/binary/latest/25/ga/windows/x64/jre/hotspot/normal/eclipse',
    zipPath,
    (pct) => onStatus(`Téléchargement de Java 25 portable... ${pct}%`, Math.round(pct * 0.75))
  );

  onStatus('Extraction de Java 25...', 85);
  await extractZip(zipPath, javaToolDir);
  try { fs.unlinkSync(zipPath); } catch {}

  const entries = fs.readdirSync(javaToolDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const candidate = path.join(javaToolDir, entry.name, 'bin', 'java.exe');
      if (fs.existsSync(candidate)) {
        onStatus('Java 25 prêt !', 100);
        return candidate;
      }
    }
  }
  throw new Error('Java 25 a été téléchargé mais java.exe est introuvable.');
}

/**
 * 3. Télécharge le serveur Minecraft Java (PaperMC Fill v3, Fabric, Purpur ou Vanilla)
 */
async function downloadMinecraftJavaServer(serverDir, engine = 'paper', onStatus = () => {}) {
  const targetJar = path.join(serverDir, 'server.jar');

  if (engine === 'paper') {
    onStatus('Recherche de la dernière version PaperMC...', 10);
    const project = await fetchJson('https://fill.papermc.io/v3/projects/paper');
    const allVersions = Object.values(project.versions || {}).flat();
    const latestVersion = allVersions[0];
    if (!latestVersion) {
      throw new Error('Impossible de trouver la dernière version PaperMC.');
    }
    const builds = await fetchJson(
      `https://fill.papermc.io/v3/projects/paper/versions/${encodeURIComponent(latestVersion)}/builds`
    );
    const stable = (Array.isArray(builds) ? builds : []).find((b) => b.channel === 'STABLE') || builds?.[0];
    const url = stable?.downloads?.['server:default']?.url;
    if (!url) {
      throw new Error(`Lien de téléchargement PaperMC introuvable pour ${latestVersion}.`);
    }

    onStatus(`Téléchargement de PaperMC ${latestVersion}...`, 20);
    await downloadFile(url, targetJar, (pct) =>
      onStatus(`Téléchargement PaperMC ${latestVersion}... ${pct}%`, 20 + Math.round(pct * 0.75))
    );
    fs.mkdirSync(path.join(serverDir, 'plugins'), { recursive: true });
    return { jarPath: targetJar, version: latestVersion, engine: 'paper' };
  }

  if (engine === 'fabric') {
    onStatus('Recherche de la dernière version Minecraft Fabric (Mods)...', 10);
    const gameVersions = await fetchJson('https://meta.fabricmc.net/v2/versions/game');
    const latestGame = gameVersions.find((v) => v.stable)?.version || gameVersions[0].version;
    const loaders = await fetchJson('https://meta.fabricmc.net/v2/versions/loader');
    const latestLoader = loaders.find((l) => l.stable)?.version || loaders[0].version;
    const installers = await fetchJson('https://meta.fabricmc.net/v2/versions/installer');
    const latestInstaller = installers.find((i) => i.stable)?.version || installers[0].version;

    const url = `https://meta.fabricmc.net/v2/versions/loader/${latestGame}/${latestLoader}/${latestInstaller}/server/jar`;
    onStatus(`Téléchargement de Fabric ${latestGame}...`, 20);
    await downloadFile(url, targetJar, (pct) =>
      onStatus(`Téléchargement Fabric ${latestGame}... ${pct}%`, 20 + Math.round(pct * 0.75))
    );
    fs.mkdirSync(path.join(serverDir, 'mods'), { recursive: true });
    return { jarPath: targetJar, version: latestGame, engine: 'fabric' };
  }

  if (engine === 'purpur') {
    onStatus('Recherche de la dernière version Purpur...', 10);
    const project = await fetchJson('https://api.purpurmc.org/v2/purpur');
    const latestVersion = project.versions[project.versions.length - 1];
    const url = `https://api.purpurmc.org/v2/purpur/${latestVersion}/latest/download`;
    onStatus(`Téléchargement de Purpur ${latestVersion}...`, 20);
    await downloadFile(url, targetJar, (pct) =>
      onStatus(`Téléchargement Purpur ${latestVersion}... ${pct}%`, 20 + Math.round(pct * 0.75))
    );
    return { jarPath: targetJar, version: latestVersion, engine: 'purpur' };
  }

  // Vanilla officiel Mojang
  onStatus('Recherche de la dernière version Minecraft Officielle...', 10);
  const manifest = await fetchJson('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
  const latestReleaseId = manifest.latest.release;
  const verEntry = manifest.versions.find((v) => v.id === latestReleaseId);
  const verMeta = await fetchJson(verEntry.url);
  const serverUrl = verMeta.downloads.server.url;

  onStatus(`Téléchargement Minecraft Vanilla ${latestReleaseId}...`, 20);
  await downloadFile(serverUrl, targetJar, (pct) =>
    onStatus(`Téléchargement Minecraft ${latestReleaseId}... ${pct}%`, 20 + Math.round(pct * 0.75))
  );
  return { jarPath: targetJar, version: latestReleaseId, engine: 'vanilla' };
}

/**
 * 4. Télécharge le serveur officiel Minecraft Bedrock Windows
 */
async function downloadMinecraftBedrockServer(serverDir, onStatus = () => {}) {
  onStatus('Recherche de la dernière version Minecraft Bedrock...', 10);
  const data = await fetchJson(
    'https://net-secondary.web.minecraft-services.net/api/v1.0/download/links'
  );
  const links = data?.result?.links || [];
  const winLink = links.find((l) => l.downloadType === 'serverBedrockWindows');
  if (!winLink || !winLink.downloadUrl) {
    throw new Error('Impossible de trouver le lien officiel Minecraft Bedrock Server.');
  }

  const zipPath = path.join(serverDir, 'bedrock-server.zip');
  await downloadFile(winLink.downloadUrl, zipPath, (pct) =>
    onStatus(`Téléchargement Minecraft Bedrock... ${pct}%`, 15 + Math.round(pct * 0.65))
  );

  onStatus('Extraction du serveur Bedrock...', 85);
  await extractZip(zipPath, serverDir);
  try { fs.unlinkSync(zipPath); } catch {}
  onStatus('Minecraft Bedrock prêt !', 100);
  return { exePath: path.join(serverDir, 'bedrock_server.exe'), version: 'latest' };
}

/**
 * 5. Télécharge le serveur officiel Terraria Windows
 */
async function downloadTerrariaServer(serverDir, onStatus = () => {}) {
  onStatus('Recherche de la dernière version Terraria Server...', 10);
  const names = await fetchJson('https://terraria.org/api/get/dedicated-servers-names');
  if (!Array.isArray(names) || names.length === 0) {
    throw new Error('Impossible de récupérer la liste des serveurs Terraria.');
  }
  const latestZipName = names[0];
  const url = `https://terraria.org/api/download/pc-dedicated-server/${latestZipName}`;
  const zipPath = path.join(serverDir, latestZipName);

  await downloadFile(url, zipPath, (pct) =>
    onStatus(`Téléchargement Terraria Server... ${pct}%`, 15 + Math.round(pct * 0.65))
  );

  onStatus('Extraction de Terraria Server...', 85);
  await extractZip(zipPath, serverDir);
  try { fs.unlinkSync(zipPath); } catch {}

  // Trouver TerrariaServer.exe dans le sous-dossier Windows extrait
  const foundExe = findFileRecursive(serverDir, 'TerrariaServer.exe', 4);
  if (!foundExe) {
    throw new Error('TerrariaServer.exe introuvable après extraction.');
  }
  onStatus('Terraria Server prêt !', 100);
  return { exePath: foundExe, version: latestZipName.replace(/\.zip$/i, '') };
}

function findFileRecursive(rootDir, targetFileName, maxDepth = 4, depth = 0) {
  if (depth > maxDepth || !fs.existsSync(rootDir)) return null;
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(rootDir, entry.name);
    if (entry.isFile() && entry.name.toLowerCase() === targetFileName.toLowerCase()) {
      return full;
    }
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const sub = findFileRecursive(path.join(rootDir, entry.name), targetFileName, maxDepth, depth + 1);
      if (sub) return sub;
    }
  }
  return null;
}

/**
 * 6. Assure que Playit.gg est installé / téléchargé pour le tunnel 1-clic
 */
async function ensurePlayitAgent(onStatus = () => {}) {
  // Vérifier si playit.exe est déjà installé dans SquadHost/tools/playit
  const playitDir = path.join(getToolsDir(), 'playit');
  const localExe = path.join(playitDir, 'playit.exe');
  if (fs.existsSync(localExe)) return localExe;

  // Vérifier les emplacements classiques d'installation Windows
  const systemCandidates = [
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'playit_gg', 'bin', 'playit.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'playit_gg', 'bin', 'playit.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'playit_gg', 'playit.exe'),
  ];
  for (const cand of systemCandidates) {
    if (cand && fs.existsSync(cand)) return cand;
  }

  // Télécharger depuis les Releases officielles GitHub playit-cloud/playit-agent
  onStatus('Téléchargement du tunnel gratuit Playit.gg...', 10);
  const release = await fetchJson(
    'https://api.github.com/repos/playit-cloud/playit-agent/releases/latest'
  );
  const assets = release.assets || [];
  const winExeAsset =
    assets.find((a) => /^playit-windows-x86_64-signed\.exe$/i.test(a.name)) ||
    assets.find((a) => /^playit-windows-x86_64\.exe$/i.test(a.name)) ||
    assets.find((a) => /playit-windows-x86_64.*\.exe$/i.test(a.name)) ||
    assets.find((a) => /windows.*x86_64.*\.exe$/i.test(a.name) && !/gui|tray/i.test(a.name));

  if (!winExeAsset) {
    throw new Error(
      "Impossible de trouver le binaire Windows Playit.gg automatiquement. Tu peux l'installer en 1 clic depuis playit.gg/download."
    );
  }

  fs.mkdirSync(playitDir, { recursive: true });
  await downloadFile(winExeAsset.browser_download_url, localExe, (pct) =>
    onStatus(`Téléchargement de Playit.gg... ${pct}%`, 10 + Math.round(pct * 0.85))
  );
  onStatus('Playit.gg prêt !', 100);
  return localExe;
}

function computeDirSizeBytes(dirPath, maxDepth = 5, depth = 0) {
  if (!dirPath || !fs.existsSync(dirPath) || depth > maxDepth) return 0;
  let total = 0;
  let entries = [];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const e of entries) {
    const full = path.join(dirPath, e.name);
    if (e.isDirectory()) {
      total += computeDirSizeBytes(full, maxDepth, depth + 1);
    } else {
      try {
        total += fs.statSync(full).size;
      } catch {}
    }
  }
  return total;
}

function getStorageStats(customServersDir = '') {
  const serversDir = getServersDir(customServersDir);
  const backupsDir = getBackupsDir();
  const toolsDir = getToolsDir();
  const toMb = (b) => +(b / 1024 ** 2).toFixed(1);
  const serversMb = toMb(computeDirSizeBytes(serversDir));
  const backupsMb = toMb(computeDirSizeBytes(backupsDir));
  const toolsMb = toMb(computeDirSizeBytes(toolsDir));
  return {
    dataDir: getBaseDataDir(),
    serversDir,
    backupsDir,
    toolsDir,
    serversMb,
    backupsMb,
    toolsMb,
    totalMb: +(serversMb + backupsMb + toolsMb).toFixed(1),
  };
}

function getToolsStatus() {
  const toolsDir = getToolsDir();
  const steamCmdPath = path.join(toolsDir, 'steamcmd', 'steamcmd.exe');
  const javaPath = findFileRecursive(path.join(toolsDir, 'java'), 'java.exe', 4);
  const playitPath = path.join(toolsDir, 'playit', 'playit.exe');
  return {
    steamcmd: { installed: fs.existsSync(steamCmdPath), path: steamCmdPath },
    java: { installed: Boolean(javaPath && fs.existsSync(javaPath)), path: javaPath || '' },
    playit: { installed: fs.existsSync(playitPath), path: playitPath },
  };
}

/**
 * Infos système utiles (RAM, CPU, disque) pour aider l'utilisateur
 */
function getSystemInfo() {
  const totalRamGb = Math.round(os.totalmem() / 1024 ** 3);
  const freeRamGb = +(os.freemem() / 1024 ** 3).toFixed(1);
  const cpus = os.cpus();
  return {
    hostname: os.hostname(),
    totalRamGb,
    freeRamGb,
    cpuModel: cpus[0]?.model || 'Processeur Windows',
    cpuCores: cpus.length,
    dataDir: getBaseDataDir(),
    hasSteamCmd: fs.existsSync(path.join(getToolsDir(), 'steamcmd', 'steamcmd.exe')),
    hasPlayit: fs.existsSync(path.join(getToolsDir(), 'playit', 'playit.exe')),
  };
}

module.exports = {
  getBaseDataDir,
  getToolsDir,
  getServersDir,
  getBackupsDir,
  getStorageStats,
  getToolsStatus,
  fetchJson,
  downloadFile,
  extractZip,
  findFileRecursive,
  ensureSteamCmd,
  ensureJava,
  ensurePlayitAgent,
  downloadMinecraftJavaServer,
  downloadMinecraftBedrockServer,
  downloadTerrariaServer,
  getSystemInfo,
};
