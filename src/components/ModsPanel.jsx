import React, { useEffect, useState, useCallback } from 'react';
import {
  Puzzle,
  Search,
  Download,
  Trash2,
  FolderOpen,
  FilePlus,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  Loader2,
  Info,
  Gift,
  Layers,
} from 'lucide-react';

function formatDownloads(num) {
  if (!num) return '';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}k`;
  return String(num);
}

export default function ModsPanel({ server, isRunning, modProgress, onNotify }) {
  const [profile, setProfile] = useState(null);
  const [installed, setInstalled] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [browseMode, setBrowseMode] = useState('mods'); // mods | modpacks (Fabric)
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [exportingPack, setExportingPack] = useState(false);
  const [workshopInput, setWorkshopInput] = useState('');
  const [workshopBusy, setWorkshopBusy] = useState(false);

  const loadInstalled = useCallback(async () => {
    if (!server?.id || !window.squadhost) return;
    try {
      const data = await window.squadhost.listMods(server.id);
      setProfile(data.profile);
      setInstalled(data.mods || []);
      return data.profile;
    } catch (err) {
      onNotify?.(err.message, 'error');
      return null;
    }
  }, [server?.id, onNotify]);

  const runSearch = useCallback(
    async (q = '', mode = browseMode) => {
      if (!server?.id || !window.squadhost) return;
      setSearching(true);
      try {
        const hits =
          mode === 'modpacks'
            ? await window.squadhost.searchModpacks(q)
            : await window.squadhost.searchMods(server.id, q);
        setResults(hits || []);
      } catch (err) {
        onNotify?.(`Recherche mods indisponible : ${err.message}`, 'error');
      } finally {
        setSearching(false);
      }
    },
    [server?.id, browseMode, onNotify]
  );

  useEffect(() => {
    setResults([]);
    setSearchQuery('');
    setBrowseMode('mods');
    loadInstalled().then((prof) => {
      if (prof?.supportsSearch) {
        runSearch('', 'mods');
      }
    });
  }, [server?.id, loadInstalled]);

  const installedIds = new Set(installed.map((m) => m.id));
  const installedSlugs = new Set(installed.map((m) => m.slug).filter(Boolean));

  const handleInstallModrinth = async (slugOrId, displayName) => {
    setBusyId(slugOrId);
    try {
      const res = await window.squadhost.installModrinth(server.id, slugOrId);
      const depsMsg =
        res.installedDeps?.length > 0
          ? ` (+ dépendances : ${res.installedDeps.join(', ')})`
          : '';
      onNotify?.(`${res.entry.name || displayName} installé${depsMsg} ! Redémarre le serveur pour l'activer.`);
      await loadInstalled();
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleInstallThunderstore = async (pkg) => {
    setBusyId(pkg.fullName);
    try {
      await window.squadhost.installThunderstore(server.id, pkg);
      onNotify?.(`${pkg.name} installé ! Redémarre le serveur pour l'activer.`);
      await loadInstalled();
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleInstallModpack = async (slugOrId, name) => {
    setBusyId(`mp-${slugOrId}`);
    try {
      const res = await window.squadhost.installModpack(server.id, slugOrId);
      onNotify?.(`Modpack "${res.name || name}" installé (${res.installedCount} mods) ! Redémarre le serveur.`);
      await loadInstalled();
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportClientPack = async () => {
    setExportingPack(true);
    try {
      const res = await window.squadhost.exportClientModPack(server.id);
      if (res) {
        onNotify?.(`Pack Mods pour tes potes prêt (${res.modCount} mods, ${res.sizeMb} Mo) !`);
      }
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setExportingPack(false);
    }
  };

  const handleInstallWorkshop = async (e) => {
    e.preventDefault();
    if (!workshopInput.trim()) return;
    setWorkshopBusy(true);
    try {
      const res = await window.squadhost.installWorkshopMod(server.id, workshopInput.trim());
      setWorkshopInput('');
      onNotify?.(`${res.entry.name} téléchargé et activé !`);
      await loadInstalled();
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setWorkshopBusy(false);
    }
  };

  const handleAddLocal = async () => {
    try {
      const data = await window.squadhost.addLocalModFile(server.id);
      if (data) {
        setInstalled(data.mods || []);
        onNotify?.('Fichier mod ajouté au serveur !');
      }
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  const handleToggle = async (modId) => {
    try {
      const data = await window.squadhost.toggleMod(server.id, modId);
      setInstalled(data.mods || []);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  const handleRemove = async (modId, name) => {
    try {
      const data = await window.squadhost.removeMod(server.id, modId);
      setInstalled(data.mods || []);
      onNotify?.(`${name} supprimé.`);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  const hasBepInEx = installed.some(
    (m) => m.isFramework || /bepinex/i.test(m.name || '') || /bepinex/i.test(m.id || '')
  );

  return (
    <div className="space-y-4">
      {/* Bandeau info + boutons dossier/fichier local */}
      <div className="rounded-2xl bg-bg-900 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 max-w-2xl">
          <div className="w-10 h-10 rounded-xl bg-brand-500/20 text-brand-300 flex items-center justify-center shrink-0">
            <Puzzle className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-white flex items-center gap-2">
              {profile?.label || 'Mods & Plugins'}
              {isRunning && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                  Redémarre le serveur après ajout
                </span>
              )}
            </div>
            {profile?.tip && (
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-brand-400 shrink-0 mt-0.5" />
                <span>{profile.tip}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {installed.length > 0 && (
            <button
              onClick={handleExportClientPack}
              disabled={exportingPack}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-50 text-emerald-200 text-xs font-extrabold border border-emerald-500/40 flex items-center gap-1.5 transition"
              title="Crée un ZIP contenant tous les mods actifs + un guide simple à envoyer à tes amis !"
            >
              {exportingPack ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
              Pack Mods pour mes potes
            </button>
          )}
          <button
            onClick={handleAddLocal}
            className="px-3.5 py-2 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-200 text-xs font-semibold border border-white/10 flex items-center gap-1.5 transition"
          >
            <FilePlus className="w-4 h-4 text-emerald-400" />
            Ajouter un fichier (.jar/.zip)
          </button>
          <button
            onClick={() => window.squadhost?.openModsFolder(server.id)}
            className="px-3.5 py-2 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-200 text-xs font-semibold border border-white/10 flex items-center gap-1.5 transition"
          >
            <FolderOpen className="w-4 h-4 text-brand-400" />
            Dossier Mods
          </button>
        </div>
      </div>

      {/* Progression d'installation d'un modpack */}
      {modProgress && modProgress.pct < 100 && (
        <div className="rounded-xl bg-brand-500/15 border border-brand-500/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-brand-200">
            <span>{modProgress.step}</span>
            <span>{modProgress.pct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-bg-950 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-brand-500 to-emerald-400 transition-all"
              style={{ width: `${modProgress.pct}%` }}
            />
          </div>
        </div>
      )}

      {/* SECTION 0 : OÙ TROUVER DES MODS POUR CE JEU ? */}
      {profile?.sites?.length > 0 && (
        <div className="rounded-2xl bg-bg-900 border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                Où trouver des mods pour {server.game?.name} ?
              </h3>
              <p className="text-xs text-slate-400">
                1. Clique sur un site fiable ci-dessous → 2. Télécharge ton mod puis clique sur « Ajouter un fichier » (ou colle le lien Workshop).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {profile.sites.map((site) => (
              <button
                key={site.name}
                onClick={() => window.squadhost?.openExternal(site.url)}
                className="text-left p-3 rounded-xl bg-bg-950 hover:bg-bg-850 border border-white/10 hover:border-brand-500/50 transition group flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-white group-hover:text-brand-300 transition">
                      {site.name}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-300 shrink-0" />
                  </div>
                  {site.badge && (
                    <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-500/20 text-brand-300">
                      {site.badge}
                    </span>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{site.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1 : MES MODS INSTALLÉS (ON / OFF 1-CLIC) */}
      <div className="rounded-2xl bg-bg-900 border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Mods & Plugins installés ({installed.length})
          </h3>
        </div>

        {installed.length === 0 ? (
          <div className="p-5 rounded-xl bg-bg-950 border border-white/5 text-center text-xs text-slate-400">
            Aucun mod installé pour le moment. Choisis un mod ci-dessous et clique sur <strong>Installer</strong> !
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {installed.map((mod) => (
              <div
                key={mod.id}
                className={`p-3 rounded-xl border flex items-center gap-3 transition ${
                  mod.enabled
                    ? 'bg-bg-950 border-white/10'
                    : 'bg-bg-950/50 border-white/5 opacity-60'
                }`}
              >
                {mod.iconUrl ? (
                  <img
                    src={mod.iconUrl}
                    alt={mod.name}
                    className="w-10 h-10 rounded-lg object-cover bg-bg-800 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-brand-500/20 text-brand-300 flex items-center justify-center shrink-0">
                    <Puzzle className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs text-white truncate">{mod.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {mod.version} {mod.sizeMb ? `• ${mod.sizeMb} Mo` : ''}
                  </div>
                </div>

                {/* Bouton ON / OFF */}
                {!mod.isFramework && (
                  <button
                    onClick={() => handleToggle(mod.id)}
                    title={mod.enabled ? 'Désactiver temporairement' : 'Réactiver'}
                    className={`w-11 h-6 rounded-full transition relative shrink-0 ${
                      mod.enabled ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition ${
                        mod.enabled ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                )}

                <button
                  onClick={() => handleRemove(mod.id, mod.name)}
                  className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20 transition shrink-0"
                  title="Supprimer ce mod"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2 : PACK INDISPENSABLE MINECRAFT (1-CLIC) */}
      {profile?.starterPack?.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500/10 to-bg-900 border border-emerald-500/30 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Sparkles className="w-4 h-4" />
            Indispensables entre potes (installation 1-clic)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {profile.starterPack.map((item) => {
              const isInst = installedSlugs.has(item.slug);
              const loading = busyId === item.slug;
              return (
                <div
                  key={item.slug}
                  className="p-3 rounded-xl bg-bg-950/90 border border-white/10 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="font-bold text-xs text-white">{item.name}</div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{item.desc}</p>
                  </div>
                  {isInst ? (
                    <span className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Installé
                    </span>
                  ) : (
                    <button
                      disabled={Boolean(busyId)}
                      onClick={() => handleInstallModrinth(item.slug, item.name)}
                      className="w-full py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                    >
                      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      {loading ? 'Installation...' : 'Installer'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3 : STEAM WORKSHOP 1-CLIC */}
      {profile?.supportsWorkshop && (
        <div className="rounded-2xl bg-bg-900 border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Ajouter un mod Steam Workshop</h3>
              <p className="text-xs text-slate-400">
                Ouvre le Steam Workshop, copie le lien d’un mod et colle-le ici — SquadHost fait tout le reste !
              </p>
            </div>
            {profile.workshopAppId && (
              <button
                onClick={() =>
                  window.squadhost?.openExternal(
                    `https://steamcommunity.com/app/${profile.workshopAppId}/workshop/`
                  )
                }
                className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Ouvrir le Steam Workshop
              </button>
            )}
          </div>

          <form onSubmit={handleInstallWorkshop} className="flex gap-2">
            <input
              type="text"
              value={workshopInput}
              onChange={(e) => setWorkshopInput(e.target.value)}
              placeholder="Colle le lien Steam Workshop (ex: https://steamcommunity.com/sharedfiles/filedetails/?id=...) ou l'ID"
              className="flex-1 px-4 py-2.5 rounded-xl bg-bg-950 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
            <button
              type="submit"
              disabled={workshopBusy || !workshopInput.trim()}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 transition"
            >
              {workshopBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {workshopBusy ? 'Téléchargement...' : 'Télécharger & Activer'}
            </button>
          </form>
        </div>
      )}

      {/* SECTION 4 : BOUTIQUE DE RECHERCHE MODRINTH / THUNDERSTORE */}
      {profile?.supportsSearch && (
        <div className="rounded-2xl bg-bg-900 border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">
                Rechercher sur {profile.provider === 'modrinth' ? 'Modrinth' : 'Thunderstore'} (100 % gratuit)
              </h3>
              {profile.loader === 'fabric' && (
                <div className="flex items-center bg-bg-950 rounded-lg p-0.5 border border-white/10">
                  <button
                    onClick={() => {
                      setBrowseMode('mods');
                      runSearch(searchQuery, 'mods');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                      browseMode === 'mods' ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Mods
                  </button>
                  <button
                    onClick={() => {
                      setBrowseMode('modpacks');
                      runSearch(searchQuery, 'modpacks');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition ${
                      browseMode === 'modpacks' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Layers className="w-3 h-3" /> Modpacks entiers
                  </button>
                </div>
              )}
            </div>
            {profile.bepinexPkg && !hasBepInEx && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/30">
                Astuce : installe d’abord BepInExPack ci-dessous !
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(searchQuery);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  profile.provider === 'modrinth'
                    ? 'Chercher un mod ou plugin (ex: WorldEdit, Voice Chat, Create, Biomes, Cobblemon...)'
                    : 'Chercher un mod Thunderstore (ex: Valheim Plus, BepInEx, Craft From Containers...)'
                }
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-bg-950 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition"
            >
              {searching ? 'Recherche...' : 'Chercher'}
            </button>
          </form>

          {searching ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-6 h-6 text-brand-400 animate-spin" />
              Chargement des mods populaires...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {results.map((item) => {
                const isModpack = item.source === 'modrinth-modpack';
                const isModrinth = item.source === 'modrinth';
                const checkId = isModpack
                  ? `modpack-${item.id}`
                  : isModrinth
                  ? `modrinth-${item.id}`
                  : `ts-${item.fullName}`;
                const isInst = installedIds.has(checkId);
                const busyKey = isModpack ? `mp-${item.id}` : isModrinth ? item.id : item.fullName;
                const loading = busyId === busyKey;

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-bg-950 border border-white/10 hover:border-brand-500/40 flex items-start gap-3 transition"
                  >
                    {item.iconUrl ? (
                      <img
                        src={item.iconUrl}
                        alt={item.name}
                        className="w-12 h-12 rounded-xl object-cover bg-bg-800 shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-brand-500/20 text-brand-300 flex items-center justify-center shrink-0">
                        <Puzzle className="w-6 h-6" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-xs text-white truncate">{item.name}</h4>
                        {item.downloads > 0 && (
                          <span className="text-[10px] text-slate-400 shrink-0">
                            ⬇ {formatDownloads(item.downloads)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2 leading-snug">
                        {item.description}
                      </p>

                      <div className="pt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-500 truncate">
                          par {item.author || item.owner || 'Communauté'}
                        </span>
                        {isInst ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Installé
                          </span>
                        ) : (
                          <button
                            disabled={Boolean(busyId)}
                            onClick={() =>
                              isModpack
                                ? handleInstallModpack(item.id, item.name)
                                : isModrinth
                                ? handleInstallModrinth(item.id, item.name)
                                : handleInstallThunderstore(item)
                            }
                            className={`px-3 py-1.5 rounded-lg disabled:opacity-50 text-[11px] font-bold flex items-center gap-1.5 transition ${
                              isModpack
                                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                : 'bg-brand-600 hover:bg-brand-500 text-white'
                            }`}
                          >
                            {loading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            {loading ? 'Installation...' : isModpack ? 'Installer le Modpack' : 'Installer'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
