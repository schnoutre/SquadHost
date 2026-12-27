import React from 'react';
import { Minus, Square, X, Cpu, Gamepad2, Activity } from 'lucide-react';

export default function TitleBar({ system, metrics, runningCount }) {
  const healthMeta =
    metrics?.health === 'high'
      ? { label: 'Chargé', dot: 'bg-rose-400', text: 'text-rose-300' }
      : metrics?.health === 'medium'
      ? { label: 'Modéré', dot: 'bg-amber-400', text: 'text-amber-300' }
      : { label: 'Fluide', dot: 'bg-emerald-400', text: 'text-emerald-300' };

  return (
    <header className="titlebar-drag h-11 bg-bg-950/95 border-b border-white/10 flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-emerald-400 flex items-center justify-center shadow-glow">
          <Gamepad2 className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold tracking-tight text-white text-sm">
          Squad<span className="text-brand-400">Host</span>
        </span>
        <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/5 text-slate-400 border border-white/10">
          Serveurs entre potes (2–10 joueurs)
        </span>
        {runningCount > 0 && (
          <span className="flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {runningCount} serveur{runningCount > 1 ? 's' : ''} en ligne
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 titlebar-no-drag">
        {metrics ? (
          <div className="hidden md:flex items-center gap-2 text-xs bg-bg-900 px-3 py-1 rounded-lg border border-white/10">
            <span className={`w-2 h-2 rounded-full ${healthMeta.dot}`} />
            <span className={`font-bold ${healthMeta.text}`}>{healthMeta.label}</span>
            <span className="text-slate-600">•</span>
            <Activity className="w-3.5 h-3.5 text-brand-400" />
            <span className="text-slate-300">CPU {metrics.cpuPercent}%</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300">
              RAM {metrics.usedMemGb}/{metrics.totalMemGb} Go
            </span>
          </div>
        ) : (
          system && (
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 bg-bg-900 px-2.5 py-1 rounded-lg border border-white/5">
              <Cpu className="w-3.5 h-3.5 text-brand-400" />
              <span>{system.totalRamGb} Go RAM</span>
              <span className="text-slate-600">•</span>
              <span>{system.cpuCores} cœurs</span>
            </div>
          )
        )}

        <div className="flex items-center gap-1">
          <button
            onClick={() => window.squadhost?.minimize()}
            className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition"
            title="Réduire"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            onClick={() => window.squadhost?.maximize()}
            className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition"
            title="Agrandir"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.squadhost?.close()}
            className="w-8 h-8 rounded-lg hover:bg-rose-500/80 flex items-center justify-center text-slate-400 hover:text-white transition"
            title="Fermer (reste en arrière-plan si un serveur tourne)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
