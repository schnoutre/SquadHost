import React, { useState } from 'react';
import { RefreshCw, FolderPlus, Play, Server, Search, CheckCircle2, Sparkles } from 'lucide-react';
import GameArtwork from './GameArtwork';

export default function LibraryView({
  detected,
  catalog,
  isScanning,
  onRescan,
  onAddFolder,
  onLaunchGame,
  onCreateServerForGame,
  onGoToCatalog,
}) {
  const [search, setSearch] = useState('');
  const [onlyServerReady, setOnlyServerReady] = useState(false);

  const games = detected?.games || [];
  const filtered = games.filter((g) => {
    if (onlyServerReady && !g.supportsServer) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        g.name.toLowerCase().includes(q) ||
        (g.platform || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const catalogMap = new Map(catalog.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            Mes Jeux détectés
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-500/20 text-brand-300 border border-brand-500/30">
              {games.length} trouvés
            </span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Steam, Epic Games, Minecraft, GOG et Xbox sont détectés automatiquement sur ton PC.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onAddFolder}
            className="px-3.5 py-2 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-200 text-xs font-semibold border border-white/10 flex items-center gap-2 transition"
          >
            <FolderPlus className="w-4 h-4 text-brand-400" />
            Ajouter un dossier
          </button>
          <button
            onClick={onRescan}
            disabled={isScanning}
            className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition"
          >
            <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
            {isScanning ? 'Analyse...' : 'Rescanner mon PC'}
          </button>
        </div>
      </div>

      {/* Barre de recherche & filtre */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un jeu installé sur ton PC..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-bg-900 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
          />
        </div>
        <button
          onClick={() => setOnlyServerReady((v) => !v)}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition flex items-center gap-2 ${
            onlyServerReady
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : 'bg-bg-900 text-slate-300 border-white/10 hover:bg-bg-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          Compatibles serveur ({detected?.serverReadyCount || 0})
        </button>
      </div>

      {/* Grille des jeux détectés */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-bg-900/70 border border-white/10 p-10 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-500/15 border border-brand-500/30 mx-auto flex items-center justify-center text-3xl">
            🎮
          </div>
          <div className="max-w-md mx-auto">
            <h2 className="text-lg font-bold text-white">
              {games.length === 0
                ? 'Aucun jeu détecté automatiquement pour le moment'
                : 'Aucun jeu ne correspond à ta recherche'}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Pas de panique ! Tu peux quand même créer un serveur pour n’importe quel jeu du catalogue
              (Minecraft, Valheim, Palworld, Terraria...) en 1 clic — même sans que le jeu soit sur ce PC.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={onGoToCatalog}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-semibold flex items-center gap-2 shadow-glow transition"
            >
              <Sparkles className="w-4 h-4" />
              Ouvrir le catalogue de {catalog.length} jeux
            </button>
            <button
              onClick={onAddFolder}
              className="px-4 py-2.5 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-200 text-sm font-semibold border border-white/10 transition"
            >
              Choisir un dossier de jeux
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((game) => {
            const catGame = game.catalogGameId ? catalogMap.get(game.catalogGameId) : null;
            return (
              <div
                key={game.uid}
                className="group rounded-2xl bg-bg-900/90 border border-white/10 hover:border-brand-500/40 overflow-hidden flex flex-col transition shadow-sm hover:shadow-glow"
              >
                <div className="relative">
                  <GameArtwork
                    bannerUrl={game.bannerUrl}
                    emoji={game.emoji}
                    accent={game.accent}
                    name={game.name}
                    className="h-32"
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur text-slate-200 border border-white/15">
                      {game.platform}
                    </span>
                    {game.supportsServer && (
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/25 backdrop-blur text-emerald-200 border border-emerald-400/40">
                        Serveur 1-clic
                      </span>
                    )}
                  </div>
                  {game.sizeGb && (
                    <span className="absolute top-2.5 right-2.5 text-[11px] px-2 py-0.5 rounded-md bg-black/65 text-slate-300">
                      {game.sizeGb} Go
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-white text-base truncate" title={game.name}>
                      {game.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {catGame
                        ? catGame.shortDesc
                        : 'Jeu détecté sur ton PC — lance-le directement depuis SquadHost.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => onLaunchGame(game)}
                      className="flex-1 py-2 px-3 rounded-xl bg-bg-800 hover:bg-bg-700 text-white text-xs font-semibold border border-white/10 flex items-center justify-center gap-1.5 transition"
                    >
                      <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                      Jouer
                    </button>
                    {catGame && (
                      <button
                        onClick={() => onCreateServerForGame(catGame)}
                        className="flex-1 py-2 px-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <Server className="w-3.5 h-3.5" />
                        Créer serveur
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
  );
}
