const fs = require('fs');
const path = require('path');
const https = require('https');
const { spawn, execFile } = require('child_process');
const {
  fetchJson,
  downloadFile,
  extractZip,
  ensureSteamCmd,
  getBaseDataDir,
} = require('./runtimeManager');

/**
 * Décrit quel système de mods/plugins est supporté pour un jeu + serveur donné
 */
const THUNDERSTORE_MAP = {
  valheim: { community: 'valheim', label: 'Thunderstore (Valheim)', bepinexPkg: 'denikson-BepInExPack_Valheim' },
  'v-rising': { community: 'v-rising', label: 'Thunderstore (V Rising)', bepinexPkg: 'BepInEx-BepInExPack_V_Rising' },
  'core-keeper': { community: 'core-keeper', label: 'Thunderstore (Core Keeper)', bepinexPkg: 'BepInEx-BepInExPack' },
  palworld: { community: 'palworld', label: 'Thunderstore (Palworld)', bepinexPkg: null },
  'sons-of-the-forest': { community: 'sons-of-the-forest', label: 'Thunderstore (Sons of the Forest)', bepinexPkg: 'BepInEx-BepInExPack_IL2CPP' },
  satisfactory: { community: 'satisfactory', label: 'Thunderstore (Satisfactory)', bepinexPkg: null },
  'abiotic-factor': { community: 'abiotic-factor', label: 'Thunderstore (Abiotic Factor)', bepinexPkg: null },
  'return-to-moria': { community: 'return-to-moria', label: 'Thunderstore (Return to Moria)', bepinexPkg: null },
};

const STEAM_WORKSHOP_GAMES = new Set([
  'ark-se',
  'project-zomboid',
  'garrys-mod',
  '7-days-to-die',
  'conan-exiles',
  'unturned',
  'dont-starve-together',
  'space-engineers',
  'barotrauma',
  'arma-3',
  'dayz',
  'l4d2',
  'starbound',
  'eco',
  'wreckfest',
  'killing-floor-2',
  'tmodloader',
  'empyrion',
  'avorion',
  'stationeers',
  'stormworks',
  'ats',
  'squad',
  'bannerlord',
  'pixark',
  'atlas',
  'colony-survival',
  'rfactor-2',
  'pavlov-vr',
  'nmrih',
  'sven-coop',
]);

// Packs populaires 1-clic pour Minecraft (Modrinth slugs vérifiés)
const MINECRAFT_STARTER_PLUGINS = [
  { slug: 'geyser', name: 'GeyserMC (Crossplay Bedrock + Java !)', desc: 'Permet à tes potes sur console/téléphone de rejoindre ton serveur Java.' },
  { slug: 'simple-voice-chat', name: 'Simple Voice Chat (Chat vocal de proximité)', desc: 'Entends tes potes selon la distance dans le jeu !' },
  { slug: 'worldedit', name: 'WorldEdit', desc: 'Construis des châteaux et formes géantes en quelques secondes.' },
  { slug: 'viaversion', name: 'ViaVersion', desc: 'Permet de rejoindre même avec une version plus récente de Minecraft.' },
  { slug: 'chunky', name: 'Chunky (Anti-lag)', desc: 'Pré-génère le monde pour éviter les lags en exploration.' },
  { slug: 'bluemap', name: 'BlueMap (Carte 3D web)', desc: 'Affiche une carte 3D interactive de ton monde dans le navigateur.' },
];

const MINECRAFT_STARTER_MODS = [
  { slug: 'fabric-api', name: 'Fabric API (Indispensable)', desc: 'Requis par presque tous les mods Fabric.' },
  { slug: 'lithium', name: 'Lithium (Boost FPS/Serveur)', desc: 'Rend ton serveur 2x plus fluide sans rien changer au jeu.' },
  { slug: 'simple-voice-chat', name: 'Simple Voice Chat', desc: 'Chat vocal de proximité entre potes.' },
  { slug: 'ferrite-core', name: 'FerriteCore (Économie RAM)', desc: 'Réduit fortement la mémoire RAM utilisée par le serveur.' },
  { slug: 'waystones', name: 'Waystones (Téléporteurs)', desc: 'Pose des pierres de téléportation pour voyager chez tes potes !' },
  { slug: 'gravestones', name: 'Gravestones (Tombes à la mort)', desc: 'Garde tous tes objets en sécurité dans une tombe quand tu meurs.' },
];

function getModSitesForGame(game, engine = null) {
  if (!game) return [];
  const sites = [];

  if (game.id === 'minecraft-java') {
    sites.push(
      {
        name: 'Modrinth',
        url: engine === 'fabric'
          ? 'https://modrinth.com/mods?g=categories:fabric'
          : 'https://modrinth.com/plugins',
        badge: 'Recommandé • Intégré',
        desc: 'Le site le plus simple et rapide pour les mods Fabric et plugins Paper (déjà intégré ci-dessous !).',
      },
      {
        name: 'CurseForge Minecraft',
        url: 'https://www.curseforge.com/minecraft/mc-mods',
        badge: 'Énorme catalogue',
        desc: 'Des milliers de mods et modpacks célèbres (.jar à glisser dans "Ajouter un fichier").',
      },
      {
        name: 'Hangar (PaperMC Officiel)',
        url: 'https://hangar.papermc.io/',
        badge: 'Plugins officiels',
        desc: 'Le catalogue officiel de plugins vérifiés pour les serveurs PaperMC et Purpur.',
      },
      {
        name: 'SpigotMC',
        url: 'https://www.spigotmc.org/resources/',
        badge: 'Classique',
        desc: 'Des milliers de plugins fun, mini-jeux et commandes pour serveurs Minecraft.',
      }
    );
    return sites;
  }

  if (game.id === 'minecraft-bedrock') {
    return [
      {
        name: 'MCPEDL',
        url: 'https://mcpedl.com/',
        badge: 'N°1 Bedrock',
        desc: 'Le plus grand site gratuit d’add-ons, cartes et packs pour Minecraft Bedrock (.mcpack / .zip).',
      },
      {
        name: 'CurseForge Bedrock',
        url: 'https://www.curseforge.com/minecraft-bedrock',
        badge: 'Vérifié',
        desc: 'Add-ons et mondes testés faciles à télécharger et importer.',
      },
    ];
  }

  if (game.id === 'sbox') {
    return [
      {
        name: 'sbox.game (Portail Officiel Facepunch)',
        url: 'https://sbox.game/',
        badge: 'Officiel • 100% Intégré',
        desc: 'Trouve tous les jeux, modes, cartes et addons communautaires s&box (copie leur identifiant auteur.nom dans Réglages faciles !).',
      },
      {
        name: 's&box Documentation Serveur',
        url: 'https://docs.facepunch.com/s/sbox-dev',
        badge: 'Officiel',
        desc: 'Guides officiels Facepunch pour créer des modes, cartes et commandes serveur.',
      },
    ];
  }

  if (game.id === 'terraria') {
    return [
      {
        name: 'Steam Workshop (tModLoader)',
        url: 'https://steamcommunity.com/app/1281930/workshop/',
        badge: 'Officiel',
        desc: 'Tous les mods Terraria (Calamity, Thorium, Magic Storage…) via tModLoader.',
      },
      {
        name: 'CurseForge / Forums Terraria',
        url: 'https://forums.terraria.org/index.php?forums/released.119/',
        badge: 'Communauté',
        desc: 'Mods et cartes d’aventure partagés par la communauté officielle Terraria.',
      },
    ];
  }

  // Thunderstore si disponible pour ce jeu
  const ts = THUNDERSTORE_MAP[game.id];
  if (ts) {
    sites.push({
      name: `Thunderstore (${game.name})`,
      url: `https://thunderstore.io/c/${ts.community}/`,
      badge: 'Recommandé • Intégré',
      desc: 'Le site n°1 pour installer des mods en 1 clic directement depuis SquadHost.',
    });
  }

  // Steam Workshop si supporté
  if (STEAM_WORKSHOP_GAMES.has(game.id) && game.steamClientAppId) {
    sites.push({
      name: `Steam Workshop (${game.name})`,
      url: `https://steamcommunity.com/app/${game.steamClientAppId}/workshop/`,
      badge: 'Officiel • Intégré',
      desc: 'Copie simplement le lien d’un mod sur cette page et colle-le dans SquadHost !',
    });
  }

  // Sites dédiés ultra connus selon le jeu
  const NEXUS_SLUGS = {
    valheim: 'valheim',
    palworld: 'palworld',
    enshrouded: 'enshrouded',
    'v-rising': 'vrising',
    '7-days-to-die': '7daystodie',
    'ark-se': 'arksurvivalevolved',
    'ark-sa': 'arksurvivalascended',
    'conan-exiles': 'conanexiles',
    'project-zomboid': 'projectzomboid',
    satisfactory: 'satisfactory',
    'sons-of-the-forest': 'sonsoftheforest',
    'the-forest': 'theforest',
    'core-keeper': 'corekeeper',
    starbound: 'starbound',
    icarus: 'icarus',
    'return-to-moria': 'thelordoftheringsreturntomoria',
    'abiotic-factor': 'abioticfactor',
    'assetto-corsa': 'assettocorsa',
    dayz: 'dayz',
    'arma-3': 'arma3',
    bannerlord: 'mountandblade2bannerlord',
    mordhau: 'mordhau',
    sunkenland: 'sunkenland',
    craftopia: 'craftopia',
    'automobilista-2': 'automobilista2',
  };

  if (NEXUS_SLUGS[game.id]) {
    sites.push({
      name: 'Nexus Mods',
      url: `https://www.nexusmods.com/${NEXUS_SLUGS[game.id]}`,
      badge: 'Très complet',
      desc: 'Immense catalogue de mods gratuits (.zip / .pak / .dll à ajouter via le bouton "Ajouter un fichier").',
    });
  }

  if (game.id === 'ark-sa') {
    sites.push({
      name: 'CurseForge ARK Ascended',
      url: 'https://www.curseforge.com/ark-survival-ascended',
      badge: 'Officiel Crossplay',
      desc: 'Le portail officiel de mods crossplay pour ARK: Survival Ascended (récupère l’ID du mod).',
    });
  }

  if (game.id === 'palworld') {
    sites.push({
      name: 'CurseForge Palworld',
      url: 'https://www.curseforge.com/palworld',
      badge: 'Populaire',
      desc: 'Mods vérifiés et simples à installer pour Palworld.',
    });
  }

  if (game.id === '7-days-to-die') {
    sites.push({
      name: '7 Days to Die Mods',
      url: 'https://7daystodiemods.com/',
      badge: 'Spécialisé',
      desc: 'Le site de référence pour les gros modpacks et mods 7DTD (Darkness Falls, véhicules, armes…).',
    });
  }

  if (game.id === 'satisfactory') {
    sites.push({
      name: 'ficsit.app (Satisfactory Mod Repo)',
      url: 'https://ficsit.app/mods',
      badge: 'Officiel Communauté',
      desc: 'Le site officiel de la communauté de modding Satisfactory.',
    });
  }

  if (game.id === 'arma-reforger') {
    sites.push({
      name: 'Arma Reforger Workshop (Officiel)',
      url: 'https://reforger.armaplatform.com/workshop',
      badge: 'Officiel Crossplay',
      desc: 'Le Workshop officiel intégré d’Arma Reforger (compatible PC, Xbox et PlayStation !).',
    });
  }

  if (game.id === 'insurgency-sandstorm') {
    sites.push({
      name: 'mod.io (Insurgency: Sandstorm)',
      url: 'https://mod.io/g/insurgencysandstorm',
      badge: 'Officiel',
      desc: 'Cartes, armes et modes Coop officiels hébergés sur mod.io.',
    });
  }

  if (game.id === 'ets2' || game.id === 'ats') {
    sites.push(
      {
        name: `Steam Workshop ${game.id === 'ats' ? 'ATS' : 'ETS2'}`,
        url: `https://steamcommunity.com/app/${game.steamClientAppId}/workshop/`,
        badge: 'Officiel',
        desc: 'Camions, cartes, remorques et sons faciles à installer.',
      },
      {
        name: 'TruckyMods',
        url:
          game.id === 'ats'
            ? 'https://truckymods.io/american-truck-simulator'
            : 'https://truckymods.io/euro-truck-simulator-2',
        badge: 'Spécialisé',
        desc: 'Mods de qualité vérifiés pour les convois routiers.',
      }
    );
  }

  if (game.id === 'assetto-corsa' || game.id === 'acc' || game.id === 'rfactor-2' || game.id === 'automobilista-2') {
    sites.push({
      name: 'Overtake (ex RaceDepartment)',
      url: 'https://www.overtake.gg/downloads/',
      badge: 'N°1 Simracing',
      desc: 'Des milliers de voitures, circuits, livrées et mods gratuits pour le simracing.',
    });
  }

  if (game.id === 'rust') {
    sites.push({
      name: 'uMod / Oxide (Plugins Rust)',
      url: 'https://umod.org/plugins?categories=rust',
      badge: 'Plugins Serveur',
      desc: 'Les plugins indispensables pour personnaliser un serveur Rust (téléport, kits, x2 gather…).',
    });
  }

  if (game.id === 'cs2' || game.id === 'tf2' || game.id === 'l4d2') {
    sites.push({
      name: 'GameBanana',
      url: `https://gamebanana.com/search?_sSearchString=${encodeURIComponent(game.name)}`,
      badge: 'Cartes & Skins',
      desc: 'Cartes personnalisées, modes fun et skins pour jouer entre potes.',
    });
  }

  if (sites.length === 0) {
    sites.push(
      {
        name: 'Nexus Mods',
        url: `https://www.nexusmods.com/search/?gsearch=${encodeURIComponent(game.name)}`,
        badge: 'Généraliste',
        desc: 'Cherche des mods de la communauté pour ce jeu.',
      },
      {
        name: 'ModDB',
        url: `https://www.moddb.com/search?q=${encodeURIComponent(game.name)}`,
        badge: 'Communauté',
        desc: 'Archives de mods et packs communautaires PC.',
      }
    );
  }

  return sites;
}

function getModProfile(server, game) {
  const sites = getModSitesForGame(game, server?.engine);
  if (!server || !game) {
    return { kind: 'local', label: 'Fichiers locaux', folderName: 'mods', supportsSearch: false, supportsWorkshop: false, sites };
  }

  if (game.id === 'minecraft-java') {
    const engine = server.engine || 'paper';
    if (engine === 'fabric') {
      return {
        kind: 'modrinth-mods',
        provider: 'modrinth',
        loader: 'fabric',
        projectType: 'mod',
        label: 'Mods Minecraft Fabric (Modrinth)',
        folderName: 'mods',
        fileExt: '.jar',
        supportsSearch: true,
        supportsWorkshop: false,
        starterPack: MINECRAFT_STARTER_MODS,
        sites,
        tip: 'Pour les mods Fabric, tes potes doivent aussi installer les mêmes mods dans leur jeu (avec le launcher Modrinth ou Prism, c’est 1 clic !).',
      };
    }
    if (engine === 'paper' || engine === 'purpur') {
      return {
        kind: 'modrinth-plugins',
        provider: 'modrinth',
        loader: engine === 'purpur' ? 'purpur' : 'paper',
        projectType: 'plugin',
        label: `Plugins Minecraft ${engine === 'purpur' ? 'Purpur' : 'PaperMC'} (Modrinth)`,
        folderName: 'plugins',
        fileExt: '.jar',
        supportsSearch: true,
        supportsWorkshop: false,
        starterPack: MINECRAFT_STARTER_PLUGINS,
        sites,
        tip: 'Magique : avec les plugins Paper/Purpur, tes potes n’ont RIEN à installer sur leur PC !',
      };
    }
    return {
      kind: 'minecraft-vanilla',
      provider: 'none',
      label: 'Minecraft Vanilla (sans mods)',
      folderName: 'datapacks',
      supportsSearch: false,
      supportsWorkshop: false,
      sites,
      tip: 'Vanilla ne supporte pas les plugins/mods. Crée un serveur PaperMC (plugins) ou Fabric (mods) pour installer des mods en 1 clic !',
    };
  }

  if (game.id === 'minecraft-bedrock') {
    return {
      kind: 'bedrock-addons',
      provider: 'local',
      label: 'Add-ons Bedrock (Behavior / Resource Packs)',
      folderName: 'behavior_packs',
      supportsSearch: false,
      supportsWorkshop: false,
      sites,
      tip: 'Ajoute des packs .zip/.mcpack depuis ton PC directement dans ton serveur Bedrock.',
    };
  }

  const ts = THUNDERSTORE_MAP[game.id];
  if (ts) {
    return {
      kind: 'thunderstore',
      provider: 'thunderstore',
      community: ts.community,
      bepinexPkg: ts.bepinexPkg,
      label: ts.label,
      folderName: path.join('BepInEx', 'plugins'),
      supportsSearch: true,
      supportsWorkshop: STEAM_WORKSHOP_GAMES.has(game.id),
      sites,
      tip: ts.bepinexPkg
        ? 'Installe d’abord BepInExPack en 1 clic (le chargeur de mods), puis ajoute les mods que tu veux !'
        : 'Recherche et installe les mods de la communauté directement en 1 clic.',
    };
  }

  if (STEAM_WORKSHOP_GAMES.has(game.id) && game.steamClientAppId) {
    return {
      kind: 'steam-workshop',
      provider: 'steam-workshop',
      workshopAppId: game.steamClientAppId,
      label: `Steam Workshop (${game.name})`,
      folderName: 'Mods',
      supportsSearch: false,
      supportsWorkshop: true,
      sites,
      tip: `Copie le lien d’un mod sur le Steam Workshop de ${game.name} et colle-le ici : SquadHost le télécharge et l’active tout seul !`,
    };
  }

  return {
    kind: 'local',
    provider: 'local',
    label: 'Mods locaux (fichiers depuis ton PC)',
    folderName: 'Mods',
    supportsSearch: false,
    supportsWorkshop: Boolean(game.steamClientAppId),
    workshopAppId: game.steamClientAppId || null,
    sites,
    tip: 'Ajoute des fichiers mods (.zip, .pak, .dll) depuis ton PC ou ouvre le dossier du serveur.',
  };
}

function getModsRegistryPath(server) {
  return path.join(server.installDir, '.squadhost-mods.json');
}

function readModsMeta(server) {
  try {
    const p = getModsRegistryPath(server);
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (Array.isArray(data)) return data;
    }
  } catch {}
  return [];
}

function writeModsMeta(server, list) {
  fs.mkdirSync(server.installDir, { recursive: true });
  fs.writeFileSync(getModsRegistryPath(server), JSON.stringify(list, null, 2), 'utf8');
}

function getTargetModsDir(server, game) {
  const profile = getModProfile(server, game);
  const dir = path.join(server.installDir, profile.folderName);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Liste les mods/plugins installés sur un serveur (fusionne métadonnées + fichiers réels sur disque)
 */
function listInstalledMods(server, game) {
  const profile = getModProfile(server, game);
  const meta = readModsMeta(server);
  const modsDir = path.join(server.installDir, profile.folderName);
  const byFile = new Map(meta.map((m) => [m.fileName || m.id, m]));
  const result = [];
  const seenIds = new Set();

  // 1. Lire les fichiers présents dans le dossier plugins/ ou mods/
  if (fs.existsSync(modsDir)) {
    try {
      const entries = fs.readdirSync(modsDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        if (profile.provider === 'modrinth' && !/\.(jar|jar\.disabled)$/i.test(entry.name)) {
          continue;
        }
        const disabled = entry.name.endsWith('.disabled');
        const cleanName = disabled ? entry.name.replace(/\.disabled$/i, '') : entry.name;
        const foundMeta = byFile.get(cleanName) || byFile.get(entry.name);
        const id = foundMeta?.id || `file-${cleanName}`;
        seenIds.add(id);

        const fullPath = path.join(modsDir, entry.name);
        let sizeMb = null;
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isFile()) sizeMb = +(stat.size / 1024 ** 2).toFixed(2);
        } catch {}

        result.push({
          id,
          name: foundMeta?.name || cleanName.replace(/\.(jar|zip|pak|dll)$/i, ''),
          fileName: cleanName,
          currentDiskName: entry.name,
          version: foundMeta?.version || 'Installé',
          author: foundMeta?.author || null,
          iconUrl: foundMeta?.iconUrl || null,
          source: foundMeta?.source || 'local',
          workshopId: foundMeta?.workshopId || null,
          enabled: !disabled,
          sizeMb,
          installedAt: foundMeta?.installedAt || null,
        });
      }
    } catch {}
  }

  // 2. Ajouter les mods enregistrés dans les métadonnées mais stockés ailleurs (ex: Steam Workshop, Thunderstore root BepInEx)
  for (const m of meta) {
    if (seenIds.has(m.id)) continue;
    result.push({
      ...m,
      enabled: m.enabled !== false,
    });
  }

  return { profile, mods: result };
}

/**
 * 1. RECHERCHE MODRINTH (Minecraft Plugins & Mods — 100% public, zéro clé API)
 */
async function searchModrinth({ query = '', projectType = 'plugin', loader = 'paper', mcVersion = null }) {
  const facets = [[`project_type:${projectType}`]];
  if (loader) {
    if (loader === 'paper' || loader === 'purpur') {
      facets.push(['categories:paper', 'categories:spigot', 'categories:bukkit', 'categories:purpur']);
    } else {
      facets.push([`categories:${loader}`]);
    }
  }
  if (mcVersion && /^\d+\.\d+/.test(mcVersion)) {
    facets.push([`versions:${mcVersion}`]);
  }

  const params = new URLSearchParams({
    query: query.trim(),
    limit: '24',
    index: query.trim() ? 'relevance' : 'downloads',
    facets: JSON.stringify(facets),
  });

  const data = await fetchJson(`https://api.modrinth.com/v2/search?${params.toString()}`);
  return (data.hits || []).map((h) => ({
    id: h.project_id,
    slug: h.slug,
    name: h.title,
    description: h.description,
    author: h.author,
    downloads: h.downloads,
    iconUrl: h.icon_url,
    categories: h.categories || [],
    source: 'modrinth',
  }));
}

/**
 * 2. INSTALLATION MODRINTH EN 1 CLIC (avec résolution auto des dépendances requises !)
 */
async function installModrinthProject(server, game, projectIdOrSlug, depth = 0) {
  const profile = getModProfile(server, game);
  const modsDir = getTargetModsDir(server, game);

  // Extraire la version Minecraft du serveur (ex: "PAPER 1.21.4" -> "1.21.4")
  const verMatch = (server.installedVersion || '').match(/(\d+\.\d+(?:\.\d+)?)/);
  const mcVersion = verMatch ? verMatch[1] : null;

  const project = await fetchJson(`https://api.modrinth.com/v2/project/${encodeURIComponent(projectIdOrSlug)}`);
  const loaders =
    profile.loader === 'fabric'
      ? ['fabric']
      : ['paper', 'purpur', 'spigot', 'bukkit'];

  const qParams = new URLSearchParams({
    loaders: JSON.stringify(loaders),
  });
  let versions = await fetchJson(
    `https://api.modrinth.com/v2/project/${encodeURIComponent(project.id)}/version?${qParams.toString()}`
  );

  // Filtrer d'abord par version exacte Minecraft si dispo, sinon prendre la plus récente compatible
  let chosen = null;
  if (mcVersion && Array.isArray(versions)) {
    chosen = versions.find((v) => (v.game_versions || []).includes(mcVersion));
    if (!chosen) {
      const majorMinor = mcVersion.split('.').slice(0, 2).join('.');
      chosen = versions.find((v) =>
        (v.game_versions || []).some((gv) => gv.startsWith(majorMinor))
      );
    }
  }
  if (!chosen && Array.isArray(versions) && versions.length > 0) {
    chosen = versions[0];
  }
  if (!chosen) {
    // Fallback sans filtre loader au cas où
    const allVersions = await fetchJson(
      `https://api.modrinth.com/v2/project/${encodeURIComponent(project.id)}/version`
    );
    chosen = allVersions?.[0];
  }

  if (!chosen || !chosen.files?.length) {
    throw new Error(`Aucune version compatible trouvée sur Modrinth pour "${project.title}".`);
  }

  const primaryFile = chosen.files.find((f) => f.primary) || chosen.files[0];
  const destPath = path.join(modsDir, primaryFile.filename);
  await downloadFile(primaryFile.url, destPath);

  const meta = readModsMeta(server).filter((m) => m.id !== `modrinth-${project.id}`);
  const entry = {
    id: `modrinth-${project.id}`,
    projectId: project.id,
    slug: project.slug,
    name: project.title,
    version: chosen.version_number,
    fileName: primaryFile.filename,
    iconUrl: project.icon_url || null,
    source: 'modrinth',
    enabled: true,
    installedAt: new Date().toISOString(),
  };
  meta.unshift(entry);
  writeModsMeta(server, meta);

  // Installer automatiquement les dépendances requises (ex: Fabric API) jusqu'à profondeur 1
  const installedDeps = [];
  if (depth < 1 && Array.isArray(chosen.dependencies)) {
    const requiredDeps = chosen.dependencies.filter(
      (d) => d.dependency_type === 'required' && d.project_id
    );
    for (const dep of requiredDeps.slice(0, 3)) {
      const already = readModsMeta(server).some((m) => m.id === `modrinth-${dep.project_id}`);
      if (!already) {
        try {
          const depRes = await installModrinthProject(server, game, dep.project_id, depth + 1);
          installedDeps.push(depRes.entry.name);
        } catch {
          // ne pas bloquer l'installation principale si une dépendance échoue
        }
      }
    }
  }

  return { entry, installedDeps };
}

/**
 * 3. RECHERCHE THUNDERSTORE (Valheim, V Rising, Core Keeper, Palworld, Satisfactory, Sons of the Forest...)
 */
const thunderstoreCache = new Map(); // community -> { ts, packages }

async function searchThunderstore(community, query = '') {
  const cached = thunderstoreCache.get(community);
  let packages = cached && Date.now() - cached.ts < 10 * 60 * 1000 ? cached.packages : null;

  if (!packages) {
    const raw = await fetchJson(`https://thunderstore.io/c/${encodeURIComponent(community)}/api/v1/package/`);
    packages = (Array.isArray(raw) ? raw : [])
      .filter((p) => !p.is_deprecated)
      .map((p) => {
        const latest = p.versions?.[0] || {};
        const totalDownloads = (p.versions || []).reduce((acc, v) => acc + (v.downloads || 0), 0);
        return {
          id: p.full_name,
          fullName: p.full_name,
          name: p.name.replace(/_/g, ' '),
          owner: p.owner,
          description: latest.description || '',
          version: latest.version_number || '',
          downloadUrl: latest.download_url || '',
          iconUrl: latest.icon || null,
          downloads: totalDownloads,
          categories: p.categories || [],
          source: 'thunderstore',
        };
      })
      .sort((a, b) => b.downloads - a.downloads);

    thunderstoreCache.set(community, { ts: Date.now(), packages });
  }

  const q = query.trim().toLowerCase();
  const filtered = q
    ? packages.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.fullName.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.owner.toLowerCase().includes(q)
      )
    : packages;

  return filtered.slice(0, 24);
}

/**
 * 4. INSTALLATION THUNDERSTORE EN 1 CLIC
 */
async function installThunderstorePackage(server, game, pkg) {
  if (!pkg?.downloadUrl) {
    throw new Error('Lien de téléchargement Thunderstore manquant.');
  }

  const tmpZip = path.join(server.installDir, `.tmp-${pkg.fullName.replace(/[^a-zA-Z0-9_-]/g, '_')}.zip`);
  const extractTmp = path.join(server.installDir, `.tmp-extract-${Date.now()}`);
  await downloadFile(pkg.downloadUrl, tmpZip);
  await extractZip(tmpZip, extractTmp);
  try { fs.unlinkSync(tmpZip); } catch {}

  const isBepInExPack = /bepinexpack/i.test(pkg.fullName);
  let targetFolder = '';

  if (isBepInExPack) {
    // Copier le contenu du dossier BepInExPack directement à la racine du serveur
    const subEntries = fs.readdirSync(extractTmp, { withFileTypes: true });
    const innerPackDir = subEntries.find(
      (e) => e.isDirectory() && /bepinexpack/i.test(e.name)
    );
    const srcRoot = innerPackDir ? path.join(extractTmp, innerPackDir.name) : extractTmp;
    fs.cpSync(srcRoot, server.installDir, { recursive: true, force: true });
    targetFolder = 'BepInEx';
  } else {
    const pluginsDir = getTargetModsDir(server, game);
    const safeDirName = pkg.fullName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const modDest = path.join(pluginsDir, safeDirName);
    fs.mkdirSync(modDest, { recursive: true });

    // Si le zip contient déjà un sous-dossier "plugins", copier son contenu proprement
    const innerPlugins = path.join(extractTmp, 'plugins');
    const src = fs.existsSync(innerPlugins) ? innerPlugins : extractTmp;
    fs.cpSync(src, modDest, { recursive: true, force: true });
    targetFolder = safeDirName;
  }

  try { fs.rmSync(extractTmp, { recursive: true, force: true }); } catch {}

  const meta = readModsMeta(server).filter((m) => m.id !== `ts-${pkg.fullName}`);
  const entry = {
    id: `ts-${pkg.fullName}`,
    name: pkg.name,
    version: pkg.version,
    author: pkg.owner,
    fileName: targetFolder,
    iconUrl: pkg.iconUrl || null,
    source: 'thunderstore',
    isFramework: isBepInExPack,
    enabled: true,
    installedAt: new Date().toISOString(),
  };
  meta.unshift(entry);
  writeModsMeta(server, meta);
  return { entry };
}

/**
 * 5. STEAM WORKSHOP EN 1 CLIC (coller un lien Steam Workshop ou un ID numérique)
 */
function parseWorkshopId(input) {
  const str = String(input || '').trim();
  const urlMatch = str.match(/[?&]id=(\d+)/i);
  if (urlMatch) return urlMatch[1];
  const digits = str.match(/^(\d{6,14})$/);
  if (digits) return digits[1];
  return null;
}

function fetchSteamWorkshopDetails(workshopId) {
  return new Promise((resolve) => {
    const postData = `itemcount=1&publishedfileids[0]=${encodeURIComponent(workshopId)}`;
    const req = https.request(
      'https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/',
      {
        method: 'POST',
        timeout: 8000,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData),
        },
      },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            const item = parsed?.response?.publishedfiledetails?.[0];
            if (item && item.title) {
              return resolve({
                title: item.title,
                iconUrl: item.preview_url || null,
                appId: item.consumer_app_id || null,
              });
            }
          } catch {}
          resolve({ title: `Mod Workshop #${workshopId}`, iconUrl: null, appId: null });
        });
      }
    );
    req.on('error', () => resolve({ title: `Mod Workshop #${workshopId}`, iconUrl: null, appId: null }));
    req.write(postData);
    req.end();
  });
}

async function installSteamWorkshopMod(server, game, urlOrId) {
  const workshopId = parseWorkshopId(urlOrId);
  if (!workshopId) {
    throw new Error(
      "Lien ou ID Steam Workshop invalide. Exemple : https://steamcommunity.com/sharedfiles/filedetails/?id=123456789"
    );
  }

  const appId = game.steamClientAppId;
  if (!appId) {
    throw new Error(`Ce jeu (${game.name}) ne supporte pas le Steam Workshop.`);
  }

  const [details, steamCmdExe] = await Promise.all([
    fetchSteamWorkshopDetails(workshopId),
    ensureSteamCmd(),
  ]);

  const targetAppId = details.appId || appId;
  const workshopRoot = path.join(server.installDir, 'steamcmd_workshop');
  fs.mkdirSync(workshopRoot, { recursive: true });

  await new Promise((resolve, reject) => {
    const proc = spawn(
      steamCmdExe,
      [
        '+force_install_dir',
        workshopRoot,
        '+login',
        'anonymous',
        '+workshop_download_item',
        String(targetAppId),
        String(workshopId),
        'validate',
        '+quit',
      ],
      { cwd: path.dirname(steamCmdExe), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    proc.on('exit', (code) => {
      const downloadedPath = path.join(
        workshopRoot,
        'steamapps',
        'workshop',
        'content',
        String(targetAppId),
        String(workshopId)
      );
      if (fs.existsSync(downloadedPath)) {
        resolve(downloadedPath);
      } else if (code === 0) {
        resolve(null);
      } else {
        reject(new Error(`SteamCMD n'a pas pu télécharger le mod Workshop #${workshopId} (code ${code}).`));
      }
    });
    proc.on('error', reject);
  });

  // Copier dans le dossier Mods du serveur si téléchargé
  const downloadedPath = path.join(
    workshopRoot,
    'steamapps',
    'workshop',
    'content',
    String(targetAppId),
    String(workshopId)
  );
  const modsDir = getTargetModsDir(server, game);
  if (fs.existsSync(downloadedPath)) {
    fs.cpSync(downloadedPath, path.join(modsDir, `workshop_${workshopId}`), {
      recursive: true,
      force: true,
    });
  }

  const meta = readModsMeta(server).filter((m) => m.id !== `ws-${workshopId}`);
  const entry = {
    id: `ws-${workshopId}`,
    workshopId,
    name: details.title,
    version: `Workshop #${workshopId}`,
    fileName: `workshop_${workshopId}`,
    iconUrl: details.iconUrl,
    source: 'steam-workshop',
    enabled: true,
    installedAt: new Date().toISOString(),
  };
  meta.unshift(entry);
  writeModsMeta(server, meta);

  // Mettre à jour les fichiers modlist natifs de certains jeux (DST, Conan, etc.)
  syncWorkshopConfigFiles(server, game, meta);

  return { entry };
}

function syncWorkshopConfigFiles(server, game, meta) {
  const activeWsIds = meta
    .filter((m) => m.source === 'steam-workshop' && m.enabled !== false && m.workshopId)
    .map((m) => m.workshopId);

  if (game.id === 'dont-starve-together') {
    const modsFolder = path.join(server.installDir, 'mods');
    fs.mkdirSync(modsFolder, { recursive: true });
    const lua = activeWsIds.map((id) => `ServerModSetup("${id}")`).join('\n');
    fs.writeFileSync(path.join(modsFolder, 'dedicated_server_mods_setup.lua'), lua + '\n', 'utf8');
  }
}

/**
 * 6. AJOUTER UN FICHIER MOD LOCAL (.jar, .zip, .pak, .dll)
 */
async function addLocalModFile(server, game, srcFilePath) {
  if (!srcFilePath || !fs.existsSync(srcFilePath)) {
    throw new Error('Fichier introuvable.');
  }
  const modsDir = getTargetModsDir(server, game);
  const baseName = path.basename(srcFilePath);
  const destPath = path.join(modsDir, baseName);
  fs.copyFileSync(srcFilePath, destPath);

  const meta = readModsMeta(server).filter((m) => m.fileName !== baseName);
  const entry = {
    id: `local-${baseName}`,
    name: baseName.replace(/\.(jar|zip|pak|dll|mcpack)$/i, ''),
    version: 'Fichier PC',
    fileName: baseName,
    iconUrl: null,
    source: 'local',
    enabled: true,
    installedAt: new Date().toISOString(),
  };
  meta.unshift(entry);
  writeModsMeta(server, meta);
  return { entry };
}

/**
 * 7. ACTIVER / DÉSACTIVER UN MOD EN 1 CLIC (ON / OFF)
 */
function toggleMod(server, game, modId) {
  const modsDir = path.join(server.installDir, getModProfile(server, game).folderName);
  const { mods } = listInstalledMods(server, game);
  const target = mods.find((m) => m.id === modId);
  if (!target) throw new Error('Mod introuvable.');

  const meta = readModsMeta(server);
  const nextEnabled = !target.enabled;

  // Renommer sur disque si présent dans modsDir
  if (target.currentDiskName && fs.existsSync(path.join(modsDir, target.currentDiskName))) {
    const oldPath = path.join(modsDir, target.currentDiskName);
    const newName = nextEnabled
      ? target.currentDiskName.replace(/\.disabled$/i, '')
      : `${target.currentDiskName}.disabled`;
    fs.renameSync(oldPath, path.join(modsDir, newName));
  }

  const idx = meta.findIndex((m) => m.id === modId || m.fileName === target.fileName);
  if (idx >= 0) {
    meta[idx].enabled = nextEnabled;
  } else {
    meta.unshift({
      id: target.id,
      name: target.name,
      fileName: target.fileName,
      source: target.source || 'local',
      enabled: nextEnabled,
      installedAt: new Date().toISOString(),
    });
  }
  writeModsMeta(server, meta);
  syncWorkshopConfigFiles(server, game, meta);
  return listInstalledMods(server, game);
}

/**
 * 8. SUPPRIMER UN MOD EN 1 CLIC
 */
function removeMod(server, game, modId) {
  const modsDir = path.join(server.installDir, getModProfile(server, game).folderName);
  const { mods } = listInstalledMods(server, game);
  const target = mods.find((m) => m.id === modId);
  if (!target) return listInstalledMods(server, game);

  if (target.currentDiskName) {
    const p = path.join(modsDir, target.currentDiskName);
    if (fs.existsSync(p)) {
      fs.rmSync(p, { recursive: true, force: true });
    }
  } else if (target.fileName && !target.isFramework) {
    const p = path.join(modsDir, target.fileName);
    if (fs.existsSync(p)) {
      fs.rmSync(p, { recursive: true, force: true });
    }
  }

  const meta = readModsMeta(server).filter(
    (m) => m.id !== modId && m.fileName !== target.fileName
  );
  writeModsMeta(server, meta);
  syncWorkshopConfigFiles(server, game, meta);
  return listInstalledMods(server, game);
}

/**
 * Retourne la liste des IDs Workshop actifs pour les passer aux arguments de lancement (ex: ARK, Zomboid)
 */
function getActiveWorkshopIds(server) {
  return readModsMeta(server)
    .filter((m) => m.source === 'steam-workshop' && m.enabled !== false && m.workshopId)
    .map((m) => m.workshopId);
}

/**
 * 9. MODPACKS ENTIERS EN 1 CLIC (Modrinth Modpacks pour Minecraft Fabric — style VeryGames !)
 */
async function searchModrinthModpacks(query = '') {
  const facets = [['project_type:modpack'], ['categories:fabric']];
  const params = new URLSearchParams({
    query: query.trim(),
    limit: '18',
    index: query.trim() ? 'relevance' : 'downloads',
    facets: JSON.stringify(facets),
  });
  const data = await fetchJson(`https://api.modrinth.com/v2/search?${params.toString()}`);
  return (data.hits || []).map((h) => ({
    id: h.project_id,
    slug: h.slug,
    name: h.title,
    description: h.description,
    author: h.author,
    downloads: h.downloads,
    iconUrl: h.icon_url,
    categories: h.categories || [],
    source: 'modrinth-modpack',
  }));
}

async function installModrinthModpack(server, game, projectIdOrSlug, onProgress = () => {}) {
  const project = await fetchJson(
    `https://api.modrinth.com/v2/project/${encodeURIComponent(projectIdOrSlug)}`
  );
  const versions = await fetchJson(
    `https://api.modrinth.com/v2/project/${encodeURIComponent(project.id)}/version?loaders=${encodeURIComponent(
      JSON.stringify(['fabric'])
    )}`
  );
  const chosen = Array.isArray(versions) && versions.length ? versions[0] : null;
  if (!chosen || !chosen.files?.length) {
    throw new Error(`Aucune version Fabric trouvée pour le modpack "${project.title}".`);
  }

  const primary = chosen.files.find((f) => f.primary) || chosen.files[0];
  const tmpMrpack = path.join(getBaseDataDir(), 'tmp', `modpack-${Date.now()}.zip`);
  const extractDir = path.join(getBaseDataDir(), 'tmp', `modpack-extract-${Date.now()}`);
  fs.mkdirSync(path.dirname(tmpMrpack), { recursive: true });

  onProgress(`Téléchargement du modpack ${project.title}...`, 10);
  await downloadFile(primary.url, tmpMrpack);
  await extractZip(tmpMrpack, extractDir);
  try { fs.unlinkSync(tmpMrpack); } catch {}

  const indexPath = path.join(extractDir, 'modrinth.index.json');
  if (!fs.existsSync(indexPath)) {
    try { fs.rmSync(extractDir, { recursive: true, force: true }); } catch {}
    throw new Error('Fichier modrinth.index.json introuvable dans ce modpack.');
  }

  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const files = (index.files || []).filter((f) => {
    // Ignorer les mods strictement client-only (shaders, menus, etc.) qui font crasher les serveurs
    if (f.env && f.env.server === 'unsupported') return false;
    return Array.isArray(f.downloads) && f.downloads.length > 0 && f.path;
  });

  const modsDir = getTargetModsDir(server, game);
  let installedCount = 0;

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const relSafe = f.path.replace(/^[\\/]+/, '').replace(/\.\./g, '');
    const dest = path.join(server.installDir, relSafe);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    try {
      await downloadFile(f.downloads[0], dest);
      installedCount++;
    } catch {
      // ignorer un lien miroir mort sans casser tout le modpack
    }
    const pct = 20 + Math.round(((i + 1) / Math.max(1, files.length)) * 70);
    onProgress(`Installation des mods (${i + 1}/${files.length})...`, pct);
  }

  // Appliquer les dossiers overrides / server-overrides (configs du modpack)
  for (const ov of ['overrides', 'server-overrides']) {
    const ovPath = path.join(extractDir, ov);
    if (fs.existsSync(ovPath)) {
      fs.cpSync(ovPath, server.installDir, { recursive: true, force: true });
    }
  }
  try { fs.rmSync(extractDir, { recursive: true, force: true }); } catch {}

  const meta = readModsMeta(server).filter((m) => m.id !== `modpack-${project.id}`);
  meta.unshift({
    id: `modpack-${project.id}`,
    projectId: project.id,
    slug: project.slug,
    name: `Modpack : ${project.title}`,
    version: `${chosen.version_number} (${installedCount} mods)`,
    fileName: path.basename(modsDir),
    iconUrl: project.icon_url || null,
    source: 'modrinth-modpack',
    isFramework: true,
    enabled: true,
    installedAt: new Date().toISOString(),
  });
  writeModsMeta(server, meta);

  onProgress(`Modpack ${project.title} installé (${installedCount} mods) !`, 100);
  return { name: project.title, version: chosen.version_number, installedCount };
}

/**
 * 10. PACK MODS « PRÊT POUR MES POTES » (exporte un ZIP propre avec tous les mods actifs + notice simple)
 */
async function exportClientModPack(server, game, destZipPath) {
  const { profile, mods } = listInstalledMods(server, game);
  const activeMods = mods.filter((m) => m.enabled !== false);
  if (activeMods.length === 0) {
    throw new Error("Aucun mod actif à partager. Installe d'abord au moins un mod !");
  }

  const stagingDir = path.join(getBaseDataDir(), 'tmp', `client-mods-${server.id}-${Date.now()}`);
  const modsOutDir = path.join(stagingDir, 'mods');
  fs.mkdirSync(modsOutDir, { recursive: true });

  const modsDir = path.join(server.installDir, profile.folderName);
  let copiedFiles = 0;

  if (fs.existsSync(modsDir)) {
    for (const m of activeMods) {
      if (!m.currentDiskName || m.currentDiskName.endsWith('.disabled')) continue;
      const src = path.join(modsDir, m.currentDiskName);
      if (fs.existsSync(src)) {
        fs.cpSync(src, path.join(modsOutDir, m.currentDiskName), { recursive: true, force: true });
        copiedFiles++;
      }
    }
  }

  // Générer une notice ultra claire pour les potes
  const workshopLines = activeMods
    .filter((m) => m.workshopId)
    .map((m) => `- ${m.name} : https://steamcommunity.com/sharedfiles/filedetails/?id=${m.workshopId}`);

  const guide = [
    `======================================================`,
    `PACK DE MODS POUR LE SERVEUR : ${server.name}`,
    `Jeu : ${game.name} (${server.installedVersion || server.engine || 'Standard'})`,
    `Nombre de mods actifs : ${activeMods.length}`,
    `======================================================`,
    '',
    'COMMENT INSTALLER CES MODS CHEZ TOI (TRES SIMPLE) :',
    game.id === 'minecraft-java'
      ? [
          '1. Ouvre ton launcher Minecraft (Modrinth App, Prism ou Officiel avec Fabric).',
          '2. Ouvre le dossier "mods" de ton profil Minecraft.',
          '3. Copie tous les fichiers .jar du dossier "mods" de ce ZIP dedans.',
          '4. Lance le jeu et rejoins le serveur !',
        ].join('\n')
      : [
          '1. Extrais le contenu du dossier "mods" dans le dossier de ton jeu (ou BepInEx/plugins).',
          workshopLines.length
            ? '2. Pour les mods Steam Workshop, clique simplement sur "S’abonner" sur ces liens :\n' +
              workshopLines.join('\n')
            : '2. Lance le jeu et rejoins le serveur !',
        ].join('\n'),
    '',
    'LISTE DES MODS :',
    ...activeMods.map((m) => `- ${m.name} (${m.version || 'installé'})`),
  ].join('\r\n');

  fs.writeFileSync(path.join(stagingDir, 'LISEZ-MOI-POTES.txt'), guide, 'utf8');

  const outZip = destZipPath.toLowerCase().endsWith('.zip') ? destZipPath : `${destZipPath}.zip`;
  fs.mkdirSync(path.dirname(outZip), { recursive: true });

  await new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Compress-Archive -Path '${stagingDir.replace(/'/g, "''")}\\*' -DestinationPath '${outZip.replace(/'/g, "''")}' -Force`,
      ],
      { windowsHide: true, timeout: 180000 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(stderr || err.message));
        resolve();
      }
    );
  });

  try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch {}
  const stat = fs.statSync(outZip);
  return {
    path: outZip,
    sizeMb: +(stat.size / 1024 ** 2).toFixed(2),
    modCount: activeMods.length,
    copiedFiles,
  };
}

module.exports = {
  getModProfile,
  getModSitesForGame,
  listInstalledMods,
  searchModrinth,
  installModrinthProject,
  searchModrinthModpacks,
  installModrinthModpack,
  exportClientModPack,
  searchThunderstore,
  installThunderstorePackage,
  installSteamWorkshopMod,
  addLocalModFile,
  toggleMod,
  removeMod,
  getActiveWorkshopIds,
};
