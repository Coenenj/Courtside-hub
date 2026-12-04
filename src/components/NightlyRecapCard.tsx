import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  Film,
  Link2,
  Play,
  RefreshCw,
} from 'lucide-react';
import type { AppState, NightlyRecapItem } from '../types';
import {
  detectYouTubeInputInfo,
  formatDutchSlateDate,
  shiftIsoDate,
} from '../utils/feeds';

interface NightlyRecapCardProps {
  selectedDateStr: string;
  recap: NightlyRecapItem | null;
  loading: boolean;
  appState: AppState;
  isPlaying: boolean;
  onRefresh: () => void;
  onPlay: (recap: NightlyRecapItem) => void;
  onToggleWatched: (recapId: string, videoId?: string) => void;
  onToggleWatchlist: (recap: NightlyRecapItem) => void;
  onSaveCustomNightly: (dateStr: string, videoId: string, kind: string) => void;
}

export const NightlyRecapCard: React.FC<NightlyRecapCardProps> = ({
  selectedDateStr,
  recap,
  loading,
  appState,
  isPlaying,
  onRefresh,
  onPlay,
  onToggleWatched,
  onToggleWatchlist,
  onSaveCustomNightly,
}) => {
  const [linkFormOpen, setLinkFormOpen] = useState(false);
  const [linkInput, setLinkInput] = useState('');

  const recapId = recap?.id || `nightly-${selectedDateStr}`;
  const isWatched = appState.watchedGameIds.includes(recapId);
  const inWatchlist = appState.watchLaterIds.includes(recapId);
  const expectedUsSlate = shiftIsoDate(selectedDateStr, -1);
  const dutchDate = formatDutchSlateDate(selectedDateStr);
  const detectedInfo = linkInput.trim() ? detectYouTubeInputInfo(linkInput) : null;

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!detectedInfo?.videoId) return;
    onSaveCustomNightly(selectedDateStr, detectedInfo.videoId, detectedInfo.kind || 'YouTube Link');
    setLinkInput('');
    setLinkFormOpen(false);
  };

  return (
    <section
      className={`hub-card rounded-2xl p-4 sm:p-5 mb-6 space-y-3.5 ${
        isPlaying ? 'is-active-playing' : ''
      }`}
      aria-label="NBA's Nightly Recap voor gekozen speeldag"
    >
      {/* Top header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-[var(--border-subtle)]"
            style={{ backgroundColor: 'var(--team-accent-soft)', color: 'var(--team-accent)' }}
            aria-hidden="true"
          >
            <Film className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span className="font-semibold" style={{ color: 'var(--team-accent)' }}>
                Officiële Dag-Recap
              </span>
              <span aria-hidden="true">·</span>
              <span>{dutchDate}</span>
              <span aria-hidden="true">·</span>
              <span>VS-speelavond {expectedUsSlate}</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {recap ? recap.rawTitle : `NBA's Nightly Recap · ${dutchDate}`}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-dpad="nightly"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Vernieuw Nightly Recap"
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Vernieuw</span>
          </button>

          {recap && (
            <>
              <button
                type="button"
                data-dpad="nightly"
                onClick={() => onToggleWatched(recapId, recap.videoId)}
                aria-pressed={isWatched}
                aria-label={isWatched ? 'Nightly Recap bekeken' : 'Markeer Nightly Recap als bekeken'}
                title={isWatched ? 'Bekeken' : 'Markeer als bekeken'}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center cursor-pointer"
                style={
                  isWatched
                    ? {
                        borderColor: 'var(--team-accent)',
                        backgroundColor: 'var(--team-accent-soft)',
                        color: 'var(--team-accent)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <Check className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-dpad="nightly"
                onClick={() => onToggleWatchlist(recap)}
                aria-pressed={inWatchlist}
                aria-label={inWatchlist ? 'Verwijder Nightly Recap uit Watch Later' : 'Zet Nightly Recap in Watch Later'}
                title={inWatchlist ? 'In Watch Later wachtrij' : 'Toevoegen aan Watch Later'}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center cursor-pointer"
                style={
                  inWatchlist
                    ? {
                        borderColor: 'var(--team-accent)',
                        backgroundColor: 'var(--team-accent-soft)',
                        color: 'var(--team-accent)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <Bookmark className="w-4 h-4" fill={inWatchlist ? 'currentColor' : 'none'} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Body: direct in-app afspelen zoals de rest van de wedstrijden */}
      {recap ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {recap.description || `${recap.sourceLabel} · Volledig avondoverzicht in één video.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-dpad="nightly"
              onClick={() => onPlay(recap)}
              className="btn-team-accent min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isPlaying ? 'Speelt nu in speler' : 'Bekijk Nightly Recap'}</span>
            </button>

            <button
              type="button"
              data-dpad="nightly"
              onClick={() => setLinkFormOpen((v) => !v)}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Andere link</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {loading
              ? 'Officiële NBA Nightly Recap afspeellijst ophalen...'
              : 'Voor deze speeldag is nog geen Nightly Recap gepubliceerd in de NBA-afspeellijst.'}
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-dpad="nightly"
              onClick={onRefresh}
              disabled={loading}
              className="btn-team-accent min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Opnieuw zoeken</span>
            </button>
            <button
              type="button"
              data-dpad="nightly"
              onClick={() => setLinkFormOpen((v) => !v)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Link plakken</span>
            </button>
          </div>
        </div>
      )}

      {/* Handmatig YouTube-link koppelen voor deze speeldag */}
      {linkFormOpen && (
        <form
          onSubmit={handleCustomSubmit}
          className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <input
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="Plak YouTube-URL of 11-tekens Video-ID voor deze Nightly Recap"
            data-dpad="nightly"
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            disabled={!detectedInfo?.videoId}
            data-dpad="nightly"
            className="btn-team-accent min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-45"
          >
            Koppel &amp; bewaar
          </button>
        </form>
      )}
    </section>
  );
};
