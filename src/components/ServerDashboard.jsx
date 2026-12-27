import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  Copy,
  Globe,
  FolderOpen,
  Trash2,
  Save,
  Terminal,
  Sliders,
  Sparkles,
  RefreshCw,
  Send,
  ExternalLink,
  Shield,
  Users,
  Plus,
  Router,
  Gamepad2,
  Puzzle,
  Package,
  PackageOpen,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserX,
  Ban,
  Crown,
  Moon,
  Activity,
  Cpu,
  Clock,
  Search,
  ChevronDown,
  ChevronUp,
  Zap,
} from 'lucide-react';
import GameArtwork from './GameArtwork';
import ModsPanel from './ModsPanel';
import VisualConfigEditor from './VisualConfigEditor';

const STATUS_META = {
  running: { label: 'En ligne', dot: 'bg-emerald-400 animate-pulse', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  starting: { label: 'Démarrage...', dot: 'bg-amber-400 animate-pulse', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  stopping: { label: 'Arrêt...', dot: 'bg-amber-400', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  installing: { label: 'Installation...', dot: 'bg-sky-400 animate-pulse', badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  stopped: { label: 'Hors ligne', dot: 'bg-slate-500', badge: 'bg-white/5 text-slate-400 border-white/10' },
  not_installed: { label: 'Non installé', dot: 'bg-slate-500', badge: 'bg-white/5 text-slate-400 border-white/10' },
  error: { label: 'Erreur', dot: 'bg-rose-500', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

export default function ServerDashboard({
  servers,
  selectedServerId,
  onSelectServer,
  logsByServer,
  playit,
  localIp,
  metrics,
  modProgressByServer,
  detectedGames,
  onStartServer,
  onStopServer,
  onRestartServer,
  onClearLogs,
  onReinstallServer,
  appSettings,
  onSendCommand,
  onUpdateConfig,
  onCreateBackup,
  onRestoreBackup,
  onDeleteServer,
  onStartPlayit,
  onOpenUpnp,
  onOpenFirewall,
  onLaunchGame,
  onCopy,
  onNotify,
  onOpenSharePack,
  onOpenReproduce,
  onGoToCatalog,
}) {
  const [subTab, setSubTab] = useState('share'); // share | players | mods | settings | backups | console
  const [cmdInput, setCmdInput] = useState('');
  const [opPseudo, setOpPseudo] = useState('');
  const [whitelistInput, setWhitelistInput] = useState('');
  const [backingUp, setBackingUp] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [firewallBusy, setFirewallBusy] = useState(false);
  const [upnpInfo, setUpnpInfo] = useState(null);
  const [upnpBusy, setUpnpBusy] = useState(false);

  // Formulaire réglages rapides
  const selected = servers.find((s) => s.id === selectedServerId) || servers[0] || null;
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editAdminPassword, setEditAdminPassword] = useState('');
  const [editPort, setEditPort] = useState(25565);
  const [editMaxPlayers, setEditMaxPlayers] = useState(8);
  const [editRamGb, setEditRamGb] = useState(4);
  const [editCustomArgs, setEditCustomArgs] = useState('');
  const [editCustomEnv, setEditCustomEnv] = useState('');
  const [editOptions, setEditOptions] = useState({});
  const [optFilter, setOptFilter] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(Boolean(appSettings?.expertMode));
  const [logFilter, setLogFilter] = useState('all'); // all | error | success | command
  const [configRefreshKey, setConfigRefreshKey] = useState(0);
  const consoleEndRef = useRef(null);

  useEffect(() => {
    if (appSettings?.expertMode) setShowAdvanced(true);
  }, [appSettings?.expertMode]);

  useEffect(() => {
    if (selected) {
      setEditName(selected.name);
      setEditDescription(selected.description || '');
      setEditPassword(selected.password || '');
      setEditAdminPassword(selected.adminPassword || '');
      setEditPort(selected.port || selected.game?.defaultPort || 25565);
      setEditMaxPlayers(selected.maxPlayers || 8);
      setEditRamGb(selected.ramGb || 4);
      setEditCustomArgs(selected.customArgs || '');
      setEditCustomEnv(selected.customEnv || '');
      setOptFilter('');
      const defaults = {};
      (selected.game?.extraOptions || []).forEach((o) => {
        defaults[o.key] = o.default;
      });
      setEditOptions({ ...defaults, ...(selected.options || {}) });
      setUpnpInfo(null);
    }
  }, [selected?.id]);

  const logs = selected ? logsByServer[selected.id] || [] : [];
  useEffect(() => {
    if (subTab === 'console') {
      consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, subTab]);

  if (servers.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="max-w-md text-center space-y-4 p-8 rounded-2xl bg-bg-900/80 border border-white/10">
          <div className="w-16 h-16 rounded-2xl bg-brand-500/20 border border-brand-500/30 mx-auto flex items-center justify-center text-3xl">
            🚀
          </div>
          <h2 className="text-xl font-bold text-white">Aucun serveur créé pour l’instant</h2>
          <p className="text-sm text-slate-400">
            Choisis un jeu (Minecraft, Valheim, Palworld, Terraria...) et crée ton premier serveur
            privé pour tes potes en 30 secondes !
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={onGoToCatalog}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-500 hover:from-brand-500 hover:to-indigo-400 text-white font-bold text-sm inline-flex items-center gap-2 shadow-glow transition"
            >
              <Plus className="w-4 h-4" />
              Créer mon premier serveur
            </button>
            <button
              onClick={onOpenReproduce}
              className="px-5 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 font-bold text-sm inline-flex items-center gap-2 transition"
            >
              <PackageOpen className="w-4 h-4" />
              Reproduire celui d’un ami
            </button>
          </div>
        </div>
      </div>
    );
  }

  const status = selected.runtime?.status || 'stopped';
  const meta = STATUS_META[status] || STATUS_META.stopped;
  const isBusy = status === 'installing' || status === 'starting' || status === 'stopping';
  const isRunning = status === 'running' || status === 'starting';

  // Chercher si le jeu correspondant est détecté sur le PC pour bouton "Lancer le jeu"
  const matchingDetected = (detectedGames || []).find((g) => g.catalogGameId === selected.gameId);

  // Trouver une adresse publique Playit correspondante
  const playitTunnel =
    playit?.tunnels?.find((t) => t.localTarget?.endsWith(`:${selected.port}`)) ||
    playit?.tunnels?.[0] ||
    null;

  const bestAddress = playitTunnel
    ? playitTunnel.publicAddr
    : upnpInfo?.publicIp
    ? `${upnpInfo.publicIp}:${selected.port}`
    : `${localIp}:${selected.port}`;

  const handleCopyInvite = () => {
    const lines = [
      `🎮 Rejoins mon serveur ${selected.game?.name || ''} : "${selected.name}" !`,
      `🌐 Adresse : ${bestAddress}`,
      selected.password ? `🔑 Mot de passe : ${selected.password}` : null,
      selected.game?.joinInstructions ? `💡 Comment rejoindre : ${selected.game.joinInstructions}` : null,
    ].filter(Boolean);
    onCopy(lines.join('\n'), 'Invitation complète copiée ! Colle-la sur Discord à tes potes.');
  };

  const handleSendCmd = async (e) => {
    e.preventDefault();
    if (!cmdInput.trim()) return;
    await onSendCommand(selected.id, cmdInput.trim());
    setCmdInput('');
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await onUpdateConfig(selected.id, {
      name: editName,
      description: editDescription,
      password: editPassword,
      adminPassword: editAdminPassword,
      port: Number(editPort),
      maxPlayers: Number(editMaxPlayers),
      ramGb: Number(editRamGb),
      customArgs: editCustomArgs,
      customEnv: editCustomEnv,
      options: editOptions,
    });
    setConfigRefreshKey((k) => k + 1);
  };

  const handleUpnpClick = async () => {
    setUpnpBusy(true);
    try {
      const ports = [
        { port: selected.port, protocol: selected.game?.protocol || 'BOTH' },
        ...(selected.game?.additionalPorts || []),
      ];
      const res = await onOpenUpnp(ports, `SquadHost-${selected.gameId}`);
      setUpnpInfo(res);
    } finally {
      setUpnpBusy(false);
    }
  };

  const handleFirewallClick = async () => {
    setFirewallBusy(true);
    try {
      const ports = [
        { port: selected.port, protocol: selected.game?.protocol || 'BOTH' },
        ...(selected.game?.additionalPorts || []),
      ];
      await onOpenFirewall(ports, selected.game?.name || selected.name);
    } finally {
      setFirewallBusy(false);
    }
  };

  const onlinePlayers = selected.runtime?.onlinePlayers || [];

  return (
    <div className="grid grid-cols-12 gap-5 h-full min-h-0">
      {/* Colonne gauche : liste de mes serveurs */}
      <div className="col-span-12 lg:col-span-4 xl:col-span-3 space-y-2.5 overflow-y-auto pr-1">
        <div className="flex items-center justify-between px-1 mb-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Mes serveurs ({servers.length})
          </h2>
          <button
            onClick={onGoToCatalog}
            className="text-xs font-semibold text-brand-400 hover:text-brand-300 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Nouveau
          </button>
        </div>

        {servers.map((srv) => {
          const st = STATUS_META[srv.runtime?.status || 'stopped'] || STATUS_META.stopped;
          const active = srv.id === selected.id;
          return (
            <button
              key={srv.id}
              onClick={() => onSelectServer(srv.id)}
              className={`w-full text-left p-3 rounded-xl border transition flex items-center gap-3 ${
                active
                  ? 'bg-brand-500/15 border-brand-500/50 shadow-sm'
                  : 'bg-bg-900/80 border-white/10 hover:bg-bg-850'
              }`}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0"
                style={{ backgroundColor: `${srv.game?.accent || '#6366f1'}28` }}
              >
                {srv.game?.emoji || '🎮'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-white truncate">{srv.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{srv.game?.name}</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                  <span className="text-[11px] text-slate-300">{st.label}</span>
                  <span className="text-[11px] text-slate-500 ml-auto">{srv.maxPlayers} max</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Colonne droite : tableau de bord du serveur sélectionné */}
      <div className="col-span-12 lg:col-span-8 xl:col-span-9 flex flex-col gap-4 overflow-y-auto pr-1">
        {/* Carte Héro du serveur */}
        <div className="rounded-2xl bg-bg-900 border border-white/10 overflow-hidden shrink-0">
          <div className="relative">
            <GameArtwork
              bannerUrl={selected.game?.bannerUrl}
              emoji={selected.game?.emoji}
              accent={selected.game?.accent}
              name={selected.name}
              className="h-36"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-bg-950/90 via-bg-950/50 to-transparent" />

            <div className="absolute inset-0 p-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${meta.badge}`}>
                    <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-black/60 text-slate-200 border border-white/10">
                    {selected.game?.name}
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-black/60 text-slate-300 border border-white/10 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-brand-400" />
                    {onlinePlayers.length}/{selected.maxPlayers} potes
                  </span>
                </div>
                <h1 className="text-2xl font-extrabold text-white">{selected.name}</h1>
              </div>

              {/* Gros boutons principaux */}
              <div className="flex items-center gap-2.5">
                {matchingDetected && (
                  <button
                    onClick={() => onLaunchGame(matchingDetected)}
                    className="px-4 py-3 rounded-xl bg-bg-800/90 hover:bg-bg-700 text-white text-sm font-bold border border-white/15 flex items-center gap-2 transition"
                  >
                    <Gamepad2 className="w-4 h-4 text-brand-400" />
                    Lancer le jeu
                  </button>
                )}

                {!isRunning ? (
                  <button
                    onClick={() => onStartServer(selected.id)}
                    disabled={isBusy || !selected.installed}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-50 text-slate-950 text-sm font-extrabold flex items-center gap-2 shadow-glow-green transition active:scale-[0.98]"
                  >
                    <Play className="w-5 h-5 fill-slate-950" />
                    DÉMARRER
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onRestartServer?.(selected.id)}
                      disabled={isBusy}
                      className="px-4 py-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-sm font-bold flex items-center gap-2 transition active:scale-[0.98]"
                      title="Arrête proprement et relance le serveur"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Redémarrer
                    </button>
                    <button
                      onClick={() => onStopServer(selected.id)}
                      className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold flex items-center gap-2 transition active:scale-[0.98]"
                    >
                      <Square className="w-4 h-4 fill-white" />
                      ARRÊTER
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Barre de progression pendant l'installation */}
          {status === 'installing' && (
            <div className="p-4 bg-sky-500/10 border-t border-sky-500/20 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-sky-200">
                <span>{selected.runtime?.installStep || 'Installation en cours...'}</span>
                <span>{selected.runtime?.installProgress || 0}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-bg-950 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.max(4, selected.runtime?.installProgress || 0)}%` }}
                />
              </div>
            </div>
          )}

          {selected.runtime?.error && (
            <div className="p-3.5 bg-rose-500/15 border-t border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200">
              <span className="flex-1 min-w-[200px]">Erreur : {selected.runtime.error}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setSubTab('console')}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold"
                >
                  Voir la console
                </button>
                <button
                  onClick={() => (selected.installed ? onStartServer(selected.id) : onReinstallServer(selected.id))}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/30 hover:bg-rose-500/40 font-bold"
                >
                  {selected.installed ? 'Relancer' : 'Réessayer'}
                </button>
              </div>
            </div>
          )}

          {selected.gameId === 'eco' && !selected.options?.ecoUserToken && (
            <div className="p-3.5 bg-sky-500/10 border-t border-sky-500/25 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-100">
              <div className="flex-1 min-w-[240px]">
                <strong className="text-sky-300">Astuce Eco (Strange Cloud) :</strong> Sans Token, ton serveur
                démarre automatiquement en <strong>mode hors-ligne (-offline)</strong>. Pour que tes potes Steam
                rejoignent normalement en ligne, génère ton <strong>User Token</strong> gratuit sur{' '}
                <span className="underline">play.eco/account</span> et colle-le dans{' '}
                <strong>Réglages faciles → Token Serveur Eco</strong>.
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => window.squadhost?.openExternal('https://play.eco/account')}
                  className="px-3 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 text-sky-100 font-bold flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Ouvrir play.eco
                </button>
                <button
                  onClick={() => setSubTab('settings')}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold"
                >
                  Coller mon Token
                </button>
              </div>
            </div>
          )}

          {/* Barre d'onglets du serveur */}
          <div className="px-4 py-2.5 bg-bg-950/60 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'share', label: 'Inviter & Actions', icon: Sparkles },
                { id: 'players', label: `Joueurs (${onlinePlayers.length}/${selected.maxPlayers})`, icon: Users },
                { id: 'mods', label: 'Mods & Plugins', icon: Puzzle },
                { id: 'settings', label: 'Réglages faciles', icon: Sliders },
                { id: 'backups', label: `Sauvegardes (${selected.backups?.length || 0})`, icon: Save },
                { id: 'console', label: 'Console (pro)', icon: Terminal },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSubTab(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                      subTab === tab.id
                        ? 'bg-brand-600 text-white'
                        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {selected.allowClone ? (
                <button
                  onClick={() => onOpenSharePack(selected)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-xs font-bold flex items-center gap-1.5 transition"
                  title="Exporter ou partager une copie complète de ce serveur à tes potes"
                >
                  <Package className="w-3.5 h-3.5" />
                  Cloner / Exporter
                </button>
              ) : (
                <button
                  onClick={() => setSubTab('settings')}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition"
                  title="Clonage désactivé — clique pour l'activer dans Réglages faciles"
                >
                  <Package className="w-3.5 h-3.5 opacity-60" />
                  Clonage OFF
                </button>
              )}
              <button
                onClick={() => window.squadhost?.openServerFolder(selected.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
                title="Ouvrir le dossier du serveur"
              >
                <FolderOpen className="w-4 h-4" />
              </button>
              <button
                onClick={() => onReinstallServer(selected.id)}
                disabled={isRunning || isBusy}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-40 transition"
                title="Mettre à jour / vérifier les fichiers du serveur"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  if (window.confirm(`Supprimer définitivement le serveur "${selected.name}" ?`)) {
                    onDeleteServer(selected.id);
                  }
                }}
                className="p-2 rounded-lg text-rose-400 hover:text-rose-200 hover:bg-rose-500/20 transition"
                title="Supprimer ce serveur"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ONGLET 1 : INVITER MES POTES & ACTIONS RAPIDES */}
        {subTab === 'share' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Boîte Inviter mes potes */}
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-400" />
                  Inviter mes potes sur ce serveur
                </h3>
                <button
                  onClick={handleCopyInvite}
                  className="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copier l’invitation Discord
                </button>
              </div>

              {/* Adresse à copier */}
              <div className="p-3.5 rounded-xl bg-bg-950 border border-white/10 space-y-2">
                <div className="text-[11px] text-slate-400">
                  {playitTunnel
                    ? 'Adresse publique Playit.gg (partageable partout) :'
                    : upnpInfo?.publicIp
                    ? 'Adresse publique (via ta box UPnP) :'
                    : 'Adresse locale (active Playit.gg ci-dessous pour tes potes à distance) :'}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-sm font-bold text-emerald-300 break-all">
                    {bestAddress}
                  </code>
                  <button
                    onClick={() => onCopy(bestAddress, 'Adresse copiée !')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white shrink-0"
                  >
                    Copier
                  </button>
                </div>
                {selected.password && (
                  <div className="text-xs text-slate-300 pt-1 border-t border-white/5">
                    Mot de passe : <strong className="font-mono text-white">{selected.password}</strong>
                  </div>
                )}
              </div>

              {/* Boutons 1-clic Playit & UPnP */}
              <div className="flex flex-wrap gap-2">
                {playit?.state !== 'online' && !playit?.claimUrl && (
                  <button
                    onClick={onStartPlayit}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Globe className="w-4 h-4" />
                    Activer Tunnel Playit.gg (gratuit)
                  </button>
                )}

                {playit?.claimUrl && (
                  <button
                    onClick={() => window.squadhost?.openExternal(playit.claimUrl)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Relier mon tunnel Playit.gg (1 fois)
                  </button>
                )}

                <button
                  onClick={handleUpnpClick}
                  disabled={upnpBusy}
                  className="py-2.5 px-3 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-200 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Router className="w-4 h-4 text-sky-400" />
                  {upnpBusy ? 'UPnP...' : 'Ouvrir port Box'}
                </button>

                <button
                  onClick={handleFirewallClick}
                  disabled={firewallBusy}
                  className="py-2.5 px-3 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-200 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition"
                  title="Ajoute automatiquement la règle Pare-feu Windows pour le port de ce jeu"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  {firewallBusy ? 'Pare-feu...' : 'Pare-feu Windows'}
                </button>
              </div>

              {upnpInfo && !upnpInfo.ok && (
                <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5">
                  {upnpInfo.reason}
                </div>
              )}

              {/* Mode d'emploi pour les potes */}
              {selected.game?.joinInstructions && (
                <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/25 text-xs text-slate-200 leading-relaxed">
                  <strong className="text-brand-300">Comment rejoindre :</strong>{' '}
                  {selected.game.joinInstructions}
                </div>
              )}
            </div>

            {/* Boîte Actions rapides 1-clic */}
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-4">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Actions rapides (sans taper de commandes)
              </h3>

              {selected.game?.quickActions?.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {selected.game.quickActions.map((act) => (
                    <button
                      key={act.command}
                      disabled={!isRunning}
                      onClick={() => onSendCommand(selected.id, act.command)}
                      className="py-2.5 px-3 rounded-xl bg-bg-850 hover:bg-bg-800 disabled:opacity-40 text-slate-200 border border-white/10 text-xs font-semibold text-left transition"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Ce serveur se gère directement en jeu dès que tu es connecté !
                </p>
              )}

              {/* Raccourci Admin (/op) spécial Minecraft */}
              {(selected.gameId === 'minecraft-java' || selected.gameId === 'minecraft-bedrock') && (
                <div className="p-3.5 rounded-xl bg-bg-950 border border-white/10 space-y-2">
                  <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-amber-400" />
                    Donner les pouvoirs Admin (/op) à un joueur
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={opPseudo}
                      onChange={(e) => setOpPseudo(e.target.value)}
                      placeholder="Pseudo Minecraft (ex: Steve)"
                      className="flex-1 px-3 py-2 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                    />
                    <button
                      disabled={!isRunning || !opPseudo.trim()}
                      onClick={() => {
                        onSendCommand(selected.id, `op ${opPseudo.trim()}`);
                        setOpPseudo('');
                      }}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold transition"
                    >
                      Mettre Admin
                    </button>
                  </div>
                </div>
              )}

              {/* Résumé rapide + Jauge Santé PC en direct */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2.5 rounded-xl bg-bg-950 border border-white/5">
                  <div className="text-[11px] text-slate-400">Port</div>
                  <div className="font-mono font-bold text-sm text-white">{selected.port}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-bg-950 border border-white/5">
                  <div className="text-[11px] text-slate-400">RAM max</div>
                  <div className="font-bold text-sm text-white">{selected.ramGb} Go</div>
                </div>
                <div className="p-2.5 rounded-xl bg-bg-950 border border-white/5">
                  <div className="text-[11px] text-slate-400">Version</div>
                  <div className="font-bold text-xs text-emerald-300 truncate px-1 mt-0.5">
                    {selected.installedVersion || 'Auto'}
                  </div>
                </div>
              </div>

              {metrics && (
                <div className="p-3 rounded-xl bg-bg-950 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-brand-400" />
                      Santé de ton PC en direct
                    </span>
                    <span
                      className={`font-extrabold ${
                        metrics.health === 'high'
                          ? 'text-rose-400'
                          : metrics.health === 'medium'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {metrics.health === 'high'
                        ? 'Chargé'
                        : metrics.health === 'medium'
                        ? 'Modéré'
                        : 'Fluide'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span>CPU</span>
                        <span>{metrics.cpuPercent}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-bg-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            metrics.cpuPercent > 80 ? 'bg-rose-500' : 'bg-brand-500'
                          }`}
                          style={{ width: `${metrics.cpuPercent}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span>RAM</span>
                        <span>
                          {metrics.usedMemGb}/{metrics.totalMemGb} Go
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-bg-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            metrics.ramPercent > 85 ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${metrics.ramPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ONGLET 1.2 : JOUEURS EN DIRECT & WHITELIST */}
        {subTab === 'players' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Joueurs actuellement en ligne */}
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  Joueurs connectés en direct ({onlinePlayers.length}/{selected.maxPlayers})
                </h3>
              </div>

              {onlinePlayers.length === 0 ? (
                <div className="p-6 rounded-xl bg-bg-950 border border-white/5 text-center text-xs text-slate-400">
                  {isRunning
                    ? 'Aucun joueur détecté pour le moment. Dès qu’un pote rejoint, il apparaît ici avec ses boutons Admin / Exclure / Bannir !'
                    : 'Démarre le serveur pour voir tes potes connectés en direct.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {onlinePlayers.map((player) => (
                    <div
                      key={player}
                      className="p-3 rounded-xl bg-bg-950 border border-white/10 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                        <span className="font-bold text-sm text-white">{player}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            window.squadhost
                              .playerAction(selected.id, 'op', player)
                              .then(() => onNotify?.(`${player} est maintenant Admin !`))
                              .catch((e) => onNotify?.(e.message, 'error'))
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[11px] font-bold flex items-center gap-1"
                        >
                          <Crown className="w-3.5 h-3.5" /> Admin
                        </button>
                        <button
                          onClick={() =>
                            window.squadhost
                              .playerAction(selected.id, 'kick', player)
                              .then(() => onNotify?.(`${player} a été exclu.`))
                              .catch((e) => onNotify?.(e.message, 'error'))
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-bold flex items-center gap-1"
                        >
                          <UserX className="w-3.5 h-3.5" /> Exclure
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Bannir définitivement ${player} ?`)) {
                              window.squadhost
                                .playerAction(selected.id, 'ban', player)
                                .then(() => onNotify?.(`${player} a été banni.`))
                                .catch((e) => onNotify?.(e.message, 'error'));
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[11px] font-bold flex items-center gap-1"
                        >
                          <Ban className="w-3.5 h-3.5" /> Ban
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Liste blanche (Whitelist — uniquement mes potes) */}
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-4">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-brand-400" />
                    Liste blanche (uniquement mes potes)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Si activé, seuls les pseudos de cette liste peuvent entrer sur ton serveur.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(selected.whitelistEnabled)}
                  onChange={(e) =>
                    onUpdateConfig(selected.id, { whitelistEnabled: e.target.checked })
                  }
                  className="mt-1 w-5 h-5 accent-brand-500 cursor-pointer shrink-0"
                />
              </label>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!whitelistInput.trim()) return;
                  try {
                    await window.squadhost.addWhitelistPlayer(selected.id, whitelistInput.trim());
                    setWhitelistInput('');
                    onNotify?.('Ami ajouté à la liste blanche !');
                  } catch (err) {
                    onNotify?.(err.message, 'error');
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={whitelistInput}
                  onChange={(e) => setWhitelistInput(e.target.value)}
                  placeholder="Pseudo de ton ami (ex: AlexGaming)"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-bg-950 border border-white/10 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold"
                >
                  Ajouter
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {(selected.whitelistPlayers || []).length === 0 ? (
                  <span className="text-xs text-slate-500">Aucun pseudo ajouté pour l’instant.</span>
                ) : (
                  selected.whitelistPlayers.map((p) => (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500/15 border border-brand-500/30 text-xs font-bold text-brand-200"
                    >
                      {p}
                      <button
                        onClick={() => window.squadhost.removeWhitelistPlayer(selected.id, p)}
                        className="text-rose-300 hover:text-rose-200 ml-1"
                        title="Retirer"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ONGLET 1.5 : MODS & PLUGINS EN 1 CLIC */}
        {subTab === 'mods' && (
          <ModsPanel
            server={selected}
            isRunning={isRunning}
            modProgress={modProgressByServer?.[selected.id]}
            onNotify={onNotify}
          />
        )}

        {/* ONGLET 2 : RÉGLAGES FACILES */}
        {subTab === 'settings' && (
          <div className="space-y-4">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-white text-base">
                    Réglages faciles — {selected.game?.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Modifie la récolte, l’XP, la difficulté, le monde et les règles de ta partie sans éditer de code !
                  </p>
                </div>
                {isRunning && (
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Arrête le serveur pour enregistrer les réglages du jeu
                  </span>
                )}
              </div>

              {/* PROFILS 1-CLIC (Détente / Équilibré / Officiel / Hardcore) */}
              {(selected.game?.quickProfiles || []).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    Profils rapides 1-clic (règle automatiquement la récolte, l’XP et la difficulté !)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {selected.game.quickProfiles.map((prof) => (
                      <button
                        key={prof.id}
                        type="button"
                        disabled={isRunning}
                        onClick={async () => {
                          const nextOpts = { ...editOptions, ...prof.options };
                          setEditOptions(nextOpts);
                          await onUpdateConfig(selected.id, {
                            name: editName,
                            password: editPassword,
                            maxPlayers: Number(editMaxPlayers),
                            ramGb: Number(editRamGb),
                            options: nextOpts,
                          });
                          setConfigRefreshKey((k) => k + 1);
                          onNotify?.(`Profil « ${prof.label} » appliqué au serveur !`);
                        }}
                        className="text-left p-3 rounded-xl bg-bg-950 hover:bg-brand-500/15 disabled:opacity-40 border border-white/10 hover:border-brand-400/50 transition space-y-1"
                      >
                        <div className="font-extrabold text-xs text-white">{prof.label}</div>
                        <p className="text-[11px] text-slate-400 leading-snug">{prof.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Paramètres généraux & Réseau */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-1">Nom du serveur</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-bg-950 border border-white/10 text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 font-semibold mb-1">
                    Description / Message de bienvenue (MOTD)
                  </label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Serveur privé entre potes (SquadHost)"
                    className="w-full px-3.5 py-2 rounded-xl bg-bg-950 border border-white/10 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-1">Mot de passe joueur</label>
                  <input
                    type="text"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="Vide = libre"
                    className="w-full px-3.5 py-2 rounded-xl bg-bg-950 border border-white/10 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-1">
                    Mot de passe Admin / RCON
                  </label>
                  <input
                    type="text"
                    value={editAdminPassword}
                    onChange={(e) => setEditAdminPassword(e.target.value)}
                    placeholder="Pour commandes admin en jeu"
                    className="w-full px-3.5 py-2 rounded-xl bg-bg-950 border border-white/10 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-1">
                    Port du serveur ({selected.game?.protocol || 'UDP/TCP'})
                  </label>
                  <input
                    type="number"
                    min={1024}
                    max={65535}
                    value={editPort}
                    onChange={(e) => setEditPort(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-bg-950 border border-white/10 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-1">
                    Places max : <strong className="text-brand-300">{editMaxPlayers} potes</strong>
                  </label>
                  <input
                    type="range"
                    min={2}
                    max={Math.max(selected.game?.maxPlayersLimit || 10, 20)}
                    value={editMaxPlayers}
                    onChange={(e) => setEditMaxPlayers(Number(e.target.value))}
                    className="w-full accent-brand-500 mt-2"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-1">RAM allouée (Go)</label>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={editRamGb}
                    onChange={(e) => setEditRamGb(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-bg-950 border border-white/10 text-xs text-white"
                  />
                </div>
              </div>

              {/* RÉGLAGES DE GAMEPLAY SPÉCIFIQUES AU JEU (Récolte, XP, Météorite, Monde, Difficulté...) */}
              {(selected.game?.extraOptions || []).length > 0 && (
                <div className="p-4 rounded-2xl bg-bg-950/90 border border-brand-500/30 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-bold text-brand-300 flex items-center gap-2">
                      <Sliders className="w-4 h-4" />
                      Paramètres de la partie ({selected.game.name} — {selected.game.extraOptions.length} réglages)
                    </div>
                    {selected.game.extraOptions.length > 6 && (
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={optFilter}
                          onChange={(e) => setOptFilter(e.target.value)}
                          placeholder="Filtrer un réglage..."
                          className="pl-8 pr-3 py-1 rounded-lg bg-bg-900 border border-white/10 text-xs text-white w-48"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selected.game.extraOptions
                      .filter(
                        (opt) =>
                          !optFilter.trim() ||
                          opt.label.toLowerCase().includes(optFilter.trim().toLowerCase()) ||
                          opt.key.toLowerCase().includes(optFilter.trim().toLowerCase())
                      )
                      .map((opt) => (
                      <div
                        key={opt.key}
                        className={`p-3 rounded-xl bg-bg-900 border border-white/10 flex items-center justify-between gap-3 ${
                          opt.key === 'ecoUserToken' || opt.key === 'dstToken'
                            ? 'md:col-span-2 flex-col sm:flex-row sm:items-center'
                            : ''
                        }`}
                      >
                        <label className="text-xs font-semibold text-slate-200 leading-snug">
                          {opt.label}
                        </label>
                        {opt.type === 'select' && (
                          <select
                            value={String(editOptions[opt.key] ?? opt.default)}
                            onChange={(e) =>
                              setEditOptions({ ...editOptions, [opt.key]: e.target.value })
                            }
                            className="px-3 py-1.5 rounded-lg bg-bg-950 border border-white/15 text-xs text-white max-w-[210px]"
                          >
                            {opt.options.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        )}
                        {opt.type === 'toggle' && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditOptions({
                                ...editOptions,
                                [opt.key]: !(editOptions[opt.key] ?? opt.default),
                              })
                            }
                            className={`w-12 h-6 rounded-full transition relative shrink-0 ${
                              editOptions[opt.key] ?? opt.default
                                ? 'bg-emerald-500'
                                : 'bg-slate-700'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full bg-white absolute top-1 transition ${
                                editOptions[opt.key] ?? opt.default ? 'left-7' : 'left-1'
                              }`}
                            />
                          </button>
                        )}
                        {opt.type === 'text' && (
                          <input
                            type="text"
                            value={editOptions[opt.key] ?? ''}
                            onChange={(e) =>
                              setEditOptions({ ...editOptions, [opt.key]: e.target.value })
                            }
                            placeholder={opt.placeholder || 'Optionnel'}
                            className={`${
                              opt.key === 'ecoUserToken' || opt.key === 'dstToken'
                                ? 'w-full sm:w-80'
                                : 'w-40'
                            } px-3 py-1.5 rounded-lg bg-bg-950 border border-white/15 text-xs text-white`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AUTOMATISATION & STABILITÉ (Nitrado / VeryGames Pro) */}
              <div className="p-4 rounded-2xl bg-bg-950/90 border border-white/10 space-y-3">
                <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Zap className="w-4 h-4" />
                  Automatisation, Stabilité & Partage (modifiables à chaud)
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-900 border border-white/10 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white">Watchdog anti-crash</div>
                      <div className="text-[11px] text-slate-400">Relance automatiquement si le serveur plante.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={selected.autoRestartOnCrash !== false}
                      onChange={(e) => onUpdateConfig(selected.id, { autoRestartOnCrash: e.target.checked })}
                      className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-900 border border-white/10 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white">Démarrage auto avec SquadHost</div>
                      <div className="text-[11px] text-slate-400">Démarre tout seul dès que tu ouvres le logiciel.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(selected.autoStart)}
                      onChange={(e) => onUpdateConfig(selected.id, { autoStart: e.target.checked })}
                      className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                    />
                  </label>

                  {selected.game?.provider === 'steamcmd' && (
                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-900 border border-white/10 cursor-pointer">
                      <div>
                        <div className="text-xs font-bold text-white">Mise à jour auto SteamCMD</div>
                        <div className="text-[11px] text-slate-400">Vérifie les mises à jour du jeu avant chaque lancement.</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(selected.autoUpdateOnStart)}
                        onChange={(e) => onUpdateConfig(selected.id, { autoUpdateOnStart: e.target.checked })}
                        className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                      />
                    </label>
                  )}

                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-900 border border-white/10">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-brand-400 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-white">Redémarrage planifié</div>
                        <div className="text-[11px] text-slate-400">Libère la RAM périodiquement.</div>
                      </div>
                    </div>
                    <select
                      value={selected.scheduledRestartHours ?? 0}
                      onChange={(e) =>
                        onUpdateConfig(selected.id, { scheduledRestartHours: Number(e.target.value) })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-bg-950 border border-white/15 text-xs text-white"
                    >
                      <option value={0}>Désactivé</option>
                      <option value={6}>Toutes les 6h</option>
                      <option value={12}>Toutes les 12h</option>
                      <option value={24}>Toutes les 24h</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-900 border border-white/10">
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-brand-400 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-white">Mise en veille auto</div>
                        <div className="text-[11px] text-slate-400">Éteint si personne ne joue.</div>
                      </div>
                    </div>
                    <select
                      value={selected.idleStopMinutes ?? 0}
                      onChange={(e) =>
                        onUpdateConfig(selected.id, { idleStopMinutes: Number(e.target.value) })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-bg-950 border border-white/15 text-xs text-white"
                    >
                      <option value={0}>Désactivée</option>
                      <option value={30}>30 min vide</option>
                      <option value={60}>1 heure vide</option>
                      <option value={120}>2 heures vide</option>
                    </select>
                  </div>

                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-900 border border-white/10 hover:border-emerald-500/40 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        Autoriser le clonage par mes potes
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                            selected.allowClone
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {selected.allowClone ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">Export .squadpack + partage direct.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(selected.allowClone)}
                      onChange={(e) => onUpdateConfig(selected.id, { allowClone: e.target.checked })}
                      className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>

              {/* RÉGLAGES AVANCÉS / EXPERT (CPU, CLI, ENV, RÉTENTION) */}
              <div className="rounded-2xl bg-bg-950/90 border border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-200 hover:bg-white/5 transition"
                >
                  <span className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-brand-400" />
                    Options Avancées / Expert (Priorité CPU, arguments de lancement, variables d’environnement)
                  </span>
                  {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showAdvanced && (
                  <div className="p-4 pt-1 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs text-slate-300 font-semibold mb-1">
                        Priorité CPU Windows de ce serveur
                      </label>
                      <select
                        value={selected.cpuPriority || 'normal'}
                        onChange={(e) => onUpdateConfig(selected.id, { cpuPriority: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-bg-900 border border-white/15 text-xs text-white"
                      >
                        <option value="low">Basse (laisse tout le CPU à ton jeu)</option>
                        <option value="normal">Normale (Recommandé)</option>
                        <option value="above">Au-dessus de la normale (Serveur très fluide)</option>
                        <option value="high">Haute (Priorité maximale)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 font-semibold mb-1">
                        Nombre max de sauvegardes conservées
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={selected.maxBackups ?? 15}
                        onChange={(e) =>
                          onUpdateConfig(selected.id, { maxBackups: Number(e.target.value) || 15 })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-bg-900 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 font-semibold mb-1">
                        Arguments de lancement supplémentaires (CLI)
                      </label>
                      <input
                        type="text"
                        value={editCustomArgs}
                        onChange={(e) => setEditCustomArgs(e.target.value)}
                        placeholder="Ex: -NoBattlEye -crossplay +server.pve true"
                        className="w-full px-3 py-2 rounded-xl bg-bg-900 border border-white/15 text-xs text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 font-semibold mb-1">
                        Variables d’environnement (1 par ligne : CLE=VALEUR)
                      </label>
                      <textarea
                        rows={2}
                        value={editCustomEnv}
                        onChange={(e) => setEditCustomEnv(e.target.value)}
                        placeholder="Ex: STEAM_COMPAT=1"
                        className="w-full px-3 py-2 rounded-xl bg-bg-900 border border-white/15 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={isRunning}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-500 hover:from-brand-500 hover:to-indigo-400 disabled:opacity-40 text-white text-xs font-extrabold shadow-glow transition"
                >
                  Enregistrer et appliquer au serveur
                </button>
                {isRunning && (
                  <span className="text-[11px] text-amber-300">
                    Les interrupteurs ci-dessus s’appliquent en direct ; arrête le serveur pour changer le port, la RAM ou les réglages du jeu.
                  </span>
                )}
              </div>
            </form>

            {/* ÉDITEUR VISUEL UNIVERSEL 100 % FRANÇAIS DE TOUS LES PARAMÈTRES DU JEU */}
            <VisualConfigEditor
              server={selected}
              isRunning={isRunning}
              refreshKey={configRefreshKey}
              onNotify={onNotify}
            />
          </div>
        )}

        {/* ONGLET 3 : SAUVEGARDES 1-CLIC + RESTAURATION + AUTO-BACKUP */}
        {subTab === 'backups' && (
          <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-white text-sm">Sauvegardes & Retour en arrière</h3>
                <p className="text-xs text-slate-400">
                  Sauvegarde automatique intégrée + restauration en 1 clic si quelqu’un casse la map !
                </p>
              </div>
              <button
                disabled={backingUp || !selected.installed}
                onClick={async () => {
                  setBackingUp(true);
                  try {
                    await onCreateBackup(selected.id);
                  } finally {
                    setBackingUp(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center gap-2 transition"
              >
                <Save className="w-4 h-4" />
                {backingUp ? 'Sauvegarde...' : 'Sauvegarder maintenant'}
              </button>
            </div>

            {/* Options de sauvegarde automatique */}
            <div className="p-3.5 rounded-xl bg-bg-950 border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-200">Sauvegarde auto :</span>
                <select
                  value={selected.autoBackupMinutes ?? 60}
                  onChange={(e) =>
                    onUpdateConfig(selected.id, { autoBackupMinutes: Number(e.target.value) })
                  }
                  className="px-3 py-1.5 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                >
                  <option value={0}>Désactivée</option>
                  <option value={30}>Toutes les 30 min</option>
                  <option value={60}>Toutes les heures (Recommandé)</option>
                  <option value={120}>Toutes les 2 heures</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.backupOnStop !== false}
                  onChange={(e) =>
                    onUpdateConfig(selected.id, { backupOnStop: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
                <span>Sauvegarder automatiquement à chaque arrêt</span>
              </label>
            </div>

            {(selected.backups || []).length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-bg-950 border border-white/5 text-xs text-slate-400">
                Aucune sauvegarde pour le moment. Clique sur “Sauvegarder maintenant” pour créer un point de retour !
              </div>
            ) : (
              <div className="space-y-2">
                {selected.backups.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-bg-950 border border-white/10 text-xs"
                  >
                    <div>
                      <div className="font-mono font-semibold text-white">{b.fileName}</div>
                      <div className="text-slate-400">
                        {new Date(b.createdAt).toLocaleString('fr-FR')} • {b.sizeMb} Mo
                      </div>
                    </div>
                    <button
                      disabled={isRunning || restoringId === b.id}
                      onClick={async () => {
                        if (
                          window.confirm(
                            `Revenir à la sauvegarde du ${new Date(b.createdAt).toLocaleString('fr-FR')} ? (Une copie de sécurité actuelle sera créée avant.)`
                          )
                        ) {
                          setRestoringId(b.id);
                          try {
                            await onRestoreBackup(selected.id, b.id);
                          } finally {
                            setRestoringId(null);
                          }
                        }
                      }}
                      title={
                        isRunning
                          ? 'Arrête le serveur pour revenir sur cette sauvegarde'
                          : 'Revenir en arrière sur cette sauvegarde'
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 text-amber-200 border border-amber-500/35 font-bold flex items-center gap-1.5 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {restoringId === b.id ? 'Restauration...' : 'Revenir en arrière'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ONGLET 4 : CONSOLE PRO */}
        {subTab === 'console' && (
          <div className="rounded-2xl bg-bg-900 border border-white/10 p-4 flex flex-col gap-3">
            {/* Barre d'outils Console : filtres + Copier + Vider + Commandes rapides */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-bg-950 p-1 rounded-xl border border-white/10">
                {[
                  { id: 'all', label: `Tout (${logs.length})` },
                  { id: 'error', label: 'Erreurs' },
                  { id: 'success', label: 'Succès' },
                  { id: 'command', label: 'Commandes' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLogFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                      logFilter === f.id ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onCopy(
                      logs.map((l) => `[${l.ts}] ${l.text}`).join('\n'),
                      'Logs de la console copiés !'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-bg-950 hover:bg-bg-800 border border-white/10 text-[11px] font-bold text-slate-300 flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" /> Copier les logs
                </button>
                <button
                  type="button"
                  onClick={() => onClearLogs?.(selected.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-950 hover:bg-rose-500/20 border border-white/10 text-[11px] font-bold text-slate-300 hover:text-rose-200 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Vider
                </button>
              </div>
            </div>

            {/* Raccourcis commandes rapides 1-clic */}
            {isRunning && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-1">Commandes rapides :</span>
                {(selected.gameId === 'minecraft-java'
                  ? [
                      { label: 'Sauvegarder', cmd: 'save-all' },
                      { label: 'Jour', cmd: 'time set day' },
                      { label: 'Beau temps', cmd: 'weather clear' },
                      { label: 'Garder inventaire', cmd: 'gamerule keepInventory true' },
                      { label: 'Liste joueurs', cmd: 'list' },
                    ]
                  : selected.gameId === 'terraria' || selected.gameId === 'tmodloader'
                  ? [
                      { label: 'Sauvegarder', cmd: 'save' },
                      { label: 'Jour (Aube)', cmd: 'dawn' },
                      { label: 'Midi', cmd: 'noon' },
                      { label: 'Joueurs', cmd: 'playing' },
                    ]
                  : [
                      { label: 'Statut', cmd: 'status' },
                      { label: 'Sauvegarder', cmd: 'save' },
                      { label: 'Aide', cmd: 'help' },
                    ]
                ).map((q) => (
                  <button
                    key={q.cmd}
                    type="button"
                    onClick={() => onSendCommand(selected.id, q.cmd)}
                    className="px-2.5 py-1 rounded-lg bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/30 text-[11px] font-bold text-brand-200 transition"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            )}

            <div className="h-80 overflow-y-auto rounded-xl bg-bg-950 border border-white/10 p-3 font-mono text-xs space-y-1">
              {logs.filter((e) => logFilter === 'all' || e.level === logFilter || (logFilter === 'error' && e.level === 'warn')).length === 0 ? (
                <div className="text-slate-500">Aucun message correspondant pour le moment...</div>
              ) : (
                logs
                  .filter((e) => logFilter === 'all' || e.level === logFilter || (logFilter === 'error' && e.level === 'warn'))
                  .map((entry, idx) => (
                    <div
                      key={idx}
                      className={
                        entry.level === 'error'
                          ? 'text-rose-400'
                          : entry.level === 'success'
                          ? 'text-emerald-400 font-semibold'
                          : entry.level === 'command'
                          ? 'text-brand-300 font-semibold'
                          : entry.level === 'warn'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                      }
                    >
                      <span className="text-slate-600 mr-2">[{entry.ts}]</span>
                      <span className="break-all">{entry.text}</span>
                    </div>
                  ))
              )}
              <div ref={consoleEndRef} />
            </div>

            <form onSubmit={handleSendCmd} className="flex gap-2">
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                disabled={!isRunning}
                placeholder={
                  isRunning
                    ? 'Tape une commande serveur (ex: say Bonjour !, time set day)...'
                    : 'Démarre le serveur pour envoyer des commandes'
                }
                className="flex-1 px-4 py-2.5 rounded-xl bg-bg-950 border border-white/10 text-xs font-mono text-white disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!isRunning || !cmdInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Send className="w-3.5 h-3.5" />
                Envoyer
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
