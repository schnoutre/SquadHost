const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { findGameInFullCatalog } = require('./catalogSync');
const getGameById = findGameInFullCatalog;
const {
  getBaseDataDir,
  getBackupsDir,
  downloadFile,
  extractZip,
} = require('./runtimeManager');
const modManager = require('./modManager');

/**
 * Dossiers de sauvegarde/monde connus à inclure en priorité lors d'un export
 * (évite de copier 25 Go de binaires SteamCMD quand on exporte juste la partie + mods !)
 */
const SAVE_PATTERNS_BY_GAME = {
  'minecraft-java': ['world', 'world_nether', 'world_the_end', 'plugins', 'mods', 'config', 'server.properties', 'ops.json', 'whitelist.json', 'banned-players.json'],
  'minecraft-bedrock': ['worlds', 'behavior_packs', 'resource_packs', 'server.properties', 'permissions.json', 'allowlist.json'],
  terraria: ['Worlds', 'serverconfig.txt'],
  valheim: ['BepInEx', 'worlds_local'],
  palworld: ['Pal/Saved/SaveGames', 'Pal/Saved/Config'],
  enshrouded: ['savegame', 'enshrouded_server.json'],
  'v-rising': ['save-data', 'BepInEx'],
  'core-keeper': ['BepInEx', 'worlds'],
  satisfactory: ['FactoryGame/Saved/SaveGames'],
  'project-zomboid': ['Mods', 'Zomboid'],
  '7-days-to-die': ['Mods', 'serverconfig.xml', 'Saves'],
  'ark-se': ['ShooterGame/Saved/SavedArks', 'ShooterGame/Saved/Config'],
  'ark-sa': ['ShooterGame/Saved/SavedArks', 'ShooterGame/Saved/Config'],
  rust: ['server/squadhost_rust'],
  'conan-exiles': ['ConanSandbox/Saved'],
  'dont-starve-together': ['mods', 'Cluster_1'],
  unturned: ['Servers'],
  eco: ['Storage', 'Configs', 'Mods'],
};

function compressFolderToZip(sourceDir, destZipPath) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(destZipPath), { recursive: true });
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Compress-Archive -Path '${sourceDir.replace(/'/g, "''")}\\*' -DestinationPath '${destZipPath.replace(/'/g, "''")}' -Force`,
      ],
      { windowsHide: true, timeout: 300000 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(stderr || err.message));
        resolve(destZipPath);
      }
    );
  });
}

class SharePackManager {
  constructor(serverManager, networkManager) {
    this.serverManager = serverManager;
    this.networkManager = networkManager;
    this.activeShares = new Map(); // serverId -> { server, port, token, zipPath, mode, url, localUrl, createdAt }
    this.friendServersPath = path.join(getBaseDataDir(), 'friend-servers.json');
    this.friendServers = this._loadFriendServers();
  }

  _loadFriendServers() {
    try {
      if (fs.existsSync(this.friendServersPath)) {
        const data = JSON.parse(fs.readFileSync(this.friendServersPath, 'utf8'));
        if (Array.isArray(data)) return data;
      }
    } catch {}
    return [];
  }

  _saveFriendServers() {
    fs.mkdirSync(path.dirname(this.friendServersPath), { recursive: true });
    fs.writeFileSync(this.friendServersPath, JSON.stringify(this.friendServers, null, 2), 'utf8');
  }

  /**
   * Carnet "Serveurs de mes potes" (sauvegarde la fiche + le pack éventuel d'un ami)
   */
  listFriendServers() {
    return this.friendServers.map((f) => ({
      ...f,
      game: getGameById(f.gameId),
      hasLocalPack: Boolean(f.packPath && fs.existsSync(f.packPath)),
    }));
  }

  saveFriendServer(entry) {
    const id = entry.id || `friend-${crypto.randomBytes(3).toString('hex')}`;
    const item = {
      id,
      name: (entry.name || 'Serveur de mon pote').trim().slice(0, 48),
      hostName: (entry.hostName || 'Mon pote').trim().slice(0, 32),
      gameId: entry.gameId || 'minecraft-java',
      address: (entry.address || '').trim(),
      password: (entry.password || '').trim(),
      shareUrl: (entry.shareUrl || '').trim(),
      packPath: entry.packPath || null,
      notes: (entry.notes || '').trim(),
      savedAt: new Date().toISOString(),
    };
    this.friendServers = [item, ...this.friendServers.filter((x) => x.id !== id)];
    this._saveFriendServers();
    return { ...item, game: getGameById(item.gameId), hasLocalPack: Boolean(item.packPath && fs.existsSync(item.packPath)) };
  }

  deleteFriendServer(id) {
    this.friendServers = this.friendServers.filter((x) => x.id !== id);
    this._saveFriendServers();
    return true;
  }

  /**
   * Exporte un serveur en fichier .squadpack.zip (prêt à envoyer à un ami ou à archiver)
   * mode = 'full' (monde + sauvegarde + mods + réglages) | 'recipe' (réglages + liste des mods ultra-léger < 1 Mo)
   */
  async exportServerPack(serverId, destPath, mode = 'full') {
    const srv = this.serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    if (!srv.allowClone) {
      throw new Error(
        'Le clonage est désactivé sur ce serveur. Active « Autoriser le clonage » dans les Réglages faciles.'
      );
    }
    const game = getGameById(srv.gameId);
    if (!game) throw new Error('Jeu introuvable.');

    const { mods } = modManager.listInstalledMods(srv, game);
    const stagingDir = path.join(getBaseDataDir(), 'tmp', `export-${serverId}-${Date.now()}`);
    const payloadDir = path.join(stagingDir, 'world_and_mods');
    fs.mkdirSync(payloadDir, { recursive: true });

    let includedItems = [];
    if (mode === 'full' && fs.existsSync(srv.installDir)) {
      const patterns = SAVE_PATTERNS_BY_GAME[game.id];
      if (patterns && patterns.length > 0) {
        for (const rel of patterns) {
          const src = path.join(srv.installDir, rel);
          if (fs.existsSync(src)) {
            const dst = path.join(payloadDir, rel);
            fs.mkdirSync(path.dirname(dst), { recursive: true });
            fs.cpSync(src, dst, { recursive: true, force: true });
            includedItems.push(rel);
          }
        }
      }

      // Toujours copier le dossier Mods/Plugins du profil s'il existe
      const profile = modManager.getModProfile(srv, game);
      const modsSrc = path.join(srv.installDir, profile.folderName);
      if (fs.existsSync(modsSrc) && !includedItems.includes(profile.folderName)) {
        const modsDst = path.join(payloadDir, profile.folderName);
        fs.mkdirSync(path.dirname(modsDst), { recursive: true });
        fs.cpSync(modsSrc, modsDst, { recursive: true, force: true });
        includedItems.push(profile.folderName);
      }

      // Copier les métadonnées mods
      const metaFile = path.join(srv.installDir, '.squadhost-mods.json');
      if (fs.existsSync(metaFile)) {
        fs.copyFileSync(metaFile, path.join(payloadDir, '.squadhost-mods.json'));
      }
    }

    const manifest = {
      format: 'squadhost-pack',
      formatVersion: 1,
      mode,
      exportedAt: new Date().toISOString(),
      server: {
        name: srv.name,
        gameId: srv.gameId,
        gameName: game.name,
        engine: srv.engine || 'default',
        installedVersion: srv.installedVersion || null,
        maxPlayers: srv.maxPlayers,
        password: srv.password || '',
        port: srv.port,
        ramGb: srv.ramGb,
        options: srv.options || {},
      },
      mods: mods.map((m) => ({
        id: m.id,
        name: m.name,
        slug: m.slug || null,
        projectId: m.projectId || null,
        workshopId: m.workshopId || null,
        version: m.version || null,
        fileName: m.fileName || null,
        source: m.source || 'local',
        enabled: m.enabled !== false,
      })),
      includesWorld: mode === 'full',
      includedItems,
    };

    fs.writeFileSync(
      path.join(stagingDir, 'squadhost-manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf8'
    );

    const outZip = destPath.toLowerCase().endsWith('.zip') ? destPath : `${destPath}.zip`;
    await compressFolderToZip(stagingDir, outZip);
    try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch {}

    const stat = fs.statSync(outZip);
    return {
      path: outZip,
      sizeMb: +(stat.size / 1024 ** 2).toFixed(2),
      manifest,
    };
  }

  /**
   * Lit les informations d'un fichier .squadpack.zip avant de le reproduire (aperçu pour l'utilisateur)
   */
  async inspectPackFile(zipPath) {
    if (!zipPath || !fs.existsSync(zipPath)) {
      throw new Error('Fichier pack introuvable.');
    }
    const tmpDir = path.join(getBaseDataDir(), 'tmp', `inspect-${Date.now()}`);
    await extractZip(zipPath, tmpDir);

    const manifestPath = path.join(tmpDir, 'squadhost-manifest.json');
    let manifest = null;
    if (fs.existsSync(manifestPath)) {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    }

    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}

    if (!manifest || manifest.format !== 'squadhost-pack') {
      throw new Error(
        "Ce fichier ZIP n'est pas un pack SquadHost valide. Demande à ton ami d'utiliser le bouton « Partager / Exporter » dans SquadHost !"
      );
    }

    const game = getGameById(manifest.server.gameId);
    const stat = fs.statSync(zipPath);
    return {
      zipPath,
      sizeMb: +(stat.size / 1024 ** 2).toFixed(2),
      manifest,
      game,
    };
  }

  /**
   * Reproduit un serveur complet à partir d'un fichier .squadpack.zip en 1 clic !
   * 1. Crée le serveur avec les mêmes réglages
   * 2. Restaure le monde + fichiers de config + mods inclus dans le pack
   * 3. Lance l'installation automatique du moteur du jeu (Minecraft/SteamCMD)
   * 4. En mode "recette", retélécharge automatiquement les mods Modrinth/Workshop !
   */
  async reproduceFromPack(zipPath, customName = null) {
    const inspected = await this.inspectPackFile(zipPath);
    const { manifest } = inspected;
    const srvCfg = manifest.server;
    const game = getGameById(srvCfg.gameId);
    if (!game) throw new Error(`Le jeu "${srvCfg.gameName}" n'est pas reconnu.`);

    // 1. Créer le serveur et lancer son installation
    const created = await this.serverManager.createServer({
      gameId: srvCfg.gameId,
      name: (customName || `${srvCfg.name} (Copie)`).trim(),
      maxPlayers: srvCfg.maxPlayers,
      password: srvCfg.password || '',
      port: srvCfg.port,
      ramGb: srvCfg.ramGb,
      engine: srvCfg.engine,
      options: srvCfg.options || {},
    });

    // 2. Extraire et restaurer les fichiers du monde + mods en tâche de fond juste après l'installation
    const realSrv = this.serverManager.getServerById(created.id);
    const tmpDir = path.join(getBaseDataDir(), 'tmp', `import-${created.id}-${Date.now()}`);
    await extractZip(zipPath, tmpDir);

    const payloadDir = path.join(tmpDir, 'world_and_mods');
    if (fs.existsSync(payloadDir)) {
      fs.cpSync(payloadDir, realSrv.installDir, { recursive: true, force: true });
    }
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}

    // 3. Si mode "recette" (sans fichiers mods embarqués), retélécharger auto les mods Modrinth / Workshop !
    if (manifest.mode === 'recipe' && Array.isArray(manifest.mods) && manifest.mods.length > 0) {
      this._reinstallRecipeMods(realSrv, game, manifest.mods).catch(() => {});
    }

    return created;
  }

  async _reinstallRecipeMods(srv, game, mods) {
    for (const m of mods) {
      if (!m.enabled) continue;
      try {
        if (m.source === 'modrinth' && (m.projectId || m.slug)) {
          await modManager.installModrinthProject(srv, game, m.projectId || m.slug);
        } else if (m.source === 'steam-workshop' && m.workshopId) {
          await modManager.installSteamWorkshopMod(srv, game, m.workshopId);
        }
      } catch {
        // continuer les autres mods
      }
    }
  }

  /**
   * Partage Direct en 1 clic : ouvre un mini lien temporaire pour qu'un pote puisse
   * télécharger & reproduire ta partie directement depuis SquadHost !
   */
  async startDirectShare(serverId, mode = 'full') {
    const srv = this.serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    if (!srv.allowClone) {
      throw new Error(
        'Le clonage est désactivé sur ce serveur. Active « Autoriser le clonage » dans les Réglages faciles.'
      );
    }
    this.stopDirectShare(serverId);

    const shareZip = path.join(getBackupsDir(), `share-${serverId}-${mode}.squadpack.zip`);
    const exported = await this.exportServerPack(serverId, shareZip, mode);
    const token = crypto.randomBytes(4).toString('hex');

    const httpServer = http.createServer((req, res) => {
      if (req.url === `/pack/${token}` && fs.existsSync(shareZip)) {
        const stat = fs.statSync(shareZip);
        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Length': stat.size,
          'Content-Disposition': `attachment; filename="serveur-${serverId}.squadpack.zip"`,
        });
        fs.createReadStream(shareZip).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Lien de partage SquadHost introuvable ou expire.');
      }
    });

    await new Promise((resolve, reject) => {
      httpServer.listen(0, '0.0.0.0', () => resolve());
      httpServer.on('error', reject);
    });

    const port = httpServer.address().port;
    const localIp = this.networkManager.getLocalIp();
    const localUrl = `http://${localIp}:${port}/pack/${token}`;

    // Essayer d'ouvrir temporairement le port en UPnP pour partage internet direct
    let publicUrl = null;
    try {
      const upnp = await this.networkManager.openUpnpPorts(
        [{ port, protocol: 'TCP' }],
        'SquadHost-Partage-Copie'
      );
      if (upnp.ok && upnp.publicIp) {
        publicUrl = `http://${upnp.publicIp}:${port}/pack/${token}`;
      }
    } catch {}

    const shareInfo = {
      serverId,
      mode,
      port,
      token,
      sizeMb: exported.sizeMb,
      zipPath: shareZip,
      localUrl,
      publicUrl,
      shareUrl: publicUrl || localUrl,
      createdAt: new Date().toISOString(),
    };
    this.activeShares.set(serverId, { ...shareInfo, httpServer });
    return shareInfo;
  }

  getShareStatus(serverId) {
    const active = this.activeShares.get(serverId);
    if (!active) return null;
    const { httpServer, ...pub } = active;
    return pub;
  }

  stopDirectShare(serverId) {
    const active = this.activeShares.get(serverId);
    if (active) {
      try { active.httpServer.close(); } catch {}
      this.activeShares.delete(serverId);
    }
    return true;
  }

  stopAllShares() {
    for (const id of Array.from(this.activeShares.keys())) {
      this.stopDirectShare(id);
    }
  }

  /**
   * Côté Ami : télécharge le .squadpack depuis le lien d'un ami et l'inspecte (prêt à reproduire en 1 clic !)
   */
  async downloadPackFromUrl(url, saveToLibrary = true) {
    const cleanUrl = String(url || '').trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      throw new Error("Lien invalide. Colle le lien complet (commençant par http:// ou https://).");
    }
    const destDir = path.join(getBackupsDir(), 'amis');
    fs.mkdirSync(destDir, { recursive: true });
    const destPath = path.join(destDir, `pack-ami-${Date.now()}.squadpack.zip`);
    await downloadFile(cleanUrl, destPath);
    const inspected = await this.inspectPackFile(destPath);
    if (!saveToLibrary) {
      return inspected;
    }
    return inspected;
  }
}

module.exports = {
  SharePackManager,
};
