import React, { useEffect, useState, useCallback } from 'react';
import {
  Palette,
  Monitor,
  HardDrive,
  Cpu,
  Wrench,
  Bell,
  FolderOpen,
  FolderPlus,
  Trash2,
  RefreshCw,
  Download,
  Upload,
  CheckCircle2,
  XCircle,
  Send,
  Sparkles,
  Sliders,
} from 'lucide-react';

const THEMES = [
  {
    id: 'indigo',
    name: 'Nuit Indigo',
    desc: 'Le thème gaming classique SquadHost',
    swatches: ['#0b0e17', '#161c2f', '#6366f1'],
  },
  {
    id: 'emerald',
    name: 'Émeraude Gaming',
    desc: 'Ambiance verte lumineuse & reposante',
    swatches: ['#071310', '#0f261f', '#10b981'],
  },
  {
    id: 'obsidian',
    name: 'Obsidienne OLED',
    desc: 'Noir profond + bleu cyan ultra net',
    swatches: ['#050508', '#12141b', '#0ea5e9'],
  },
  {
    id: 'sunset',
    name: 'Ambre Sunset',
    desc: 'Prune sombre & accents orange chaleureux',
    swatches: ['#140b12', '#2a1725', '#f97316'],
  },
];

function ToggleSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-12 h-6 rounded-full transition relative shrink-0 ${
        checked ? 'bg-emerald-500' : 'bg-slate-700'
      }`}
    >
      <span
        className={`w-4 h-4 rounded-full bg-white absolute top-1 transition ${
          checked ? 'left-7' : 'left-1'
        }`}
      />
    </button>
  );
}

export default function SettingsView({
  settings,
  system,
  catalogSyncedAt,
  isSyncingCatalog,
  onUpdateSettings,
  onAddFolder,
  onRemoveFolder,
  onSyncCatalog,
  onNotify,
}) {
  const [section, setSection] = useState('appearance'); // appearance | windows | storage | perf | tools | discord
  const [storage, setStorage] = useState(null);
  const [tools, setTools] = useState(null);
  const [busyTool, setBusyTool] = useState(null);
  const [cleaningLogs, setCleaningLogs] = useState(false);
  const [webhookInput, setWebhookInput] = useState(settings?.discordWebhookUrl || '');
  const [testingDiscord, setTestingDiscord] = useState(false);

  useEffect(() => {
    setWebhookInput(settings?.discordWebhookUrl || '');
  }, [settings?.discordWebhookUrl]);

  const refreshSystemData = useCallback(async () => {
    if (!window.squadhost) return;
    try {
      const [st, tl] = await Promise.all([
        window.squadhost.getStorageStats(),
        window.squadhost.getToolsStatus(),
      ]);
      setStorage(st);
      setTools(tl);
    } catch {}
  }, []);

  useEffect(() => {
    refreshSystemData();
  }, [refreshSystemData, settings?.serversDirOverride]);

  const formatSize = (mb) => {
    if (!mb) return '0 Mo';
    if (mb >= 1024) return `${(mb / 1024).toFixed(2)} Go`;
    return `${mb} Mo`;
  };

  const handlePickServersDir = async () => {
    const next = await window.squadhost?.pickServersDir();
    if (next) {
      await onUpdateSettings({ serversDirOverride: next.serversDirOverride });
      onNotify?.('Dossier par défaut des nouveaux serveurs mis à jour !');
      refreshSystemData();
    }
  };

  const handleResetServersDir = async () => {
    await onUpdateSettings({ serversDirOverride: '' });
    onNotify?.('Dossier par défaut réinitialisé (AppData\\Local\\SquadHost\\servers).');
    refreshSystemData();
  };

  const handleCleanLogs = async () => {
    setCleaningLogs(true);
    try {
      const res = await window.squadhost?.cleanTempLogs();
      onNotify?.(`${res?.removed || 0} ancien(s) fichier(s) journal nettoyé(s) !`);
      refreshSystemData();
    } finally {
      setCleaningLogs(false);
    }
  };

  const handleReinstallTool = async (toolName, label) => {
    setBusyTool(toolName);
    try {
      const updated = await window.squadhost?.reinstallTool(toolName);
      if (updated) setTools(updated);
      onNotify?.(`${label} vérifié et prêt !`);
      refreshSystemData();
    } catch (err) {
      onNotify?.(`Erreur ${label} : ${err.message}`, 'error');
    } finally {
      setBusyTool(null);
    }
  };

  const handleTestDiscord = async () => {
    if (!webhookInput.trim()) {
      onNotify?.('Colle d’abord ton lien Webhook Discord.', 'error');
      return;
    }
    setTestingDiscord(true);
    try {
      await onUpdateSettings({ discordWebhookUrl: webhookInput.trim() });
      await window.squadhost?.testDiscordWebhook(webhookInput.trim());
      onNotify?.('Message de test envoyé sur ton salon Discord !');
    } catch (err) {
      onNotify?.(`Erreur Discord : ${err.message}`, 'error');
    } finally {
      setTestingDiscord(false);
    }
  };

  const handleExportSettings = async () => {
    const res = await window.squadhost?.exportSettings();
    if (res?.ok) onNotify?.('Réglages SquadHost exportés avec succès !');
  };

  const handleImportSettings = async () => {
    try {
      const imported = await window.squadhost?.importSettings();
      if (imported) {
        await onUpdateSettings(imported);
        onNotify?.('Réglages SquadHost importés et appliqués !');
      }
    } catch (err) {
      onNotify?.(`Fichier invalide : ${err.message}`, 'error');
    }
  };

  const tabs = [
    { id: 'appearance', label: 'Apparence & Thèmes', icon: Palette },
    { id: 'windows', label: 'Windows & Démarrage', icon: Monitor },
    { id: 'perf', label: 'Performances & Défauts', icon: Cpu },
    { id: 'storage', label: 'Stockage & Dossiers', icon: HardDrive },
    { id: 'tools', label: 'Outils & Catalogue Auto', icon: Wrench },
    { id: 'discord', label: 'Discord & Sauvegarde App', icon: Bell },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Sliders className="w-6 h-6 text-brand-400" />
            Paramètres de SquadHost
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Personnalise l’apparence, le démarrage Windows, l’emplacement des serveurs, les performances PC, les outils et Discord.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportSettings}
            className="px-3.5 py-2 rounded-xl bg-bg-900 hover:bg-bg-800 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5 text-brand-400" />
            Exporter mes réglages
          </button>
          <button
            onClick={handleImportSettings}
            className="px-3.5 py-2 rounded-xl bg-bg-900 hover:bg-bg-800 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            Importer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">
        {/* Menu de gauche */}
        <div className="col-span-12 lg:col-span-3 space-y-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSection(t.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-xs font-bold transition ${
                  active
                    ? 'bg-brand-500/20 text-white border border-brand-500/40'
                    : 'bg-bg-900/70 text-slate-300 border border-white/5 hover:bg-bg-850'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand-400' : 'text-slate-400'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}

          {/* Résumé PC */}
          {system && (
            <div className="mt-4 p-4 rounded-xl bg-bg-900/80 border border-white/10 space-y-1.5 text-[11px] text-slate-400">
              <div className="text-xs font-bold text-white mb-1">Ton PC</div>
              <div className="truncate" title={system.cpuModel}>
                Processeur : <span className="text-slate-200">{system.cpuCores} cœurs</span>
              </div>
              <div>
                Mémoire RAM : <span className="text-slate-200">{system.totalRamGb} Go ({system.freeRamGb} Go libres)</span>
              </div>
              <div>
                Version : <span className="text-emerald-300 font-semibold">SquadHost v1.0</span>
              </div>
            </div>
          )}
        </div>

        {/* Panneau de droite */}
        <div className="col-span-12 lg:col-span-9 space-y-4">
          {/* 1. APPARENCE & THÈMES */}
          {section === 'appearance' && (
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-6">
              <div>
                <h2 className="text-base font-bold text-white">Thème de couleurs</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Change l’ambiance complète de SquadHost instantanément.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  {THEMES.map((th) => {
                    const active = (settings.theme || 'indigo') === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ theme: th.id });
                          onNotify?.(`Thème « ${th.name} » activé !`);
                        }}
                        className={`p-4 rounded-xl border text-left transition flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-brand-500/15 border-brand-400 ring-1 ring-brand-400/40'
                            : 'bg-bg-950 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-white flex items-center gap-2">
                            {th.name}
                            {active && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                                Actif
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{th.desc}</div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {th.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="w-5 h-5 rounded-full border border-white/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white">Taille du texte</div>
                    <div className="text-xs text-slate-400">
                      Plus grand pour un confort maximal (idéal grand écran ou débutants).
                    </div>
                  </div>
                  <div className="flex items-center bg-bg-950 p-1 rounded-xl border border-white/10">
                    {[
                      { id: 'normal', label: 'Normale' },
                      { id: 'large', label: 'Grande (+)' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => onUpdateSettings({ fontSize: opt.id })}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                          (settings.fontSize || 'normal') === opt.id
                            ? 'bg-brand-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      Mode Expert déplié par défaut
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-500/20 text-brand-300">
                        PRO
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      Affiche automatiquement les réglages avancés sur chaque serveur (Priorité CPU, arguments CLI, variables d’environnement, Watchdog…).
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={Boolean(settings.expertMode)}
                    onChange={(v) => {
                      onUpdateSettings({ expertMode: v });
                      onNotify?.(v ? 'Mode Expert activé !' : 'Mode Ultra-Simple activé.');
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. WINDOWS & DÉMARRAGE */}
          {section === 'windows' && (
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-4">
              <h2 className="text-base font-bold text-white">Comportement Windows & Démarrage</h2>

              <div className="p-4 rounded-xl bg-bg-950 border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-white">Lancer SquadHost au démarrage de Windows</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Pratique si tu héberges un serveur permanent avec l’option “Démarrage auto” activée dessus.
                  </div>
                </div>
                <ToggleSwitch
                  checked={Boolean(settings.launchAtStartup)}
                  onChange={(v) => {
                    onUpdateSettings({ launchAtStartup: v });
                    onNotify?.(
                      v
                        ? 'SquadHost se lancera automatiquement avec Windows.'
                        : 'Démarrage automatique Windows désactivé.'
                    );
                  }}
                />
              </div>

              <div className="p-4 rounded-xl bg-bg-950 border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-white">Garder en arrière-plan près de l’horloge (System Tray)</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Quand un serveur tourne et que tu fermes la fenêtre, le serveur continue de tourner sans couper tes potes.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.minimizeToTray !== false}
                  onChange={(v) => onUpdateSettings({ minimizeToTray: v })}
                />
              </div>

              <div className="p-4 rounded-xl bg-bg-950 border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-white">Notifications de l’application</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Affiche les alertes de démarrage, sauvegardes automatiques et erreurs.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.desktopNotifications !== false}
                  onChange={(v) => onUpdateSettings({ desktopNotifications: v })}
                />
              </div>

              <div className="p-4 rounded-xl bg-bg-950 border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-white">Synchronisation automatique du catalogue Nitrado / VeryGames</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Ajoute automatiquement les nouveaux jeux sortis chez Nitrado à chaque ouverture de SquadHost.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.autoSyncCatalog !== false}
                  onChange={(v) => onUpdateSettings({ autoSyncCatalog: v })}
                />
              </div>
            </div>
          )}

          {/* 3. PERFORMANCES & VALEURS PAR DÉFAUT */}
          {section === 'perf' && (
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-5">
              <div>
                <h2 className="text-base font-bold text-white">Performances PC & Valeurs par défaut</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ces valeurs sont pré-remplies à chaque création d’un nouveau serveur et contrôlent les limites PC.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span>RAM allouée par défaut</span>
                    <span className="text-brand-300">{settings.defaultRamGb || 4} Go</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={Math.min(32, system?.totalRamGb || 16)}
                    value={settings.defaultRamGb || 4}
                    onChange={(e) => onUpdateSettings({ defaultRamGb: Number(e.target.value) })}
                    className="w-full accent-brand-500"
                  />
                  <div className="text-[11px] text-slate-400">
                    Ton PC dispose de {system?.totalRamGb || '?'} Go de RAM au total.
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span>Nombre de potes max par défaut</span>
                    <span className="text-brand-300">{settings.defaultMaxPlayers || 8} joueurs</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={20}
                    value={settings.defaultMaxPlayers || 8}
                    onChange={(e) => onUpdateSettings({ defaultMaxPlayers: Number(e.target.value) })}
                    className="w-full accent-brand-500"
                  />
                  <div className="text-[11px] text-slate-400">
                    Recommandé : 5 à 10 joueurs pour jouer fluide sur ton propre PC.
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2">
                  <label className="text-xs font-bold text-white block">
                    Priorité CPU Windows par défaut des serveurs
                  </label>
                  <select
                    value={settings.defaultCpuPriority || 'normal'}
                    onChange={(e) => onUpdateSettings({ defaultCpuPriority: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-bg-900 border border-white/15 text-xs text-white"
                  >
                    <option value="low">Basse (priorité à ton jeu local)</option>
                    <option value="normal">Normale (Équilibré — Recommandé)</option>
                    <option value="above">Au-dessus de la normale (Serveur très fluide)</option>
                    <option value="high">Haute (PC dédié uniquement au serveur)</option>
                  </select>
                </div>

                <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2">
                  <label className="text-xs font-bold text-white block">
                    Sauvegardes conservées par serveur (rétention auto)
                  </label>
                  <select
                    value={settings.maxBackupsPerServer || 15}
                    onChange={(e) => onUpdateSettings({ maxBackupsPerServer: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-bg-900 border border-white/15 text-xs text-white"
                  >
                    <option value={5}>5 sauvegardes (économise le disque)</option>
                    <option value={10}>10 sauvegardes</option>
                    <option value={15}>15 sauvegardes (Recommandé)</option>
                    <option value={30}>30 sauvegardes</option>
                    <option value={50}>50 sauvegardes</option>
                  </select>
                </div>

                <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2 sm:col-span-2">
                  <label className="text-xs font-bold text-white block">
                    Méthode préférée pour inviter tes potes à distance
                  </label>
                  <select
                    value={settings.preferredShareMode || 'playit'}
                    onChange={(e) => onUpdateSettings({ preferredShareMode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-bg-900 border border-white/15 text-xs text-white"
                  >
                    <option value="playit">Tunnel Playit.gg (Zéro réglage Box — Recommandé)</option>
                    <option value="upnp">Ouverture automatique Box (UPnP)</option>
                    <option value="lan">Réseau local (LAN / même Wi-Fi)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 4. STOCKAGE & DOSSIERS */}
          {section === 'storage' && (
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Stockage disque & Emplacements</h2>
                  <p className="text-xs text-slate-400">
                    Surveille la place prise par tes serveurs et choisis un autre disque dur si besoin.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.squadhost?.openDataDir()}
                    className="px-3 py-2 rounded-xl bg-bg-950 hover:bg-bg-800 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-brand-400" />
                    Ouvrir dossier données
                  </button>
                  <button
                    onClick={handleCleanLogs}
                    disabled={cleaningLogs}
                    className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-bold text-amber-200 flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {cleaningLogs ? 'Nettoyage...' : 'Nettoyer vieux logs'}
                  </button>
                </div>
              </div>

              {/* Cartes espace disque */}
              {storage && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Serveurs', val: formatSize(storage.serversMb), color: 'text-brand-300' },
                    { label: 'Sauvegardes', val: formatSize(storage.backupsMb), color: 'text-emerald-300' },
                    { label: 'Outils (Java/Steam)', val: formatSize(storage.toolsMb), color: 'text-sky-300' },
                    { label: 'Total SquadHost', val: formatSize(storage.totalMb), color: 'text-white' },
                  ].map((item) => (
                    <div key={item.label} className="p-3.5 rounded-xl bg-bg-950 border border-white/10">
                      <div className="text-[11px] text-slate-400">{item.label}</div>
                      <div className={`text-lg font-extrabold mt-0.5 ${item.color}`}>{item.val}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Dossier personnalisé pour les nouveaux serveurs */}
              <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2.5">
                <div className="text-xs font-bold text-white">Dossier d’installation des nouveaux serveurs</div>
                <div className="font-mono text-xs text-slate-300 bg-bg-900 px-3 py-2 rounded-lg border border-white/10 break-all">
                  {settings.serversDirOverride || storage?.serversDir || 'Par défaut (AppData\\Local\\SquadHost\\servers)'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handlePickServersDir}
                    className="px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Choisir un autre disque / dossier (ex: D:\Serveurs)
                  </button>
                  {settings.serversDirOverride && (
                    <button
                      onClick={handleResetServersDir}
                      className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold"
                    >
                      Remettre par défaut
                    </button>
                  )}
                </div>
              </div>

              {/* Dossiers personnalisés de jeux détectés */}
              <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">Dossiers de jeux personnalisés (détection auto)</div>
                    <div className="text-[11px] text-slate-400">
                      En plus de Steam, Epic, Minecraft, GOG et Xbox détectés automatiquement.
                    </div>
                  </div>
                  <button
                    onClick={onAddFolder}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/35 text-xs font-bold flex items-center gap-1.5"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    Ajouter un dossier
                  </button>
                </div>

                {(settings.customFolders || []).length === 0 ? (
                  <div className="text-xs text-slate-500 italic">Aucun dossier supplémentaire ajouté.</div>
                ) : (
                  <div className="space-y-1.5">
                    {settings.customFolders.map((folder) => (
                      <div
                        key={folder}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-bg-900 border border-white/5 text-xs"
                      >
                        <span className="font-mono text-slate-300 truncate">{folder}</span>
                        <button
                          onClick={() => onRemoveFolder(folder)}
                          className="text-rose-400 hover:text-rose-300 p-1"
                          title="Retirer ce dossier"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. OUTILS & CATALOGUE AUTO */}
          {section === 'tools' && (
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-5">
              <div>
                <h2 className="text-base font-bold text-white">Outils intégrés (téléchargés automatiquement)</h2>
                <p className="text-xs text-slate-400">
                  SquadHost installe et maintient tout seul les moteurs nécessaires pour tes serveurs.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    id: 'steamcmd',
                    name: 'SteamCMD (Valve)',
                    desc: 'Télécharge et met à jour les 90+ serveurs dédiés Steam (Eco, ARK, Palworld, Valheim, s&box…)',
                    status: tools?.steamcmd,
                  },
                  {
                    id: 'java',
                    name: 'Java 25 LTS (Adoptium Temurin)',
                    desc: 'Moteur Java moderne requis pour Minecraft Paper / Fabric / Purpur / Vanilla et Necesse',
                    status: tools?.java,
                  },
                  {
                    id: 'playit',
                    name: 'Agent Playit.gg (Tunnel gratuit)',
                    desc: 'Permet à tes potes de rejoindre sans jamais toucher aux ports de ta Box internet',
                    status: tools?.playit,
                  },
                ].map((tool) => (
                  <div
                    key={tool.id}
                    className="p-4 rounded-xl bg-bg-950 border border-white/10 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{tool.name}</span>
                        {tool.status?.installed ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Installé
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-400 inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3" /> Pas encore téléchargé
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">{tool.desc}</div>
                    </div>
                    <button
                      disabled={busyTool === tool.id}
                      onClick={() => handleReinstallTool(tool.id, tool.name)}
                      className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${busyTool === tool.id ? 'animate-spin' : ''}`} />
                      {busyTool === tool.id
                        ? 'En cours...'
                        : tool.status?.installed
                        ? 'Vérifier'
                        : 'Installer maintenant'}
                    </button>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-r from-brand-500/15 to-emerald-500/10 border border-brand-500/30 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-300" />
                    Catalogue Automatique Nitrado & VeryGames
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Dernière synchronisation :{' '}
                    <strong>
                      {catalogSyncedAt
                        ? new Date(catalogSyncedAt).toLocaleString('fr-FR')
                        : 'Pas encore synchronisé'}
                    </strong>
                  </div>
                </div>
                <button
                  disabled={isSyncingCatalog}
                  onClick={onSyncCatalog}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCatalog ? 'animate-spin' : ''}`} />
                  {isSyncingCatalog ? 'Synchronisation...' : 'Synchroniser maintenant'}
                </button>
              </div>
            </div>
          )}

          {/* 6. DISCORD & SAUVEGARDE APP */}
          {section === 'discord' && (
            <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-5">
              <div>
                <h2 className="text-base font-bold text-white">Alertes automatiques sur Discord (Webhook)</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Préviens automatiquement le salon Discord de tes potes dès que ton serveur s’ouvre avec l’adresse à copier !
                </p>
              </div>

              <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Activer les notifications Discord</span>
                  <ToggleSwitch
                    checked={settings.discordNotifyEnabled !== false}
                    onChange={(v) => onUpdateSettings({ discordNotifyEnabled: v })}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 block">
                    URL du Webhook Discord (Paramètres du salon → Intégrations → Webhooks)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={webhookInput}
                      onChange={(e) => setWebhookInput(e.target.value)}
                      onBlur={() => onUpdateSettings({ discordWebhookUrl: webhookInput.trim() })}
                      placeholder="https://discord.com/api/webhooks/..."
                      className="flex-1 px-3.5 py-2 rounded-xl bg-bg-900 border border-white/15 text-xs text-white font-mono"
                    />
                    <button
                      onClick={handleTestDiscord}
                      disabled={testingDiscord}
                      className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {testingDiscord ? 'Envoi...' : 'Tester'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  {[
                    { key: 'discordNotifyStart', label: 'Quand un serveur démarre' },
                    { key: 'discordNotifyStop', label: 'Quand un serveur s’arrête' },
                    { key: 'discordNotifyCrash', label: 'En cas de crash (Watchdog)' },
                  ].map((ev) => (
                    <label
                      key={ev.key}
                      className="flex items-center justify-between gap-2 p-3 rounded-lg bg-bg-900 border border-white/5 text-xs text-slate-200 cursor-pointer"
                    >
                      <span>{ev.label}</span>
                      <input
                        type="checkbox"
                        checked={settings[ev.key] !== false}
                        onChange={(e) => onUpdateSettings({ [ev.key]: e.target.checked })}
                        className="w-4 h-4 accent-emerald-500 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
