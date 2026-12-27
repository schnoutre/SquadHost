import React, { useState } from 'react';
import { X, Users, Lock, Rocket, ChevronDown, ChevronUp, AlertTriangle, Sparkles } from 'lucide-react';
import GameArtwork from './GameArtwork';

export default function CreateServerModal({ game, system, onClose, onConfirm }) {
  const defaultExtra = {};
  (game.extraOptions || []).forEach((opt) => {
    defaultExtra[opt.key] = opt.default;
  });

  const [name, setName] = useState(`Mon serveur ${game.name.split(':')[0]}`);
  const [maxPlayers, setMaxPlayers] = useState(game.maxPlayersDefault || 8);
  const [password, setPassword] = useState(game.id === 'valheim' ? 'potes123' : '');
  const [allowClone, setAllowClone] = useState(true);
  const [engine, setEngine] = useState(game.engines ? game.engines[0].id : 'default');
  const [options, setOptions] = useState(defaultExtra);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [port, setPort] = useState(game.defaultPort);
  const [ramGb, setRamGb] = useState(
    Math.min(game.ramRecGb || 4, Math.max(2, (system?.totalRamGb || 8) - 2))
  );
  const [steamUser, setSteamUser] = useState('');
  const [steamPass, setSteamPass] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pcRam = system?.totalRamGb || 16;
  const isTightRam = game.ramMinGb > pcRam;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm({
        gameId: game.id,
        name: name.trim() || `Serveur ${game.name}`,
        maxPlayers: Number(maxPlayers),
        password: password.trim(),
        port: Number(port) || game.defaultPort,
        ramGb: Number(ramGb) || game.ramRecGb,
        engine,
        allowClone,
        options,
        steamLogin: game.requiresSteamLogin
          ? { username: steamUser.trim(), password: steamPass }
          : null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-bg-900 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Bannière du jeu */}
        <div className="relative shrink-0">
          <GameArtwork
            bannerUrl={game.bannerUrl}
            emoji={game.emoji}
            accent={game.accent}
            name={game.name}
            className="h-36"
          />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 left-5 right-5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-brand-500 text-white mb-1.5">
              <Sparkles className="w-3 h-3" />
              Assistant rapide (30 secondes)
            </div>
            <h2 className="text-xl font-bold text-white drop-shadow">{game.name}</h2>
          </div>
        </div>

        {/* Formulaire ultra-simple */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {isTightRam && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>
                Attention : ce jeu demande au moins <strong>{game.ramMinGb} Go de RAM</strong> (ton PC a{' '}
                <strong>{pcRam} Go</strong>). Ferme ton navigateur si ça rame !
              </span>
            </div>
          )}

          {/* Étape 1 : Nom du serveur */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1.5">
              1. Donne un nom à ton serveur
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={48}
              placeholder="Ex: Le serveur de la team"
              className="w-full px-4 py-2.5 rounded-xl bg-bg-950 border border-white/10 text-sm text-white focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Étape 2 : Nombre de potes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-brand-400" />
                2. Combien de potes maximum ?
              </label>
              <span className="text-sm font-extrabold text-brand-300 bg-brand-500/20 px-3 py-0.5 rounded-full">
                {maxPlayers} joueurs
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={game.maxPlayersLimit || 10}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="w-full accent-brand-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500 mt-0.5">
              <span>2 potes</span>
              <span>5 potes</span>
              <span>{game.maxPlayersLimit || 10} potes max</span>
            </div>
          </div>

          {/* Étape 3 : Mot de passe */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              3. Mot de passe privé {game.id === 'valheim' ? '(obligatoire sur Valheim, min. 5 lettres)' : '(optionnel)'}
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={game.id === 'valheim' ? 5 : 0}
              placeholder="Laisse vide si tu ne veux pas de mot de passe"
              className="w-full px-4 py-2.5 rounded-xl bg-bg-950 border border-white/10 text-sm text-white focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Option Clonage par les potes */}
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-bg-950 border border-white/10 hover:border-emerald-500/40 cursor-pointer transition">
            <div>
              <div className="text-xs font-bold text-white">
                Autoriser mes potes à sauvegarder / cloner ce serveur
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                Si coché, tu pourras partager une copie complète (monde + mods) pour que tes amis puissent reproduire la partie chez eux en 1 clic.
              </p>
            </div>
            <input
              type="checkbox"
              checked={allowClone}
              onChange={(e) => setAllowClone(e.target.checked)}
              className="mt-0.5 w-5 h-5 accent-emerald-500 rounded cursor-pointer shrink-0"
            />
          </label>

          {/* Choix du moteur (ex: Minecraft PaperMC / Vanilla / Purpur) */}
          {game.engines && (
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5">
                Version du serveur
              </label>
              <select
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-bg-950 border border-white/10 text-sm text-white focus:outline-none focus:border-brand-500"
              >
                {game.engines.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Profils rapides 1-clic dès la création */}
          {(game.quickProfiles || []).length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Profil rapide 1-clic (pré-remplit la récolte, l’XP et la difficulté)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {game.quickProfiles.map((prof) => (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => setOptions((prev) => ({ ...prev, ...prof.options }))}
                    className="p-2.5 rounded-xl bg-bg-950 hover:bg-brand-500/20 border border-white/10 hover:border-brand-400/50 text-left transition"
                    title={prof.desc}
                  >
                    <div className="text-xs font-extrabold text-white">{prof.label}</div>
                    <div className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">{prof.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Options faciles spécifiques au jeu */}
          {(game.extraOptions || []).length > 0 && (
            <div className="p-3.5 rounded-xl bg-bg-850/80 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-brand-300">
                  Cartes, modes & réglages de {game.name} ({game.extraOptions.length} options)
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {game.extraOptions.map((opt) => (
                  <div
                    key={opt.key}
                    className={`p-2.5 rounded-xl bg-bg-950/80 border border-white/5 flex flex-col justify-between gap-1.5 ${
                      opt.key === 'map' || opt.key === 'world' || opt.key === 'scenario' || opt.key === 'ecoUserToken'
                        ? 'sm:col-span-2'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-200 leading-snug">
                        {opt.label}
                      </label>
                      {opt.type === 'toggle' && (
                        <button
                          type="button"
                          onClick={() =>
                            setOptions({ ...options, [opt.key]: !(options[opt.key] ?? opt.default) })
                          }
                          className={`w-11 h-6 rounded-full transition relative shrink-0 ${
                            options[opt.key] ?? opt.default ? 'bg-emerald-500' : 'bg-slate-700'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full bg-white absolute top-1 transition ${
                              options[opt.key] ?? opt.default ? 'left-6' : 'left-1'
                            }`}
                          />
                        </button>
                      )}
                    </div>
                    {opt.type === 'select' && (
                      <select
                        value={String(options[opt.key] ?? opt.default)}
                        onChange={(e) => setOptions({ ...options, [opt.key]: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                      >
                        {opt.options.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    )}
                    {opt.type === 'text' && (
                      <input
                        type="text"
                        value={options[opt.key] ?? ''}
                        onChange={(e) => setOptions({ ...options, [opt.key]: e.target.value })}
                        placeholder={opt.placeholder || 'Optionnel'}
                        className="w-full px-3 py-1.5 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Compte Steam si requis par le jeu (DayZ, Sons of the Forest, Assetto Corsa) */}
          {game.requiresSteamLogin && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
              <div className="text-xs font-bold text-amber-300">
                Ce jeu demande ton compte Steam (qui possède {game.name}) pour télécharger le serveur :
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={steamUser}
                  onChange={(e) => setSteamUser(e.target.value)}
                  placeholder="Identifiant Steam"
                  className="px-3 py-2 rounded-lg bg-bg-950 border border-white/10 text-xs text-white"
                />
                <input
                  type="password"
                  required
                  value={steamPass}
                  onChange={(e) => setSteamPass(e.target.value)}
                  placeholder="Mot de passe Steam"
                  className="px-3 py-2 rounded-lg bg-bg-950 border border-white/10 text-xs text-white"
                />
              </div>
            </div>
          )}

          {/* Options avancées (cachées par défaut) */}
          <div className="border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1.5"
            >
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              Options avancées (Port & RAM — déjà réglés automatiquement)
            </button>

            {showAdvanced && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Port réseau</label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-bg-950 border border-white/10 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Mémoire RAM (Go)</label>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={ramGb}
                    onChange={(e) => setRamGb(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-bg-950 border border-white/10 text-xs text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Bouton final */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-300 text-sm font-semibold transition"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-sm font-extrabold flex items-center gap-2 shadow-glow-green transition disabled:opacity-60"
            >
              <Rocket className="w-4 h-4" />
              {submitting ? 'Création...' : 'Créer & Installer mon serveur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
