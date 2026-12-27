const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('squadhost', {
  // Contrôles fenêtre
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),

  // Données initiales & Synchro Catalogue Auto
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  syncCatalog: () => ipcRenderer.invoke('catalog:sync'),

  // Détection & lancement de jeux
  rescanGames: () => ipcRenderer.invoke('games:rescan'),
  addCustomFolder: () => ipcRenderer.invoke('games:add-folder'),
  launchGame: (gameInfo) => ipcRenderer.invoke('games:launch', gameInfo),

  // Serveurs
  listServers: () => ipcRenderer.invoke('servers:list'),
  createServer: (payload) => ipcRenderer.invoke('servers:create', payload),
  updateServerConfig: (serverId, updates) =>
    ipcRenderer.invoke('servers:update-config', serverId, updates),
  installServer: (serverId) => ipcRenderer.invoke('servers:install', serverId),
  startServer: (serverId) => ipcRenderer.invoke('servers:start', serverId),
  stopServer: (serverId) => ipcRenderer.invoke('servers:stop', serverId),
  restartServer: (serverId) => ipcRenderer.invoke('servers:restart', serverId),
  sendCommand: (serverId, cmd) => ipcRenderer.invoke('servers:command', serverId, cmd),
  getServerLogs: (serverId) => ipcRenderer.invoke('servers:logs', serverId),
  clearServerLogs: (serverId) => ipcRenderer.invoke('servers:clear-logs', serverId),
  createBackup: (serverId) => ipcRenderer.invoke('servers:backup', serverId),
  restoreBackup: (serverId, backupId) =>
    ipcRenderer.invoke('servers:restore-backup', serverId, backupId),
  playerAction: (serverId, action, playerName, targetPlayer) =>
    ipcRenderer.invoke('servers:player-action', serverId, action, playerName, targetPlayer),
  addWhitelistPlayer: (serverId, playerName) =>
    ipcRenderer.invoke('servers:whitelist-add', serverId, playerName),
  removeWhitelistPlayer: (serverId, playerName) =>
    ipcRenderer.invoke('servers:whitelist-remove', serverId, playerName),
  deleteServer: (serverId, deleteFiles) =>
    ipcRenderer.invoke('servers:delete', serverId, deleteFiles),
  openServerFolder: (serverId) => ipcRenderer.invoke('servers:open-folder', serverId),
  listConfigFiles: (serverId) => ipcRenderer.invoke('servers:config-files', serverId),
  readConfigFile: (serverId, relPath) =>
    ipcRenderer.invoke('servers:read-config-file', serverId, relPath),
  saveConfigFile: (serverId, relPath, content) =>
    ipcRenderer.invoke('servers:save-config-file', serverId, relPath, content),
  saveParsedConfig: (serverId, relPath, updatesMap) =>
    ipcRenderer.invoke('servers:save-parsed-config', serverId, relPath, updatesMap),
  resetConfigFile: (serverId, relPath) =>
    ipcRenderer.invoke('servers:reset-config-file', serverId, relPath),
  searchServerParams: (serverId, query) =>
    ipcRenderer.invoke('servers:search-params', serverId, query),

  // Mods & Plugins 1-clic
  listMods: (serverId) => ipcRenderer.invoke('mods:list', serverId),
  searchMods: (serverId, query) => ipcRenderer.invoke('mods:search', serverId, query),
  installModrinth: (serverId, slugOrId) =>
    ipcRenderer.invoke('mods:install-modrinth', serverId, slugOrId),
  searchModpacks: (query) => ipcRenderer.invoke('mods:search-modpacks', query),
  installModpack: (serverId, slugOrId) =>
    ipcRenderer.invoke('mods:install-modpack', serverId, slugOrId),
  exportClientModPack: (serverId) => ipcRenderer.invoke('mods:export-client-pack', serverId),
  installThunderstore: (serverId, pkg) =>
    ipcRenderer.invoke('mods:install-thunderstore', serverId, pkg),
  installWorkshopMod: (serverId, urlOrId) =>
    ipcRenderer.invoke('mods:install-workshop', serverId, urlOrId),
  addLocalModFile: (serverId) => ipcRenderer.invoke('mods:add-local', serverId),
  toggleMod: (serverId, modId) => ipcRenderer.invoke('mods:toggle', serverId, modId),
  removeMod: (serverId, modId) => ipcRenderer.invoke('mods:remove', serverId, modId),
  openModsFolder: (serverId) => ipcRenderer.invoke('mods:open-folder', serverId),

  // Clonage & Partage de serveur (.squadpack)
  exportServerPack: (serverId, mode) => ipcRenderer.invoke('pack:export-file', serverId, mode),
  startDirectShare: (serverId, mode) => ipcRenderer.invoke('pack:start-share', serverId, mode),
  stopDirectShare: (serverId) => ipcRenderer.invoke('pack:stop-share', serverId),
  getShareStatus: (serverId) => ipcRenderer.invoke('pack:share-status', serverId),
  pickAndInspectPack: () => ipcRenderer.invoke('pack:pick-and-inspect'),
  inspectPackFile: (zipPath) => ipcRenderer.invoke('pack:inspect-file', zipPath),
  downloadPackFromUrl: (url) => ipcRenderer.invoke('pack:download-url', url),
  reproduceFromPack: (zipPath, customName) =>
    ipcRenderer.invoke('pack:reproduce', zipPath, customName),

  // Carnet Serveurs de mes potes
  listFriendServers: () => ipcRenderer.invoke('friends:list'),
  saveFriendServer: (entry) => ipcRenderer.invoke('friends:save', entry),
  deleteFriendServer: (id) => ipcRenderer.invoke('friends:delete', id),

  // Réseau 1-clic
  startPlayit: () => ipcRenderer.invoke('network:playit-start'),
  stopPlayit: () => ipcRenderer.invoke('network:playit-stop'),
  getPlayitStatus: () => ipcRenderer.invoke('network:playit-status'),
  openUpnpPorts: (ports, desc) => ipcRenderer.invoke('network:upnp-open', ports, desc),
  openWindowsFirewall: (ports, name) => ipcRenderer.invoke('network:open-firewall', ports, name),
  getPublicIp: () => ipcRenderer.invoke('network:public-ip'),

  // Paramètres, Stockage, Outils & Discord
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  testDiscordWebhook: (url) => ipcRenderer.invoke('discord:test', url),
  getStorageStats: () => ipcRenderer.invoke('app:storage-stats'),
  getToolsStatus: () => ipcRenderer.invoke('app:tools-status'),
  openDataDir: () => ipcRenderer.invoke('app:open-data-dir'),
  pickServersDir: () => ipcRenderer.invoke('app:pick-servers-dir'),
  removeCustomFolder: (folderPath) => ipcRenderer.invoke('app:remove-custom-folder', folderPath),
  cleanTempLogs: () => ipcRenderer.invoke('app:clean-temp-logs'),
  reinstallTool: (toolName) => ipcRenderer.invoke('app:reinstall-tool', toolName),
  exportSettings: () => ipcRenderer.invoke('app:export-settings'),
  importSettings: () => ipcRenderer.invoke('app:import-settings'),

  // Utilitaires
  copyText: (text) => ipcRenderer.invoke('util:copy', text),
  openExternal: (url) => ipcRenderer.invoke('util:open-external', url),

  // Événements temps réel
  onServerUpdate: (cb) => {
    const listener = (_, data) => cb(data);
    ipcRenderer.on('server:update', listener);
    return () => ipcRenderer.removeListener('server:update', listener);
  },
  onServerLog: (cb) => {
    const listener = (_, data) => cb(data);
    ipcRenderer.on('server:log', listener);
    return () => ipcRenderer.removeListener('server:log', listener);
  },
  onPlayitUpdate: (cb) => {
    const listener = (_, data) => cb(data);
    ipcRenderer.on('network:playit-update', listener);
    return () => ipcRenderer.removeListener('network:playit-update', listener);
  },
  onSystemMetrics: (cb) => {
    const listener = (_, data) => cb(data);
    ipcRenderer.on('system:metrics', listener);
    return () => ipcRenderer.removeListener('system:metrics', listener);
  },
  onModProgress: (cb) => {
    const listener = (_, data) => cb(data);
    ipcRenderer.on('mods:progress', listener);
    return () => ipcRenderer.removeListener('mods:progress', listener);
  },
  onCatalogUpdated: (cb) => {
    const listener = (_, data) => cb(data);
    ipcRenderer.on('catalog:updated', listener);
    return () => ipcRenderer.removeListener('catalog:updated', listener);
  },
});
