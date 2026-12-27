import React, { useEffect, useState, useCallback } from 'react';
import TitleBar from './components/TitleBar';
import Sidebar from './components/Sidebar';
import LibraryView from './components/LibraryView';
import CatalogView from './components/CatalogView';
import ServerDashboard from './components/ServerDashboard';
import NetworkView from './components/NetworkView';
import SettingsView from './components/SettingsView';
import CreateServerModal from './components/CreateServerModal';
import SharePackModal from './components/SharePackModal';
import ReproduceModal from './components/ReproduceModal';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('library');
  const [catalog, setCatalog] = useState([]);
  const [catalogSyncedAt, setCatalogSyncedAt] = useState(null);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);
  const [categories, setCategories] = useState([]);
  const [system, setSystem] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [settings, setSettings] = useState({});
  const [modProgressByServer, setModProgressByServer] = useState({});
  const [localIp, setLocalIp] = useState('127.0.0.1');
  const [detected, setDetected] = useState({ games: [], installedCatalogIds: [], totalDetected: 0, serverReadyCount: 0 });
  const [servers, setServers] = useState([]);
  const [friendServers, setFriendServers] = useState([]);
  const [selectedServerId, setSelectedServerId] = useState(null);
  const [logsByServer, setLogsByServer] = useState({});
  const [playit, setPlayit] = useState({ state: 'stopped', claimUrl: null, tunnels: [], logs: [] });
  const [isScanning, setIsScanning] = useState(false);
  const [createModalGame, setCreateModalGame] = useState(null);
  const [sharePackServer, setSharePackServer] = useState(null);
  const [showReproduceModal, setShowReproduceModal] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  useEffect(() => {
    let unsubServer = null;
    let unsubLog = null;
    let unsubPlayit = null;
    let unsubMetrics = null;
    let unsubModProg = null;
    let unsubCatalog = null;

    async function init() {
      if (!window.squadhost) {
        setLoading(false);
        return;
      }
      try {
        const data = await window.squadhost.bootstrap();
        setCatalog(data.catalog || []);
        setCatalogSyncedAt(data.catalogSyncedAt || null);
        setCategories(data.categories || []);
        setSystem(data.system || null);
        setSettings(data.settings || {});
        setLocalIp(data.localIp || '127.0.0.1');
        setDetected(data.detected || { games: [], installedCatalogIds: [], totalDetected: 0, serverReadyCount: 0 });
        setServers(data.servers || []);
        setFriendServers(data.friendServers || []);
        setPlayit(data.playit || { state: 'stopped', tunnels: [], logs: [] });

        if (data.servers?.length > 0) {
          setSelectedServerId(data.servers[0].id);
        }
        // Si aucun jeu détecté localement mais catalogue prêt, on ouvre directement le catalogue
        if ((data.detected?.games || []).length === 0 && (data.servers || []).length === 0) {
          setActiveTab('catalog');
        }
      } catch (err) {
        showToast(`Erreur au chargement : ${err.message}`, 'error');
      } finally {
        setLoading(false);
      }

      unsubServer = window.squadhost.onServerUpdate((updated) => {
        setServers((prev) => {
          const exists = prev.some((s) => s.id === updated.id);
          if (!exists) return [updated, ...prev];
          return prev.map((s) => (s.id === updated.id ? updated : s));
        });
      });

      unsubLog = window.squadhost.onServerLog(({ serverId, entry }) => {
        setLogsByServer((prev) => {
          const next = [...(prev[serverId] || []), entry].slice(-250);
          return { ...prev, [serverId]: next };
        });
      });

      unsubPlayit = window.squadhost.onPlayitUpdate((status) => {
        setPlayit({ ...status });
      });

      unsubMetrics = window.squadhost.onSystemMetrics((m) => {
        setMetrics(m);
      });

      unsubModProg = window.squadhost.onModProgress(({ serverId, step, pct }) => {
        setModProgressByServer((prev) => ({ ...prev, [serverId]: { step, pct } }));
      });

      unsubCatalog = window.squadhost.onCatalogUpdated(({ catalog: nextCat, syncedAt }) => {
        if (Array.isArray(nextCat)) setCatalog(nextCat);
        if (syncedAt) setCatalogSyncedAt(syncedAt);
      });
    }

    init();
    return () => {
      unsubServer?.();
      unsubLog?.();
      unsubPlayit?.();
      unsubMetrics?.();
      unsubModProg?.();
      unsubCatalog?.();
    };
  }, [showToast]);

  // Appliquer le thème visuel & taille de texte en direct
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings?.theme || 'indigo');
    root.setAttribute('data-font-size', settings?.fontSize || 'normal');
  }, [settings?.theme, settings?.fontSize]);

  // Charger les logs existants quand on sélectionne un serveur
  useEffect(() => {
    if (!selectedServerId || !window.squadhost) return;
    window.squadhost.getServerLogs(selectedServerId).then((logs) => {
      setLogsByServer((prev) => ({ ...prev, [selectedServerId]: logs || [] }));
    });
  }, [selectedServerId]);

  const handleRescan = async () => {
    setIsScanning(true);
    try {
      const res = await window.squadhost.rescanGames();
      setDetected(res);
      showToast(`${res.totalDetected} jeu(x) détecté(s) sur ton PC !`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSyncCatalog = async () => {
    setIsSyncingCatalog(true);
    try {
      const res = await window.squadhost.syncCatalog();
      if (res?.catalog) setCatalog(res.catalog);
      if (res?.syncedAt) setCatalogSyncedAt(res.syncedAt);
      showToast(
        `Synchro Nitrado réussie : ${res.totalCatalogCount} jeux au total (+${res.addedCount} auto-détectés) !`
      );
    } catch (err) {
      showToast(`Synchro impossible : ${err.message}`, 'error');
    } finally {
      setIsSyncingCatalog(false);
    }
  };

  const handleAddFolder = async () => {
    const res = await window.squadhost.addCustomFolder();
    if (res) {
      setDetected(res);
      showToast('Dossier ajouté et analysé !');
    }
  };

  const handleLaunchGame = async (gameInfo) => {
    const res = await window.squadhost.launchGame(gameInfo);
    if (res?.ok) {
      showToast(`Lancement de ${gameInfo.name}...`);
    } else {
      showToast(res?.error || 'Impossible de lancer ce jeu directement.', 'error');
    }
  };

  const handleCreateServerConfirm = async (payload) => {
    try {
      const created = await window.squadhost.createServer(payload);
      setServers((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      setSelectedServerId(created.id);
      setCreateModalGame(null);
      setActiveTab('servers');
      showToast(`Serveur "${created.name}" créé ! Installation automatique en cours...`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleStartServer = async (id) => {
    try {
      await window.squadhost.startServer(id);
      showToast('Serveur en cours de démarrage !');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleStopServer = async (id) => {
    try {
      await window.squadhost.stopServer(id);
      showToast('Serveur arrêté proprement.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRestartServer = async (id) => {
    try {
      await window.squadhost.restartServer(id);
      showToast('Serveur redémarré !');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleClearLogs = async (id) => {
    await window.squadhost?.clearServerLogs(id);
    setLogsByServer((prev) => ({ ...prev, [id]: [] }));
    showToast('Console vidée.');
  };

  const handleRemoveFolder = async (folderPath) => {
    const res = await window.squadhost?.removeCustomFolder(folderPath);
    if (res) {
      setSettings(res.settings);
      setDetected(res.detected);
      showToast('Dossier retiré.');
    }
  };

  const handleReinstallServer = async (id) => {
    try {
      window.squadhost.installServer(id);
      showToast('Mise à jour / vérification des fichiers lancée !');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSendCommand = async (id, cmd) => {
    try {
      await window.squadhost.sendCommand(id, cmd);
      showToast(`Commande envoyée : ${cmd}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateConfig = async (id, updates) => {
    try {
      await window.squadhost.updateServerConfig(id, updates);
      showToast('Réglages enregistrés !');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateBackup = async (id) => {
    try {
      const b = await window.squadhost.createBackup(id);
      showToast(`Sauvegarde créée (${b.sizeMb} Mo) !`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRestoreBackup = async (id, backupId) => {
    try {
      await window.squadhost.restoreBackup(id, backupId);
      showToast('Retour en arrière terminé ! Tu peux redémarrer ton serveur.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleOpenFirewall = async (ports, name) => {
    try {
      const res = await window.squadhost.openWindowsFirewall(ports, name);
      if (res?.ok) showToast(res.message);
      else showToast(res?.error || 'Impossible d’ouvrir le pare-feu.', 'error');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateSettings = async (partial) => {
    const next = await window.squadhost.updateSettings(partial);
    setSettings(next);
  };

  const handleDeleteServer = async (id) => {
    try {
      await window.squadhost.deleteServer(id, true);
      setServers((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (selectedServerId === id) {
          setSelectedServerId(next[0]?.id || null);
        }
        return next;
      });
      showToast('Serveur supprimé.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCopy = async (text, msg = 'Copié dans le presse-papiers !') => {
    await window.squadhost?.copyText(text);
    showToast(msg);
  };

  const handleSaveFriendServer = async (entry) => {
    const saved = await window.squadhost.saveFriendServer(entry);
    setFriendServers((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
    showToast(`Serveur "${saved.name}" enregistré dans ton carnet !`);
  };

  const handleDeleteFriendServer = async (id) => {
    await window.squadhost.deleteFriendServer(id);
    setFriendServers((prev) => prev.filter((x) => x.id !== id));
    showToast('Supprimé du carnet.');
  };

  const handleReproducedServer = (created) => {
    setServers((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
    setSelectedServerId(created.id);
    setShowReproduceModal(false);
    setActiveTab('servers');
    showToast(`Serveur "${created.name}" reproduit ! Installation automatique en cours...`);
  };

  const runningCount = servers.filter(
    (s) => s.runtime?.status === 'running' || s.runtime?.status === 'starting'
  ).length;

  return (
    <div className="h-screen w-screen flex flex-col bg-bg-950 text-slate-100 overflow-hidden">
      <TitleBar system={system} metrics={metrics} runningCount={runningCount} />

      <div className="flex-1 flex min-h-0">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          detectedCount={detected.totalDetected || 0}
          servers={servers}
          catalogCount={catalog.length}
          playitState={playit?.state}
          onQuickCreate={() => setActiveTab('catalog')}
          onOpenReproduce={() => setShowReproduceModal(true)}
        />

        <main className="flex-1 overflow-y-auto p-6 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.12),_transparent_50%)]">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-400">
              <div className="w-10 h-10 rounded-full border-4 border-brand-500/30 border-t-brand-500 animate-spin" />
              <p className="text-sm font-medium">Détection de tes jeux en cours...</p>
            </div>
          ) : (
            <>
              {activeTab === 'library' && (
                <LibraryView
                  detected={detected}
                  catalog={catalog}
                  isScanning={isScanning}
                  onRescan={handleRescan}
                  onAddFolder={handleAddFolder}
                  onLaunchGame={handleLaunchGame}
                  onCreateServerForGame={(game) => setCreateModalGame(game)}
                  onGoToCatalog={() => setActiveTab('catalog')}
                />
              )}

              {activeTab === 'catalog' && (
                <CatalogView
                  catalog={catalog}
                  categories={categories}
                  installedCatalogIds={detected.installedCatalogIds}
                  system={system}
                  catalogSyncedAt={catalogSyncedAt}
                  isSyncingCatalog={isSyncingCatalog}
                  onSyncCatalog={handleSyncCatalog}
                  onCreateServerForGame={(game) => setCreateModalGame(game)}
                />
              )}

              {activeTab === 'servers' && (
                <ServerDashboard
                  servers={servers}
                  selectedServerId={selectedServerId}
                  onSelectServer={setSelectedServerId}
                  logsByServer={logsByServer}
                  playit={playit}
                  localIp={localIp}
                  metrics={metrics}
                  modProgressByServer={modProgressByServer}
                  detectedGames={detected.games}
                  onStartServer={handleStartServer}
                  onStopServer={handleStopServer}
                  onRestartServer={handleRestartServer}
                  onClearLogs={handleClearLogs}
                  onReinstallServer={handleReinstallServer}
                  appSettings={settings}
                  onSendCommand={handleSendCommand}
                  onUpdateConfig={handleUpdateConfig}
                  onCreateBackup={handleCreateBackup}
                  onRestoreBackup={handleRestoreBackup}
                  onDeleteServer={handleDeleteServer}
                  onStartPlayit={() => window.squadhost?.startPlayit()}
                  onOpenUpnp={(ports, desc) => window.squadhost?.openUpnpPorts(ports, desc)}
                  onOpenFirewall={handleOpenFirewall}
                  onLaunchGame={handleLaunchGame}
                  onCopy={handleCopy}
                  onNotify={showToast}
                  onOpenSharePack={(srv) => setSharePackServer(srv)}
                  onOpenReproduce={() => setShowReproduceModal(true)}
                  onGoToCatalog={() => setActiveTab('catalog')}
                />
              )}

              {activeTab === 'network' && (
                <NetworkView
                  playit={playit}
                  localIp={localIp}
                  servers={servers}
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  onStartPlayit={() => window.squadhost?.startPlayit()}
                  onStopPlayit={() => window.squadhost?.stopPlayit()}
                  onOpenUpnp={(ports, desc) => window.squadhost?.openUpnpPorts(ports, desc)}
                  onCopy={handleCopy}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  settings={settings}
                  system={system}
                  catalogSyncedAt={catalogSyncedAt}
                  isSyncingCatalog={isSyncingCatalog}
                  onUpdateSettings={handleUpdateSettings}
                  onAddFolder={handleAddFolder}
                  onRemoveFolder={handleRemoveFolder}
                  onSyncCatalog={handleSyncCatalog}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Assistant création serveur */}
      {createModalGame && (
        <CreateServerModal
          game={createModalGame}
          system={system}
          onClose={() => setCreateModalGame(null)}
          onConfirm={handleCreateServerConfirm}
        />
      )}

      {/* Modal Partager / Cloner un serveur */}
      {sharePackServer && (
        <SharePackModal
          server={sharePackServer}
          onClose={() => setSharePackServer(null)}
          onCopy={handleCopy}
          onNotify={showToast}
        />
      )}

      {/* Modal Reproduire le serveur d'un ami / Carnet d'amis */}
      {showReproduceModal && (
        <ReproduceModal
          catalog={catalog}
          friendServers={friendServers}
          onClose={() => setShowReproduceModal(false)}
          onReproduced={handleReproducedServer}
          onSaveFriendServer={handleSaveFriendServer}
          onDeleteFriendServer={handleDeleteFriendServer}
          onCopy={handleCopy}
          onNotify={showToast}
        />
      )}

      {/* Notification Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-2.5 text-xs font-bold backdrop-blur-md ${
            toast.type === 'error'
              ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
              : 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
