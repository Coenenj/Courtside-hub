import React from 'react';
import { X } from 'lucide-react';
import type { AppState, DebugLogEntry } from '../types';
import { getLocalStorageUsageText } from '../utils/storage';

interface DebugModalProps {
  open: boolean;
  appState: AppState;
  swStatusText: string;
  isStandalone: boolean;
  activeGamesCount: number;
  podcastEpisodesCount: number;
  logs: DebugLogEntry[];
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

export const DebugModal: React.FC<DebugModalProps> = ({
  open,
  appState,
  swStatusText,
  isStandalone,
  activeGamesCount,
  podcastEpisodesCount,
  logs,
  onClose,
  onShowToast,
}) => {
  if (!open) return null;

  const reportText = JSON.stringify(
    {
      app: 'CourtSide Hub',
      version: appState.version,
      timestamp: new Date().toISOString(),
      online: navigator.onLine,
      serviceWorker: swStatusText,
      displayMode: isStandalone ? 'standalone-pwa' : 'browser',
      localStorageUsage: getLocalStorageUsageText(),
      stateSummary: {
        favoriteTeam: appState.favoriteTeam || 'neutraal',
        favoriteTeams: appState.favoriteTeams,
        favoritePlayers: appState.favoritePlayers,
        globalSpoilersHidden: appState.globalSpoilersHidden,
        watchedCount: appState.watchedGameIds.length,
        watchLaterCount: appState.watchLaterIds.length,
        customYoutubeChannels: appState.customYoutubeChannels.length,
        podcastFeeds: appState.podcastFeeds.map((f) => ({
          name: f.name,
          filter: f.titleFilter,
          hasYt: Boolean(f.youtubeRssUrl),
        })),
      },
      activeGamesCount,
      podcastEpisodesCount,
      logs: logs.map((l) => `[${l.timestamp}] [${l.ok ? 'OK' : 'WARN'}] [${l.scope}] ${l.message}`),
    },
    null,
    2
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      onShowToast('Debug log gekopieerd naar klembord!');
    } catch {
      onShowToast('Kopiëren geblokkeerd door browser.');
    }
  };

  const handleRefreshSw = async () => {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update()));
    }
    onShowToast('Service Worker cache vernieuwd.');
  };

  return (
    <div
      className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debug-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-surface w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col max-h-[88vh] shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-white/10 shrink-0">
          <div>
            <p className="text-xs font-mono text-zinc-400 mb-0.5">Diagnostiek · Service Worker · RSS Status</p>
            <h2 id="debug-title" className="text-lg font-bold text-white">
              CourtSide Hub Debug Console
            </h2>
          </div>
          <button
            type="button"
            data-dpad="debug"
            onClick={onClose}
            aria-label="Sluit debug console"
            className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Sluiten</span>
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-[#11151D] border border-white/10 p-3">
              <p className="text-zinc-500">Service Worker</p>
              <p className="font-mono font-bold text-white mt-1">{swStatusText}</p>
            </div>
            <div className="rounded-xl bg-[#11151D] border border-white/10 p-3">
              <p className="text-zinc-500">Netwerk</p>
              <p className="font-mono font-bold text-white mt-1">{navigator.onLine ? 'Online' : 'Offline'}</p>
            </div>
            <div className="rounded-xl bg-[#11151D] border border-white/10 p-3">
              <p className="text-zinc-500">localStorage</p>
              <p className="font-mono font-bold text-white mt-1">{getLocalStorageUsageText()}</p>
            </div>
            <div className="rounded-xl bg-[#11151D] border border-white/10 p-3">
              <p className="text-zinc-500">Weergave</p>
              <p className="font-mono font-bold text-white mt-1">{isStandalone ? 'PWA Standalone' : 'Browser'}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-zinc-400 mb-2">Recente API / RSS Status &amp; Systeemlog</p>
            <pre className="rounded-xl bg-[#0B0E14] border border-white/10 p-4 text-xs font-mono text-zinc-300 overflow-x-auto max-h-64 whitespace-pre-wrap leading-relaxed">
              {reportText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              data-dpad="debug"
              onClick={() => void handleCopy()}
              className="btn-team-accent min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
            >
              Kopieer debug log
            </button>
            <button
              type="button"
              data-dpad="debug"
              onClick={() => void handleRefreshSw()}
              className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-zinc-200 cursor-pointer"
            >
              Vernieuw Service Worker Cache
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
