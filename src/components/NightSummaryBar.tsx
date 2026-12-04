import React, { useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import type { GameItem } from '../types';
import { buildNightSummaryStats } from '../utils/feeds';

interface NightSummaryBarProps {
  games: GameItem[];
  filteredCount: number;
  hasActiveFilter: boolean;
}

export const NightSummaryBar: React.FC<NightSummaryBarProps> = ({
  games,
  filteredCount,
  hasActiveFilter,
}) => {
  const stats = useMemo(() => buildNightSummaryStats(games), [games]);

  if (stats.totalGames === 0) return null;

  const segments: Array<{ key: string; text: string; highlight?: boolean }> = [
    {
      key: 'duels',
      text: `${stats.totalGames} ${stats.totalGames === 1 ? 'duel' : 'duels'}`,
    },
  ];

  if (stats.liveCount > 0) {
    segments.push({ key: 'live', text: `${stats.liveCount} live`, highlight: true });
  }
  if (stats.overtimeCount > 0) {
    segments.push({ key: 'ot', text: `${stats.overtimeCount}× OT`, highlight: true });
  }
  if (stats.closeClutchCount > 0) {
    segments.push({
      key: 'close',
      text: `${stats.closeClutchCount} ${stats.closeClutchCount === 1 ? 'nipt/clutch duel' : 'nipte/clutche duels'}`,
      highlight: true,
    });
  }
  if (stats.fiftyPlusCount > 0) {
    segments.push({ key: '50', text: `${stats.fiftyPlusCount}× 50+ PT`, highlight: true });
  }
  if (stats.fortyPlusCount > 0) {
    segments.push({ key: '40', text: `${stats.fortyPlusCount}× 40+ PT` });
  }
  if (stats.tripleDoubleCount > 0) {
    segments.push({
      key: 'td',
      text: `${stats.tripleDoubleCount}× triple-double`,
      highlight: true,
    });
  }
  if (stats.topMatchupCount > 0 && segments.length < 5) {
    segments.push({
      key: 'top',
      text: `${stats.topMatchupCount} ${stats.topMatchupCount === 1 ? 'topaffiche' : 'topaffiches'}`,
    });
  }

  if (segments.length === 1) {
    if (stats.preCount === stats.totalGames) {
      segments.push({ key: 'pre', text: 'Alle duels moeten nog starten' });
    } else if (stats.finishedCount > 0) {
      segments.push({ key: 'calm', text: 'Geen OT of 40+ PT uitschieters' });
    }
  }

  return (
    <section
      aria-label="Avond in 1 oogopslag"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/80 px-4 py-2.5 mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm tabular-nums min-w-0">
        <span
          className="inline-flex items-center gap-1.5 font-bold shrink-0"
          style={{ color: 'var(--team-accent)' }}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Avond in 1 oogopslag</span>
        </span>

        {segments.map((seg) => (
          <React.Fragment key={seg.key}>
            <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
              ·
            </span>
            <span
              className={seg.highlight ? 'font-semibold' : 'font-medium'}
              style={{ color: seg.highlight ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            >
              {seg.text}
            </span>
          </React.Fragment>
        ))}
      </div>

      {hasActiveFilter && filteredCount !== stats.totalGames && (
        <span className="text-xs font-medium tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
          {filteredCount} van {stats.totalGames} getoond
        </span>
      )}
    </section>
  );
};
