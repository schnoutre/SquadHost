const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');
const { findGameInFullCatalog } = require('./catalogSync');
const { getActiveWorkshopIds } = require('./modManager');
const configTranslator = require('./configTranslator');

const getGameById = findGameInFullCatalog;
const {
  getBaseDataDir,
  getServersDir,
  getBackupsDir,
  ensureSteamCmd,
  ensureJava,
  downloadMinecraftJavaServer,
  downloadMinecraftBedrockServer,
  downloadTerrariaServer,
  extractZip,
  findFileRecursive,
} = require('./runtimeManager');
const discordNotifier = require('./discordNotifier');

class ServerManager extends EventEmitter {
  constructor(networkManager, getSettings = () => ({})) {
    super();
    this.networkManager = networkManager;
    this.getSettings = getSettings;
    this.registryPath = path.join(getBaseDataDir(), 'servers.json');
    this.servers = this._loadRegistry();
    this.processes = new Map(); // serverId -> ChildProcess
    this.autoBackupTimers = new Map(); // serverId -> Interval
    this.idleCheckTimers = new Map(); // serverId -> Interval
    this.runtimeState = new Map();
    this._initRuntimeStates();
  }

  _loadRegistry() {
    try {
      if (fs.existsSync(this.registryPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.registryPath, 'utf8'));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore corrupted file
    }
    return [];
  }

  _saveRegistry() {
    fs.mkdirSync(path.dirname(this.registryPath), { recursive: true });
    fs.writeFileSync(this.registryPath, JSON.stringify(this.servers, null, 2), 'utf8');
  }

  _initRuntimeStates() {
    for (const srv of this.servers) {
      this.runtimeState.set(srv.id, {
        status: srv.installed ? 'stopped' : 'not_installed',
        startedAt: null,
        lastActiveAt: null,
        pid: null,
        onlinePlayers: [],
        logs: [],
        installProgress: srv.installed ? 100 : 0,
        installStep: '',
        error: null,
      });
    }
  }

  _getState(serverId) {
    if (!this.runtimeState.has(serverId)) {
      this.runtimeState.set(serverId, {
        status: 'stopped',
        startedAt: null,
        lastActiveAt: null,
        pid: null,
        onlinePlayers: [],
        logs: [],
        installProgress: 0,
        installStep: '',
        error: null,
      });
    }
    return this.runtimeState.get(serverId);
  }

  _emitState(serverId) {
    const srv = this.getServerById(serverId);
    if (!srv) return;
    this.emit('server-update', this._serializeServer(srv));
  }

  _pushLog(serverId, text, level = 'info') {
    const st = this._getState(serverId);
    const entry = {
      ts: new Date().toLocaleTimeString('fr-FR', { hour12: false }),
      level,
      text,
    };
    st.logs.push(entry);
    if (st.logs.length > 250) {
      st.logs = st.logs.slice(-250);
    }
    this.emit('server-log', { serverId, entry });
  }

  _serializeServer(srv) {
    const st = this._getState(srv.id);
    const game = getGameById(srv.gameId);
    return {
      ...srv,
      game,
      runtime: {
        status: st.status,
        startedAt: st.startedAt,
        pid: st.pid,
        onlinePlayers: st.onlinePlayers || [],
        installProgress: st.installProgress,
        installStep: st.installStep,
        error: st.error,
        logCount: st.logs.length,
      },
    };
  }

  listServers() {
    return this.servers.map((s) => this._serializeServer(s));
  }

  getServerById(serverId) {
    return this.servers.find((s) => s.id === serverId) || null;
  }

  getServerLogs(serverId) {
    return this._getState(serverId).logs;
  }

  /**
   * Crée un nouveau serveur et lance son installation automatique
   */
  async createServer(payload) {
    const game = getGameById(payload.gameId);
    if (!game) throw new Error('Jeu introuvable dans le catalogue.');

    const id = `${game.id}-${crypto.randomBytes(3).toString('hex')}`;
    const installDir = path.join(getServersDir(), id);
    fs.mkdirSync(installDir, { recursive: true });

    const maxPlayers = Math.max(
      2,
      Math.min(game.maxPlayersLimit || 10, Number(payload.maxPlayers) || game.maxPlayersDefault || 8)
    );

    const server = {
      id,
      gameId: game.id,
      name: (payload.name || `Serveur ${game.name}`).trim().slice(0, 48),
      password: (payload.password || '').trim(),
      port: Number(payload.port) || game.defaultPort,
      maxPlayers,
      ramGb: Math.max(1, Math.min(32, Number(payload.ramGb) || game.ramRecGb || 4)),
      engine: payload.engine || (game.engines ? game.engines[0].id : 'default'),
      allowClone: Boolean(payload.allowClone),
      autoBackupMinutes: Number(payload.autoBackupMinutes ?? 60),
      backupOnStop: payload.backupOnStop !== false,
      idleStopMinutes: Number(payload.idleStopMinutes ?? 0),
      whitelistEnabled: Boolean(payload.whitelistEnabled),
      whitelistPlayers: Array.isArray(payload.whitelistPlayers) ? payload.whitelistPlayers : [],
      options: payload.options || {},
      steamLogin: payload.steamLogin || null,
      installDir,
      installed: false,
      installedVersion: null,
      executablePath: null,
      createdAt: new Date().toISOString(),
      lastPlayedAt: null,
      backups: [],
    };

    this.servers.unshift(server);
    this._saveRegistry();

    this.runtimeState.set(id, {
      status: 'installing',
      startedAt: null,
      pid: null,
      logs: [],
      installProgress: 2,
      installStep: 'Préparation du dossier serveur...',
      error: null,
    });
    this._emitState(id);

    // Lancer l'installation en tâche de fond pour ne pas bloquer l'UI
    this.installServer(id).catch(() => {});

    return this._serializeServer(server);
  }

  /**
   * Met à jour les paramètres simples d'un serveur existant
   */
  updateServerConfig(serverId, updates) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const st = this._getState(serverId);

    // Options modifiables à chaud (même serveur en ligne)
    const liveKeys = new Set(['allowClone', 'autoBackupMinutes', 'backupOnStop', 'idleStopMinutes', 'whitelistEnabled', 'whitelistPlayers']);
    const keys = Object.keys(updates || {});
    const onlyLiveKeys = keys.length > 0 && keys.every((k) => liveKeys.has(k));
    if (!onlyLiveKeys && (st.status === 'running' || st.status === 'starting')) {
      throw new Error("Arrête d'abord le serveur avant de modifier sa configuration.");
    }

    if (typeof updates.name === 'string' && updates.name.trim()) srv.name = updates.name.trim().slice(0, 48);
    if (typeof updates.password === 'string') srv.password = updates.password.trim();
    if (updates.port) srv.port = Number(updates.port);
    if (updates.maxPlayers) srv.maxPlayers = Math.max(2, Math.min(10, Number(updates.maxPlayers)));
    if (updates.ramGb) srv.ramGb = Math.max(1, Math.min(32, Number(updates.ramGb)));
    if (typeof updates.allowClone === 'boolean') srv.allowClone = updates.allowClone;
    if (updates.autoBackupMinutes !== undefined) srv.autoBackupMinutes = Number(updates.autoBackupMinutes) || 0;
    if (typeof updates.backupOnStop === 'boolean') srv.backupOnStop = updates.backupOnStop;
    if (updates.idleStopMinutes !== undefined) srv.idleStopMinutes = Number(updates.idleStopMinutes) || 0;
    if (typeof updates.whitelistEnabled === 'boolean') {
      srv.whitelistEnabled = updates.whitelistEnabled;
      if (this.processes.has(serverId) && srv.gameId === 'minecraft-java') {
        try { this.sendCommand(serverId, srv.whitelistEnabled ? 'whitelist on' : 'whitelist off'); } catch {}
      }
    }
    if (Array.isArray(updates.whitelistPlayers)) srv.whitelistPlayers = updates.whitelistPlayers;
    if (updates.options && typeof updates.options === 'object') {
      srv.options = { ...srv.options, ...updates.options };
    }

    if (!onlyLiveKeys) {
      this._writeGameConfig(srv);
    }
    if (this.processes.has(serverId)) {
      this._setupServerTimers(serverId);
    }
    this._saveRegistry();
    this._emitState(serverId);
    return this._serializeServer(srv);
  }

  /**
   * Installe ou met à jour les fichiers serveur automatiquement
   */
  async installServer(serverId) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    const st = this._getState(serverId);

    st.status = 'installing';
    st.error = null;
    st.installProgress = 5;
    st.installStep = `Installation de ${game.name}...`;
    this._pushLog(serverId, `Démarrage de l'installation automatique pour ${game.name}...`);
    this._emitState(serverId);

    const setStep = (step, pct) => {
      st.installStep = step;
      if (typeof pct === 'number') st.installProgress = pct;
      this._pushLog(serverId, step);
      this._emitState(serverId);
    };

    try {
      fs.mkdirSync(srv.installDir, { recursive: true });

      if (game.provider === 'minecraft-java') {
        await ensureJava((msg, pct) => setStep(msg, Math.round(pct * 0.35)));
        const res = await downloadMinecraftJavaServer(srv.installDir, srv.engine || 'paper', (msg, pct) =>
          setStep(msg, 35 + Math.round(pct * 0.6))
        );
        srv.installedVersion = `${res.engine.toUpperCase()} ${res.version}`;
        srv.executablePath = res.jarPath;
      } else if (game.provider === 'minecraft-bedrock') {
        const res = await downloadMinecraftBedrockServer(srv.installDir, (msg, pct) =>
          setStep(msg, Math.round(pct * 0.95))
        );
        srv.installedVersion = res.version;
        srv.executablePath = res.exePath;
      } else if (game.provider === 'terraria') {
        const res = await downloadTerrariaServer(srv.installDir, (msg, pct) =>
          setStep(msg, Math.round(pct * 0.95))
        );
        srv.installedVersion = res.version;
        srv.executablePath = res.exePath;
      } else if (game.provider === 'steamcmd') {
        const steamCmdExe = await ensureSteamCmd((msg, pct) => setStep(msg, Math.round(pct * 0.2)));
        setStep(`Téléchargement des fichiers serveur ${game.name} via SteamCMD...`, 25);
        await this._runSteamCmdInstall(serverId, steamCmdExe, game, srv, (pct, detail) => {
          st.installProgress = Math.max(st.installProgress, 25 + Math.round(pct * 0.7));
          st.installStep = detail || `Téléchargement ${game.name}... ${pct}%`;
          this._emitState(serverId);
        });
        srv.installedVersion = `Steam App ${game.steamServerAppId}`;
        srv.executablePath = this._findServerExecutable(srv.installDir, game);
      }

      setStep('Application de ta configuration simplifiée...', 97);
      this._writeGameConfig(srv);

      srv.installed = true;
      this._saveRegistry();

      st.status = 'stopped';
      st.installProgress = 100;
      st.installStep = 'Prêt à jouer !';
      this._pushLog(serverId, `Installation terminée ! Clique sur "Démarrer" pour ouvrir le serveur.`, 'success');
      this._emitState(serverId);
      return this._serializeServer(srv);
    } catch (err) {
      st.status = 'error';
      st.error = err.message;
      st.installStep = `Erreur : ${err.message}`;
      this._pushLog(serverId, `Erreur d'installation : ${err.message}`, 'error');
      this._emitState(serverId);
      throw err;
    }
  }

  async _runSteamCmdInstall(serverId, steamCmdExe, game, srv, onProgress) {
    const maxAttempts = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (attempt > 1) {
        const msg = `Synchronisation du catalogue Steam (tentative ${attempt}/${maxAttempts})...`;
        this._pushLog(serverId, msg, 'warn');
        onProgress(10, msg);
      }

      try {
        await this._runSteamCmdOnce(serverId, steamCmdExe, game, srv, onProgress, attempt > 1);
        return;
      } catch (err) {
        lastError = err;
        const retryable =
          err.code === 7 ||
          /missing configuration|failed to install app|timed out|no connection/i.test(err.message);
        if (!retryable || attempt >= maxAttempts) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    throw lastError || new Error("SteamCMD n'a pas réussi à télécharger le serveur.");
  }

  _runSteamCmdOnce(serverId, steamCmdExe, game, srv, onProgress, forceInfoRefresh = false) {
    return new Promise((resolve, reject) => {
      const loginArgs =
        game.requiresSteamLogin && srv.steamLogin?.username
          ? ['+login', srv.steamLogin.username, srv.steamLogin.password || '']
          : ['+login', 'anonymous'];

      const args = [
        '+force_install_dir',
        srv.installDir,
        ...loginArgs,
        '+app_info_update',
        '1',
        ...(forceInfoRefresh ? ['+app_info_print', String(game.steamServerAppId)] : []),
        '+app_update',
        String(game.steamServerAppId),
        'validate',
        '+quit',
      ];

      const proc = spawn(steamCmdExe, args, {
        cwd: path.dirname(steamCmdExe),
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let lastPct = 0;
      let lastSteamError = '';
      let installSucceeded = false;

      const handleOut = (buf) => {
        const text = buf.toString('utf8');
        for (const rawLine of text.split(/\r?\n/)) {
          const line = rawLine.trim();
          if (!line) continue;
          // Éviter de spammer la console avec le gros dump JSON de app_info_print
          if (!line.startsWith('"') && !line.startsWith('{') && !line.startsWith('}')) {
            this._pushLog(serverId, line);
          }

          if (/success! app '\d+' fully installed/i.test(line)) {
            installSucceeded = true;
          }
          if (/error!/i.test(line)) {
            lastSteamError = line;
          }

          const pctMatch = line.match(/progress:\s*(\d+(?:\.\d+)?)/i);
          if (pctMatch) {
            const p = Math.min(99, Math.round(parseFloat(pctMatch[1])));
            if (p !== lastPct) {
              lastPct = p;
              onProgress(p, `Téléchargement ${game.name}... ${p}%`);
            }
          }
          if (line.toLowerCase().includes('verifying installation')) {
            onProgress(95, 'Vérification des fichiers...');
          }
        }
      };

      proc.stdout.on('data', handleOut);
      proc.stderr.on('data', handleOut);

      proc.on('exit', (code) => {
        const exeFound = Boolean(this._findServerExecutable(srv.installDir, game));
        if (installSucceeded || (code === 0 && (exeFound || fs.readdirSync(srv.installDir).length > 1))) {
          onProgress(100, 'Fichiers téléchargés !');
          resolve();
        } else {
          const detail = lastSteamError ? ` (${lastSteamError})` : '';
          const err = new Error(
            game.requiresSteamLogin
              ? `SteamCMD a échoué (code ${code})${detail}. Ce jeu nécessite un compte Steam qui possède le jeu.`
              : `SteamCMD a échoué (code ${code})${detail}. Vérifie ta connexion internet et ton espace disque.`
          );
          err.code = code;
          reject(err);
        }
      });

      proc.on('error', reject);
    });
  }

  _findServerExecutable(installDir, game) {
    const candidates = game.executableCandidates || [];
    for (const rel of candidates) {
      const full = path.join(installDir, rel);
      if (fs.existsSync(full)) return full;
    }
    for (const rel of candidates) {
      const found = findFileRecursive(installDir, path.basename(rel), 4);
      if (found) return found;
    }

    // Détection automatique intelligente pour tout nouveau jeu auto-synchronisé !
    const skipRx = /crash|reporter|prereq|redist|uninstall|unitycrash|cefprocess|steamerror|bsa|updater|launcher/i;
    const foundExes = [];
    const scan = (dir, depth = 0) => {
      if (depth > 4 || !fs.existsSync(dir)) return;
      let entries = [];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (!/^(steamapps|logs|saves|world|worlds|mods)$/i.test(e.name)) scan(full, depth + 1);
        } else if (/\.exe$/i.test(e.name) && !skipRx.test(e.name)) {
          let score = 10 - depth;
          if (/dedicated|server/i.test(e.name)) score += 50;
          if (/win64|x64|64/i.test(e.name) || /win64|x64/i.test(full)) score += 15;
          if (/shipping/i.test(e.name)) score += 10;
          foundExes.push({ full, score });
        }
      }
    };
    scan(installDir, 0);
    foundExes.sort((a, b) => b.score - a.score);
    return foundExes[0]?.full || null;
  }

  /**
   * Génère automatiquement les fichiers de config selon le jeu (zéro prise de tête)
   */
  _writeGameConfig(srv) {
    const game = getGameById(srv.gameId);
    if (!game) return;
    const dir = srv.installDir;
    const opts = srv.options || {};

    if (game.configType === 'minecraft-java') {
      fs.writeFileSync(path.join(dir, 'eula.txt'), 'eula=true\n', 'utf8');
      const props = [
        `motd=${srv.name} — Heberge avec SquadHost`,
        `server-port=${srv.port}`,
        `max-players=${srv.maxPlayers}`,
        `gamemode=${opts.gamemode || 'survival'}`,
        `difficulty=${opts.difficulty || 'normal'}`,
        `level-type=${opts.levelType || 'minecraft:normal'}`,
        `pvp=${opts.pvp === false ? 'false' : 'true'}`,
        `spawn-monsters=${opts.spawnMonsters === false ? 'false' : 'true'}`,
        `spawn-animals=${opts.spawnAnimals === false ? 'false' : 'true'}`,
        `spawn-npcs=${opts.spawnNpcs === false ? 'false' : 'true'}`,
        `allow-nether=${opts.allowNether === false ? 'false' : 'true'}`,
        `allow-flight=${opts.allowFlight === false ? 'false' : 'true'}`,
        `hardcore=${opts.hardcore ? 'true' : 'false'}`,
        `online-mode=${opts.cracked ? 'false' : 'true'}`,
        `level-seed=${opts.seed || ''}`,
        `enable-command-block=true`,
        `view-distance=${opts.viewDistance || '10'}`,
        `simulation-distance=8`,
        `spawn-protection=${opts.spawnProtection ?? '0'}`,
        `white-list=${srv.whitelistEnabled ? 'true' : 'false'}`,
        `enforce-whitelist=${srv.whitelistEnabled ? 'true' : 'false'}`,
      ].join('\n');
      fs.writeFileSync(path.join(dir, 'server.properties'), props + '\n', 'utf8');
      return;
    }

    if (game.configType === 'minecraft-bedrock') {
      const props = [
        `server-name=${srv.name}`,
        `gamemode=${opts.gamemode || 'survival'}`,
        `difficulty=${opts.difficulty || 'normal'}`,
        `allow-cheats=${opts.allowCheats ? 'true' : 'false'}`,
        `max-players=${srv.maxPlayers}`,
        `online-mode=true`,
        `server-port=${srv.port}`,
        `server-portv6=${srv.port + 1}`,
        `level-name=MondePotes`,
      ].join('\n');
      fs.writeFileSync(path.join(dir, 'server.properties'), props + '\n', 'utf8');
      return;
    }

    if (game.configType === 'terraria') {
      const worldsDir = path.join(dir, 'Worlds');
      fs.mkdirSync(worldsDir, { recursive: true });
      const worldPath = path.join(worldsDir, 'MondePotes.wld');
      const cfg = [
        `world=${worldPath}`,
        `autocreate=${opts.worldSize || '2'}`,
        `worldname=${srv.name}`,
        `difficulty=${opts.difficulty || '0'}`,
        `maxplayers=${srv.maxPlayers}`,
        `port=${srv.port}`,
        `password=${srv.password || ''}`,
        `motd=Bienvenue sur ${srv.name} !`,
        `upnp=1`,
        `secure=1`,
      ].join('\r\n');
      fs.writeFileSync(path.join(dir, 'serverconfig.txt'), cfg + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'enshrouded') {
      const cfg = {
        name: srv.name,
        password: srv.password || '',
        saveDirectory: './savegame',
        logDirectory: './logs',
        ip: '0.0.0.0',
        gamePort: srv.port,
        queryPort: srv.port + 1,
        slotCount: srv.maxPlayers,
      };
      fs.writeFileSync(
        path.join(dir, 'enshrouded_server.json'),
        JSON.stringify(cfg, null, 2),
        'utf8'
      );
      return;
    }

    if (game.configType === 'eco') {
      const cfgDir = path.join(dir, 'Configs');
      fs.mkdirSync(cfgDir, { recursive: true });

      const readJsonNoBom = (filePath) => {
        if (!fs.existsSync(filePath)) return null;
        try {
          const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
          return JSON.parse(raw);
        } catch {
          return null;
        }
      };

      const deepMerge = (base, override) => {
        if (!override || typeof override !== 'object' || Array.isArray(override)) {
          return override !== undefined ? override : base;
        }
        const out = base && typeof base === 'object' && !Array.isArray(base) ? { ...base } : {};
        for (const [k, v] of Object.entries(override)) {
          if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
            out[k] = deepMerge(out[k], v);
          } else if (v !== undefined) {
            out[k] = v;
          }
        }
        return out;
      };

      // Charge toujours le .eco.template complet (sans BOM) comme socle puis fusionne le .eco existant
      const readEcoJson = (baseName) => {
        const tpl = readJsonNoBom(path.join(cfgDir, `${baseName}.eco.template`)) || {};
        const live = readJsonNoBom(path.join(cfgDir, `${baseName}.eco`)) || {};
        return deepMerge(tpl, live);
      };

      // 1. Network.eco
      const net = readEcoJson('Network');
      net.Name = srv.name;
      net.Password = srv.password || '';
      net.GameServerPort = srv.port;
      net.WebServerPort = srv.port + 1;
      net.DefaultSlots = srv.maxPlayers;
      net.PublicServer = false;
      net.UPnPEnabled = true;
      fs.writeFileSync(path.join(cfgDir, 'Network.eco'), JSON.stringify(net, null, 2), 'utf8');

      // 2. Difficulty.eco (récolte/pousse, craft, XP, piles, poids, météorite, fatigue, animaux)
      const diff = readEcoJson('Difficulty');
      diff.GameSettings = diff.GameSettings || {};
      diff.GameSettings.DesiredNumberOfPlayers = srv.maxPlayers;
      diff.GameSettings.CollaborationLevel = opts.collaboration || 'LowCollaboration';
      diff.GameSettings.GameSpeed = opts.gameSpeed || 'Normal';
      diff.GameSettings.HasMeteor = opts.hasMeteor !== false;
      diff.GameSettings.ExhaustionEnabled = Boolean(opts.exhaustion);
      const animalMap = { NoAttack: 'None', Aggressive: 'AttackNormally' };
      const validAnimals = new Set(['None', 'DefensiveOnly', 'AttackNormally']);
      const rawAnimal = animalMap[opts.animals] || opts.animals || 'AttackNormally';
      diff.GameSettings.AnimalBehavior = validAnimals.has(rawAnimal) ? rawAnimal : 'AttackNormally';
      diff.GameSettings.AdvancedGameSettings = diff.GameSettings.AdvancedGameSettings || {};
      const adv = diff.GameSettings.AdvancedGameSettings;
      adv.MeteorImpactInDays = Number(opts.meteorDays ?? 30);
      adv.GrowthRateMultiplier = Number(opts.growthRate ?? 1.0);
      adv.CraftResourceMultiplier = Number(opts.craftResource ?? 1.0);
      adv.CraftTimeMultiplier = Number(opts.craftTime ?? 1.0);
      adv.SkillCostMultiplier = Number(opts.skillCost ?? 1.0);
      adv.StackSizeMultiplier = Number(opts.stackSize ?? 1.0);
      adv.WeightMultiplier = Number(opts.weightMult ?? 1.0);
      fs.writeFileSync(path.join(cfgDir, 'Difficulty.eco'), JSON.stringify(diff, null, 2), 'utf8');

      // 3. WorldGenerator.eco (taille du monde — conserve intégralement HeightmapModule & biomes du template)
      const wg = readEcoJson('WorldGenerator');
      const sizePreset = opts.mapSize || 'Small';
      const dimsByPreset = {
        VerySmall: 48,
        Small: 72,
        Medium: 100,
        Large: 140,
      };
      const dim = dimsByPreset[sizePreset] || 72;
      wg.MapSizePreset = sizePreset;
      wg.Dimensions = { ...(wg.Dimensions || {}), WorldWidth: dim, WorldLength: dim };
      fs.writeFileSync(path.join(cfgDir, 'WorldGenerator.eco'), JSON.stringify(wg, null, 2), 'utf8');
      return;
    }

    if (game.configType === 'palworld') {
      const cfgDir = path.join(dir, 'Pal', 'Saved', 'Config', 'WindowsServer');
      fs.mkdirSync(cfgDir, { recursive: true });
      const expRate = Number(opts.expRate || 1).toFixed(6);
      const harvestRate = Number(opts.harvestRate || 1).toFixed(6);
      const captureRate = Number(opts.captureRate || 1).toFixed(6);
      const workSpeed = Number(opts.workSpeed || 1).toFixed(6);
      const eggHours = Number(opts.eggHatchHours ?? 2).toFixed(6);
      const baseWorkers = Number(opts.baseWorkers || 15);
      const staminaRate = Number(opts.staminaRate || 1).toFixed(6);
      const raids = opts.raids === false ? 'False' : 'True';
      const pvp = opts.pvp ? 'True' : 'False';
      const deathPenalty = opts.deathPenalty || 'Item';
      const ini = `[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(Difficulty=None,ExpRate=${expRate},CollectionDropRate=${harvestRate},PalCaptureRate=${captureRate},WorkSpeedRate=${workSpeed},PalEggDefaultHatchingTime=${eggHours},BaseCampWorkerMaxNum=${baseWorkers},PlayerStaminaDecreaceRate=${staminaRate},PlayerStomachDecreaceRate=${staminaRate},bEnableInvaderEnemy=${raids},bEnablePlayerToPlayerDamage=${pvp},DeathPenalty=${deathPenalty},ServerPlayerMaxNum=${srv.maxPlayers},ServerName="${srv.name}",ServerDescription="Serveur SquadHost entre potes",ServerPassword="${srv.password || ''}",PublicPort=${srv.port},RCONEnabled=False)\n`;
      fs.writeFileSync(path.join(cfgDir, 'PalWorldSettings.ini'), ini, 'utf8');
      return;
    }

    if (game.configType === 'vrising') {
      const cfgDir = path.join(dir, 'save-data', 'Settings');
      fs.mkdirSync(cfgDir, { recursive: true });
      const settings = {
        Name: srv.name,
        Description: 'Serveur privé entre potes (SquadHost)',
        Port: srv.port,
        QueryPort: srv.port + 1,
        MaxConnectedUsers: srv.maxPlayers,
        MaxConnectedAdmins: 4,
        Password: srv.password || '',
        SaveName: 'MondePotes',
        GameSettingsPreset: opts.mode || 'StandardPvE',
        ListOnMasterServer: false,
      };
      fs.writeFileSync(
        path.join(cfgDir, 'ServerHostSettings.json'),
        JSON.stringify(settings, null, 2),
        'utf8'
      );
      const gameSettings = {
        GameModeType: opts.mode === 'StandardPvP' ? 'PvP' : 'PvE',
        TeleportBoundItems: opts.teleportBound === false,
        InventoryStacksModifier: Number(opts.stackMult || 1),
        DropTableModifier_General: Number(opts.lootMult || 1),
        MaterialYieldModifier_Global: Number(opts.lootMult || 1),
      };
      fs.writeFileSync(
        path.join(cfgDir, 'ServerGameSettings.json'),
        JSON.stringify(gameSettings, null, 2),
        'utf8'
      );
      return;
    }

    if (game.configType === 'ark-se' || game.configType === 'ark-sa') {
      const cfgDir = path.join(dir, 'ShooterGame', 'Saved', 'Config', 'WindowsServer');
      fs.mkdirSync(cfgDir, { recursive: true });
      const gus = [
        '[ServerSettings]',
        `ServerPassword=${srv.password || ''}`,
        `HarvestAmountMultiplier=${opts.harvestMult || 2}`,
        `TamingSpeedMultiplier=${opts.tamingMult || 3}`,
        `XPMultiplier=${opts.xpMult || 2}`,
        `DifficultyOffset=1.0`,
        `OverrideOfficialDifficulty=${opts.difficultyOffset || 5.0}`,
        `NightTimeSpeedScale=${opts.nightSpeed || 2.0}`,
        `ServerPVE=${opts.pve === false ? 'False' : 'True'}`,
        `AllowFlyerCarryPvE=${opts.flyerCarry === false ? 'False' : 'True'}`,
        `ShowMapPlayerLocation=${opts.showMapLocation === false ? 'False' : 'True'}`,
        `AllowThirdPersonPlayer=${opts.thirdPerson === false ? 'False' : 'True'}`,
        `ServerCrosshair=${opts.crosshair === false ? 'False' : 'True'}`,
        `DisableStructureDecayPvE=${opts.noDecay === false ? 'False' : 'True'}`,
        '',
        '[SessionSettings]',
        `SessionName=${srv.name}`,
      ].join('\r\n');
      fs.writeFileSync(path.join(cfgDir, 'GameUserSettings.ini'), gus + '\r\n', 'utf8');

      const gameIni = [
        '[/script/shootergame.shootergamemode]',
        `EggHatchSpeedMultiplier=${opts.eggHatchMult || 5}`,
        `BabyMatureSpeedMultiplier=${opts.babyMatureMult || 5}`,
        `MatingIntervalMultiplier=${opts.matingInterval || 0.5}`,
      ].join('\r\n');
      fs.writeFileSync(path.join(cfgDir, 'Game.ini'), gameIni + '\r\n', 'utf8');
      return;
    }

    if (game.configType === '7dtd') {
      const xmlPath = path.join(dir, 'serverconfig.xml');
      if (fs.existsSync(xmlPath)) {
        let xml = fs.readFileSync(xmlPath, 'utf8');
        const setProp = (propName, val) => {
          const rx = new RegExp(`(<property\\s+name="${propName}"\\s+value=")[^"]*("\\s*/>)`, 'i');
          if (rx.test(xml)) xml = xml.replace(rx, `$1${val}$2`);
        };
        setProp('ServerName', srv.name);
        setProp('ServerPassword', srv.password || '');
        setProp('ServerPort', srv.port);
        setProp('ServerMaxPlayerCount', srv.maxPlayers);
        if (opts.world) setProp('GameWorld', opts.world);
        setProp('GameDifficulty', opts.difficulty ?? '2');
        setProp('XPMultiplier', opts.xpMult ?? '100');
        setProp('LootAbundance', opts.lootAbundance ?? '100');
        setProp('BloodMoonFrequency', opts.bloodMoonFreq ?? '7');
        if (opts.dayLength) setProp('DayNightLength', opts.dayLength);
        if (opts.dropOnDeath !== undefined) setProp('DropOnDeath', opts.dropOnDeath);
        if (opts.airDropFreq !== undefined) setProp('AirDropFrequency', opts.airDropFreq);
        fs.writeFileSync(xmlPath, xml, 'utf8');
      }
      return;
    }

    if (game.configType === 'source') {
      const modFolder =
        game.id === 'garrys-mod'
          ? 'garrysmod'
          : game.id === 'l4d2'
          ? 'left4dead2'
          : 'tf';
      const cfgDir = path.join(dir, modFolder, 'cfg');
      fs.mkdirSync(cfgDir, { recursive: true });
      const cfg = [
        `hostname "${srv.name}"`,
        srv.password ? `sv_password "${srv.password}"` : 'sv_password ""',
        'sv_lan 0',
      ].join('\n');
      fs.writeFileSync(path.join(cfgDir, 'server.cfg'), cfg + '\n', 'utf8');
      return;
    }

    // Auto-configuration intelligente générique pour TOUS les autres jeux (y compris les nouveaux jeux auto-synchronisés !)
    this._autoPatchGenericConfig(srv);
  }

  _autoPatchGenericConfig(srv) {
    if (!srv?.installDir || !fs.existsSync(srv.installDir)) return;
    const files = this.listConfigFiles(srv.id, true);
    if (!files.length) return;

    const nameKeys = /^(servername|hostname|sessionname|server_name|name|worldname)$/i;
    const passKeys = /^(serverpassword|password|server_password|sv_password)$/i;
    const maxKeys = /^(maxplayers|max_players|slotcount|maxconnectedusers|serverplayermaxnum|defaultslots)$/i;
    const portKeys = /^(port|serverport|gameport|gameserverport|server_port)$/i;

    for (const f of files.slice(0, 8)) {
      try {
        const read = this.readConfigFile(srv.id, f.relPath);
        if (!read.fields?.length) continue;
        const updates = {};
        for (const field of read.fields) {
          if (nameKeys.test(field.key) && field.type === 'string') updates[field.path] = srv.name;
          else if (passKeys.test(field.key) && field.type === 'string') updates[field.path] = srv.password || '';
          else if (maxKeys.test(field.key) && field.type === 'number') updates[field.path] = srv.maxPlayers;
          else if (portKeys.test(field.key) && field.type === 'number') updates[field.path] = srv.port;
        }
        if (Object.keys(updates).length > 0) {
          const next = configTranslator.applyVisualEditsToContent(f.relPath, read.content, updates);
          this.saveConfigFile(srv.id, f.relPath, next);
        }
      } catch {
        // ignorer un fichier non modifiable
      }
    }
  }

  /**
   * Construit la commande et les arguments exacts de lancement pour chaque jeu
   */
  async _buildLaunchSpec(srv, game) {
    const opts = srv.options || {};
    const dir = srv.installDir;

    if (game.provider === 'minecraft-java') {
      const javaExe = await ensureJava();
      return {
        command: javaExe,
        args: [`-Xms${Math.min(2, srv.ramGb)}G`, `-Xmx${srv.ramGb}G`, '-jar', 'server.jar', 'nogui'],
        cwd: dir,
      };
    }

    if (game.provider === 'minecraft-bedrock') {
      return {
        command: path.join(dir, 'bedrock_server.exe'),
        args: [],
        cwd: dir,
      };
    }

    if (game.provider === 'terraria') {
      const exe = srv.executablePath && fs.existsSync(srv.executablePath)
        ? srv.executablePath
        : findFileRecursive(dir, 'TerrariaServer.exe', 4);
      if (!exe) throw new Error('TerrariaServer.exe introuvable. Clique sur "Réparer / Mettre à jour".');
      return {
        command: exe,
        args: ['-config', path.join(dir, 'serverconfig.txt')],
        cwd: path.dirname(exe),
      };
    }

    // Serveurs SteamCMD
    const exe =
      (srv.executablePath && fs.existsSync(srv.executablePath) && srv.executablePath) ||
      this._findServerExecutable(dir, game);
    if (!exe) {
      throw new Error(
        `Exécutable serveur introuvable pour ${game.name}. Clique sur "Mettre à jour" pour vérifier les fichiers.`
      );
    }

    const cwd = path.dirname(exe);
    let args = [];

    switch (game.configType) {
      case 'valheim': {
        const pwd = srv.password && srv.password.length >= 5 ? srv.password : 'potes123';
        args = [
          '-nographics',
          '-batchmode',
          '-name',
          srv.name,
          '-port',
          String(srv.port),
          '-world',
          'MondePotes',
          '-password',
          pwd,
          '-public',
          opts.public ? '1' : '0',
        ];
        if (opts.crossplay !== false) args.push('-crossplay');
        if (opts.resources && opts.resources !== '1') args.push('-modifier', 'resources', String(opts.resources));
        if (opts.combat && opts.combat !== 'normal') args.push('-modifier', 'combat', String(opts.combat));
        if (opts.deathPenalty && opts.deathPenalty !== 'normal') args.push('-modifier', 'deathpenalty', String(opts.deathPenalty));
        if (opts.portals && opts.portals !== 'normal') args.push('-modifier', 'portals', String(opts.portals));
        if (opts.raids && opts.raids !== 'normal') args.push('-modifier', 'raids', String(opts.raids));
        if (opts.hammerMode) args.push('-setkey', 'nobuildcost');
        break;
      }
      case 'eco': {
        const token = String(opts.ecoUserToken || '').trim();
        args = token ? ['-nogui', `-userToken=${token}`] : ['-nogui', '-offline'];
        break;
      }
      case 'palworld':
        args = [`-port=${srv.port}`, `-players=${srv.maxPlayers}`, '-useperfthreads', '-NoAsyncLoadingThread', '-UseMultithreadForDS'];
        break;
      case 'core-keeper':
        args = ['-batchmode', '-logfile', 'CoreKeeperServerLog.txt', '-world', '0', '-worldname', srv.name, '-port', String(srv.port)];
        break;
      case 'vrising':
        args = ['-persistentDataPath', path.join(dir, 'save-data'), '-serverName', srv.name, '-saveName', 'MondePotes'];
        break;
      case 'satisfactory':
        args = [`-Port=${srv.port}`, '-log', '-unattended'];
        break;
      case 'rust':
        args = [
          '-batchmode',
          '+server.port',
          String(srv.port),
          '+server.maxplayers',
          String(srv.maxPlayers),
          '+server.hostname',
          srv.name,
          '+server.level',
          String(opts.level || 'Procedural Map'),
          '+server.worldsize',
          String(opts.worldSize || '2500'),
          ...(opts.seed ? ['+server.seed', String(opts.seed)] : []),
          '+server.pve',
          opts.pve ? 'true' : 'false',
          '+decay.scale',
          String(opts.decayScale ?? '0.5'),
          '+server.radiation',
          opts.radiation === false ? 'false' : 'true',
          '+server.identity',
          'squadhost_rust',
        ];
        break;
      case 'ark-se': {
        const activeMods = getActiveWorkshopIds(srv);
        args = [
          `${opts.map || 'TheIsland'}?listen?SessionName=${srv.name}?Port=${srv.port}?QueryPort=27015?MaxPlayers=${srv.maxPlayers}${srv.password ? `?ServerPassword=${srv.password}` : ''}${activeMods.length ? `?GameModIds=${activeMods.join(',')}` : ''}`,
          '-server',
          '-log',
        ];
        break;
      }
      case 'ark-sa': {
        const activeMods = getActiveWorkshopIds(srv);
        args = [
          `${opts.map || 'TheIsland_WP'}?listen?SessionName=${srv.name}?Port=${srv.port}?MaxPlayers=${srv.maxPlayers}${srv.password ? `?ServerPassword=${srv.password}` : ''}`,
          '-WinLiveMaxPlayers=' + srv.maxPlayers,
          ...(opts.crossplay !== false ? ['-ServerPlatform=ALL'] : ['-ServerPlatform=PC']),
          ...(opts.battleye ? [] : ['-NoBattlEye']),
          ...(activeMods.length ? [`-mods=${activeMods.join(',')}`] : []),
        ];
        break;
      }
      case 'source': {
        const gameMod =
          game.id === 'garrys-mod'
            ? 'garrysmod'
            : game.id === 'l4d2'
            ? 'left4dead2'
            : 'tf';
        args = [
          '-console',
          '-game',
          gameMod,
          '-port',
          String(srv.port),
          '+maxplayers',
          String(srv.maxPlayers),
          '+map',
          opts.map || (game.id === 'garrys-mod' ? 'gm_flatgrass' : game.id === 'l4d2' ? 'c1m1_hotel' : 'ctf_2fort'),
        ];
        if (game.id === 'garrys-mod' && opts.gamemode) {
          args.push('+gamemode', opts.gamemode);
        }
        break;
      }
      case 'sbox': {
        const gamePkg =
          opts.gamePackage === 'custom' && opts.customGame
            ? opts.customGame.trim()
            : opts.gamePackage && opts.gamePackage !== 'custom'
            ? opts.gamePackage
            : 'facepunch.sandbox';
        const mapPkg =
          opts.mapPackage === 'custom' && opts.customMap
            ? opts.customMap.trim()
            : opts.mapPackage && opts.mapPackage !== 'custom'
            ? opts.mapPackage
            : 'facepunch.flatgrass';
        args = [
          '+game',
          gamePkg,
          mapPkg,
          '+hostname',
          srv.name,
          '+port',
          String(srv.port),
          '+net_query_port',
          String(srv.port + 1),
          '+maxplayers',
          String(srv.maxPlayers),
        ];
        break;
      }
      case 'cs2':
        args = [
          '-dedicated',
          '-port',
          String(srv.port),
          '+map',
          opts.map || 'de_dust2',
          '+maxplayers',
          String(srv.maxPlayers),
          '+hostname',
          srv.name,
          ...(srv.password ? ['+sv_password', srv.password] : []),
        ];
        break;
      case 'unturned':
        args = ['-nographics', '-batchmode', `+InternetServer/${srv.id}`];
        break;
      case '7dtd':
        args = ['-logfile', 'output_log.txt', '-quit', '-batchmode', '-nographics', '-dedicated', '-configfile=serverconfig.xml'];
        break;
      default:
        args = [`-port`, String(srv.port)];
        break;
    }

    return { command: exe, args, cwd };
  }

  /**
   * Démarre un serveur en 1 clic
   */
  async startServer(serverId) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    const st = this._getState(serverId);

    if (this.processes.has(serverId)) {
      return this._serializeServer(srv);
    }

    if (!srv.installed) {
      throw new Error("Le serveur n'est pas encore installé.");
    }

    this._writeGameConfig(srv);
    st.status = 'starting';
    st.error = null;
    st.startedAt = new Date().toISOString();
    st.lastActiveAt = Date.now();
    st.onlinePlayers = [];
    this._pushLog(serverId, `Démarrage de "${srv.name}" (${game.name}) sur le port ${srv.port}...`);
    this._emitState(serverId);

    try {
      const spec = await this._buildLaunchSpec(srv, game);
      const isBatch = spec.command.toLowerCase().endsWith('.bat');

      const proc = isBatch
        ? spawn('cmd.exe', ['/c', spec.command, ...spec.args], {
            cwd: spec.cwd,
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'pipe'],
          })
        : spawn(spec.command, spec.args, {
            cwd: spec.cwd,
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'pipe'],
          });

      this.processes.set(serverId, proc);
      st.pid = proc.pid;
      srv.lastPlayedAt = new Date().toISOString();
      this._saveRegistry();
      this._emitState(serverId);

      const markServerOnline = () => {
        if (!this.processes.has(serverId) || st.status !== 'starting') return;
        st.status = 'running';
        st.lastActiveAt = Date.now();
        this._pushLog(serverId, `Serveur en ligne ! Tes potes peuvent rejoindre.`, 'success');
        this._setupServerTimers(serverId);
        this._emitState(serverId);
        this._notifyDiscordStart(srv, game);
      };

      // Si le jeu ne log pas un message "Done", on le passe "running" après 5 secondes s'il tourne toujours
      const fallbackOnlineTimer = setTimeout(markServerOnline, 5000);
      let lastErrorLine = '';

      const handleOutput = (buf, isErr = false) => {
        const text = buf.toString('utf8');
        for (const rawLine of text.split(/\r?\n/)) {
          const line = rawLine.trim();
          if (!line) continue;
          this._pushLog(serverId, line, isErr ? 'warn' : 'info');
          this._parsePlayerActivity(serverId, line);

          const low = line.toLowerCase();
          if (
            isErr ||
            low.includes('exception') ||
            low.includes('failed to start') ||
            low.includes('fatal') ||
            low.includes('[error]') ||
            low.includes('error:')
          ) {
            lastErrorLine = line.slice(0, 260);
          }

          if (
            st.status === 'starting' &&
            (low.includes('done (') ||
              low.includes('server started') ||
              low.includes('server initialization finished') ||
              low.includes('startup complete') ||
              low.includes('game server connected') ||
              low.includes('listening on') ||
              low.includes('type \'help\'') ||
              low.includes('dungeon server connected'))
          ) {
            clearTimeout(fallbackOnlineTimer);
            markServerOnline();
          }
        }
      };

      proc.stdout.on('data', (b) => handleOutput(b, false));
      proc.stderr.on('data', (b) => handleOutput(b, true));

      proc.on('exit', (code) => {
        clearTimeout(fallbackOnlineTimer);
        const wasStarting = st.status === 'starting';
        const wasStopping = st.status === 'stopping';
        this._clearServerTimers(serverId);
        this.processes.delete(serverId);
        st.pid = null;
        st.startedAt = null;
        st.onlinePlayers = [];

        if (!wasStopping && (wasStarting || (code !== null && code !== 0))) {
          let errMsg = lastErrorLine;
          // Pour Eco, lire la dernière erreur du dossier Logs si stdout était muet
          if (!errMsg && srv.gameId === 'eco') {
            try {
              const logsDir = path.join(srv.installDir, 'Logs');
              if (fs.existsSync(logsDir)) {
                const latest = fs
                  .readdirSync(logsDir)
                  .filter((f) => f.endsWith('.log'))
                  .map((f) => ({ f, m: fs.statSync(path.join(logsDir, f)).mtimeMs }))
                  .sort((a, b) => b.m - a.m)[0];
                if (latest) {
                  const content = fs.readFileSync(path.join(logsDir, latest.f), 'utf8');
                  const msgMatch = content.match(/Message:\s*(.+)/);
                  if (msgMatch) errMsg = msgMatch[1].trim().slice(0, 260);
                }
              }
            } catch {}
          }

          if (/strange cloud|usertoken|authentication/i.test(errMsg)) {
            errMsg =
              "Eco demande un Token Serveur (play.eco/account) ou le mode hors-ligne. Va dans Réglages faciles → Token Serveur Eco.";
          } else if (!errMsg) {
            errMsg = `Le serveur s'est arrêté tout seul au démarrage (code ${code ?? '?'}). Ouvre l'onglet "Console (pro)" pour voir les détails.`;
          }

          st.status = 'error';
          st.error = errMsg;
          this._pushLog(serverId, `Erreur de démarrage : ${errMsg}`, 'error');
        } else {
          st.status = 'stopped';
          this._pushLog(serverId, `Serveur arrêté (code ${code ?? 0}).`);
        }
        this._emitState(serverId);
      });

      proc.on('error', (err) => {
        clearTimeout(fallbackOnlineTimer);
        this.processes.delete(serverId);
        st.status = 'error';
        st.pid = null;
        st.error = err.message;
        this._pushLog(serverId, `Erreur de lancement : ${err.message}`, 'error');
        this._emitState(serverId);
      });

      return this._serializeServer(srv);
    } catch (err) {
      st.status = 'error';
      st.error = err.message;
      this._pushLog(serverId, `Impossible de démarrer : ${err.message}`, 'error');
      this._emitState(serverId);
      throw err;
    }
  }

  /**
   * Arrête proprement un serveur (commande stop puis arrêt forcé si nécessaire)
   */
  async stopServer(serverId, reason = null) {
    const srv = this.getServerById(serverId);
    const proc = this.processes.get(serverId);
    if (!srv || !proc) return srv ? this._serializeServer(srv) : null;

    const game = getGameById(srv.gameId);
    const st = this._getState(serverId);
    this._clearServerTimers(serverId);
    st.status = 'stopping';
    this._pushLog(serverId, 'Arrêt propre du serveur en cours...');
    this._emitState(serverId);

    if (game?.stopCommand && proc.stdin && !proc.stdin.destroyed) {
      try {
        proc.stdin.write(`${game.stopCommand}\n`);
      } catch {}
    }

    await new Promise((resolve) => {
      const killer = setTimeout(() => {
        if (this.processes.has(serverId) && proc.pid) {
          execFile('taskkill.exe', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true }, () =>
            resolve()
          );
        } else {
          resolve();
        }
      }, game?.stopCommand ? 6000 : 1200);

      proc.once('exit', () => {
        clearTimeout(killer);
        resolve();
      });
    });

    // Sauvegarde automatique à l'arrêt si activée
    if (srv.backupOnStop !== false && srv.installed) {
      try {
        await this.createBackup(serverId, 'auto-arret');
      } catch {}
    }

    // Notification Discord de fermeture
    this._notifyDiscordStop(srv, game, reason);

    return this._serializeServer(srv);
  }

  _parsePlayerActivity(serverId, line) {
    const st = this._getState(serverId);
    const joinPatterns = [
      /:\s+([A-Za-z0-9_.-]{2,24})\s+joined the game/i,
      /Player connected:\s*([^,\r\n]+)/i,
      /^([A-Za-z0-9_ .-]{2,24})\s+has joined\.?$/i,
      /Got character ZDOID from\s+([^\s:]+)\s*:/i,
      /Player\s+"?([^"\r\n]+?)"?\s+connected/i,
    ];
    const leavePatterns = [
      /:\s+([A-Za-z0-9_.-]{2,24})\s+left the game/i,
      /Player disconnected:\s*([^,\r\n]+)/i,
      /^([A-Za-z0-9_ .-]{2,24})\s+has left\.?$/i,
      /Closing socket\s+([^\s]+)/i,
      /Player\s+"?([^"\r\n]+?)"?\s+disconnected/i,
    ];

    for (const rx of joinPatterns) {
      const m = line.match(rx);
      if (m && m[1]) {
        const player = m[1].trim();
        if (player && !st.onlinePlayers.includes(player)) {
          st.onlinePlayers = [...st.onlinePlayers, player];
          st.lastActiveAt = Date.now();
          this._emitState(serverId);
        }
        return;
      }
    }

    for (const rx of leavePatterns) {
      const m = line.match(rx);
      if (m && m[1]) {
        const player = m[1].trim();
        if (st.onlinePlayers.includes(player)) {
          st.onlinePlayers = st.onlinePlayers.filter((p) => p !== player);
          st.lastActiveAt = Date.now();
          this._emitState(serverId);
        }
        return;
      }
    }
  }

  _clearServerTimers(serverId) {
    const bTimer = this.autoBackupTimers.get(serverId);
    if (bTimer) {
      clearInterval(bTimer);
      this.autoBackupTimers.delete(serverId);
    }
    const iTimer = this.idleCheckTimers.get(serverId);
    if (iTimer) {
      clearInterval(iTimer);
      this.idleCheckTimers.delete(serverId);
    }
  }

  _setupServerTimers(serverId) {
    this._clearServerTimers(serverId);
    const srv = this.getServerById(serverId);
    if (!srv) return;

    // 1. Auto-backup périodique
    const mins = Number(srv.autoBackupMinutes || 0);
    if (mins >= 10) {
      const timer = setInterval(() => {
        if (!this.processes.has(serverId)) return;
        this.createBackup(serverId, 'auto').catch(() => {});
      }, mins * 60 * 1000);
      this.autoBackupTimers.set(serverId, timer);
    }

    // 2. Arrêt automatique (Veille) si aucun joueur depuis X minutes
    const idleMins = Number(srv.idleStopMinutes || 0);
    if (idleMins >= 10) {
      const check = setInterval(() => {
        if (!this.processes.has(serverId)) return;
        const st = this._getState(serverId);
        if ((st.onlinePlayers || []).length > 0) {
          st.lastActiveAt = Date.now();
          return;
        }
        const idleMs = Date.now() - (st.lastActiveAt || Date.now());
        if (idleMs >= idleMins * 60 * 1000) {
          this._pushLog(
            serverId,
            `Mise en veille automatique : aucun joueur depuis ${idleMins} min. Sauvegarde & arrêt...`,
            'warn'
          );
          this.stopServer(
            serverId,
            `Mise en veille automatique après ${idleMins} min sans joueur (sauvegarde effectuée).`
          ).catch(() => {});
        }
      }, 60 * 1000);
      this.idleCheckTimers.set(serverId, check);
    }
  }

  _notifyDiscordStart(srv, game) {
    const settings = this.getSettings() || {};
    if (!settings.discordWebhookUrl || settings.discordNotifyEnabled === false) return;
    const playit = this.networkManager.getPlayitStatus();
    const tunnel =
      playit?.tunnels?.find((t) => t.localTarget?.endsWith(`:${srv.port}`)) || playit?.tunnels?.[0];
    const address = tunnel ? tunnel.publicAddr : `${this.networkManager.getLocalIp()}:${srv.port}`;
    discordNotifier
      .notifyServerStarted(settings.discordWebhookUrl, { server: srv, game, address })
      .catch(() => {});
  }

  _notifyDiscordStop(srv, game, reason = null) {
    const settings = this.getSettings() || {};
    if (!settings.discordWebhookUrl || settings.discordNotifyEnabled === false) return;
    discordNotifier
      .notifyServerStopped(settings.discordWebhookUrl, { server: srv, game, reason })
      .catch(() => {});
  }

  /**
   * Actions joueur 1-clic (Admin / TP / Kick / Ban) & Whitelist
   */
  runPlayerAction(serverId, action, playerName, targetPlayer = null) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const clean = String(playerName || '').trim();
    if (!clean) throw new Error('Pseudo manquant.');

    let cmd = '';
    if (action === 'op') cmd = `op ${clean}`;
    else if (action === 'deop') cmd = `deop ${clean}`;
    else if (action === 'kick') cmd = `kick ${clean} Exclu par l'administrateur`;
    else if (action === 'ban') cmd = `ban ${clean}`;
    else if (action === 'tp' && targetPlayer) cmd = `tp ${clean} ${targetPlayer}`;
    else throw new Error('Action joueur inconnue.');

    return this.sendCommand(serverId, cmd);
  }

  addWhitelistPlayer(serverId, playerName) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const clean = String(playerName || '').trim();
    if (!clean) throw new Error('Entre un pseudo valide.');
    const list = Array.isArray(srv.whitelistPlayers) ? srv.whitelistPlayers : [];
    if (!list.includes(clean)) {
      srv.whitelistPlayers = [...list, clean];
      this._saveRegistry();
    }
    if (this.processes.has(serverId)) {
      try { this.sendCommand(serverId, `whitelist add ${clean}`); } catch {}
    }
    this._emitState(serverId);
    return this._serializeServer(srv);
  }

  removeWhitelistPlayer(serverId, playerName) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    srv.whitelistPlayers = (srv.whitelistPlayers || []).filter((p) => p !== playerName);
    this._saveRegistry();
    if (this.processes.has(serverId)) {
      try { this.sendCommand(serverId, `whitelist remove ${playerName}`); } catch {}
    }
    this._emitState(serverId);
    return this._serializeServer(srv);
  }

  /**
   * Envoie une commande dans la console du serveur (ex: /op Pseudo, time set day)
   */
  sendCommand(serverId, command) {
    const proc = this.processes.get(serverId);
    if (!proc || !proc.stdin || proc.stdin.destroyed) {
      throw new Error("Le serveur doit être démarré pour recevoir une commande.");
    }
    const clean = String(command || '').trim();
    if (!clean) return false;
    proc.stdin.write(`${clean}\n`);
    this._pushLog(serverId, `> ${clean}`, 'command');
    return true;
  }

  /**
   * Sauvegarde en 1 clic (archive ZIP datée)
   */
  async createBackup(serverId, tag = 'manuel') {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');

    const backupDir = path.join(getBackupsDir(), serverId);
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const zipName = `backup-${tag}-${stamp}.zip`;
    const zipPath = path.join(backupDir, zipName);

    this._pushLog(serverId, `Création de la sauvegarde ${zipName}...`);

    await new Promise((resolve, reject) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `Compress-Archive -Path '${srv.installDir.replace(/'/g, "''")}\\*' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`,
        ],
        { windowsHide: true, timeout: 300000 },
        (err, stdout, stderr) => {
          if (err) return reject(new Error(stderr || err.message));
          resolve();
        }
      );
    });

    const stat = fs.statSync(zipPath);
    const backupEntry = {
      id: `${tag}-${stamp}`,
      tag,
      fileName: zipName,
      path: zipPath,
      sizeMb: +(stat.size / 1024 ** 2).toFixed(1),
      createdAt: new Date().toISOString(),
    };
    srv.backups = [backupEntry, ...(srv.backups || [])].slice(0, 12);
    this._saveRegistry();
    this._pushLog(serverId, `Sauvegarde créée (${backupEntry.sizeMb} Mo) !`, 'success');
    this._emitState(serverId);
    return backupEntry;
  }

  /**
   * Restauration 1-clic ("Revenir en arrière")
   */
  async restoreBackup(serverId, backupId) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    if (this.processes.has(serverId)) {
      throw new Error("Arrête d'abord le serveur avant de revenir sur une ancienne sauvegarde.");
    }

    const entry = (srv.backups || []).find((b) => b.id === backupId);
    if (!entry || !fs.existsSync(entry.path)) {
      throw new Error('Fichier de sauvegarde introuvable sur le disque.');
    }

    // Créer une sauvegarde de sécurité avant de revenir en arrière
    try {
      await this.createBackup(serverId, 'avant-restauration');
    } catch {}

    this._pushLog(serverId, `Restauration de la sauvegarde ${entry.fileName}...`);
    await extractZip(entry.path, srv.installDir);
    this._pushLog(serverId, `Retour en arrière terminé ! Tu peux redémarrer le serveur.`, 'success');
    this._emitState(serverId);
    return this._serializeServer(srv);
  }

  /**
   * Supprime un serveur (arrête + efface fichiers)
   */
  async deleteServer(serverId, deleteFiles = true) {
    const srv = this.getServerById(serverId);
    if (!srv) return false;

    if (this.processes.has(serverId)) {
      await this.stopServer(serverId);
    }

    if (deleteFiles && srv.installDir && fs.existsSync(srv.installDir)) {
      try {
        fs.rmSync(srv.installDir, { recursive: true, force: true });
      } catch {
        // ignore locked files
      }
    }

    this.servers = this.servers.filter((s) => s.id !== serverId);
    this.runtimeState.delete(serverId);
    this._saveRegistry();
    return true;
  }

  async stopAllServers() {
    const runningIds = Array.from(this.processes.keys());
    await Promise.all(runningIds.map((id) => this.stopServer(id)));
  }

  /**
   * Éditeur universel de fichiers de configuration pour TOUS les 91 jeux
   * (détecte automatiquement .eco, .ini, .json, .properties, .cfg, .xml, .txt dans le serveur)
   */
  listConfigFiles(serverId, skipAutoWrite = false) {
    const srv = this.getServerById(serverId);
    if (!srv || !fs.existsSync(srv.installDir)) return [];

    // S'assurer que les fichiers de config de base existent avant de lister
    if (!skipAutoWrite) {
      try { this._writeGameConfig(srv); } catch {}
    }

    const allowedExt = new Set(['.eco', '.ini', '.json', '.properties', '.cfg', '.xml', '.txt']);
    const skipDirs = new Set(['steamapps', 'world', 'worlds', 'savegame', 'savegames', 'logs', 'mods', 'plugins', 'storage', 'webclient', 'defaultworld']);
    const results = [];

    const walk = (dir, depth = 0) => {
      if (depth > 4 || results.length >= 60) return;
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!skipDirs.has(entry.name.toLowerCase())) walk(full, depth + 1);
          continue;
        }
        const ext = path.extname(entry.name).toLowerCase();
        const isEcoTpl = entry.name.toLowerCase().endsWith('.eco.template');
        if (!allowedExt.has(ext) && !isEcoTpl) continue;
        // Ignorer les templates .eco.template si le vrai .eco existe déjà
        if (isEcoTpl) {
          const realEco = full.slice(0, -'.template'.length);
          if (fs.existsSync(realEco)) continue;
        }
        // Ignorer les gros fichiers (> 300 Ko)
        try {
          const st = fs.statSync(full);
          if (st.size > 300 * 1024) continue;
        } catch {
          continue;
        }
        const relPath = path.relative(srv.installDir, full);
        results.push({
          relPath,
          name: entry.name.replace(/\.template$/i, ''),
          friendlyName: configTranslator.getFriendlyFileName(relPath),
          isTemplate: isEcoTpl,
        });
      }
    };

    walk(srv.installDir, 0);
    results.sort((a, b) => a.friendlyName.localeCompare(b.friendlyName, 'fr'));
    return results;
  }

  readConfigFile(serverId, relPath) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const full = path.resolve(srv.installDir, relPath);
    if (!full.startsWith(path.resolve(srv.installDir))) {
      throw new Error('Chemin interdit.');
    }
    if (!fs.existsSync(full)) throw new Error('Fichier introuvable.');
    const content = fs.readFileSync(full, 'utf8');
    const parsed = configTranslator.parseConfigFileVisual(relPath, content);
    return {
      relPath,
      friendlyName: parsed.friendlyName,
      format: parsed.format,
      fields: parsed.fields,
      content,
    };
  }

  saveParsedConfig(serverId, relPath, updatesMap) {
    const current = this.readConfigFile(serverId, relPath);
    const nextContent = configTranslator.applyVisualEditsToContent(
      relPath,
      current.content,
      updatesMap || {}
    );
    return this.saveConfigFile(serverId, relPath, nextContent);
  }

  resetConfigFileToDefault(serverId, relPath) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const targetRel = relPath.toLowerCase().endsWith('.eco.template')
      ? relPath.slice(0, -'.template'.length)
      : relPath;
    const full = path.resolve(srv.installDir, targetRel);
    const tpl = `${full}.template`;
    if (fs.existsSync(tpl)) {
      fs.copyFileSync(tpl, full);
      return { ok: true, relPath: targetRel, message: 'Fichier réinitialisé aux valeurs par défaut !' };
    }
    throw new Error("Ce fichier n'a pas de modèle par défaut (.template).");
  }

  searchAllServerParams(serverId, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    const files = this.listConfigFiles(serverId);
    const matches = [];

    for (const f of files) {
      if (matches.length >= 80) break;
      try {
        const read = this.readConfigFile(serverId, f.relPath);
        for (const field of read.fields || []) {
          if (
            field.label.toLowerCase().includes(q) ||
            field.desc.toLowerCase().includes(q) ||
            field.key.toLowerCase().includes(q) ||
            read.friendlyName.toLowerCase().includes(q)
          ) {
            matches.push({
              ...field,
              relPath: f.relPath,
              fileFriendlyName: read.friendlyName,
            });
            if (matches.length >= 80) break;
          }
        }
      } catch {
        // ignorer un fichier illisible
      }
    }
    return matches;
  }

  saveConfigFile(serverId, relPath, content) {
    const srv = this.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    // Si on édite un .eco.template, enregistrer dans le vrai .eco actif !
    const targetRel = relPath.toLowerCase().endsWith('.eco.template')
      ? relPath.slice(0, -'.template'.length)
      : relPath;
    const full = path.resolve(srv.installDir, targetRel);
    if (!full.startsWith(path.resolve(srv.installDir))) {
      throw new Error('Chemin interdit.');
    }
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, String(content || ''), 'utf8');
    return { ok: true, savedRelPath: targetRel };
  }
}

module.exports = {
  ServerManager,
};
