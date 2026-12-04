import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Film, GripVertical, Headphones, Play, Tv } from 'lucide-react';
import type { AppState, GameItem, NightlyRecapItem, PodcastEpisode } from '../types';
import { formatDutchSlateDate, getGameRecaps } from '../utils/feeds';
import { TeamCrest } from './TeamCrest';

export type WatchlistEntry =
  | { kind: 'game'; id: string; game: GameItem }
  | { kind: 'nightly'; id: string; recap: NightlyRecapItem }
  | { kind: 'podcast'; id: string; episode: PodcastEpisode };

interface WatchlistViewProps {
  entries: WatchlistEntry[];
  appState: AppState;
  isGameScoreVisible: (gameId: string) => boolean;
  onMoveItem: (itemId: string, delta: number) => void;
  onReorderByDrop: (sourceId: string, targetId: string) => void;
  onPlayEntry: (entry: WatchlistEntry) => void;
  onRemoveItem: (itemId: string) => void;
  onStartMarathon: () => void;
  onClearWatchlist: () => void;
  onGoToGames: () => void;
}

export const WatchlistView: React.FC<WatchlistViewProps> = ({
  entries,
  appState,
  isGameScoreVisible,
  onMoveItem,
  onReorderByDrop,
  onPlayEntry,
  onRemoveItem,
  onStartMarathon,
  onClearWatchlist,
  onGoToGames,
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const hasVideoEntries = entries.some(
    (entry) =>
      entry.kind === 'game' ||
      entry.kind === 'nightly' ||
      (entry.kind === 'podcast' && Boolean(entry.episode.youtubeVideoId))
  );

  return (
    <div className="app-view">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
            Sleep kaarten (Drag &amp; Drop) of gebruik de pijltjes om je kijk- en luistervolgorde te bepalen
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Watch Later Wachtrij</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {hasVideoEntries && (
            <button
              type="button"
              data-dpad="watchlist"
              onClick={onStartMarathon}
              className="btn-team-accent min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Speel video-wachtrij achter elkaar af</span>
            </button>
          )}
          <button
            type="button"
            data-dpad="watchlist"
            onClick={onClearWatchlist}
            className="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors"
          >
            Wachtrij Legen
          </button>
        </div>
      </section>

      {entries.length === 0 ? (
        <div className="py-14 px-5 text-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <p className="text-lg font-semibold mb-1.5">Je Watch Later wachtrij is leeg</p>
          <p className="text-sm mb-5 max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Tik op het bladwijzer-icoon bij een wedstrijd, Nightly Recap of podcastaflevering om die hier te bewaren.
          </p>
          <button
            type="button"
            data-dpad="watchlist"
            onClick={onGoToGames}
            className="btn-team-accent min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center cursor-pointer"
          >
            Bekijk Wedstrijden
          </button>
        </div>
      ) : (
        <section className="flex flex-col gap-3 sm:gap-4" aria-live="polite">
          {entries.map((entry, idx) => {
            const itemId = entry.id;

            let title = '';
            let metaLine = '';
            let playLabel = 'Afspelen';
            let leftVisual: React.ReactNode = null;

            if (entry.kind === 'game') {
              const { game } = entry;
              const scoreVisible = isGameScoreVisible(game.id);
              const recapsCount = getGameRecaps(game, appState).length;
              const recapMetaText =
                recapsCount > 0
                  ? `${recapsCount} samenvatting${recapsCount === 1 ? '' : 'en'}`
                  : 'Zoek-dossier beschikbaar';
              title = `${game.away.name} @ ${game.home.name}`;
              metaLine = `${
                scoreVisible
                  ? `${game.away.id} ${game.away.score} - ${game.home.score} ${game.home.id}`
                  : 'Score verborgen (spoiler-vrij)'
              } · ${recapMetaText}`;
              leftVisual = (
                <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                  <TeamCrest
                    teamId={game.away.id}
                    teamMeta={game.away}
                    size="xs"
                    showLogos={appState.showTeamLogos}
                    theme={appState.theme}
                  />
                  <TeamCrest
                    teamId={game.home.id}
                    teamMeta={game.home}
                    size="xs"
                    showLogos={appState.showTeamLogos}
                    theme={appState.theme}
                  />
                </div>
              );
            } else if (entry.kind === 'nightly') {
              const { recap } = entry;
              title = recap.rawTitle || `NBA's Nightly Recap · Speeldag ${formatDutchSlateDate(recap.belgianDateStr)}`;
              metaLine = `${recap.sourceLabel} · VS-speelavond ${recap.usDateStr}`;
              playLabel = 'Bekijk Recap';
              leftVisual = (
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-[var(--border-subtle)]"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--team-accent)' }}
                  aria-hidden="true"
                >
                  <Film className="w-4 h-4" />
                </div>
              );
            } else {
              const { episode } = entry;
              title = episode.title;
              metaLine = `${episode.showName}${episode.language ? ` · ${episode.language}` : ''} · ${episode.pubDateFormatted}${
                episode.duration ? ` · ${episode.duration}` : ''
              }`;
              playLabel = episode.audioUrl ? 'Luister' : episode.youtubeVideoId ? 'Bekijk Video' : 'Open';
              leftVisual = (
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-[var(--border-subtle)]"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--team-accent)' }}
                  aria-hidden="true"
                >
                  {episode.audioUrl ? <Headphones className="w-4 h-4" /> : <Tv className="w-4 h-4" />}
                </div>
              );
            }

            return (
              <div
                key={itemId}
                draggable
                onDragStart={(e) => {
                  setDraggedId(itemId);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedId && draggedId !== itemId) setDragOverId(itemId);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverId(null);
                  if (draggedId && draggedId !== itemId) {
                    onReorderByDrop(draggedId, itemId);
                  }
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`watchlist-item hub-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  draggedId === itemId ? 'is-dragging' : ''
                } ${dragOverId === itemId ? 'drag-over' : ''}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="cursor-grab text-zinc-500 hover:text-zinc-300 shrink-0 px-1" aria-hidden="true">
                    <GripVertical className="w-5 h-5" />
                  </div>

                  <span
                    className="font-mono text-sm font-bold w-7 h-7 rounded-lg flex items-center justify-center shrink-0 tabular-nums"
                    style={{ backgroundColor: 'var(--team-accent-soft)', color: 'var(--team-accent)' }}
                  >
                    {idx + 1}
                  </span>

                  {leftVisual}

                  <div className="min-w-0">
                    <p className="text-base font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {title}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {metaLine}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-dpad="watchlist"
                    disabled={idx === 0}
                    onClick={() => onMoveItem(itemId, -1)}
                    aria-label="Verplaats omhoog"
                    className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer flex items-center justify-center"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-dpad="watchlist"
                    disabled={idx === entries.length - 1}
                    onClick={() => onMoveItem(itemId, 1)}
                    aria-label="Verplaats omlaag"
                    className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer flex items-center justify-center"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-dpad="watchlist"
                    onClick={() => onPlayEntry(entry)}
                    className="btn-team-accent min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center cursor-pointer"
                  >
                    {playLabel}
                  </button>
                  <button
                    type="button"
                    data-dpad="watchlist"
                    onClick={() => onRemoveItem(itemId)}
                    aria-label="Verwijder uit wachtrij"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-red-500/15 hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    Verwijder
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
