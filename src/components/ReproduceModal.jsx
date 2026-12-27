import React, { useState } from 'react';
import {
  X,
  PackageOpen,
  Link2,
  FolderOpen,
  Rocket,
  CheckCircle2,
  Loader2,
  Bookmark,
  Trash2,
  Copy,
  Users,
} from 'lucide-react';

export default function ReproduceModal({
  catalog,
  friendServers,
  onClose,
  onReproduced,
  onSaveFriendServer,
  onDeleteFriendServer,
  onCopy,
  onNotify,
}) {
  const [tab, setTab] = useState('import'); // import | friends
  const [urlInput, setUrlInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [customName, setCustomName] = useState('');

  // Formulaire sauvegarder un serveur d'ami dans le carnet
  const [fName, setFName] = useState('');
  const [fHost, setFHost] = useState('');
  const [fGameId, setFGameId] = useState('minecraft-java');
  const [fAddress, setFAddress] = useState('');
  const [fPassword, setFPassword] = useState('');

  const handlePickFile = async () => {
    setBusy(true);
    try {
      const info = await window.squadhost.pickAndInspectPack();
      if (info) {
        setPreview(info);
        setCustomName(`${info.manifest.server.name} (Ma copie)`);
      }
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadUrl = async (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setBusy(true);
    try {
      const info = await window.squadhost.downloadPackFromUrl(urlInput.trim());
      setPreview(info);
      setCustomName(`${info.manifest.server.name} (Ma copie)`);
      onNotify?.('Copie téléchargée ! Clique sur "Reproduire" pour créer ton serveur.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReproduce = async (zipPathOverride = null, nameOverride = null) => {
    const targetZip = zipPathOverride || preview?.zipPath;
    if (!targetZip) return;
    setBusy(true);
    try {
      const created = await window.squadhost.reproduceFromPack(
        targetZip,
        nameOverride || customName || undefined
      );
      onReproduced(created);
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePreviewAsFriendBackup = async () => {
    if (!preview) return;
    const srv = preview.manifest.server;
    await onSaveFriendServer({
      name: srv.name,
      hostName: 'Copie sauvegardée',
      gameId: srv.gameId,
      address: '',
      password: srv.password || '',
      packPath: preview.zipPath,
      notes: `${preview.manifest.mods?.length || 0} mods • ${preview.manifest.includesWorld ? 'Monde inclus' : 'Recette'}`,
    });
    setTab('friends');
  };

  const handleAddFriendManual = async (e) => {
    e.preventDefault();
    if (!fName.trim()) return;
    await onSaveFriendServer({
      name: fName.trim(),
      hostName: fHost.trim() || 'Mon pote',
      gameId: fGameId,
      address: fAddress.trim(),
      password: fPassword.trim(),
    });
    setFName('');
    setFHost('');
    setFAddress('');
    setFPassword('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-bg-900 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* En-tête */}
        <div className="p-5 bg-gradient-to-r from-emerald-500/20 to-brand-600/20 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/25 border border-emerald-400/40 flex items-center justify-center">
              <PackageOpen className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">Reproduire le serveur d’un ami</h2>
              <p className="text-xs text-slate-300">
                Garde une copie de la partie d’un pote et relance-la chez toi en 1 clic !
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

        {/* Onglets */}
        <div className="px-5 pt-3 flex gap-2 border-b border-white/10 bg-bg-950/50">
          <button
            onClick={() => setTab('import')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition ${
              tab === 'import'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Importer / Cloner un pack (.squadpack)
          </button>
          <button
            onClick={() => setTab('friends')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition flex items-center gap-1.5 ${
              tab === 'friends'
                ? 'border-brand-400 text-brand-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Serveurs de mes potes ({friendServers.length})
          </button>
        </div>

        {/* CONTENU ONGLET 1 : IMPORTER / REPRODUIRE */}
        {tab === 'import' && (
          <div className="p-5 space-y-4 overflow-y-auto">
            {!preview ? (
              <>
                {/* Choix A : Fichier */}
                <button
                  onClick={handlePickFile}
                  disabled={busy}
                  className="w-full p-6 rounded-2xl border-2 border-dashed border-brand-500/40 hover:border-emerald-400 bg-bg-950/70 hover:bg-bg-950 transition text-center space-y-2 group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-brand-500/20 group-hover:bg-emerald-500/20 text-brand-300 group-hover:text-emerald-300 mx-auto flex items-center justify-center transition">
                    {busy ? <Loader2 className="w-6 h-6 animate-spin" /> : <FolderOpen className="w-6 h-6" />}
                  </div>
                  <div className="font-bold text-sm text-white">
                    Choisir le fichier .squadpack.zip reçu de ton ami
                  </div>
                  <p className="text-xs text-slate-400">
                    Contient la sauvegarde du monde, les mods et tous les réglages — prêt à cloner !
                  </p>
                </button>

                {/* Choix B : Lien direct */}
                <div className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-2.5">
                  <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-brand-400" />
                    Ou colle le lien direct partagé par ton ami :
                  </div>
                  <form onSubmit={handleDownloadUrl} className="flex gap-2">
                    <input
                      type="text"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="http://.../pack/..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-bg-900 border border-white/10 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={busy || !urlInput.trim()}
                      className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold transition"
                    >
                      {busy ? 'Téléchargement...' : 'Récupérer'}
                    </button>
                  </form>
                </div>
              </>
            ) : (
              /* APERÇU DU PACK PRÊT À REPRODUIRE EN 1 CLIC */
              <div className="p-5 rounded-2xl bg-bg-950 border border-emerald-500/40 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-2xl">
                      {preview.game?.emoji || '🎮'}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Pack SquadHost vérifié ({preview.sizeMb} Mo)
                      </div>
                      <h3 className="text-base font-extrabold text-white mt-0.5">
                        {preview.manifest.server.name}
                      </h3>
                      <div className="text-xs text-slate-400">
                        {preview.game?.name || preview.manifest.server.gameName} •{' '}
                        {preview.manifest.server.maxPlayers} joueurs max •{' '}
                        {preview.manifest.mods?.length || 0} mod(s)
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setPreview(null)}
                    className="text-xs text-slate-400 hover:text-white underline"
                  >
                    Changer
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-semibold">
                    {preview.manifest.includesWorld
                      ? '✅ Sauvegarde du monde incluse'
                      : '✨ Recette légère (nouveau monde)'}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-300 font-semibold">
                    🧩 {preview.manifest.mods?.length || 0} mods/plugins inclus
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Nom de ta copie du serveur
                  </label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-bg-900 border border-white/10 text-sm text-white"
                  />
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    disabled={busy}
                    onClick={() => handleReproduce()}
                    className="flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-glow-green transition"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                    {busy ? 'Reproduction en cours...' : 'Reproduire ce serveur chez moi (1 clic)'}
                  </button>
                  <button
                    disabled={busy}
                    onClick={handleSavePreviewAsFriendBackup}
                    className="py-3 px-4 rounded-xl bg-bg-800 hover:bg-bg-700 text-slate-200 text-xs font-bold border border-white/10 flex items-center gap-1.5 transition"
                    title="Garder la copie de côté sans la lancer tout de suite"
                  >
                    <Bookmark className="w-4 h-4 text-brand-400" />
                    Garder pour plus tard
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CONTENU ONGLET 2 : CARNET DES SERVEURS DE MES POTES */}
        {tab === 'friends' && (
          <div className="p-5 space-y-4 overflow-y-auto">
            {friendServers.length > 0 && (
              <div className="space-y-2.5">
                {friendServers.map((f) => (
                  <div
                    key={f.id}
                    className="p-3.5 rounded-xl bg-bg-950 border border-white/10 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-brand-500/20 flex items-center justify-center text-xl shrink-0">
                        {f.game?.emoji || '🎮'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">{f.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          Chez {f.hostName} • {f.game?.name || f.gameId}
                          {f.notes ? ` • ${f.notes}` : ''}
                        </div>
                        {f.address && (
                          <div className="font-mono text-[11px] text-emerald-300 mt-0.5 truncate">
                            {f.address} {f.password ? `(mdp: ${f.password})` : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {f.address && (
                        <button
                          onClick={() => onCopy(f.address, 'Adresse du serveur de ton pote copiée !')}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" /> IP
                        </button>
                      )}
                      {f.hasLocalPack && (
                        <button
                          disabled={busy}
                          onClick={() => handleReproduce(f.packPath, `${f.name} (Ma copie)`)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1"
                        >
                          <Rocket className="w-3.5 h-3.5" /> Reproduire
                        </button>
                      )}
                      <button
                        onClick={() => onDeleteFriendServer(f.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Formulaire simple pour noter le serveur d'un ami */}
            <form
              onSubmit={handleAddFriendManual}
              className="p-4 rounded-xl bg-bg-950 border border-white/10 space-y-3"
            >
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-brand-400" />
                Enregistrer le serveur d’un ami (adresse & mot de passe)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  placeholder="Nom du serveur (ex: Survie de Lucas)"
                  className="px-3 py-2 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                />
                <input
                  type="text"
                  value={fHost}
                  onChange={(e) => setFHost(e.target.value)}
                  placeholder="Prénom de ton ami (ex: Lucas)"
                  className="px-3 py-2 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                />
                <select
                  value={fGameId}
                  onChange={(e) => setFGameId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                >
                  {catalog.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={fAddress}
                  onChange={(e) => setFAddress(e.target.value)}
                  placeholder="Adresse IP / Playit (ex: xyz.joinmc.link)"
                  className="px-3 py-2 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fPassword}
                  onChange={(e) => setFPassword(e.target.value)}
                  placeholder="Mot de passe (optionnel)"
                  className="flex-1 px-3 py-2 rounded-lg bg-bg-900 border border-white/10 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
