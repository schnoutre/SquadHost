const fs = require('fs');
const path = require('path');
const { getBaseDataDir, fetchJson } = require('./runtimeManager');
const { GAMES_CATALOG } = require('../catalog/games');
const { enrichGameWithPresets } = require('../catalog/gamePresets');

const DYNAMIC_CACHE_FILE = 'catalog-dynamic.json';

// Jeux Nitrado non auto-hébergeables en local ou purement console / exclusifs partenaires
const EXCLUDED_NAME_PATTERNS = [
  /console|xbox|playstation|ps4|ps5|mobile|switch/i,
  /experimental|unstable|beta branch|legacy branch|public test/i,
  /farming simulator/i, // exige licence serveur dédiée payante séparée
  /hell let loose/i, // binaire serveur réservé aux partenaires officiels
  /battlefield|call of duty|dayz \(ps|dayz \(xbox/i,
  /teamspeak|mumble|ventrilo|sinusbot/i, // serveurs vocaux, pas jeux
];

function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\(pc\)|\(windows\)|\(steam\)|dedicated server|server/gi, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function guessCategory(name, tags = []) {
  const txt = `${name} ${tags.join(' ')}`.toLowerCase();
  if (/race|racing|rally|truck|car|drift|assetto|formula|motor/i.test(txt)) return 'Course';
  if (/craft|sandbox|voxel|build|block|terraria|minecraft|ylands/i.test(txt)) return 'Sandbox';
  if (/sim|engineer|factory|space|station|tycoon|farm|truck/i.test(txt)) return 'Simulation';
  if (/shoot|fps|arma|squad|strike|war|combat|doorstop|orchestra|scp|battle/i.test(txt)) {
    return 'FPS & Action';
  }
  return 'Survie';
}

function guessEmoji(category) {
  switch (category) {
    case 'Course':
      return '🏎️';
    case 'Sandbox':
      return '🧱';
    case 'Simulation':
      return '🛠️';
    case 'FPS & Action':
      return '🎯';
    default:
      return '🔥';
  }
}

function getDynamicCachePath() {
  return path.join(getBaseDataDir(), DYNAMIC_CACHE_FILE);
}

function loadDynamicGames() {
  try {
    const p = getDynamicCachePath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (Array.isArray(parsed?.games)) {
        return {
          syncedAt: parsed.syncedAt || null,
          games: parsed.games.map(enrichGameWithPresets),
        };
      }
    }
  } catch {}
  return { syncedAt: null, games: [] };
}

function saveDynamicGames(games) {
  const payload = {
    syncedAt: new Date().toISOString(),
    count: games.length,
    games,
  };
  fs.writeFileSync(getDynamicCachePath(), JSON.stringify(payload, null, 2), 'utf8');
  return payload;
}

/**
 * Retourne le catalogue fusionné : 91 jeux natifs + tous les nouveaux jeux synchronisés depuis Nitrado
 */
function getFullCatalog() {
  const { games: dynamicGames } = loadDynamicGames();
  const seenIds = new Set(GAMES_CATALOG.map((g) => g.id));
  const merged = [...GAMES_CATALOG];
  for (const dg of dynamicGames) {
    if (!seenIds.has(dg.id)) {
      seenIds.add(dg.id);
      merged.push(dg);
    }
  }
  return merged;
}

function findGameInFullCatalog(id) {
  return getFullCatalog().find((g) => g.id === id) || null;
}

/**
 * Synchronise automatiquement avec l'API publique live de Nitrado (`api.nitrado.net/gameserver/games`)
 * Détecte tout nouveau jeu PC auto-hébergeable (SteamCMD) et l'ajoute sans doublon !
 */
async function syncWithNitradoCatalog() {
  const data = await fetchJson('https://api.nitrado.net/gameserver/games');
  const rawGames = data?.data?.games?.games || [];

  const knownClientIds = new Set(GAMES_CATALOG.map((g) => g.steamClientAppId).filter(Boolean));
  const knownServerIds = new Set(GAMES_CATALOG.map((g) => g.steamServerAppId).filter(Boolean));
  const knownNormNames = new Set(GAMES_CATALOG.map((g) => normalizeKey(g.name)));

  const discovered = [];
  const seenNewSteamIds = new Set();
  const seenNewNames = new Set();

  for (const ng of rawGames) {
    if (!ng || !ng.name || !ng.steam_id) continue;
    const tags = Array.isArray(ng.tags) ? ng.tags : [];

    // Exclure exclusivités partenaires / console / branches expérimentales / non auto-hébergeables
    if (tags.includes('nitrado_exclusive')) continue;
    if (EXCLUDED_NAME_PATTERNS.some((rx) => rx.test(ng.name))) continue;

    const steamId = Number(ng.steam_id);
    if (!steamId || knownClientIds.has(steamId) || knownServerIds.has(steamId)) continue;
    if (seenNewSteamIds.has(steamId)) continue;

    const cleanName = ng.name.replace(/\s*\(PC\)\s*/gi, '').trim();
    const norm = normalizeKey(cleanName);
    if (!norm || knownNormNames.has(norm) || seenNewNames.has(norm)) continue;

    seenNewSteamIds.add(steamId);
    seenNewNames.add(norm);

    const category = guessCategory(cleanName, tags);
    const slug = `nitrado-${(ng.folder_short || norm).toLowerCase().replace(/[^a-z0-9-]/g, '')}`;
    const banner =
      ng.icons?.x256 ||
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamId}/header.jpg`;

    const entry = enrichGameWithPresets({
      id: slug,
      name: cleanName,
      shortDesc: `Ajouté automatiquement depuis le catalogue Nitrado ! Serveur dédié PC prêt pour 2 à 10 potes.`,
      category,
      provider: 'steamcmd',
      popular: false,
      beginnerFriendly: true,
      autoSynced: true,
      syncedSource: 'Nitrado',
      steamClientAppId: steamId,
      steamServerAppId: steamId,
      defaultPort: 7777,
      additionalPorts: [{ port: 27015, protocol: 'UDP' }],
      protocol: 'UDP',
      maxPlayersDefault: 8,
      maxPlayersLimit: 10,
      ramMinGb: 4,
      ramRecGb: 8,
      diskGb: 8,
      accent: '#6366f1',
      emoji: guessEmoji(category),
      bannerUrl: banner,
      tags: ['Nitrado', 'Synchro Auto', ...(tags.includes('crossplay') ? ['Crossplay'] : [])],
      executableCandidates: [],
      joinInstructions: `Dans ${cleanName} → Multijoueur → Serveurs / Connexion directe → colle l’adresse affichée ci-dessus !`,
      configType: 'generic',
    });

    discovered.push(entry);
  }

  discovered.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const saved = saveDynamicGames(discovered);

  return {
    ok: true,
    syncedAt: saved.syncedAt,
    nitradoTotal: rawGames.length,
    addedCount: discovered.length,
    totalCatalogCount: getFullCatalog().length,
    addedNames: discovered.map((g) => g.name),
    catalog: getFullCatalog(),
  };
}

module.exports = {
  loadDynamicGames,
  getFullCatalog,
  findGameInFullCatalog,
  syncWithNitradoCatalog,
};
