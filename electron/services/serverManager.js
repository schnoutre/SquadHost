const fs = require('fs');
const os = require('os');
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
    this.scheduledRestartTimers = new Map(); // serverId -> Interval
    this.crashHistory = new Map(); // serverId -> timestamps[]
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

  clearServerLogs(serverId) {
    const st = this._getState(serverId);
    st.logs = [];
    this._emitState(serverId);
    return true;
  }

  /**
   * Crée un nouveau serveur et lance son installation automatique
   */
  async createServer(payload) {
    const game = getGameById(payload.gameId);
    if (!game) throw new Error('Jeu introuvable dans le catalogue.');

    const appSettings = this.getSettings() || {};
    const id = `${game.id}-${crypto.randomBytes(3).toString('hex')}`;
    const installDir = path.join(getServersDir(appSettings.serversDirOverride), id);
    fs.mkdirSync(installDir, { recursive: true });

    const maxPlayers = Math.max(
      2,
      Math.min(
        game.maxPlayersLimit || 10,
        Number(payload.maxPlayers) || appSettings.defaultMaxPlayers || game.maxPlayersDefault || 8
      )
    );

    const server = {
      id,
      gameId: game.id,
      name: (payload.name || `Serveur ${game.name}`).trim().slice(0, 48),
      description: (payload.description || `Serveur privé entre potes (SquadHost)`).trim().slice(0, 140),
      password: (payload.password || '').trim(),
      adminPassword: (payload.adminPassword || '').trim(),
      port: Number(payload.port) || game.defaultPort,
      maxPlayers,
      ramGb: Math.max(1, Math.min(32, Number(payload.ramGb) || appSettings.defaultRamGb || game.ramRecGb || 4)),
      engine: payload.engine || (game.engines ? game.engines[0].id : 'default'),
      allowClone: Boolean(payload.allowClone),
      autoStart: Boolean(payload.autoStart),
      autoRestartOnCrash: payload.autoRestartOnCrash !== false,
      autoUpdateOnStart: Boolean(payload.autoUpdateOnStart),
      scheduledRestartHours: Number(payload.scheduledRestartHours ?? 0),
      cpuPriority: payload.cpuPriority || appSettings.defaultCpuPriority || 'normal',
      customArgs: String(payload.customArgs || '').trim(),
      customEnv: String(payload.customEnv || '').trim(),
      maxBackups: Number(payload.maxBackups ?? appSettings.maxBackupsPerServer ?? 15),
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
    const liveKeys = new Set([
      'allowClone',
      'autoBackupMinutes',
      'backupOnStop',
      'idleStopMinutes',
      'whitelistEnabled',
      'whitelistPlayers',
      'autoStart',
      'autoRestartOnCrash',
      'autoUpdateOnStart',
      'scheduledRestartHours',
      'cpuPriority',
      'maxBackups',
    ]);
    const keys = Object.keys(updates || {});
    const onlyLiveKeys = keys.length > 0 && keys.every((k) => liveKeys.has(k));
    if (!onlyLiveKeys && (st.status === 'running' || st.status === 'starting')) {
      throw new Error("Arrête d'abord le serveur avant de modifier sa configuration.");
    }

    if (typeof updates.name === 'string' && updates.name.trim()) srv.name = updates.name.trim().slice(0, 48);
    if (typeof updates.description === 'string') srv.description = updates.description.trim().slice(0, 140);
    if (typeof updates.password === 'string') srv.password = updates.password.trim();
    if (typeof updates.adminPassword === 'string') srv.adminPassword = updates.adminPassword.trim();
    if (updates.port) srv.port = Math.max(1024, Math.min(65535, Number(updates.port)));
    if (updates.maxPlayers) srv.maxPlayers = Math.max(2, Math.min(100, Number(updates.maxPlayers)));
    if (updates.ramGb) srv.ramGb = Math.max(1, Math.min(64, Number(updates.ramGb)));
    if (typeof updates.allowClone === 'boolean') srv.allowClone = updates.allowClone;
    if (typeof updates.autoStart === 'boolean') srv.autoStart = updates.autoStart;
    if (typeof updates.autoRestartOnCrash === 'boolean') srv.autoRestartOnCrash = updates.autoRestartOnCrash;
    if (typeof updates.autoUpdateOnStart === 'boolean') srv.autoUpdateOnStart = updates.autoUpdateOnStart;
    if (updates.scheduledRestartHours !== undefined) srv.scheduledRestartHours = Number(updates.scheduledRestartHours) || 0;
    if (typeof updates.cpuPriority === 'string') {
      srv.cpuPriority = updates.cpuPriority;
      const proc = this.processes.get(serverId);
      if (proc?.pid) this._applyCpuPriority(proc.pid, srv.cpuPriority);
    }
    if (typeof updates.customArgs === 'string') srv.customArgs = updates.customArgs.trim();
    if (typeof updates.customEnv === 'string') srv.customEnv = updates.customEnv.trim();
    if (updates.maxBackups !== undefined) srv.maxBackups = Math.max(1, Math.min(100, Number(updates.maxBackups) || 15));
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
      const motdText = srv.description ? `${srv.name} — ${srv.description}` : `${srv.name} — Heberge avec SquadHost`;
      const props = [
        `motd=${motdText}`,
        `server-port=${srv.port}`,
        `max-players=${srv.maxPlayers}`,
        `gamemode=${opts.gamemode || 'survival'}`,
        `force-gamemode=${opts.forceGamemode ? 'true' : 'false'}`,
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
        `enable-command-block=${opts.commandBlocks === false ? 'false' : 'true'}`,
        `view-distance=${opts.viewDistance || '10'}`,
        `simulation-distance=${opts.simulationDistance || '8'}`,
        `spawn-protection=${opts.spawnProtection ?? '0'}`,
        `max-tick-time=${opts.maxTickTime ?? '60000'}`,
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
      net.DetailedDescription = srv.description || net.DetailedDescription || 'Serveur privé entre potes (SquadHost)';
      net.Password = srv.password || '';
      net.GameServerPort = srv.port;
      net.WebServerPort = srv.port + 1;
      net.DefaultSlots = srv.maxPlayers;
      net.PublicServer = Boolean(opts.publicServer);
      if (srv.adminPassword) net.RconPassword = srv.adminPassword;
      if (opts.discordAddress) net.DiscordAddress = opts.discordAddress;
      net.UPnPEnabled = true;
      fs.writeFileSync(path.join(cfgDir, 'Network.eco'), JSON.stringify(net, null, 2), 'utf8');

      // 2. Difficulty.eco (récolte/pousse, craft, XP, piles, poids, météorite, fatigue, animaux, simulation)
      const diff = readEcoJson('Difficulty');
      diff.GameSettings = diff.GameSettings || {};
      diff.GameSettings.DesiredNumberOfPlayers = srv.maxPlayers;
      diff.GameSettings.CollaborationLevel = opts.collaboration || 'LowCollaboration';
      diff.GameSettings.GameSpeed = opts.gameSpeed || 'Normal';
      diff.GameSettings.SimulationLevel = opts.simulationLevel || 'Normal';
      diff.GameSettings.StructuralIntegrityPreset = opts.structuralIntegrity || 'Normal';
      diff.GameSettings.HoursPlayedPerDay = Number(opts.hoursPlayedPerDay ?? 3.0);
      diff.GameSettings.HasMeteor = opts.hasMeteor !== false;
      diff.GameSettings.ExhaustionEnabled = Boolean(opts.exhaustion);
      const animalMap = { NoAttack: 'None', Aggressive: 'AttackNormally' };
      const validAnimals = new Set(['None', 'DefensiveOnly', 'AttackNormally']);
      const rawAnimal = animalMap[opts.animals] || opts.animals || 'AttackNormally';
      diff.GameSettings.AnimalBehavior = validAnimals.has(rawAnimal) ? rawAnimal : 'AttackNormally';
      if (opts.endgameCraftCost) diff.EndgameCraftCost = opts.endgameCraftCost;
      if (opts.skillbookCraftCost) diff.SkillbookCraftCost = opts.skillbookCraftCost;
      diff.GameSettings.AdvancedGameSettings = diff.GameSettings.AdvancedGameSettings || {};
      const adv = diff.GameSettings.AdvancedGameSettings;
      adv.MeteorImpactInDays = Number(opts.meteorDays ?? 30);
      adv.GrowthRateMultiplier = Number(opts.growthRate ?? 1.0);
      adv.CraftResourceMultiplier = Number(opts.craftResource ?? 1.0);
      adv.CraftTimeMultiplier = Number(opts.craftTime ?? 1.0);
      adv.SkillCostMultiplier = Number(opts.skillCost ?? 1.0);
      adv.StackSizeMultiplier = Number(opts.stackSize ?? 1.0);
      adv.WeightMultiplier = Number(opts.weightMult ?? 1.0);
      if (opts.allowDeepOceanBuilding !== undefined) adv.AllowDeepOceanBuilding = Boolean(opts.allowDeepOceanBuilding);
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
      const daySpeed = Number(opts.dayTimeSpeed || 1).toFixed(6);
      const nightSpeed = Number(opts.nightTimeSpeed || 1).toFixed(6);
      const palSpawn = Number(opts.palSpawnNumRate || 1).toFixed(6);
      const dmgFromPlayer = Number(opts.damageFromPlayer || 1).toFixed(6);
      const dmgToPlayer = Number(opts.damageToPlayer || 1).toFixed(6);
      const structDecay = Number(opts.structureDecay ?? 1).toFixed(6);
      const guildMax = Number(opts.guildPlayerMax || 20);
      const raids = opts.raids === false ? 'False' : 'True';
      const pvp = opts.pvp ? 'True' : 'False';
      const deathPenalty = opts.deathPenalty || 'Item';
      const desc = (srv.description || 'Serveur SquadHost entre potes').replace(/"/g, '');
      const ini = `[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(Difficulty=None,DayTimeSpeedRate=${daySpeed},NightTimeSpeedRate=${nightSpeed},ExpRate=${expRate},PalCaptureRate=${captureRate},PalSpawnNumRate=${palSpawn},PalDamageRateAttack=1.000000,PalDamageRateDefense=1.000000,PlayerDamageRateAttack=${dmgFromPlayer},PlayerDamageRateDefense=${dmgToPlayer},PlayerStomachDecreaceRate=${staminaRate},PlayerStaminaDecreaceRate=${staminaRate},CollectionDropRate=${harvestRate},WorkSpeedRate=${workSpeed},PalEggDefaultHatchingTime=${eggHours},BaseCampWorkerMaxNum=${baseWorkers},BuildObjectDeteriorationDamageRate=${structDecay},GuildPlayerMaxNum=${guildMax},bEnableInvaderEnemy=${raids},bEnablePlayerToPlayerDamage=${pvp},DeathPenalty=${deathPenalty},ServerPlayerMaxNum=${srv.maxPlayers},ServerName="${srv.name}",ServerDescription="${desc}",AdminPassword="${srv.adminPassword || ''}",ServerPassword="${srv.password || ''}",PublicPort=${srv.port},RCONEnabled=False)\n`;
      fs.writeFileSync(path.join(cfgDir, 'PalWorldSettings.ini'), ini, 'utf8');
      return;
    }

    if (game.configType === 'vrising') {
      const cfgDir = path.join(dir, 'save-data', 'Settings');
      fs.mkdirSync(cfgDir, { recursive: true });
      const settings = {
        Name: srv.name,
        Description: srv.description || 'Serveur privé entre potes (SquadHost)',
        Port: srv.port,
        QueryPort: srv.port + 1,
        MaxConnectedUsers: srv.maxPlayers,
        MaxConnectedAdmins: 4,
        Password: srv.password || '',
        SaveName: 'MondePotes',
        // Vide "" pour que V Rising applique bien ServerGameSettings.json (sinon il l'ignore !)
        GameSettingsPreset: '',
        ListOnMasterServer: false,
      };
      fs.writeFileSync(
        path.join(cfgDir, 'ServerHostSettings.json'),
        JSON.stringify(settings, null, 2),
        'utf8'
      );
      const gameSettings = {
        GameModeType: opts.mode === 'StandardPvP' ? 'PvP' : 'PvE',
        ClanSize: Number(opts.clanSize || 4),
        TeleportBoundItems: opts.teleportBound === false,
        InventoryStacksModifier: Number(opts.stackMult || 1),
        DropTableModifier_General: Number(opts.lootMult || 1),
        MaterialYieldModifier_Global: Number(opts.lootMult || 1),
        BloodDrainModifier: Number(opts.bloodDrainMult ?? 1),
        SunDamageModifier: Number(opts.sunDamageMult ?? 1),
        CraftRateModifier: Number(opts.craftSpeedMult ?? 1),
        RefinementRateModifier: Number(opts.refineSpeedMult ?? 1),
        CastleLimit: Number(opts.castleHeartLimit || 2),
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
        `ServerAdminPassword=${srv.adminPassword || srv.password || 'admin1234'}`,
        `HarvestAmountMultiplier=${opts.harvestMult || 2}`,
        `TamingSpeedMultiplier=${opts.tamingMult || 3}`,
        `XPMultiplier=${opts.xpMult || 2}`,
        `DifficultyOffset=1.0`,
        `OverrideOfficialDifficulty=${opts.difficultyOffset || 5.0}`,
        `DayCycleSpeedScale=${opts.dayCycleSpeed || 1.0}`,
        `NightTimeSpeedScale=${opts.nightSpeed || 2.0}`,
        `PlayerDamageMultiplier=${opts.playerDamageMult || 1.0}`,
        `DinoDamageMultiplier=${opts.dinoDamageMult || 1.0}`,
        `ResourcesRespawnPeriodMultiplier=${opts.resourceRespawn || 0.5}`,
        `SupplyCrateLootQualityMultiplier=${opts.supplyCrateLoot || 1.5}`,
        `ServerPVE=${opts.pve === false ? 'False' : 'True'}`,
        `PreventOfflinePvP=${opts.preventOfflinePvP === false ? 'False' : 'True'}`,
        `AllowCaveBuildingPvE=${opts.allowCaveBuilding ? 'True' : 'False'}`,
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
        `PerLevelStatsMultiplier_DinoTamed[7]=${opts.tamedDinoWeight || 2.0}`,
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
        if (opts.world) {
          const normalizedWorld = String(opts.world).replace(/^PREGEN/, 'Pregen');
          setProp('GameWorld', normalizedWorld);
        }
        setProp('GameDifficulty', opts.difficulty ?? '2');
        setProp('XPMultiplier', opts.xpMult ?? '100');
        setProp('LootAbundance', opts.lootAbundance ?? '100');
        setProp('BloodMoonFrequency', opts.bloodMoonFreq ?? '7');
        if (opts.dayLength) setProp('DayNightLength', opts.dayLength);
        if (opts.dropOnDeath !== undefined) setProp('DropOnDeath', opts.dropOnDeath);
        if (opts.airDropFreq !== undefined) setProp('AirDropFrequency', opts.airDropFreq);
        if (opts.zombieMove !== undefined) setProp('ZombieMove', opts.zombieMove);
        if (opts.zombieMoveNight !== undefined) setProp('ZombieMoveNight', opts.zombieMoveNight);
        if (opts.bloodMoonEnemyCount !== undefined) setProp('BloodMoonEnemyCount', opts.bloodMoonEnemyCount);
        if (opts.maxSpawnedZombies !== undefined) setProp('MaxSpawnedZombies', opts.maxSpawnedZombies);
        if (opts.landClaimSize !== undefined) setProp('LandClaimSize', opts.landClaimSize);
        if (opts.buildCreate !== undefined) setProp('BuildCreate', opts.buildCreate ? 'true' : 'false');
        fs.writeFileSync(xmlPath, xml, 'utf8');
      }
      return;
    }

    if (game.configType === 'tmodloader') {
      const worldsDir = path.join(dir, 'Worlds');
      fs.mkdirSync(worldsDir, { recursive: true });
      const cfg = [
        `world=${path.join(worldsDir, 'MondePotes.wld')}`,
        `autocreate=${opts.worldSize || '2'}`,
        `worldname=${srv.name}`,
        `difficulty=${opts.difficulty || '0'}`,
        `maxplayers=${srv.maxPlayers}`,
        `port=${srv.port}`,
        `password=${srv.password || ''}`,
        `motd=Bienvenue sur ${srv.name} !`,
        'upnp=1',
      ].join('\r\n');
      fs.writeFileSync(path.join(dir, 'serverconfig.txt'), cfg + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'zomboid') {
      const srvCfgDir = path.join(dir, 'Zomboid', 'Server');
      fs.mkdirSync(srvCfgDir, { recursive: true });
      const ini = [
        `PublicName=${srv.name}`,
        `Public=false`,
        `Password=${srv.password || ''}`,
        `DefaultPort=${srv.port}`,
        `UDPPort=${srv.port + 1}`,
        `MaxPlayers=${srv.maxPlayers}`,
        `PVP=${opts.pvp ? 'true' : 'false'}`,
        `PauseEmpty=${opts.pauseEmpty === false ? 'false' : 'true'}`,
        `Open=true`,
        `Map=${opts.map || 'Muldraugh, KY'}`,
      ].join('\r\n');
      fs.writeFileSync(path.join(srvCfgDir, 'SquadHost.ini'), ini + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'dst') {
      const clusterDir = path.join(dir, 'SaveData', 'DoNotStarveTogether', 'Cluster_1');
      const masterDir = path.join(clusterDir, 'Master');
      fs.mkdirSync(masterDir, { recursive: true });
      const token = String(opts.dstToken || '').trim();
      const clusterIni = [
        '[GAMEPLAY]',
        `game_mode = ${opts.gamemode || 'survival'}`,
        `max_players = ${srv.maxPlayers}`,
        `pvp = ${opts.pvp ? 'true' : 'false'}`,
        'pause_when_empty = true',
        '',
        '[NETWORK]',
        `cluster_name = ${srv.name}`,
        'cluster_description = Serveur prive SquadHost entre potes',
        `cluster_password = ${srv.password || ''}`,
        `offline_cluster = ${token ? 'false' : 'true'}`,
        'cluster_intention = cooperative',
        'tick_rate = 15',
        '',
        '[MISC]',
        'console_enabled = true',
        '',
        '[SHARD]',
        'shard_enabled = false',
      ].join('\r\n');
      fs.writeFileSync(path.join(clusterDir, 'cluster.ini'), clusterIni + '\r\n', 'utf8');
      const serverIni = [
        '[NETWORK]',
        `server_port = ${srv.port}`,
        '',
        '[SHARD]',
        'is_master = true',
        '',
        '[STEAM]',
        `master_server_port = ${srv.port + 1}`,
        `authentication_port = ${srv.port + 2}`,
      ].join('\r\n');
      fs.writeFileSync(path.join(masterDir, 'server.ini'), serverIni + '\r\n', 'utf8');
      if (token) {
        fs.writeFileSync(path.join(clusterDir, 'cluster_token.txt'), token, 'utf8');
      }
      return;
    }

    if (game.configType === 'the-forest') {
      const savesDir = path.join(dir, 'saves');
      fs.mkdirSync(savesDir, { recursive: true });
      const cfg = [
        'serverIP 0.0.0.0',
        `serverSteamPort ${srv.port + 1}`,
        `serverGamePort ${srv.port}`,
        `serverQueryPort ${srv.port + 2}`,
        `serverName ${srv.name}`,
        `serverPlayers ${srv.maxPlayers}`,
        'enableVAC on',
        `serverPassword ${srv.password || ''}`,
        `serverPasswordAdmin ${srv.password || 'admin1234'}`,
        'serverSteamAccount ',
        'serverAutoSaveInterval 15',
        `difficulty ${opts.difficulty || 'Normal'}`,
        'initType Continue',
        'slot 1',
        'showLogs on',
        `saveFolderPath ${savesDir}`,
      ].join('\r\n');
      fs.writeFileSync(path.join(dir, 'server.cfg'), cfg + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'sotf') {
      const userDataDir = path.join(dir, 'userdata');
      fs.mkdirSync(userDataDir, { recursive: true });
      const cfg = {
        IpAddress: '0.0.0.0',
        GamePort: srv.port,
        QueryPort: 27016,
        BlobSyncPort: 9700,
        ServerName: srv.name,
        MaxPlayers: srv.maxPlayers,
        Password: srv.password || '',
        LanOnly: false,
        SaveSlot: 1,
        SaveMode: 'Continue',
        GameMode: opts.difficulty || 'Normal',
        SaveInterval: 600,
        IdleDayCycleSpeed: 0.0,
        IdleTargetFramerate: 5,
        ActiveTargetFramerate: 60,
        LogFilesEnabled: true,
        TimestampLogFilenames: true,
        TimestampLogEntries: true,
        CustomGameModeSettings: {},
      };
      fs.writeFileSync(path.join(userDataDir, 'dedicatedserver.cfg'), JSON.stringify(cfg, null, 2), 'utf8');
      return;
    }

    if (game.configType === 'conan') {
      const cfgDir = path.join(dir, 'ConanSandbox', 'Saved', 'Config', 'WindowsServer');
      fs.mkdirSync(cfgDir, { recursive: true });
      const engineIni = [
        '[OnlineSubsystemSteam]',
        `ServerName=${srv.name}`,
        `ServerPassword=${srv.password || ''}`,
      ].join('\r\n');
      fs.writeFileSync(path.join(cfgDir, 'Engine.ini'), engineIni + '\r\n', 'utf8');
      const srvIni = [
        '[ServerSettings]',
        `HarvestAmountMultiplier=${opts.harvestMult || 2.0}`,
        `PlayerXPRateMultiplier=${opts.xpMult || 2.0}`,
        `PVPEnabled=${opts.pvp ? 'True' : 'False'}`,
        `DropEquipmentOnDeath=${opts.dropOnDeath ? 'True' : 'False'}`,
      ].join('\r\n');
      fs.writeFileSync(path.join(cfgDir, 'ServerSettings.ini'), srvIni + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'icarus') {
      const cfgDir = path.join(dir, 'Icarus', 'Saved', 'Config', 'WindowsServer');
      fs.mkdirSync(cfgDir, { recursive: true });
      const ini = [
        '[/Script/Icarus.DedicatedServerSettings]',
        `SessionName=${srv.name}`,
        `JoinPassword=${srv.password || ''}`,
        `MaxPlayers=${srv.maxPlayers}`,
        `AdminPassword=${srv.password || 'admin1234'}`,
        'ShutdownIfNotJoinedFor=300.000000',
        'ShutdownIfEmptyFor=300.000000',
        'AllowNonAdminsToLaunchProspects=True',
        'AllowNonAdminsToDeleteProspects=False',
      ].join('\r\n');
      fs.writeFileSync(path.join(cfgDir, 'ServerSettings.ini'), ini + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'moria') {
      const ini = [
        '[World]',
        `Name=${srv.name}`,
        'OptionalWorldFilename=',
        '[World.Create]',
        'Type=campaign',
        'Seed=random',
        `Difficulty.Preset=${opts.difficulty || 'normal'}`,
        '[Host]',
        'ListenAddress=0.0.0.0',
        `ListenPort=${srv.port}`,
        'AdvertiseAddress=auto',
        'AdvertisePort=',
        'InitialConnectionRetryTime=120',
        'AfterDisconnectionRetryTime=600',
        '[Console]',
        'Enabled=true',
        '[Performance]',
        'ServerFPS=60',
        'LoadedAreaLimit=12',
      ].join('\r\n');
      fs.writeFileSync(path.join(dir, 'MoriaServerConfig.ini'), ini + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'dayz') {
      const mission = opts.map || 'dayzOffline.chernarusplus';
      const cfg = [
        `hostname = "${srv.name}";`,
        `password = "${srv.password || ''}";`,
        `passwordAdmin = "${srv.password || 'admin1234'}";`,
        `maxPlayers = ${srv.maxPlayers};`,
        'verifySignatures = 2;',
        'forceSameBuild = 1;',
        'disableVoN = 0;',
        'vonCodecQuality = 20;',
        'disable3rdPerson = 0;',
        'disableCrosshair = 0;',
        'serverTime = "SystemTime";',
        'serverTimeAcceleration = 6;',
        'serverNightTimeAcceleration = 4;',
        'serverTimePersistent = 1;',
        'guaranteedUpdates = 1;',
        'loginQueueConcurrentPlayers = 5;',
        'loginQueueMaxPlayers = 500;',
        'instanceId = 1;',
        'storageAutoFix = 1;',
        'class Missions {',
        '  class DayZ {',
        `    template="${mission}";`,
        '  };',
        '};',
      ].join('\r\n');
      fs.writeFileSync(path.join(dir, 'serverDZ.cfg'), cfg + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'astroneer') {
      const cfgDir = path.join(dir, 'Astro', 'Saved', 'Config', 'WindowsServer');
      fs.mkdirSync(cfgDir, { recursive: true });
      const astroIni = [
        '[/Script/Astro.AstroServerSettings]',
        `ServerName=${srv.name}`,
        `ServerPassword=${srv.password || ''}`,
        `MaximumPlayerCount=${srv.maxPlayers}`,
        'OwnerName=SquadHost',
        'AutoSaveGameInterval=900',
        'BackupSaveGamesInterval=7200',
        'ActiveSaveFileDescriptiveName=MondePotes',
      ].join('\r\n');
      fs.writeFileSync(path.join(cfgDir, 'AstroServerSettings.ini'), astroIni + '\r\n', 'utf8');
      const engineIni = `[URL]\nPort=${srv.port}\n`;
      fs.writeFileSync(path.join(cfgDir, 'Engine.ini'), engineIni, 'utf8');
      return;
    }

    if (game.configType === 'barotrauma') {
      const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      const xml = `<serversettings\n  name="${esc(srv.name)}"\n  public="false"\n  port="${srv.port}"\n  queryport="${srv.port + 1}"\n  password="${esc(srv.password)}"\n  maxplayers="${srv.maxPlayers}"\n  playstyle="Serious"\n  gamemode="Campaign"\n  autostart="false" />\n`;
      fs.writeFileSync(path.join(dir, 'serversettings.xml'), xml, 'utf8');
      return;
    }

    if (game.configType === 'ets2' || game.configType === 'ats') {
      const subName = game.configType === 'ets2' ? 'Euro Truck Simulator 2' : 'American Truck Simulator';
      const userDataDir = path.join(dir, 'userdata', subName);
      fs.mkdirSync(userDataDir, { recursive: true });
      const sii = [
        'SiiNunit',
        '{',
        'server_config : _nameless.squadhost {',
        ` lobby_name: "${srv.name}"`,
        ' description: "Convoi prive SquadHost"',
        ' welcome_message: "Bienvenue dans le convoi !"',
        ` password: "${srv.password || ''}"`,
        ` max_players: ${Math.min(8, srv.maxPlayers)}`,
        ' max_vehicles_total: 100',
        ' max_ai_vehicles_player: 50',
        ' max_ai_vehicles_player_spawn: 50',
        ` connection_virtual_port: 100`,
        ` query_virtual_port: 101`,
        ` connection_dedicated_port: ${srv.port}`,
        ` query_dedicated_port: ${srv.port + 1}`,
        ' server_logon_token: ""',
        ' player_damage: true',
        ' traffic: true',
        ' hide_in_company: false',
        ' hide_colliding: true',
        ' force_speed_limiter: false',
        ' mods_optioning: true',
        ' timezones: 0',
        ' service_no_collision: false',
        ' in_menu_ghosting: false',
        ' name_tags: true',
        ' friends_only: false',
        ' show_server: true',
        '}',
        '}',
      ].join('\r\n');
      fs.writeFileSync(path.join(userDataDir, 'server_config.sii'), sii + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'wreckfest') {
      const cfg = [
        `server_name=${srv.name}`,
        `password=${srv.password || ''}`,
        `max_players=${srv.maxPlayers}`,
        `game_port=${srv.port}`,
        `query_port=${srv.port + 1}`,
        `steam_port=27015`,
        'lan=0',
        'clear_users=1',
        'owner_disabled=0',
        'track=speedway2_demolition_arena',
        'gamemode=racing',
        'laps=5',
        'bots=4',
      ].join('\r\n');
      fs.writeFileSync(path.join(dir, 'server_config.cfg'), cfg + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'arma3') {
      const cfg = [
        `hostname = "${srv.name}";`,
        `password = "${srv.password || ''}";`,
        `passwordAdmin = "${srv.password || 'admin1234'}";`,
        `maxPlayers = ${srv.maxPlayers};`,
        'persistent = 1;',
        'BattlEye = 0;',
        'verifySignatures = 0;',
      ].join('\r\n');
      fs.writeFileSync(path.join(dir, 'server.cfg'), cfg + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'arma-reforger') {
      const cfg = {
        bindAddress: '0.0.0.0',
        bindPort: srv.port,
        publicAddress: '',
        publicPort: srv.port,
        a2s: { address: '0.0.0.0', port: 17777 },
        game: {
          name: srv.name,
          password: srv.password || '',
          passwordAdmin: srv.password || 'admin1234',
          scenarioId: opts.scenario || '{ECC61978EDCC2B5A}Missions/23_Campaign.conf',
          maxPlayers: srv.maxPlayers,
          visible: true,
          crossPlatform: true,
          supportedPlatforms: ['PLATFORM_PC', 'PLATFORM_XBL', 'PLATFORM_PSN'],
          mods: [],
        },
      };
      fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
      return;
    }

    if (game.configType === 'unturned') {
      const cmdDir = path.join(dir, 'Servers', srv.id, 'Server');
      fs.mkdirSync(cmdDir, { recursive: true });
      const lines = [
        `Name ${srv.name}`,
        `Port ${srv.port}`,
        `MaxPlayers ${srv.maxPlayers}`,
        `Map ${opts.map || 'PEI'}`,
        `Mode ${opts.mode || 'Normal'}`,
        opts.pvp ? 'PvP' : 'PvE',
        srv.password ? `Password ${srv.password}` : null,
      ].filter(Boolean);
      fs.writeFileSync(path.join(cmdDir, 'Commands.dat'), lines.join('\r\n') + '\r\n', 'utf8');
      return;
    }

    if (game.configType === 'starbound') {
      const storageDir = path.join(dir, 'storage');
      fs.mkdirSync(storageDir, { recursive: true });
      const cfgPath = path.join(storageDir, 'starbound_server.config');
      let existing = {};
      if (fs.existsSync(cfgPath)) {
        try { existing = JSON.parse(fs.readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, '')); } catch {}
      }
      const next = {
        ...existing,
        serverName: srv.name,
        gameServerPort: srv.port,
        maxPlayers: srv.maxPlayers,
        allowAnonymousConnections: !srv.password,
      };
      fs.writeFileSync(cfgPath, JSON.stringify(next, null, 2), 'utf8');
      return;
    }

    if (game.configType === 'source' || game.configType === 'goldsrc') {
      const modMap = {
        'garrys-mod': 'garrysmod',
        l4d2: 'left4dead2',
        tf2: 'tf',
        'cs-source': 'cstrike',
        'dod-source': 'dod',
        'hl2-dm': 'hl2mp',
        'insurgency-2014': 'insurgency',
        nmrih: 'nmrih',
        'cs-16': 'cstrike',
        'sven-coop': 'svencoop',
      };
      const modFolder = modMap[game.id] || 'cstrike';
      const cfgDir = game.configType === 'goldsrc' ? path.join(dir, modFolder) : path.join(dir, modFolder, 'cfg');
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
    let command = exe;
    let args = [];
    let env = null;
    let finalCwd = cwd;

    switch (game.configType) {
      case 'valheim': {
        let pwd = srv.password && srv.password.length >= 5 ? srv.password : 'potes123';
        // Valheim refuse de démarrer si le mot de passe est contenu dans le nom du serveur
        if (srv.name.toLowerCase().includes(pwd.toLowerCase())) {
          pwd = `${pwd}99`;
        }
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
      case 'enshrouded':
      case 'starbound':
      case 'moria':
      case 'barotrauma':
      case 'assetto':
      case 'acc':
      case 'noargs-generic':
        // Ces serveurs lisent uniquement leurs fichiers de config et plantent/ignorent -port
        args = [];
        break;
      case 'necesse': {
        const bundledJava = path.join(dir, 'jre', 'bin', 'java.exe');
        const serverJar = path.join(dir, 'Server.jar');
        if (fs.existsSync(serverJar)) {
          command = fs.existsSync(bundledJava) ? bundledJava : await ensureJava();
          finalCwd = dir;
          args = [
            `-Xmx${Math.max(1, srv.ramGb)}G`,
            '-jar',
            'Server.jar',
            '-nogui',
            '-localdir',
            '-world',
            'MondePotes',
            '-port',
            String(srv.port),
            '-slots',
            String(srv.maxPlayers),
            ...(srv.password ? ['-password', srv.password] : []),
          ];
        } else {
          args = ['-nogui', '-localdir', '-world', 'MondePotes', '-port', String(srv.port), '-slots', String(srv.maxPlayers)];
        }
        break;
      }
      case 'zomboid': {
        const adminPwd = srv.password && srv.password.length >= 4 ? srv.password : 'admin1234';
        args = [
          '-cachedir',
          path.join(dir, 'Zomboid'),
          '-servername',
          'SquadHost',
          '-adminpassword',
          adminPwd,
        ];
        break;
      }
      case 'dst':
        args = [
          '-persistent_storage_root',
          path.join(dir, 'SaveData'),
          '-cluster',
          'Cluster_1',
          '-shard',
          'Master',
        ];
        break;
      case 'abiotic':
        args = [
          '-log',
          '-newconsole',
          '-useperfthreads',
          '-NoAsyncLoadingThread',
          `-PORT=${srv.port}`,
          `-QueryPort=${srv.port + 1}`,
          `-MaxServerPlayers=${srv.maxPlayers}`,
          `-SteamServerName=${srv.name}`,
          '-WorldSaveName=MondePotes',
          ...(srv.password ? [`-ServerPassword=${srv.password}`] : []),
        ];
        break;
      case 'soulmask': {
        const adminPwd = srv.password && srv.password.length >= 4 ? srv.password : 'admin1234';
        args = [
          opts.map || 'Level01_Main',
          '-server',
          '-log',
          '-UTF8Output',
          '-forcepassthrough',
          '-MULTIHOME=0.0.0.0',
          `-Port=${srv.port}`,
          `-QueryPort=27015`,
          '-EchoPort=18888',
          `-SteamServerName=${srv.name}`,
          `-MaxPlayers=${srv.maxPlayers}`,
          `-adminpsw=${adminPwd}`,
          ...(srv.password ? [`-PSW=${srv.password}`] : []),
          opts.pvp ? '-pvp' : '-pve',
        ];
        break;
      }
      case 'conan':
        args = [
          opts.map || 'ConanSandbox',
          '-log',
          `-Port=${srv.port}`,
          `-QueryPort=${srv.port + 1}`,
          `-MaxPlayers=${srv.maxPlayers}`,
        ];
        break;
      case 'the-forest':
        args = [
          '-batchmode',
          '-nographics',
          '-nosteamclient',
          '-dedicated',
          '-configfilepath',
          path.join(dir, 'server.cfg'),
        ];
        break;
      case 'sotf':
        args = ['-userdatapath', path.join(dir, 'userdata')];
        env = { SteamAppId: '1326470', SteamGameId: '1326470' };
        break;
      case 'icarus':
        args = ['-Log', `-PORT=${srv.port}`, `-QueryPort=${srv.port + 1}`, `-SteamServerName=${srv.name}`];
        break;
      case 'smalland':
        args = [
          'SMALLAND?listen',
          '-log',
          `-PORT=${srv.port}`,
          `-QueryPort=${srv.port + 1}`,
          `-SERVERNAME=${srv.name}`,
          ...(srv.password ? [`-PASSWORD=${srv.password}`] : []),
        ];
        break;
      case 'dayz':
        args = [
          `-config=${path.join(dir, 'serverDZ.cfg')}`,
          `-port=${srv.port}`,
          `-profiles=${path.join(dir, 'profiles')}`,
          '-dologs',
          '-adminlog',
          '-netlog',
          '-freezecheck',
        ];
        break;
      case 'space-engineers':
        args = ['-console', '-path', path.join(dir, 'Instance'), '-ignorelastsession'];
        break;
      case 'astroneer':
        args = ['-log'];
        break;
      case 'ets2':
      case 'ats': {
        const subName = game.configType === 'ets2' ? 'Euro Truck Simulator 2' : 'American Truck Simulator';
        const pkgPath = path.join(dir, 'userdata', subName, 'server_packages.sii');
        if (!fs.existsSync(pkgPath)) {
          throw new Error(
            `Fichier server_packages.sii manquant ! Ouvre ${game.name}, tape "export_server_packages" dans la console du jeu, puis copie server_packages.sii et server_packages.dat dans : ${path.dirname(pkgPath)}`
          );
        }
        args = ['-nosingle', '-homedir', path.join(dir, 'userdata'), '-server', 'server_packages.sii', '-server_cfg', 'server_config.sii'];
        break;
      }
      case 'kf2':
        args = [
          `${opts.map || 'KF-BurningParis'}?Difficulty=${opts.difficulty || '1'}?GameLength=${opts.gameLength || '1'}?MaxPlayers=${srv.maxPlayers}?Port=${srv.port}?QueryPort=27015${srv.password ? `?GamePassword=${srv.password}` : ''}`,
        ];
        break;
      case 'wreckfest':
        args = ['-s', `server_config=${path.join(dir, 'server_config.cfg')}`];
        break;
      case 'arma3':
        args = [
          `-port=${srv.port}`,
          `-config=${path.join(dir, 'server.cfg')}`,
          `-profiles=${path.join(dir, 'profiles')}`,
          '-world=empty',
        ];
        break;
      case 'arma-reforger':
        args = [
          '-config',
          path.join(dir, 'config.json'),
          '-profile',
          path.join(dir, 'profile'),
          '-maxFPS',
          '60',
        ];
        break;
      case 'tmodloader':
        args = ['-server', '-config', path.join(dir, 'serverconfig.txt')];
        break;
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
        // SessionName est déjà écrit dans GameUserSettings.ini (évite de casser l'URL UE si le nom a des espaces !)
        args = [
          `${opts.map || 'TheIsland'}?listen?Port=${srv.port}?QueryPort=27015?MaxPlayers=${srv.maxPlayers}${srv.password ? `?ServerPassword=${srv.password}` : ''}${activeMods.length ? `?GameModIds=${activeMods.join(',')}` : ''}`,
          '-server',
          '-log',
        ];
        break;
      }
      case 'ark-sa': {
        const activeMods = getActiveWorkshopIds(srv);
        args = [
          `${opts.map || 'TheIsland_WP'}?listen?Port=${srv.port}?MaxPlayers=${srv.maxPlayers}${srv.password ? `?ServerPassword=${srv.password}` : ''}`,
          '-WinLiveMaxPlayers=' + srv.maxPlayers,
          ...(opts.crossplay !== false ? ['-ServerPlatform=ALL'] : ['-ServerPlatform=PC']),
          ...(opts.battleye ? [] : ['-NoBattlEye']),
          ...(activeMods.length ? [`-mods=${activeMods.join(',')}`] : []),
        ];
        break;
      }
      case 'source':
      case 'goldsrc': {
        const modMap = {
          'garrys-mod': { mod: 'garrysmod', map: 'gm_flatgrass' },
          l4d2: { mod: 'left4dead2', map: 'c1m1_hotel' },
          tf2: { mod: 'tf', map: 'ctf_2fort' },
          'cs-source': { mod: 'cstrike', map: 'de_dust2' },
          'dod-source': { mod: 'dod', map: 'dod_avalanche' },
          'hl2-dm': { mod: 'hl2mp', map: 'dm_lockdown' },
          'insurgency-2014': { mod: 'insurgency', map: 'ministry' },
          nmrih: { mod: 'nmrih', map: 'nmo_broadway' },
          'cs-16': { mod: 'cstrike', map: 'de_dust2' },
          'sven-coop': { mod: 'svencoop', map: '_server_start' },
        };
        const info = modMap[game.id] || { mod: 'cstrike', map: 'de_dust2' };
        args = [
          '-console',
          '-game',
          info.mod,
          '-port',
          String(srv.port),
          '+maxplayers',
          String(srv.maxPlayers),
          '+map',
          opts.map || info.map,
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
      case 'insurgency-sandstorm':
        args = [`Oilfield?Scenario=Scenario_Refinery_Checkpoint_Security?MaxPlayers=${srv.maxPlayers}`, `-Port=${srv.port}`, `-QueryPort=${srv.port + 1}`, '-log'];
        break;
      case 'chivalry':
        args = [`server`, `AOCFFA-Moor_p?steamsockets?Port=${srv.port}?QueryPort=${srv.port + 1}`, '-seekfreeloadingserver'];
        break;
      case 'rising-storm-2':
        args = [`VNTE-CuChi?Port=${srv.port}?QueryPort=${srv.port + 1}?MaxPlayers=${srv.maxPlayers}`, '-log'];
        break;
      case 'subsistence':
        args = ['server', `ColdMap1?steamsockets?Port=${srv.port}?QueryPort=${srv.port + 1}`];
        break;
      case 'empyrion':
        args = ['-batchmode', '-nographics', '-dedicated', 'dedicated.yaml'];
        break;
      case 'avorion':
        args = ['--galaxy-name', 'MondePotes', '--port', String(srv.port), '--max-players', String(srv.maxPlayers), '--server-name', srv.name];
        break;
      case 'stationeers':
        args = ['-batchmode', '-nographics', '-loadworld=MondePotes', '-settings', 'StartLocalHost', 'true', 'ServerName', srv.name, 'ServerPort', String(srv.port), 'ServerMaxPlayers', String(srv.maxPlayers)];
        break;
      case 'hurtworld':
        args = ['-batchmode', '-nographics', '-exec', `host ${srv.port};servername ${srv.name};maxplayers ${srv.maxPlayers}`];
        break;
      case 'holdfast':
        args = ['-startserver', '-batchmode', '-nographics'];
        break;
      case 'unity-generic':
        args = ['-batchmode', '-nographics'];
        break;
      case 'humanitz':
      case 'nightingale':
      case 'unreal-generic':
        args = ['-log', `-Port=${srv.port}`, `-QueryPort=${srv.port + 1}`, `-MaxPlayers=${srv.maxPlayers}`];
        break;
      default:
        args = [`-Port=${srv.port}`];
        break;
    }

    // Injecter arguments de lancement personnalisés & variables d'environnement personnalisées (Mode Pro)
    if (srv.customArgs && typeof srv.customArgs === 'string') {
      const parsedExtra = srv.customArgs.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
      for (const tok of parsedExtra) {
        args.push(tok.replace(/^"|"$/g, ''));
      }
    }
    if (srv.customEnv && typeof srv.customEnv === 'string') {
      env = { ...(env || {}) };
      for (const rawLine of srv.customEnv.split(/\r?\n/)) {
        const idx = rawLine.indexOf('=');
        if (idx > 0) {
          const k = rawLine.slice(0, idx).trim();
          const v = rawLine.slice(idx + 1).trim();
          if (k) env[k] = v;
        }
      }
    }

    return { command, args, cwd: finalCwd, env };
  }

  _applyCpuPriority(pid, priority = 'normal') {
    if (!pid) return;
    try {
      const map = {
        low: os.constants.priority.PRIORITY_BELOW_NORMAL,
        normal: os.constants.priority.PRIORITY_NORMAL,
        above: os.constants.priority.PRIORITY_ABOVE_NORMAL,
        high: os.constants.priority.PRIORITY_HIGH,
      };
      const val = map[priority] ?? os.constants.priority.PRIORITY_NORMAL;
      os.setPriority(pid, val);
    } catch {
      // ignorer si Windows refuse la priorité haute sans admin
    }
  }

  async restartServer(serverId) {
    if (this.processes.has(serverId)) {
      await this.stopServer(serverId, 'Redémarrage du serveur...');
    }
    await new Promise((r) => setTimeout(r, 800));
    return this.startServer(serverId);
  }

  async autoStartServers() {
    const toStart = this.servers.filter((s) => s.installed && s.autoStart);
    for (const srv of toStart) {
      try {
        this._pushLog(srv.id, 'Démarrage automatique activé — lancement du serveur...');
        await this.startServer(srv.id);
      } catch {}
    }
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

    // Mise à jour automatique SteamCMD au démarrage si activée
    if (srv.autoUpdateOnStart && game.provider === 'steamcmd') {
      try {
        this._pushLog(serverId, 'Mise à jour automatique SteamCMD avant démarrage...');
        await this.installServer(serverId);
      } catch (e) {
        this._pushLog(serverId, `Mise à jour ignorée (${e.message}), tentative de démarrage...`, 'warn');
      }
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
      const spawnEnv = spec.env ? { ...process.env, ...spec.env } : process.env;

      const proc = isBatch
        ? spawn('cmd.exe', ['/c', spec.command, ...spec.args], {
            cwd: spec.cwd,
            env: spawnEnv,
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'pipe'],
          })
        : spawn(spec.command, spec.args, {
            cwd: spec.cwd,
            env: spawnEnv,
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'pipe'],
          });

      this.processes.set(serverId, proc);
      st.pid = proc.pid;
      this._applyCpuPriority(proc.pid, srv.cpuPriority || 'normal');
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

          // Watchdog : redémarrage automatique si crash pendant la partie (pas au boot initial en boucle)
          if (!wasStarting && srv.autoRestartOnCrash) {
            const now = Date.now();
            const recent = (this.crashHistory.get(serverId) || []).filter((t) => now - t < 10 * 60 * 1000);
            if (recent.length < 3) {
              recent.push(now);
              this.crashHistory.set(serverId, recent);
              this._pushLog(
                serverId,
                `Watchdog : crash détecté ! Redémarrage automatique dans 5 secondes (tentative ${recent.length}/3)...`,
                'warn'
              );
              this._notifyDiscordStop(srv, game, `Crash détecté — redémarrage automatique (${recent.length}/3)...`);
              setTimeout(() => {
                if (!this.processes.has(serverId)) {
                  this.startServer(serverId).catch(() => {});
                }
              }, 5000);
            } else {
              this._pushLog(
                serverId,
                `Watchdog : 3 crashs en moins de 10 min, arrêt du redémarrage automatique pour protéger ton PC.`,
                'error'
              );
            }
          }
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
    const rTimer = this.scheduledRestartTimers.get(serverId);
    if (rTimer) {
      clearInterval(rTimer);
      this.scheduledRestartTimers.delete(serverId);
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

    // 3. Redémarrage planifié automatique (toutes les X heures)
    const restartHours = Number(srv.scheduledRestartHours || 0);
    if (restartHours >= 1) {
      const rTimer = setInterval(() => {
        if (!this.processes.has(serverId)) return;
        this._pushLog(
          serverId,
          `Redémarrage planifié (toutes les ${restartHours}h) : sauvegarde et relance propre...`,
          'warn'
        );
        this.restartServer(serverId).catch(() => {});
      }, restartHours * 60 * 60 * 1000);
      this.scheduledRestartTimers.set(serverId, rTimer);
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
    const appSettings = this.getSettings() || {};
    const maxKeep = Math.max(1, Number(srv.maxBackups || appSettings.maxBackupsPerServer || 15));
    const allBackups = [backupEntry, ...(srv.backups || [])];
    const pruned = allBackups.slice(maxKeep);
    for (const old of pruned) {
      try {
        if (old.path && fs.existsSync(old.path)) fs.unlinkSync(old.path);
      } catch {}
    }
    srv.backups = allBackups.slice(0, maxKeep);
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
