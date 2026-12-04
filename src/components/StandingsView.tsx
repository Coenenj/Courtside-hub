import React from 'react';
import { ArrowRight, Award, Flame, RefreshCw, Star, Trophy } from 'lucide-react';
import type { AppState, StandingsData, StandingTeamRow } from '../types';
import { TeamCrest } from './TeamCrest';

export type StandingsTab = 'conferences' | 'power';
export type ConfFilter = 'both' | 'east' | 'west';

interface StandingsViewProps {
  data: StandingsData;
  loading: boolean;
  appState: AppState;
  activeTab: StandingsTab;
  onActiveTabChange: (tab: StandingsTab) => void;
  confFilter: ConfFilter;
  onConfFilterChange: (filter: ConfFilter) => void;
  onRefresh: () => void;
  onSelectFavoriteTeam: (teamId: string) => void;
  onGoToGames: () => void;
}

function getPowerTierInfo(rank: number): { label: string; className: string } {
  if (rank <= 4) {
    return {
      label: 'Topfavoriet',
      className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    };
  }
  if (rank <= 12) {
    return {
      label: 'Playoff-kandidaat',
      className: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    };
  }
  if (rank <= 20) {
    return {
      label: 'Play-In race',
      className: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    };
  }
  return {
    label: 'Opbouw',
    className: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
  };
}

function getStreakClass(streak: string): string {
  if (/^W/i.test(streak)) return 'text-emerald-400';
  if (/^L/i.test(streak)) return 'text-rose-400';
  return 'text-[var(--text-secondary)]';
}

function getDiffClass(diff: number): string {
  if (diff > 0) return 'text-emerald-400';
  if (diff < 0) return 'text-rose-400';
  return 'text-[var(--text-secondary)]';
}

export const StandingsView: React.FC<StandingsViewProps> = ({
  data,
  loading,
  appState,
  activeTab,
  onActiveTabChange,
  confFilter,
  onConfFilterChange,
  onRefresh,
  onSelectFavoriteTeam,
  onGoToGames,
}) => {
  const isTeamHighlighted = (teamId: string) =>
    appState.favoriteTeam === teamId || appState.favoriteTeams.includes(teamId);

  const renderConferenceCard = (
    title: string,
    shortLabel: string,
    rows: StandingTeamRow[]
  ) => (
    <div className="hub-card rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--team-accent-soft)', color: 'var(--team-accent)' }}
            aria-hidden="true"
          >
            <Trophy className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold truncate" style={{ color: 'var(--text-primary)' }}>
              {title}
            </h2>
            <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {shortLabel} · Klik op een team om als actief filter te kiezen
            </p>
          </div>
        </div>
        <span
          className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0"
          style={{ color: 'var(--text-secondary)' }}
        >
          {rows.length} teams
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr
              className="text-[11px] font-semibold uppercase tracking-wider border-b border-[var(--border-subtle)]"
              style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <th className="py-2.5 pl-4 pr-2 w-10">#</th>
              <th className="py-2.5 px-2">Team</th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap">W-L</th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap">PCT</th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap">GB</th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap hidden sm:table-cell">L10</th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap">STRK</th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap hidden md:table-cell">DIFF</th>
              <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">PWR</th>
            </tr>
          </thead>
          <tbody className="text-xs sm:text-sm">
            {rows.map((row, idx) => {
              const highlighted = isTeamHighlighted(row.teamId);
              const isSelectedPrimary = appState.favoriteTeam === row.teamId;
              const isPlayoffZone = row.seed <= 6;
              const isPlayInZone = row.seed >= 7 && row.seed <= 10;
              const showPlayoffCutoff = row.seed === 6 && idx < rows.length - 1;
              const showPlayInCutoff = row.seed === 10 && idx < rows.length - 1;

              return (
                <tr
                  key={row.teamId}
                  className={`transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03] ${
                    showPlayoffCutoff
                      ? 'border-b-2 border-emerald-500/45'
                      : showPlayInCutoff
                        ? 'border-b-2 border-amber-500/45'
                        : 'border-b border-[var(--border-subtle)]/70'
                  }`}
                  style={
                    highlighted
                      ? { backgroundColor: 'var(--team-accent-soft)' }
                      : undefined
                  }
                >
                  <td className="py-2.5 pl-4 pr-2 font-mono font-bold tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-4 rounded-full shrink-0 ${
                          isPlayoffZone
                            ? 'bg-emerald-500'
                            : isPlayInZone
                              ? 'bg-amber-500'
                              : 'bg-zinc-600/50'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{row.seed}</span>
                    </span>
                  </td>
                  <td className="py-2 pr-2 min-w-[165px]">
                    <button
                      type="button"
                      data-dpad="standings"
                      onClick={() => onSelectFavoriteTeam(isSelectedPrimary ? '' : row.teamId)}
                      title={
                        isSelectedPrimary
                          ? `${row.teamName} deselecteren (terug naar Alle Teams)`
                          : `Filter & branding instellen op ${row.teamName}`
                      }
                      className="min-h-[44px] w-full flex items-center gap-2.5 text-left rounded-lg px-2 py-1.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <TeamCrest
                        teamId={row.teamId}
                        size="xs"
                        showLogos={appState.showTeamLogos}
                        theme={appState.theme}
                      />
                      <span
                        className={`truncate ${highlighted ? 'font-bold' : 'font-medium'}`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {row.teamName}
                      </span>
                      {highlighted && (
                        <Star
                          className="w-3.5 h-3.5 shrink-0 fill-current"
                          style={{ color: 'var(--team-accent)' }}
                          aria-label="Favoriet team"
                        />
                      )}
                    </button>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                    {row.wins}-{row.losses}
                  </td>
                  <td
                    className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {row.winPctDisplay}
                  </td>
                  <td
                    className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {row.gamesBehind}
                  </td>
                  <td
                    className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap hidden sm:table-cell"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {row.lastTen}
                  </td>
                  <td className={`py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${getStreakClass(row.streak)}`}>
                    {row.streak}
                  </td>
                  <td className={`py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap hidden md:table-cell ${getDiffClass(row.diff)}`}>
                    {row.diffDisplay}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                    <span
                      className="inline-block px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]"
                      style={{ color: row.powerRank <= 5 ? 'var(--team-accent)' : 'var(--text-secondary)' }}
                    >
                      #{row.powerRank}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div
        className="px-4 sm:px-5 py-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]"
        style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-elevated)' }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          Directe Playoffs (#1–6)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          Play-In Toernooi (#7–10)
        </span>
      </div>
    </div>
  );

  return (
    <div className="app-view">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
            {data.seasonLabel}
            {data.updatedAt ? ` · Bijgewerkt ${data.updatedAt}` : ''}
            {data.isFallback ? ' · Offline voorbeeldstand' : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">NBA Standen &amp; Power Ranking</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {appState.favoriteTeam && (
            <button
              type="button"
              data-dpad="standings"
              onClick={onGoToGames}
              className="btn-team-accent min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Bekijk {appState.favoriteTeam} wedstrijden</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}

          <button
            type="button"
            data-dpad="standings"
            onClick={() => onActiveTabChange('conferences')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'conferences'
                ? 'tab-active'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>East &amp; West</span>
          </button>

          <button
            type="button"
            data-dpad="standings"
            onClick={() => onActiveTabChange('power')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'power'
                ? 'tab-active'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Power Ranking (#1–30)</span>
          </button>

          <button
            type="button"
            data-dpad="standings"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Vernieuw</span>
          </button>
        </div>
      </section>

      {activeTab === 'conferences' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'both' as ConfFilter, label: 'East & West naast elkaar' },
                { id: 'east' as ConfFilter, label: 'Alleen East' },
                { id: 'west' as ConfFilter, label: 'Alleen West' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-dpad="standings"
                onClick={() => onConfFilterChange(opt.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                  confFilter === opt.id
                    ? 'tab-active'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className={`grid gap-5 ${
              confFilter === 'both' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {(confFilter === 'both' || confFilter === 'east') &&
              renderConferenceCard('Eastern Conference', 'Oost', data.east)}
            {(confFilter === 'both' || confFilter === 'west') &&
              renderConferenceCard('Western Conference', 'West', data.west)}
          </div>
        </div>
      ) : (
        <div className="hub-card rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--team-accent-soft)', color: 'var(--team-accent)' }}
                aria-hidden="true"
              >
                <Award className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                  NBA Power Ranking
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Berekend op basis van winstpercentage, puntverschil (DIFF), recente vorm (L10) en winst-/verliesreeks.
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className="text-[11px] font-semibold uppercase tracking-wider border-b border-[var(--border-subtle)]"
                  style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <th className="py-2.5 pl-4 pr-2 w-12">Rank</th>
                  <th className="py-2.5 px-2">Team</th>
                  <th className="py-2.5 px-2 hidden sm:table-cell">Conf</th>
                  <th className="py-2.5 px-2 hidden md:table-cell">Status</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">W-L</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap hidden sm:table-cell">PPG</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap hidden sm:table-cell">OPPG</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">DIFF</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap hidden lg:table-cell">L10</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">STRK</th>
                  <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">Score</th>
                </tr>
              </thead>
              <tbody className="text-xs sm:text-sm">
                {data.powerRanking.map((row) => {
                  const highlighted = isTeamHighlighted(row.teamId);
                  const isSelectedPrimary = appState.favoriteTeam === row.teamId;
                  const tier = getPowerTierInfo(row.powerRank);
                  const isEast = row.conference === 'Eastern Conference';

                  return (
                    <tr
                      key={row.teamId}
                      className="border-b border-[var(--border-subtle)]/70 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
                      style={highlighted ? { backgroundColor: 'var(--team-accent-soft)' } : undefined}
                    >
                      <td className="py-2.5 pl-4 pr-2 font-mono font-bold tabular-nums">
                        <span style={{ color: row.powerRank <= 4 ? 'var(--team-accent)' : 'var(--text-primary)' }}>
                          #{row.powerRank}
                        </span>
                      </td>
                      <td className="py-2 pr-2 min-w-[175px]">
                        <button
                          type="button"
                          data-dpad="standings"
                          onClick={() => onSelectFavoriteTeam(isSelectedPrimary ? '' : row.teamId)}
                          className="min-h-[44px] w-full flex items-center gap-2.5 text-left rounded-lg px-2 py-1.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
                        >
                          <TeamCrest
                            teamId={row.teamId}
                            size="xs"
                            showLogos={appState.showTeamLogos}
                            theme={appState.theme}
                          />
                          <span
                            className={`truncate ${highlighted ? 'font-bold' : 'font-medium'}`}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {row.teamName}
                          </span>
                          {highlighted && (
                            <Star
                              className="w-3.5 h-3.5 shrink-0 fill-current"
                              style={{ color: 'var(--team-accent)' }}
                            />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 hidden sm:table-cell">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            isEast
                              ? 'bg-blue-500/10 text-blue-400 border-blue-500/25'
                              : 'bg-orange-500/10 text-orange-400 border-orange-500/25'
                          }`}
                        >
                          {isEast ? `East #${row.seed}` : `West #${row.seed}`}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 hidden md:table-cell">
                        <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${tier.className}`}>
                          {tier.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {row.wins}-{row.losses}
                      </td>
                      <td
                        className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap hidden sm:table-cell"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {row.ppg > 0 ? row.ppg.toFixed(1) : '-'}
                      </td>
                      <td
                        className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap hidden sm:table-cell"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {row.oppg > 0 ? row.oppg.toFixed(1) : '-'}
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${getDiffClass(row.diff)}`}>
                        {row.diffDisplay}
                      </td>
                      <td
                        className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap hidden lg:table-cell"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {row.lastTen}
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${getStreakClass(row.streak)}`}>
                        {row.streak}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        {row.powerScore.toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
