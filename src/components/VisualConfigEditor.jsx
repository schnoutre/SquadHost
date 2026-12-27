import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Search,
  Sliders,
  FileCode,
  Save,
  Loader2,
  CheckCircle2,
  FolderCog,
  RotateCcw,
} from 'lucide-react';

export default function VisualConfigEditor({ server, isRunning, refreshKey = 0, onNotify }) {
  const [files, setFiles] = useState([]);
  const [selectedPath, setSelectedPath] = useState('');
  const [fileData, setFileData] = useState(null);
  const [edits, setEdits] = useState({});
  const [rawContent, setRawContent] = useState('');
  const [viewMode, setViewMode] = useState('visual'); // visual | raw
  const [typeFilter, setTypeFilter] = useState('all'); // all | boolean | number | text
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Recherche globale dans TOUS les fichiers du serveur
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchEdits, setSearchEdits] = useState({});

  const loadFile = useCallback(
    async (relPath) => {
      if (!server?.id || !relPath || !window.squadhost) return;
      setLoading(true);
      try {
        const data = await window.squadhost.readConfigFile(server.id, relPath);
        setSelectedPath(relPath);
        setFileData(data);
        setRawContent(data.content || '');
        setEdits({});
      } catch (err) {
        onNotify?.(err.message, 'error');
      } finally {
        setLoading(false);
      }
    },
    [server?.id, onNotify]
  );

  useEffect(() => {
    let alive = true;
    async function init() {
      if (!server?.id || !window.squadhost) return;
      setLoading(true);
      setSearchResults(null);
      setGlobalSearch('');
      setSearchEdits({});
      setTypeFilter('all');
      try {
        const list = await window.squadhost.listConfigFiles(server.id);
        if (!alive) return;
        setFiles(list || []);
        if (list?.length > 0) {
          const preferred =
            list.find((f) =>
              /difficulty\.eco|server\.properties|palworldsettings|gameusersettings|serverconfig/i.test(
                f.relPath
              )
            ) || list[0];
          await loadFile(preferred.relPath);
        } else {
          setFileData(null);
          setSelectedPath('');
        }
      } finally {
        if (alive) setLoading(false);
      }
    }
    init();
    return () => {
      alive = false;
    };
  }, [server?.id, refreshKey, loadFile]);

  const handleGlobalSearch = async (e) => {
    e?.preventDefault();
    const q = globalSearch.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const hits = await window.squadhost.searchServerParams(server.id, q);
      setSearchResults(hits || []);
      setSearchEdits({});
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveCurrentFile = async () => {
    if (!selectedPath) return;
    setSaving(true);
    try {
      if (viewMode === 'raw' || !fileData?.fields?.length) {
        const res = await window.squadhost.saveConfigFile(server.id, selectedPath, rawContent);
        onNotify?.(`Fichier ${res.savedRelPath} sauvegardé !`);
        await loadFile(res.savedRelPath);
      } else {
        const res = await window.squadhost.saveParsedConfig(server.id, selectedPath, edits);
        onNotify?.(`Paramètres appliqués dans ${res.savedRelPath} !`);
        await loadFile(res.savedRelPath);
      }
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetCurrentFile = async () => {
    if (!selectedPath) return;
    if (!window.confirm('Remettre tous les paramètres de ce fichier aux valeurs d’origine ?')) {
      return;
    }
    try {
      const res = await window.squadhost.resetConfigFile(server.id, selectedPath);
      onNotify?.(res.message || 'Fichier réinitialisé !');
      await loadFile(res.relPath);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  const handleSaveSearchEdits = async () => {
    const entries = Object.entries(searchEdits);
    if (entries.length === 0) return;
    setSaving(true);
    try {
      const byFile = {};
      for (const [compoundKey, val] of entries) {
        const [relPath, fieldPath] = compoundKey.split('|||');
        byFile[relPath] = byFile[relPath] || {};
        byFile[relPath][fieldPath] = val;
      }
      for (const [relPath, map] of Object.entries(byFile)) {
        await window.squadhost.saveParsedConfig(server.id, relPath, map);
      }
      onNotify?.(`${entries.length} paramètre(s) enregistré(s) !`);
      setSearchEdits({});
      const hits = await window.squadhost.searchServerParams(server.id, globalSearch.trim());
      setSearchResults(hits || []);
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // Grouper les champs du fichier courant par section traduite + appliquer le filtre par type
  const groupedSections = useMemo(() => {
    const all = fileData?.fields || [];
    const filtered = all.filter((f) => {
      if (typeFilter === 'all') return true;
      if (typeFilter === 'boolean') return f.type === 'boolean';
      if (typeFilter === 'number') return f.type === 'number';
      return f.type === 'string' || f.type === 'select';
    });
    const map = new Map();
    for (const f of filtered) {
      const sec = f.section || 'Général';
      if (!map.has(sec)) map.set(sec, []);
      map.get(sec).push(f);
    }
    return Array.from(map.entries());
  }, [fileData?.fields, typeFilter]);

  const pendingCount = Object.keys(edits).length;
  const pendingSearchCount = Object.keys(searchEdits).length;
  const isEcoFile = /\.eco(\.template)?$/i.test(selectedPath);

  return (
    <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
            <FolderCog className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Tous les paramètres du jeu ({files.length} catégories) — 100 % traduits en français
            </h3>
            <p className="text-xs text-slate-400">
              Modifie n’importe quel détail du jeu : récolte, calories, pollution, biomes, animaux, météo, craft, piles, poids…
            </p>
          </div>
        </div>

        {/* Switch Visuel Français / Texte brut */}
        <div className="flex items-center bg-bg-950 rounded-xl p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setViewMode('visual')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              viewMode === 'visual' ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" /> Visuel (Français)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('raw')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              viewMode === 'raw' ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" /> Texte brut
          </button>
        </div>
      </div>

      {/* BARRE DE RECHERCHE GLOBALE SUR TOUS LES PARAMÈTRES DU JEU */}
      <form onSubmit={handleGlobalSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => {
              setGlobalSearch(e.target.value);
              if (!e.target.value.trim()) setSearchResults(null);
            }}
            placeholder="Chercher dans TOUS les paramètres du jeu : récolte, calories, pollution, météo, piles, poids, animaux, zombies, XP..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-bg-950 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition"
        >
          {searching ? 'Recherche...' : 'Chercher'}
        </button>
        {searchResults && (
          <button
            type="button"
            onClick={() => {
              setGlobalSearch('');
              setSearchResults(null);
            }}
            className="px-3.5 py-2.5 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-300 text-xs font-semibold"
          >
            Effacer
          </button>
        )}
      </form>

      {/* RÉSULTATS DE RECHERCHE GLOBALE */}
      {searchResults !== null ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-300">
              {searchResults.length} paramètre(s) trouvé(s) pour « {globalSearch} »
            </span>
            {pendingSearchCount > 0 && (
              <button
                type="button"
                disabled={saving || isRunning}
                onClick={handleSaveSearchEdits}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer ({pendingSearchCount})
              </button>
            )}
          </div>

          {searchResults.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-bg-950 border border-white/5 text-xs text-slate-400">
              Aucun paramètre trouvé pour ce mot. Essaie un mot plus court (ex: « craft », « vitesse », « monde », « poids »).
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
              {searchResults.map((field) => {
                const cKey = `${field.relPath}|||${field.path}`;
                const val = searchEdits[cKey] !== undefined ? searchEdits[cKey] : field.value;
                return (
                  <FieldCard
                    key={cKey}
                    field={field}
                    value={val}
                    subtitle={field.fileFriendlyName}
                    changed={searchEdits[cKey] !== undefined}
                    onChange={(v) => setSearchEdits((prev) => ({ ...prev, [cKey]: v }))}
                  />
                );
              })}
            </div>
          )}
        </div>
      ) : files.length === 0 ? (
        <div className="p-6 text-center rounded-xl bg-bg-950 border border-white/5 text-xs text-slate-400">
          Démarre le serveur une première fois pour que le jeu génère tous ses fichiers de configuration !
        </div>
      ) : (
        /* NAVIGATION PAR CATÉGORIE DE FICHIER TRADUITE */
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedPath}
              onChange={(e) => loadFile(e.target.value)}
              className="flex-1 min-w-[260px] px-3.5 py-2.5 rounded-xl bg-bg-950 border border-white/15 text-xs font-semibold text-white"
            >
              {files.map((f) => (
                <option key={f.relPath} value={f.relPath}>
                  {f.friendlyName}
                </option>
              ))}
            </select>

            {isEcoFile && (
              <button
                type="button"
                disabled={isRunning}
                onClick={handleResetCurrentFile}
                className="px-3.5 py-2.5 rounded-xl bg-bg-800 hover:bg-bg-700 disabled:opacity-40 text-slate-300 text-xs font-semibold border border-white/10 flex items-center gap-1.5 transition"
                title="Remettre ce fichier aux valeurs par défaut du jeu"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Par défaut
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveCurrentFile}
              disabled={saving || isRunning || (viewMode === 'visual' && pendingCount === 0)}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {viewMode === 'visual'
                ? pendingCount > 0
                  ? `Enregistrer (${pendingCount} modif)`
                  : 'Tout est à jour'
                : 'Sauvegarder le texte'}
            </button>
          </div>

          {/* Filtres rapides par type */}
          {viewMode === 'visual' && (fileData?.fields?.length || 0) > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `Tous (${fileData.fields.length})` },
                { id: 'boolean', label: 'Interrupteurs ON/OFF' },
                { id: 'number', label: 'Chiffres & Multiplicateurs' },
                { id: 'text', label: 'Choix & Textes' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setTypeFilter(pill.id)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition ${
                    typeFilter === pill.id
                      ? 'bg-brand-600 text-white border-brand-400'
                      : 'bg-bg-950 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-brand-400" />
              Traduction et chargement des paramètres...
            </div>
          ) : viewMode === 'visual' && groupedSections.length > 0 ? (
            <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1">
              {groupedSections.map(([sectionTitle, secFields]) => (
                <div key={sectionTitle} className="space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-brand-300 px-1 flex items-center gap-2">
                    <span>{sectionTitle}</span>
                    <span className="text-slate-500 font-normal">({secFields.length})</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {secFields.map((field) => {
                      const val = edits[field.path] !== undefined ? edits[field.path] : field.value;
                      return (
                        <FieldCard
                          key={field.path}
                          field={field}
                          value={val}
                          changed={edits[field.path] !== undefined}
                          onChange={(v) => setEdits((prev) => ({ ...prev, [field.path]: v }))}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : viewMode === 'visual' && (fileData?.fields?.length || 0) > 0 ? (
            <div className="p-6 text-center rounded-xl bg-bg-950 border border-white/5 text-xs text-slate-400">
              Aucun paramètre dans ce filtre. Clique sur « Tous » pour tout revoir.
            </div>
          ) : (
            <textarea
              value={rawContent}
              onChange={(e) => setRawContent(e.target.value)}
              rows={15}
              spellCheck={false}
              className="w-full p-3.5 rounded-xl bg-bg-950 border border-white/10 font-mono text-xs text-slate-200 focus:outline-none focus:border-brand-500"
            />
          )}
        </div>
      )}
    </div>
  );
}

function FieldCard({ field, value, subtitle, changed, onChange }) {
  return (
    <div
      className={`p-3 rounded-xl border transition flex flex-col justify-between gap-2 ${
        changed ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-bg-950 border-white/10'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <span className="leading-snug" title={field.label}>
              {field.label}
            </span>
            {changed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{field.desc}</p>
          {subtitle && (
            <div className="text-[10px] text-brand-300 mt-1 font-semibold truncate">{subtitle}</div>
          )}
        </div>

        {field.type === 'boolean' && (
          <button
            type="button"
            onClick={() => onChange(!value)}
            className={`w-12 h-6 rounded-full transition relative shrink-0 ${
              value ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full bg-white absolute top-1 transition ${
                value ? 'left-7' : 'left-1'
              }`}
            />
          </button>
        )}
      </div>

      {field.type === 'select' && field.options && (
        <select
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg bg-bg-900 border border-white/15 text-xs text-white"
        >
          {!field.options.some((o) => o.value === String(value)) && (
            <option value={String(value ?? '')}>{String(value ?? '')}</option>
          )}
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}

      {field.type === 'number' && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const step = Number.isInteger(value) ? 1 : 0.25;
              onChange(+(Number(value) - step).toFixed(2));
            }}
            className="w-8 h-8 rounded-lg bg-bg-800 hover:bg-bg-700 text-white font-bold text-sm"
          >
            -
          </button>
          <input
            type="number"
            step="any"
            value={value}
            onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
            className="flex-1 px-3 py-1.5 rounded-lg bg-bg-900 border border-white/15 text-xs font-mono text-white text-center"
          />
          <button
            type="button"
            onClick={() => {
              const step = Number.isInteger(value) ? 1 : 0.25;
              onChange(+(Number(value) + step).toFixed(2));
            }}
            className="w-8 h-8 rounded-lg bg-bg-800 hover:bg-bg-700 text-white font-bold text-sm"
          >
            +
          </button>
        </div>
      )}

      {field.type === 'string' && (
        <input
          type="text"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg bg-bg-900 border border-white/15 text-xs text-white"
        />
      )}
    </div>
  );
}
