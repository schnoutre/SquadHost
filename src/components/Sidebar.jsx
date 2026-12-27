import React from 'react';
import { Gamepad2, Server, Compass, Globe, Sparkles, Plus, PackageOpen, Settings } from 'lucide-react';

export default function Sidebar({
  activeTab,
  onSelectTab,
  detectedCount,
  servers,
  catalogCount,
  playitState,
  onQuickCreate,
  onOpenReproduce,
}) {
  const runningCount = servers.filter(
    (s) => s.runtime?.status === 'running' || s.runtime?.status === 'starting'
  ).length;

  const navItems = [
    {
      id: 'library',
      label: 'Mes Jeux',
      sub: `${detectedCount} détectés`,
      icon: Gamepad2,
      badge: detectedCount > 0 ? String(detectedCount) : null,
      badgeColor: 'bg-brand-500/20 text-brand-300',
    },
    {
      id: 'servers',
      label: 'Mes Serveurs',
      sub: runningCount > 0 ? `${runningCount} en ligne` : `${servers.length} créés`,
      icon: Server,
      badge: servers.length > 0 ? String(servers.length) : null,
      badgeColor:
        runningCount > 0
          ? 'bg-emerald-500/25 text-emerald-300'
          : 'bg-white/10 text-slate-300',
    },
    {
      id: 'catalog',
      label: 'Catalogue Jeux',
      sub: `${catalogCount} jeux Nitrado/VG`,
      icon: Compass,
      badge: String(catalogCount),
      badgeColor: 'bg-white/10 text-slate-300',
    },
    {
      id: 'network',
      label: 'Inviter mes potes',
      sub: playitState === 'online' ? 'Tunnel actif !' : 'Playit.gg & Box',
      icon: Globe,
      badge: playitState === 'online' ? 'ON' : null,
      badgeColor: 'bg-emerald-500/25 text-emerald-300',
    },
    {
      id: 'settings',
      label: 'Paramètres App',
      sub: 'Thèmes, PC, Stockage, Outils',
      icon: Settings,
      badge: null,
      badgeColor: 'bg-white/10 text-slate-300',
    },
  ];

  return (
    <aside className="w-64 bg-bg-900/90 border-r border-white/10 flex flex-col p-3 shrink-0">
      <button
        onClick={onQuickCreate}
        className="w-full mb-2 py-3 px-4 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-500 hover:from-brand-500 hover:to-indigo-400 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-glow transition active:scale-[0.98]"
      >
        <Plus className="w-5 h-5" />
        Créer un serveur
      </button>

      <button
        onClick={onOpenReproduce}
        className="w-full mb-4 py-2.5 px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 font-semibold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98]"
      >
        <PackageOpen className="w-4 h-4" />
        Reproduire un serveur
      </button>

      <nav className="space-y-1.5 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left transition ${
                active
                  ? 'bg-brand-500/20 text-white border border-brand-500/40 shadow-sm'
                  : 'text-slate-300 hover:bg-white/5 border border-transparent'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  active ? 'bg-brand-500 text-white' : 'bg-bg-800 text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{item.label}</div>
                <div className="text-[11px] text-slate-400 truncate">{item.sub}</div>
              </div>
              {item.badge && (
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${item.badgeColor}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Encart astuce ultra simple */}
      <div className="mt-3 p-3.5 rounded-xl bg-gradient-to-br from-emerald-500/10 to-brand-500/10 border border-white/10">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 mb-1">
          <Sparkles className="w-4 h-4" />
          Mode Ultra-Simple
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed">
          1. Choisis un jeu<br />
          2. Clique sur <strong>Créer</strong><br />
          3. Copie le lien à tes potes !
        </p>
      </div>
    </aside>
  );
}
