import React, { useState } from 'react';
import { Search, Server, Users, HardDrive, Cpu, Star, CheckCircle2, Lock, RefreshCw, Sparkles } from 'lucide-react';
import GameArtwork from './GameArtwork';

export default function CatalogView({
  catalog,
  categories,
  installedCatalogIds,
  system,
  catalogSyncedAt,
  isSyncingCatalog,
  onSyncCatalog,
  onCreateServerForGame,
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('featured'); // featured | az | light

  const installedSet = new Set(installedCatalogIds || []);
  const pcRam = system?.totalRamGb || 16;

  const filtered = catalog
    .filter((game) => {
      if (selectedCategory === 'installed' && !installedSet.has(game.id)) return false;
      if (selectedCategory === 'popular' && !game.popular) return false;
      if (
        selectedCategory === 'free' &&
        !(game.tags || []).some((t) => t.toLowerCase().includes('gratuit'))
      ) {
        return false;
      }
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'installed' &&
        selectedCategory !== 'popular' &&
        selectedCategory !== 'free' &&
        game.category !== selectedCategory
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          game.name.toLowerCase().includes(q) ||
          game.shortDesc.toLowerCase().includes(q) ||
          game.category.toLowerCase().includes(q) ||
          (game.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'az') return a.name.localeCompare(b.name, 'fr');
      if (sortBy === 'light') return (a.ramRecGb || 4) - (b.ramRecGb || 4);
      const aInst = installedSet.has(a.id) ? 1 : 0;
      const bInst = installedSet.has(b.id) ? 1 : 0;
      if (aInst !== bInst) return bInst - aInst;
      if (a.popular !== b.popular) return a.popular ? -1 : 1;
      return a.name.localeCompare(b.name, 'fr');
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            Catalogue des serveurs <span className="text-brand-400">Nitrado & VeryGames</span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-brand-500/20 text-brand-300 border border-brand-500/30">
              {catalog.length} jeux
            </span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Synchronisé automatiquement avec les nouveautés Nitrado • Gratuit pour 2 à 10 potes, zéro abonnement !
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <button
            onClick={onSyncCatalog}
            disabled={isSyncingCatalog}
            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 shadow-glow transition"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncingCatalog ? 'animate-spin' : ''}`} />
            {isSyncingCatalog ? 'Synchronisation Nitrado...' : 'Synchroniser les nouveaux jeux'}
          </button>
          {catalogSyncedAt && (
            <span className="text-[11px] text-slate-500">
              Dernière synchro auto : {new Date(catalogSyncedAt).toLocaleString('fr-FR')}
            </span>
          )}
        </div>
      </div>

      {/* Recherche + Tri + Catégories */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Rechercher parmi ${catalog.length} jeux : Minecraft, Valheim, Palworld, SCUM, ARK, CS2, Arma...`}
              className="w-full pl-11 pr-4 py-3 rounded-xl bg-bg-900 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-bg-900 border border-white/10 text-xs font-semibold text-slate-200 focus:outline-none focus:border-brand-500"
          >
            <option value="featured">Tri : Populaires & Installés</option>
            <option value="az">Tri : A → Z</option>
            <option value="light">Tri : Les plus légers (RAM)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            const extraCount =
              cat.id === 'installed'
                ? ` (${installedSet.size})`
                : cat.id === 'all'
                ? ` (${catalog.length})`
                : '';
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  active
                    ? 'bg-brand-600 text-white border-brand-400 shadow-glow'
                    : 'bg-bg-900 text-slate-300 border-white/10 hover:bg-bg-800'
                }`}
              >
                {cat.label}
                {extraCount}
              </button>
            );
          })}
          <span className="ml-auto text-xs text-slate-400 font-medium">
            {filtered.length} jeu{filtered.length > 1 ? 'x' : ''} affiché{filtered.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Grille des jeux */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((game) => {
          const isInstalled = installedSet.has(game.id);
          const ramWarning = game.ramMinGb > pcRam;
          return (
            <div
              key={game.id}
              className="group rounded-2xl bg-bg-900/90 border border-white/10 hover:border-brand-500/50 overflow-hidden flex flex-col transition hover:shadow-glow"
            >
              <div className="relative">
                <GameArtwork
                  bannerUrl={game.bannerUrl}
                  emoji={game.emoji}
                  accent={game.accent}
                  name={game.name}
                  className="h-32"
                />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                  {isInstalled && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/90 text-slate-950 shadow">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Installé sur ton PC
                    </span>
                  )}
                  {game.autoSynced && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-500/90 text-white shadow">
                      <Sparkles className="w-3 h-3" />
                      Synchro Auto
                    </span>
                  )}
                  {game.beginnerFriendly && !game.autoSynced && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-400/20 backdrop-blur text-amber-200 border border-amber-400/30">
                      <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                      Facile
                    </span>
                  )}
                </div>
                <span className="absolute top-2.5 right-2.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-black/70 text-slate-200">
                  {game.category}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-white text-base truncate">{game.name}</h3>
                    {game.requiresSteamLogin && (
                      <span
                        title="Ce jeu demande ton compte Steam (qui possède le jeu) pour télécharger le serveur."
                        className="text-amber-400 shrink-0"
                      >
                        <Lock className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {game.shortDesc}
                  </p>

                  {/* Infos simples (Joueurs / RAM / Disque) */}
                  <div className="flex flex-wrap items-center gap-2 mt-3 text-[11px] text-slate-300">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-bg-850 border border-white/5">
                      <Users className="w-3 h-3 text-brand-400" />
                      2–{game.maxPlayersLimit} potes
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${
                        ramWarning
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-bg-850 border-white/5'
                      }`}
                    >
                      <Cpu className="w-3 h-3 text-emerald-400" />
                      {game.ramRecGb} Go RAM
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-bg-850 border border-white/5">
                      <HardDrive className="w-3 h-3 text-sky-400" />
                      ~{game.diskGb} Go
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onCreateServerForGame(game)}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-500 hover:from-brand-500 hover:to-indigo-400 text-white text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.98]"
                >
                  <Server className="w-4 h-4" />
                  Créer mon serveur {game.name.split(':')[0]}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
