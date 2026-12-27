const { app, BrowserWindow, ipcMain, shell, dialog, clipboard, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { CATEGORIES } = require('./catalog/games');
const catalogSync = require('./services/catalogSync');
const { scanInstalledGames } = require('./services/gameDetector');
const {
  getSystemInfo,
  getBaseDataDir,
  getStorageStats,
  getToolsStatus,
  ensureSteamCmd,
  ensureJava,
  ensurePlayitAgent,
} = require('./services/runtimeManager');
const { NetworkManager } = require('./services/networkManager');
const { ServerManager } = require('./services/serverManager');
const { SharePackManager } = require('./services/sharePackManager');
const modManager = require('./services/modManager');
const discordNotifier = require('./services/discordNotifier');

let mainWindow = null;
let tray = null;
let forceQuit = false;

const settingsPath = path.join(getBaseDataDir(), 'settings.json');
let userSettings = {
  theme: 'indigo', // indigo | emerald | obsidian | sunset
  fontSize: 'normal', // normal | large
  uiDensity: 'comfortable', // comfortable | compact
  expertMode: false,
  launchAtStartup: false,
  minimizeToTray: true,
  desktopNotifications: true,
  autoSyncCatalog: true,
  preferredShareMode: 'playit',
  defaultRamGb: 4,
  defaultMaxPlayers: 8,
  defaultCpuPriority: 'normal', // low | normal | above | high
  maxBackupsPerServer: 15,
  serversDirOverride: '',
  customFolders: [],
  discordWebhookUrl: '',
  discordNotifyEnabled: true,
  discordNotifyStart: true,
  discordNotifyStop: true,
  discordNotifyCrash: true,
};
try {
  if (fs.existsSync(settingsPath)) {
    userSettings = { ...userSettings, ...JSON.parse(fs.readFileSync(settingsPath, 'utf8')) };
  }
} catch {}

const networkManager = new NetworkManager();
const serverManager = new ServerManager(networkManager, () => userSettings);
const sharePackManager = new SharePackManager(serverManager, networkManager);

function saveSettings() {
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(userSettings, null, 2), 'utf8');
  } catch {}
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    backgroundColor: '#0b0e17',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    title: 'SquadHost — Tes serveurs entre potes en 1 clic',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', (event) => {
    const hasRunning = serverManager.processes.size > 0;
    if (!forceQuit && userSettings.minimizeToTray !== false && hasRunning) {
      event.preventDefault();
      mainWindow.hide();
      if (tray && process.platform === 'win32') {
        try {
          tray.displayBalloon({
            title: 'SquadHost reste ouvert en arrière-plan',
            content: 'Ton serveur continue de tourner pour tes potes ! Clique sur l’icône près de l’horloge pour rouvrir.',
          });
        } catch {}
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createSystemTray() {
  if (tray) return;
  const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
  const icon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip('SquadHost — Tes serveurs entre potes');

  const rebuildMenu = () => {
    const running = serverManager.processes.size;
    const menu = Menu.buildFromTemplate([
      {
        label: 'Ouvrir SquadHost',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      {
        label: running > 0 ? `🟢 ${running} serveur(s) en ligne` : '⚪ Aucun serveur actif',
        enabled: false,
      },
      { type: 'separator' },
      {
        label: 'Arrêter tous les serveurs',
        enabled: running > 0,
        click: () => serverManager.stopAllServers(),
      },
      {
        label: 'Quitter complètement SquadHost',
        click: () => {
          forceQuit = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(menu);
  };

  rebuildMenu();
  serverManager.on('server-update', rebuildMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// Mesure CPU & RAM en temps réel (100 % pur Node.js, toutes les 3 secondes)
let prevCpuTimes = null;
function computeLiveMetrics() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle;
  }
  let cpuPercent = 0;
  if (prevCpuTimes) {
    const idleDiff = idle - prevCpuTimes.idle;
    const totalDiff = total - prevCpuTimes.total;
    if (totalDiff > 0) {
      cpuPercent = Math.max(0, Math.min(100, Math.round((1 - idleDiff / totalDiff) * 100)));
    }
  }
  prevCpuTimes = { idle, total };

  const totalMemGb = +(os.totalmem() / 1024 ** 3).toFixed(1);
  const freeMemGb = +(os.freemem() / 1024 ** 3).toFixed(1);
  const usedMemGb = +(totalMemGb - freeMemGb).toFixed(1);
  const ramPercent = Math.min(100, Math.round((usedMemGb / totalMemGb) * 100));
  const health =
    cpuPercent >= 85 || ramPercent >= 88
      ? 'high'
      : cpuPercent >= 60 || ramPercent >= 70
      ? 'medium'
      : 'good';

  return { cpuPercent, usedMemGb, totalMemGb, ramPercent, health };
}

setInterval(() => {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
    mainWindow.webContents.send('system:metrics', computeLiveMetrics());
  }
}, 3000);

// Propager les événements temps réel au renderer React
serverManager.on('server-update', (server) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('server:update', server);
  }
});

serverManager.on('server-log', (payload) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('server:log', payload);
  }
});

networkManager.on('playit-update', (status) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('network:playit-update', status);
  }
});

// ========================
// IPC HANDLERS
// ========================
function registerIpc() {
  // Fenêtre personnalisée
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.handle('window:close', () => mainWindow?.close());

  // Système & Catalogue
  ipcMain.handle('app:bootstrap', async () => {
    const detected = await scanInstalledGames(userSettings.customFolders || []);
    const dyn = catalogSync.loadDynamicGames();
    return {
      catalog: catalogSync.getFullCatalog(),
      catalogSyncedAt: dyn.syncedAt,
      categories: CATEGORIES,
      system: getSystemInfo(),
      localIp: networkManager.getLocalIp(),
      detected,
      servers: serverManager.listServers(),
      friendServers: sharePackManager.listFriendServers(),
      playit: networkManager.getPlayitStatus(),
      settings: userSettings,
    };
  });

  ipcMain.handle('catalog:sync', async () => {
    const res = await catalogSync.syncWithNitradoCatalog();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('catalog:updated', {
        catalog: res.catalog,
        syncedAt: res.syncedAt,
        addedCount: res.addedCount,
      });
    }
    return res;
  });

  ipcMain.handle('games:rescan', async () => {
    return scanInstalledGames(userSettings.customFolders || []);
  });

  ipcMain.handle('games:add-folder', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Choisir un dossier contenant tes jeux',
      properties: ['openDirectory'],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const folder = res.filePaths[0];
    if (!userSettings.customFolders.includes(folder)) {
      userSettings.customFolders.push(folder);
      saveSettings();
    }
    return scanInstalledGames(userSettings.customFolders);
  });

  ipcMain.handle('games:launch', async (_, gameInfo) => {
    if (gameInfo?.launchUri) {
      await shell.openExternal(gameInfo.launchUri);
      return { ok: true };
    }
    if (gameInfo?.launchPath && fs.existsSync(gameInfo.launchPath)) {
      await shell.openPath(gameInfo.launchPath);
      return { ok: true };
    }
    if (gameInfo?.steamAppId) {
      await shell.openExternal(`steam://rungameid/${gameInfo.steamAppId}`);
      return { ok: true };
    }
    return { ok: false, error: 'Lanceur introuvable pour ce jeu.' };
  });

  // Serveurs
  ipcMain.handle('servers:list', () => serverManager.listServers());
  ipcMain.handle('servers:create', (_, payload) => serverManager.createServer(payload));
  ipcMain.handle('servers:update-config', (_, serverId, updates) => {
    const updated = serverManager.updateServerConfig(serverId, updates);
    if (updates && updates.allowClone === false) {
      sharePackManager.stopDirectShare(serverId);
    }
    return updated;
  });
  ipcMain.handle('servers:install', (_, serverId) => serverManager.installServer(serverId));
  ipcMain.handle('servers:start', (_, serverId) => serverManager.startServer(serverId));
  ipcMain.handle('servers:stop', async (_, serverId) => {
    sharePackManager.stopDirectShare(serverId);
    return serverManager.stopServer(serverId);
  });
  ipcMain.handle('servers:restart', async (_, serverId) => {
    sharePackManager.stopDirectShare(serverId);
    return serverManager.restartServer(serverId);
  });
  ipcMain.handle('servers:command', (_, serverId, cmd) => serverManager.sendCommand(serverId, cmd));
  ipcMain.handle('servers:logs', (_, serverId) => serverManager.getServerLogs(serverId));
  ipcMain.handle('servers:clear-logs', (_, serverId) => serverManager.clearServerLogs(serverId));
  ipcMain.handle('servers:backup', (_, serverId) => serverManager.createBackup(serverId));
  ipcMain.handle('servers:restore-backup', (_, serverId, backupId) =>
    serverManager.restoreBackup(serverId, backupId)
  );
  ipcMain.handle('servers:player-action', (_, serverId, action, playerName, targetPlayer) =>
    serverManager.runPlayerAction(serverId, action, playerName, targetPlayer)
  );
  ipcMain.handle('servers:whitelist-add', (_, serverId, playerName) =>
    serverManager.addWhitelistPlayer(serverId, playerName)
  );
  ipcMain.handle('servers:whitelist-remove', (_, serverId, playerName) =>
    serverManager.removeWhitelistPlayer(serverId, playerName)
  );
  ipcMain.handle('servers:delete', (_, serverId, deleteFiles) =>
    serverManager.deleteServer(serverId, deleteFiles)
  );
  ipcMain.handle('servers:open-folder', (_, serverId) => {
    const srv = serverManager.getServerById(serverId);
    if (srv?.installDir && fs.existsSync(srv.installDir)) {
      shell.openPath(srv.installDir);
      return true;
    }
    return false;
  });

  ipcMain.handle('servers:config-files', (_, serverId) =>
    serverManager.listConfigFiles(serverId)
  );
  ipcMain.handle('servers:read-config-file', (_, serverId, relPath) =>
    serverManager.readConfigFile(serverId, relPath)
  );
  ipcMain.handle('servers:save-config-file', (_, serverId, relPath, content) =>
    serverManager.saveConfigFile(serverId, relPath, content)
  );
  ipcMain.handle('servers:save-parsed-config', (_, serverId, relPath, updatesMap) =>
    serverManager.saveParsedConfig(serverId, relPath, updatesMap)
  );
  ipcMain.handle('servers:reset-config-file', (_, serverId, relPath) =>
    serverManager.resetConfigFileToDefault(serverId, relPath)
  );
  ipcMain.handle('servers:search-params', (_, serverId, query) =>
    serverManager.searchAllServerParams(serverId, query)
  );

  // Mods & Plugins 1-clic
  ipcMain.handle('mods:list', (_, serverId) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    return modManager.listInstalledMods(srv, game);
  });

  ipcMain.handle('mods:search', async (_, serverId, query) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    const profile = modManager.getModProfile(srv, game);

    if (profile.provider === 'modrinth') {
      const verMatch = (srv.installedVersion || '').match(/(\d+\.\d+(?:\.\d+)?)/);
      return modManager.searchModrinth({
        query: query || '',
        projectType: profile.projectType,
        loader: profile.loader,
        mcVersion: verMatch ? verMatch[1] : null,
      });
    }
    if (profile.provider === 'thunderstore') {
      return modManager.searchThunderstore(profile.community, query || '');
    }
    return [];
  });

  ipcMain.handle('mods:install-modrinth', async (_, serverId, projectIdOrSlug) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    return modManager.installModrinthProject(srv, game, projectIdOrSlug);
  });

  ipcMain.handle('mods:search-modpacks', (_, query) =>
    modManager.searchModrinthModpacks(query || '')
  );

  ipcMain.handle('mods:install-modpack', async (_, serverId, projectIdOrSlug) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    return modManager.installModrinthModpack(srv, game, projectIdOrSlug, (step, pct) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('mods:progress', { serverId, step, pct });
      }
    });
  });

  ipcMain.handle('mods:export-client-pack', async (_, serverId) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    const safeName = srv.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Enregistrer le Pack Mods pour tes potes',
      defaultPath: `Mods-Pour-Potes-${safeName}.zip`,
      filters: [{ name: 'Pack Mods (.zip)', extensions: ['zip'] }],
    });
    if (res.canceled || !res.filePath) return null;
    return modManager.exportClientModPack(srv, game, res.filePath);
  });

  ipcMain.handle('mods:install-thunderstore', async (_, serverId, pkg) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    return modManager.installThunderstorePackage(srv, game, pkg);
  });

  ipcMain.handle('mods:install-workshop', async (_, serverId, urlOrId) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    return modManager.installSteamWorkshopMod(srv, game, urlOrId);
  });

  ipcMain.handle('mods:add-local', async (_, serverId) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Choisir un fichier mod ou plugin à ajouter',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Mods & Plugins', extensions: ['jar', 'zip', 'pak', 'dll', 'mcpack', 'mcaddon'] },
        { name: 'Tous les fichiers', extensions: ['*'] },
      ],
    });
    if (res.canceled || !res.filePaths.length) return null;
    for (const filePath of res.filePaths) {
      await modManager.addLocalModFile(srv, game, filePath);
    }
    return modManager.listInstalledMods(srv, game);
  });

  ipcMain.handle('mods:toggle', (_, serverId, modId) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    return modManager.toggleMod(srv, game, modId);
  });

  ipcMain.handle('mods:remove', (_, serverId, modId) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const game = getGameById(srv.gameId);
    return modManager.removeMod(srv, game, modId);
  });

  ipcMain.handle('mods:open-folder', (_, serverId) => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) return false;
    const game = getGameById(srv.gameId);
    const profile = modManager.getModProfile(srv, game);
    const dir = path.join(srv.installDir, profile.folderName);
    fs.mkdirSync(dir, { recursive: true });
    shell.openPath(dir);
    return true;
  });

  // Partage, Export & Clonage de serveur en 1-2 clics (.squadpack)
  ipcMain.handle('pack:export-file', async (_, serverId, mode = 'full') => {
    const srv = serverManager.getServerById(serverId);
    if (!srv) throw new Error('Serveur introuvable.');
    const safeName = srv.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const suffix = mode === 'recipe' ? 'RECETTE' : 'COMPLET';
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Enregistrer le pack du serveur à partager',
      defaultPath: `${safeName}-${suffix}.squadpack.zip`,
      filters: [{ name: 'Pack SquadHost (.squadpack.zip)', extensions: ['zip'] }],
    });
    if (res.canceled || !res.filePath) return null;
    return sharePackManager.exportServerPack(serverId, res.filePath, mode);
  });

  ipcMain.handle('pack:start-share', (_, serverId, mode = 'full') =>
    sharePackManager.startDirectShare(serverId, mode)
  );

  ipcMain.handle('pack:stop-share', (_, serverId) =>
    sharePackManager.stopDirectShare(serverId)
  );

  ipcMain.handle('pack:share-status', (_, serverId) =>
    sharePackManager.getShareStatus(serverId)
  );

  ipcMain.handle('pack:pick-and-inspect', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: "Choisir le fichier .squadpack.zip du serveur d'un ami",
      properties: ['openFile'],
      filters: [{ name: 'Pack SquadHost (.zip)', extensions: ['zip'] }],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    return sharePackManager.inspectPackFile(res.filePaths[0]);
  });

  ipcMain.handle('pack:inspect-file', (_, zipPath) =>
    sharePackManager.inspectPackFile(zipPath)
  );

  ipcMain.handle('pack:download-url', (_, url) =>
    sharePackManager.downloadPackFromUrl(url)
  );

  ipcMain.handle('pack:reproduce', (_, zipPath, customName) =>
    sharePackManager.reproduceFromPack(zipPath, customName)
  );

  // Carnet "Serveurs de mes potes" (sauvegarder la partie/fiche d'un ami pour la reproduire)
  ipcMain.handle('friends:list', () => sharePackManager.listFriendServers());
  ipcMain.handle('friends:save', (_, entry) => sharePackManager.saveFriendServer(entry));
  ipcMain.handle('friends:delete', (_, id) => sharePackManager.deleteFriendServer(id));

  // Réseau (Playit.gg + UPnP + IP Locale)
  ipcMain.handle('network:playit-start', () => networkManager.startPlayit());
  ipcMain.handle('network:playit-stop', () => networkManager.stopPlayit());
  ipcMain.handle('network:playit-status', () => networkManager.getPlayitStatus());
  ipcMain.handle('network:upnp-open', (_, ports, desc) => networkManager.openUpnpPorts(ports, desc));
  ipcMain.handle('network:open-firewall', (_, ports, name) =>
    networkManager.openWindowsFirewall(ports, name)
  );
  ipcMain.handle('network:public-ip', () => networkManager.getPublicIp());

  // Paramètres globaux, stockage, outils & Discord Webhook
  ipcMain.handle('settings:update', (_, partial) => {
    const prevStartup = userSettings.launchAtStartup;
    userSettings = { ...userSettings, ...(partial || {}) };
    saveSettings();
    if (partial && 'launchAtStartup' in partial && partial.launchAtStartup !== prevStartup) {
      try {
        app.setLoginItemSettings({ openAtLogin: Boolean(userSettings.launchAtStartup) });
      } catch {}
    }
    return userSettings;
  });
  ipcMain.handle('discord:test', (_, webhookUrl) => discordNotifier.sendDiscordTest(webhookUrl));

  ipcMain.handle('app:storage-stats', () => getStorageStats(userSettings.serversDirOverride));
  ipcMain.handle('app:tools-status', () => getToolsStatus());
  ipcMain.handle('app:open-data-dir', () => {
    shell.openPath(getBaseDataDir());
    return true;
  });
  ipcMain.handle('app:pick-servers-dir', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Choisir le dossier par défaut des nouveaux serveurs',
      properties: ['openDirectory'],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    userSettings.serversDirOverride = res.filePaths[0];
    saveSettings();
    return userSettings;
  });
  ipcMain.handle('app:remove-custom-folder', async (_, folderPath) => {
    userSettings.customFolders = (userSettings.customFolders || []).filter((f) => f !== folderPath);
    saveSettings();
    const detected = await scanInstalledGames(userSettings.customFolders);
    return { settings: userSettings, detected };
  });
  ipcMain.handle('app:clean-temp-logs', () => {
    let removed = 0;
    for (const srv of serverManager.servers) {
      const logsDir = path.join(srv.installDir, 'Logs');
      if (fs.existsSync(logsDir)) {
        try {
          const files = fs
            .readdirSync(logsDir)
            .filter((f) => f.endsWith('.log') || f.endsWith('.txt'))
            .map((f) => ({ f, m: fs.statSync(path.join(logsDir, f)).mtimeMs }))
            .sort((a, b) => b.m - a.m);
          for (const old of files.slice(5)) {
            try {
              fs.unlinkSync(path.join(logsDir, old.f));
              removed++;
            } catch {}
          }
        } catch {}
      }
    }
    return { ok: true, removed };
  });
  ipcMain.handle('app:reinstall-tool', async (_, toolName) => {
    if (toolName === 'steamcmd') await ensureSteamCmd();
    else if (toolName === 'java') await ensureJava();
    else if (toolName === 'playit') await ensurePlayitAgent();
    return getToolsStatus();
  });
  ipcMain.handle('app:export-settings', async () => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Exporter les réglages de SquadHost',
      defaultPath: 'SquadHost-Reglages.json',
      filters: [{ name: 'Fichier JSON (.json)', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return null;
    fs.writeFileSync(res.filePath, JSON.stringify(userSettings, null, 2), 'utf8');
    return { ok: true, path: res.filePath };
  });
  ipcMain.handle('app:import-settings', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Importer des réglages SquadHost (.json)',
      properties: ['openFile'],
      filters: [{ name: 'Fichier JSON (.json)', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const imported = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8').replace(/^\uFEFF/, ''));
    userSettings = { ...userSettings, ...imported };
    saveSettings();
    return userSettings;
  });

  // Utilitaires
  ipcMain.handle('util:copy', (_, text) => {
    clipboard.writeText(String(text || ''));
    return true;
  });
  ipcMain.handle('util:open-external', (_, url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      return shell.openExternal(url);
    }
    return false;
  });
}

const getGameById = catalogSync.findGameInFullCatalog;

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  createSystemTray();

  // Synchronisation automatique en arrière-plan du catalogue Nitrado au démarrage !
  if (userSettings.autoSyncCatalog !== false) {
    setTimeout(() => {
      catalogSync
        .syncWithNitradoCatalog()
        .then((res) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('catalog:updated', {
              catalog: res.catalog,
              syncedAt: res.syncedAt,
              addedCount: res.addedCount,
            });
          }
        })
        .catch(() => {});
    }, 2500);
  }

  // Démarrage automatique des serveurs marqués "autoStart"
  setTimeout(() => {
    serverManager.autoStartServers().catch(() => {});
  }, 4000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

let isQuitting = false;
app.on('before-quit', async (event) => {
  if (isQuitting) return;
  event.preventDefault();
  isQuitting = true;
  try {
    sharePackManager.stopAllShares();
    networkManager.stopPlayit();
    await networkManager.closeAllUpnpPorts();
    await serverManager.stopAllServers();
  } catch {}
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
