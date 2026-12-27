import React, { useState } from 'react';
import { X, Package, Download, Link2, Copy, CheckCircle2, Loader2, Sparkles, Power } from 'lucide-react';

export default function SharePackModal({ server, onClose, onCopy, onNotify }) {
  const [busyMode, setBusyMode] = useState(null);
  const [lastExport, setLastExport] = useState(null);
  const [directShare, setDirectShare] = useState(null);

  const handleExportFile = async (mode) => {
    setBusyMode(`file-${mode}`);
    try {
      const res = await window.squadhost.exportServerPack(server.id, mode);
      if (res) {
        setLastExport(res);
        onNotify?.(`Pack créé (${res.sizeMb} Mo) ! Envoie ce fichier à ton ami.`);
      }
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusyMode(null);
    }
  };

  const handleStartDirectShare = async (mode) => {
    setBusyMode(`link-${mode}`);
    try {
      const info = await window.squadhost.startDirectShare(server.id, mode);
      setDirectShare(info);
      onNotify?.('Lien de partage actif ! Envoie-le à ton ami pour qu’il copie la partie en 1 clic.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusyMode(null);
    }
  };

  const handleStopDirectShare = async () => {
    await window.squadhost.stopDirectShare(server.id);
    setDirectShare(null);
    onNotify?.('Lien de partage fermé.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-bg-900 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-5 bg-gradient-to-r from-brand-600/25 to-emerald-500/15 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-brand-500/25 border border-brand-400/40 flex items-center justify-center">
              <Package className="w-6 h-6 text-brand-300" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">Partager / Cloner ce serveur</h2>
              <p className="text-xs text-slate-300">
                Permet à tes potes de sauvegarder et reproduire <strong>{server.name}</strong> chez eux en 1 clic !
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Option 1 : Export fichier COMPLET */}
          <div className="p-4 rounded-xl bg-bg-950 border border-emerald-500/35 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-white">1. Pack COMPLET (Monde + Mods + Réglages)</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                    RECOMMANDÉ
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Contient toute votre partie sauvegardée, vos constructions, tous les mods et les réglages.
                  Ton pote double-clique dans SquadHost et reprend exactement là où vous étiez !
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={Boolean(busyMode)}
                onClick={() => handleExportFile('full')}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 transition"
              >
                {busyMode === 'file-full' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Enregistrer le fichier (.squadpack.zip)
              </button>
              <button
                disabled={Boolean(busyMode)}
                onClick={() => handleStartDirectShare('full')}
                className="py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                {busyMode === 'link-full' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                Lien direct 1-clic
              </button>
            </div>
          </div>

          {/* Option 2 : Recette légère pour Discord */}
          <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2.5">
            <div>
              <div className="font-bold text-sm text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-brand-400" />
                2. Recette légère (Réglages + Liste des mods, &lt; 1 Mo)
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Parfait pour envoyer directement sur Discord ! Reproduit exactement les mêmes réglages et
                retélécharge automatiquement les mêmes mods sur un nouveau monde tout neuf.
              </p>
            </div>
            <button
              disabled={Boolean(busyMode)}
              onClick={() => handleExportFile('recipe')}
              className="w-full py-2.5 px-4 rounded-xl bg-bg-800 hover:bg-bg-700 disabled:opacity-50 text-white text-xs font-bold border border-white/10 flex items-center justify-center gap-2 transition"
            >
              {busyMode === 'file-recipe' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-brand-400" />}
              Enregistrer la recette légère (.squadpack.zip)
            </button>
          </div>

          {/* Résultat export fichier */}
          {lastExport && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold">Fichier prêt ({lastExport.sizeMb} Mo) !</div>
                <div className="text-[11px] text-emerald-100/80 break-all mt-0.5">{lastExport.path}</div>
              </div>
            </div>
          )}

          {/* Lien direct actif */}
          {directShare && (
            <div className="p-4 rounded-xl bg-brand-500/15 border border-brand-400/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-brand-200">
                  Lien direct actif ({directShare.sizeMb} Mo) — garde SquadHost ouvert pendant que ton pote télécharge :
                </span>
                <button
                  onClick={handleStopDirectShare}
                  className="text-xs text-rose-300 hover:text-rose-200 font-bold flex items-center gap-1"
                >
                  <Power className="w-3.5 h-3.5" /> Couper
                </button>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-bg-950 border border-white/10">
                <code className="font-mono text-xs text-emerald-300 truncate flex-1">
                  {directShare.shareUrl}
                </code>
                <button
                  onClick={() =>
                    onCopy(
                      directShare.shareUrl,
                      'Lien copié ! Ton pote le colle dans "Reproduire un serveur".'
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-extrabold flex items-center gap-1 shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" /> Copier
                </button>
              </div>
              {!directShare.publicUrl && (
                <p className="text-[11px] text-amber-200/90">
                  Note : ce lien fonctionne sur le même Wi-Fi/VPN (UPnP non détecté). Pour internet, envoie plutôt le fichier <code>.squadpack.zip</code> par Discord / Google Drive / SwissTransfer !
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
