import React, { useState } from 'react';
import {
  Globe,
  Wifi,
  ShieldCheck,
  ExternalLink,
  Copy,
  Power,
  CheckCircle2,
  Router,
  Home,
  Bell,
  Send,
  Minimize2,
} from 'lucide-react';

export default function NetworkView({
  playit,
  localIp,
  servers,
  settings,
  onUpdateSettings,
  onStartPlayit,
  onStopPlayit,
  onOpenUpnp,
  onCopy,
  onNotify,
}) {
  const [upnpResult, setUpnpResult] = useState(null);
  const [upnpLoading, setUpnpLoading] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState(settings?.discordWebhookUrl || '');
  const [discordTesting, setDiscordTesting] = useState(false);

  const handleSaveDiscord = async () => {
    await onUpdateSettings({
      discordWebhookUrl: webhookUrl.trim(),
      discordNotifyEnabled: true,
    });
    onNotify?.('Lien Discord enregistré ! Tes potes seront prévenus automatiquement.');
  };

  const handleTestDiscord = async () => {
    if (!webhookUrl.trim()) return;
    setDiscordTesting(true);
    try {
      await onUpdateSettings({ discordWebhookUrl: webhookUrl.trim(), discordNotifyEnabled: true });
      await window.squadhost.testDiscordWebhook(webhookUrl.trim());
      onNotify?.('Message de test envoyé dans ton salon Discord !');
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setDiscordTesting(false);
    }
  };

  const handleTestUpnp = async () => {
    setUpnpLoading(true);
    try {
      const ports =
        servers.length > 0
          ? servers.slice(0, 3).map((s) => ({
              port: s.port,
              protocol: s.game?.protocol || 'BOTH',
            }))
          : [{ port: 25565, protocol: 'TCP' }];
      const res = await onOpenUpnp(ports, 'SquadHost');
      setUpnpResult(res);
    } finally {
      setUpnpLoading(false);
    }
  };

  const isRunning = playit?.state === 'online' || playit?.state === 'starting' || playit?.state === 'claim_required';

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Inviter mes potes sans prise de tête</h1>
        <p className="text-sm text-slate-400 mt-1">
          Choisis la méthode la plus simple pour que tes amis puissent se connecter à tes serveurs.
        </p>
      </div>

      {/* CARTE 1 : PLAYIT.GG (RECOMMANDÉ) */}
      <div className="rounded-2xl bg-gradient-to-br from-brand-500/15 via-bg-900 to-bg-900 border border-brand-500/40 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-brand-500/25 border border-brand-400/40 flex items-center justify-center shrink-0">
              <Globe className="w-6 h-6 text-brand-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white">Tunnel 1-Clic Playit.gg</h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                  RECOMMANDÉ — 0 réglage box
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-1">
                Crée une adresse publique gratuite pour tes potes. <strong>Ils n’ont rien à installer</strong> et tu n’as{' '}
                <strong>jamais besoin de toucher à ta box internet</strong> (ni de donner ton IP personnelle !).
              </p>
            </div>
          </div>

          {!isRunning ? (
            <button
              onClick={onStartPlayit}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center gap-2 shadow-glow-green transition"
            >
              <Power className="w-4 h-4" />
              Activer le tunnel gratuit
            </button>
          ) : (
            <button
              onClick={onStopPlayit}
              className="px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-bold text-sm flex items-center gap-2 transition"
            >
              <Power className="w-4 h-4" />
              Arrêter le tunnel
            </button>
          )}
        </div>

        {/* Étape d'activation (1ère fois uniquement) */}
        {playit?.claimUrl && (
          <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-amber-200">
                Première activation (à faire 1 seule fois — 15 secondes)
              </div>
              <p className="text-xs text-amber-100/80 mt-0.5">
                Clique sur le bouton pour relier ce PC à ton tunnel gratuit Playit.gg, puis ajoute le port de ton jeu.
              </p>
            </div>
            <button
              onClick={() => window.squadhost?.openExternal(playit.claimUrl)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-2 transition"
            >
              <ExternalLink className="w-4 h-4" />
              Ouvrir le lien d’activation
            </button>
          </div>
        )}

        {/* Tunnels actifs */}
        {playit?.tunnels?.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Adresses actives à envoyer à tes potes :
            </div>
            {playit.tunnels.map((t) => (
              <div
                key={t.publicAddr}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-950 border border-emerald-500/30"
              >
                <div>
                  <div className="font-mono text-sm font-bold text-emerald-300">{t.publicAddr}</div>
                  <div className="text-[11px] text-slate-400">Redirige vers ton PC ({t.localTarget})</div>
                </div>
                <button
                  onClick={() => onCopy(t.publicAddr, 'Adresse copiée ! Envoie-la à tes potes.')}
                  className="px-3.5 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copier
                </button>
              </div>
            ))}
          </div>
        )}

        {playit?.error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
            {playit.error}
          </div>
        )}

        {/* Mini journal Playit */}
        {playit?.logs?.length > 0 && (
          <div className="rounded-xl bg-bg-950/90 border border-white/10 p-3 max-h-36 overflow-y-auto font-mono text-[11px] text-slate-400 space-y-0.5">
            {playit.logs.slice(-12).map((line, idx) => (
              <div key={idx}>{line}</div>
            ))}
          </div>
        )}
      </div>

      {/* CARTE 2 : UPNP AUTOMATIQUE BOX INTERNET */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center">
              <Router className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">Ouverture auto Box (UPnP)</h3>
              <p className="text-xs text-slate-400">Freebox, Livebox, Bbox, SFR Box</p>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Essaie d’ouvrir automatiquement les ports de tes serveurs sur ta box internet sans rentrer dans
            l’interface de la box.
          </p>
          <button
            onClick={handleTestUpnp}
            disabled={upnpLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <Wifi className="w-4 h-4" />
            {upnpLoading ? 'Recherche de ta box...' : 'Ouvrir mes ports automatiquement'}
          </button>

          {upnpResult && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                upnpResult.ok
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
              }`}
            >
              {upnpResult.ok ? (
                <div className="space-y-1">
                  <div className="font-bold">Ports ouverts sur ta box !</div>
                  {upnpResult.publicIp && (
                    <div className="flex items-center justify-between mt-1">
                      <span>IP publique : <strong className="font-mono">{upnpResult.publicIp}</strong></span>
                      <button
                        onClick={() => onCopy(upnpResult.publicIp, 'IP publique copiée !')}
                        className="underline text-emerald-300"
                      >
                        Copier
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <span>{upnpResult.reason}</span>
              )}
            </div>
          )}
        </div>

        {/* CARTE 3 : RÉSEAU LOCAL (MAISON / LAN) */}
        <div className="rounded-2xl bg-bg-900 border border-white/10 p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
              <Home className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">Réseau Local (Même maison / Wi-Fi)</h3>
              <p className="text-xs text-slate-400">Zéro latence, fonctionne toujours</p>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Si tes potes sont chez toi sur le même Wi-Fi (ou sur Radmin VPN / Tailscale), donne-leur
            simplement ton adresse locale :
          </p>
          <div className="flex items-center justify-between p-3 rounded-xl bg-bg-950 border border-white/10">
            <span className="font-mono text-sm font-bold text-white">{localIp}</span>
            <button
              onClick={() => onCopy(localIp, 'IP locale copiée !')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1.5 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              Copier
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Pour toi sur ce PC, connecte-toi à <strong className="text-slate-200 font-mono">localhost</strong> !</span>
          </div>
        </div>
      </div>

      {/* CARTE 4 : NOTIFICATIONS AUTOMATIQUES DISCORD (WEBHOOK) */}
      <div className="rounded-2xl bg-gradient-to-br from-indigo-500/15 via-bg-900 to-bg-900 border border-indigo-500/35 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/25 border border-indigo-400/40 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">
                Prévenir automatiquement mes potes sur Discord
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Dès que tu démarres ou fermes un serveur, SquadHost envoie un joli message dans votre salon
                Discord avec le jeu, l’adresse et le mot de passe !
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
            <span>Actif</span>
            <input
              type="checkbox"
              checked={settings?.discordNotifyEnabled !== false}
              onChange={(e) => onUpdateSettings({ discordNotifyEnabled: e.target.checked })}
              className="w-4 h-4 accent-indigo-500 cursor-pointer"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="Colle le lien Webhook Discord (Paramètres du salon → Intégrations → Webhooks → Copier l'URL)"
            className="flex-1 min-w-[240px] px-4 py-2.5 rounded-xl bg-bg-950 border border-white/10 text-xs text-white placeholder:text-slate-500"
          />
          <button
            onClick={handleSaveDiscord}
            className="px-4 py-2.5 rounded-xl bg-bg-800 hover:bg-bg-700 text-white text-xs font-bold border border-white/10 transition"
          >
            Enregistrer
          </button>
          <button
            onClick={handleTestDiscord}
            disabled={discordTesting || !webhookUrl.trim()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Send className="w-3.5 h-3.5" />
            {discordTesting ? 'Envoi...' : 'Tester sur Discord'}
          </button>
        </div>
      </div>

      {/* CARTE 5 : MODE ARRIÈRE-PLAN (SYSTEM TRAY) */}
      <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-bg-900 border border-white/10 hover:border-brand-500/40 cursor-pointer transition">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center shrink-0">
            <Minimize2 className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-white">
              Mode arrière-plan (icône près de l’horloge Windows)
            </div>
            <p className="text-xs text-slate-400">
              Quand tu cliques sur la croix X, SquadHost reste ouvert discrètement tant qu’un serveur tourne pour ne jamais couper la partie de tes potes par erreur.
            </p>
          </div>
        </div>
        <input
          type="checkbox"
          checked={settings?.minimizeToTray !== false}
          onChange={(e) => onUpdateSettings({ minimizeToTray: e.target.checked })}
          className="w-5 h-5 accent-emerald-500 cursor-pointer shrink-0"
        />
      </label>
    </div>
  );
}
