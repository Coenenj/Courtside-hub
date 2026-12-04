import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { AppState, BoxscoreAccordionState, GameItem } from '../types';
import { getTeamById } from '../utils/branding';
import {
  formatDutchSlateDate,
  getGameDossierOptions,
  getVisibleGameBadges,
  isGameFinished,
} from '../utils/feeds';
import { FeatureBadge } from './FeatureBadge';
import { TeamCrest } from './TeamCrest';

interface TeamRecentGamesProps {
  teamId: string;
  teamSelectorIds: string[];
  games: GameItem[];
  loading: boolean;
  error: string | null;
  appState: AppState;
  isGameScoreVisible: (gameId: string) => boolean;
  expandedBoxscoreMap: Record<string, BoxscoreAccordionState>;
  currentTheaterGameId: string | null;
  onSelectSwitchTeam: (teamId: string) => void;
  onRefresh: () => void;
  onToggleSpoiler: (gameId: string) => void;
  onToggleWatched: (gameId: string) => void;
  onToggleWatchlist: (gameId: string) => void;
  onPlayRecap: (gameId: string, videoId?: string | null) => void;
  onOpenSearchDossier: (gameId: string, autoSearch?: boolean) => void;
  onToggleBoxscore: (gameId: string) => void;
  onLoadMoreGames?: (nextBatch: GameItem[]) => void;
}

const PAGE_SIZE = 5;

export const TeamRecentGames: React.FC<TeamRecentGamesProps> = ({
  teamId,
  teamSelectorIds,
  games,
  loading,
  error,
  appState,
  isGameScoreVisible,
  expandedBoxscoreMap,
  currentTheaterGameId,
  onSelectSwitchTeam,
  onRefresh,
  onToggleSpoiler,
  onToggleWatched,
  onToggleWatchlist,
  onPlayRecap,
  onOpenSearchDossier,
  onToggleBoxscore,
  onLoadMoreGames,
}) => {
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [isCollapsed, setIsCollapsed] = useState(true);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [teamId]);

  const team = getTeamById(teamId);
  if (!team) return null;

  const visibleGames = games.slice(0, visibleLimit);
  const remainingCount = Math.max(0, games.length - visibleGames.length);
  const nextBatchCount = Math.min(PAGE_SIZE, remainingCount);

  return (
    <section
      className="hub-card rounded-2xl p-4 sm:p-5 mb-6 space-y-4"
      style={{
        borderColor: 'var(--team-accent)',
        boxShadow: 'inset 0 2px 0 0 var(--team-accent), var(--card-shadow)',
      }}
      aria-label={`Recente wedstrijden van ${team.name}`}
    >
      {/* Header */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isCollapsed ? '' : 'pb-3.5 border-b border-[var(--border-subtle)]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <TeamCrest teamId={team.id} size="sm" showLogos={appState.showTeamLogos} theme={appState.theme} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span className="font-semibold" style={{ color: 'var(--team-accent)' }}>
                Favoriet Team
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {games.length > 0
                  ? isCollapsed
                    ? `${games.length} recente wedstrijden beschikbaar`
                    : `${visibleGames.length} van ${games.length} recente wedstrijden`
                  : loading
                    ? 'Schema ophalen...'
                    : 'Recente wedstrijden'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate" style={{ color: 'var(--text-primary)' }}>
              Recente duels · {team.name}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {teamSelectorIds.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {teamSelectorIds.map((tId) => {
                const active = tId === teamId;
                return (
                  <button
                    key={tId}
                    type="button"
                    data-dpad="recent-games"
                    onClick={() => {
                      setVisibleLimit(PAGE_SIZE);
                      onSelectSwitchTeam(tId);
                    }}
                    className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                      active
                        ? 'tab-active'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {tId}
                  </button>
                );
              })}
            </div>
          )}

          {!isCollapsed && (
            <button
              type="button"
              data-dpad="recent-games"
              onClick={onRefresh}
              disabled={loading}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              style={{ color: 'var(--text-primary)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Ververs</span>
            </button>
          )}

          <button
            type="button"
            data-dpad="recent-games"
            onClick={() => setIsCollapsed((v) => !v)}
            aria-expanded={!isCollapsed}
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{ color: 'var(--text-primary)' }}
          >
            <span>{isCollapsed ? `Toon (${games.length || '…'})` : 'Inklappen'}</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${isCollapsed ? '' : 'rotate-180'}`} />
          </button>
        </div>
      </div>

      {/* Body */}
      {!isCollapsed && (loading && games.length === 0 ? (
        <div className="py-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          Laatste wedstrijden van {team.name} laden...
        </div>
      ) : error && games.length === 0 ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs sm:text-sm text-red-400">
          {error}
        </div>
      ) : visibleGames.length === 0 ? (
        <div className="py-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          Geen recente afgeronde wedstrijden gevonden voor {team.name}.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleGames.map((game) => {
            const isHome = game.home.id === teamId;
            const opponent = isHome ? game.away : game.home;
            const teamSide = isHome ? game.home : game.away;
            const scoreVisible = isGameScoreVisible(game.id);
            const badges = getVisibleGameBadges(game, scoreVisible);
            const recaps = getGameDossierOptions(game, appState, game.gameDateIso || '');
            const primaryRecap = recaps[0] || null;
            const isWatched = appState.watchedGameIds.includes(game.id);
            const inWatchlist = appState.watchLaterIds.includes(game.id);
            const isPlaying = currentTheaterGameId === game.id;
            const boxExpanded = Boolean(expandedBoxscoreMap[game.id]?.open);

            const teamNum = Number(teamSide.score);
            const oppNum = Number(opponent.score);
            const hasScores = Number.isFinite(teamNum) && Number.isFinite(oppNum);
            const teamWon = hasScores && teamNum > oppNum;

            const formattedDate = game.gameDateIso ? formatDutchSlateDate(game.gameDateIso) : game.tipoff;
            const recapStatusText =
              recaps.length > 0
                ? `${recaps.length} samenvatting${recaps.length === 1 ? '' : 'en'} beschikbaar`
                : isGameFinished(game)
                  ? 'Zoek-dossier beschikbaar'
                  : game.status;

            return (
              <div
                key={game.id}
                className={`rounded-xl border p-3.5 sm:p-4 transition-colors ${
                  isPlaying
                    ? 'border-[var(--team-accent)] bg-[var(--team-accent-soft)]/30'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                  {/* Left: Date, Opponent & Badges */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <TeamCrest
                      teamId={opponent.id}
                      teamMeta={opponent}
                      size="sm"
                      showLogos={appState.showTeamLogos}
                      theme={appState.theme}
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                          {formattedDate}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{isHome ? 'Thuis' : 'Uit'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{recapStatusText}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="text-sm sm:text-base font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                          {isHome ? `vs ${opponent.name}` : `@ ${opponent.name}`}
                        </p>

                        {scoreVisible && hasScores ? (
                          <span
                            className={`font-mono text-xs sm:text-sm font-bold tabular-nums ${
                              teamWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {teamWon ? 'W' : 'V'} {teamNum}–{oppNum}
                          </span>
                        ) : (
                          <span
                            className="font-mono text-xs font-semibold tabular-nums"
                            style={{ color: 'var(--text-muted)' }}
                            aria-label="Uitslag verborgen"
                          >
                            Uitslag verborgen
                          </span>
                        )}
                      </div>

                      {badges.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {badges.map((b) => (
                            <FeatureBadge key={b.id} badge={b} compact />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {primaryRecap ? (
                      <button
                        type="button"
                        data-dpad="recent-games"
                        onClick={() => onPlayRecap(game.id, primaryRecap.videoId)}
                        className="btn-team-accent min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isPlaying ? 'Speelt nu' : 'Bekijk Recap'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-dpad="recent-games"
                        onClick={() => onOpenSearchDossier(game.id, true)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Zoek Recap</span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-dpad="recent-games"
                      onClick={() => onToggleSpoiler(game.id)}
                      aria-pressed={scoreVisible}
                      aria-label={scoreVisible ? 'Verberg score' : 'Toon score'}
                      title={scoreVisible ? 'Score verbergen' : 'Score onthullen'}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center cursor-pointer"
                      style={{ color: scoreVisible ? 'var(--team-accent)' : 'var(--text-secondary)' }}
                    >
                      {scoreVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      data-dpad="recent-games"
                      onClick={() => onToggleBoxscore(game.id)}
                      aria-expanded={boxExpanded}
                      title="Kwart- & spelerstatistieken"
                      className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-black/5 dark:hover:bg-white/5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      style={
                        boxExpanded
                          ? { borderColor: 'var(--team-accent)', color: 'var(--team-accent)' }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span className="hidden sm:inline">Stats</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${boxExpanded ? 'rotate-180' : ''}`} />
                    </button>

                    <button
                      type="button"
                      data-dpad="recent-games"
                      onClick={() => onToggleWatched(game.id)}
                      aria-pressed={isWatched}
                      title={isWatched ? 'Bekeken' : 'Markeer als bekeken'}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center cursor-pointer"
                      style={
                        isWatched
                          ? { borderColor: 'var(--team-accent)', color: 'var(--team-accent)' }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      <Check className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      data-dpad="recent-games"
                      onClick={() => onToggleWatchlist(game.id)}
                      aria-pressed={inWatchlist}
                      title={inWatchlist ? 'In Watch Later' : 'Zet in Watch Later'}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center cursor-pointer"
                      style={
                        inWatchlist
                          ? { borderColor: 'var(--team-accent)', color: 'var(--team-accent)' }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      <Bookmark className="w-4 h-4" fill={inWatchlist ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>

                {/* Inline compact boxscore */}
                {boxExpanded && (
                  <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                    {expandedBoxscoreMap[game.id]?.loading ? (
                      <p className="text-xs py-2" style={{ color: 'var(--text-secondary)' }}>
                        Boxscore laden...
                      </p>
                    ) : expandedBoxscoreMap[game.id]?.error ? (
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                        {expandedBoxscoreMap[game.id]?.error}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5">
                          <table className="w-full text-xs font-mono tabular-nums text-left">
                            <thead>
                              <tr className="border-b border-[var(--border-subtle)]" style={{ color: 'var(--text-muted)' }}>
                                <th className="py-1 pr-3 font-medium">Team</th>
                                {game.boxscore.quarters.labels.map((lbl) => (
                                  <th key={lbl} className="py-1 px-2 text-right font-semibold">
                                    {lbl}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-b border-[var(--border-subtle)]">
                                <td className="py-1 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>
                                  {game.away.id}
                                </td>
                                {game.boxscore.quarters.away.map((v, i) => (
                                  <td key={i} className="py-1 px-2 text-right" style={{ color: 'var(--text-secondary)' }}>
                                    {v}
                                  </td>
                                ))}
                              </tr>
                              <tr>
                                <td className="py-1 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>
                                  {game.home.id}
                                </td>
                                {game.boxscore.quarters.home.map((v, i) => (
                                  <td key={i} className="py-1 px-2 text-right" style={{ color: 'var(--text-secondary)' }}>
                                    {v}
                                  </td>
                                ))}
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        {game.boxscore.awayPlayers.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            {[
                              { id: game.away.id, list: game.boxscore.awayPlayers.slice(0, 3) },
                              { id: game.home.id, list: game.boxscore.homePlayers.slice(0, 3) },
                            ].map((col) => (
                              <div
                                key={col.id}
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 space-y-1"
                              >
                                <div className="text-[11px] font-bold" style={{ color: 'var(--team-accent)' }}>
                                  {col.id} Top 3
                                </div>
                                {col.list.map((p) => (
                                  <div key={p.name} className="flex items-center justify-between gap-2 tabular-nums">
                                    <span className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                                      {p.shortName || p.name}
                                    </span>
                                    <span className="font-mono text-[11px] shrink-0" style={{ color: 'var(--text-secondary)' }}>
                                      {p.pts}p · {p.reb}r · {p.ast}a
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {/* "Meer"-knop */}
      {!isCollapsed && remainingCount > 0 && (
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            data-dpad="recent-games"
            onClick={() => {
              const nextBatch = games.slice(visibleLimit, visibleLimit + PAGE_SIZE);
              setVisibleLimit((prev) => prev + PAGE_SIZE);
              if (nextBatch.length > 0) {
                onLoadMoreGames?.(nextBatch);
              }
            }}
            className="min-h-[44px] w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
            style={{ color: 'var(--text-primary)' }}
          >
            Meer ({nextBatchCount} oudere laden · nog {remainingCount})
          </button>
        </div>
      )}
    </section>
  );
};
