import React, { memo, useMemo } from 'react';
import {
  BarChart3,
  Bookmark,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Link2,
  Play,
  Search,
  Star,
} from 'lucide-react';
import type {
  AppState,
  BoxscoreAccordionState,
  BoxscorePlayer,
  GameItem,
  ScoreboardLeader,
} from '../types';
import {
  getGameDossierOptions,
  getMatchedFavoritePlayers,
  getVisibleGameBadges,
  isGameFinished,
  isPlayerFollowed,
} from '../utils/feeds';
import { FeatureBadge } from './FeatureBadge';
import { TeamCrest } from './TeamCrest';

interface GameCardProps {
  game: GameItem;
  appState: AppState;
  selectedDateStr: string;
  scoreVisible: boolean;
  isPlayingThisGame: boolean;
  currentTheaterVideoId: string | null;
  boxscoreState?: BoxscoreAccordionState;
  onToggleSpoiler: (gameId: string) => void;
  onToggleFollowTeam: (teamId: string) => void;
  onToggleWatched: (gameId: string, videoId?: string | null) => void;
  onToggleWatchlist: (gameId: string) => void;
  onSelectRecapSource: (gameId: string, videoId: string) => void;
  onPlayRecap: (gameId: string, videoId?: string | null) => void;
  onOpenSearchDossier: (gameId: string, autoSearch?: boolean) => void;
  onToggleBoxscore: (gameId: string) => void;
  onBoxscoreTabChange: (gameId: string, side: 'away' | 'home') => void;
}

function computeTeamGameLeaders(players: BoxscorePlayer[] = [], fallbackLeaders: ScoreboardLeader[] = []) {
  const pickBest = (
    statKey: 'pts' | 'reb' | 'ast',
    label: string
  ): { label: string; name: string; value: number | string } | null => {
    if (players.length > 0) {
      const sorted = [...players].sort((a, b) => (Number(b[statKey]) || 0) - (Number(a[statKey]) || 0));
      const top = sorted[0];
      if (top) return { label, name: top.shortName || top.name, value: top[statKey] ?? 0 };
    }
    const fb = fallbackLeaders.find((l) => l.label === label);
    if (fb) return { label, name: fb.shortName || fb.name, value: fb.value ?? fb.displayValue };
    return null;
  };

  return [pickBest('pts', 'PTS'), pickBest('reb', 'REB'), pickBest('ast', 'AST')].filter(
    (x): x is { label: string; name: string; value: number | string } => x !== null
  );
}

const GameCardComponent: React.FC<GameCardProps> = ({
  game,
  appState,
  selectedDateStr,
  scoreVisible,
  isPlayingThisGame,
  currentTheaterVideoId,
  boxscoreState,
  onToggleSpoiler,
  onToggleFollowTeam,
  onToggleWatched,
  onToggleWatchlist,
  onSelectRecapSource,
  onPlayRecap,
  onOpenSearchDossier,
  onToggleBoxscore,
  onBoxscoreTabChange,
}) => {
  const isWatched = appState.watchedGameIds.includes(game.id);
  const inWatchlist = appState.watchLaterIds.includes(game.id);
  const isExpanded = Boolean(boxscoreState?.open);
  const awayFollowed = appState.favoriteTeams.includes(game.away.id);
  const homeFollowed = appState.favoriteTeams.includes(game.home.id);
  const isFavBranding =
    Boolean(appState.favoriteTeam) &&
    (game.away.id === appState.favoriteTeam || game.home.id === appState.favoriteTeam);
  const isFavGame = awayFollowed || homeFollowed || isFavBranding;
  const matchedPlayers = useMemo(
    () => getMatchedFavoritePlayers(game, appState.favoritePlayers),
    [game, appState.favoritePlayers]
  );

  const awayNum = Number(game.away.score);
  const homeNum = Number(game.home.score);
  const hasNumericScores = Number.isFinite(awayNum) && Number.isFinite(homeNum);
  const awayWon = hasNumericScores && awayNum > homeNum;
  const homeWon = hasNumericScores && homeNum > awayNum;

  const badgesList = useMemo(() => getVisibleGameBadges(game, scoreVisible), [game, scoreVisible]);
  const statusText = scoreVisible ? game.status : isGameFinished(game) ? 'Recap beschikbaar' : game.status;

  const customRecapsForGame = appState.customRecapsByGame?.[game.id];
  const recaps = useMemo(
    () => getGameDossierOptions(game, appState, selectedDateStr),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, selectedDateStr, customRecapsForGame, appState.customYoutubeChannels]
  );
  const selectedRecap =
    recaps.find((r) => r.videoId === appState.selectedRecapByGame?.[game.id]) || recaps[0] || null;
  const selectedRecapId = selectedRecap ? selectedRecap.videoId : null;
  const watchedRecapCount = recaps.filter((r) => appState.watchedVideoIds.includes(r.videoId)).length;
  const neutralSummary =
    game.statusState === 'pre'
      ? `Aankomend duel om ${game.tipoff} (Belgische tijd).`
      : `${game.away.name} op bezoek bij ${game.home.name}.`;

  const activeSide = boxscoreState?.teamSide === 'home' ? 'home' : 'away';
  const qData = game.boxscore?.quarters || {
    labels: ['Q1', 'Q2', 'Q3', 'Q4', 'T'],
    away: ['-', '-', '-', '-', game.away.score],
    home: ['-', '-', '-', '-', game.home.score],
  };
  const awayLeaders = useMemo(
    () => computeTeamGameLeaders(game.boxscore?.awayPlayers, game.scoreboardLeaders?.away),
    [game.boxscore?.awayPlayers, game.scoreboardLeaders?.away]
  );
  const homeLeaders = useMemo(
    () => computeTeamGameLeaders(game.boxscore?.homePlayers, game.scoreboardLeaders?.home),
    [game.boxscore?.homePlayers, game.scoreboardLeaders?.home]
  );
  const activePlayers = activeSide === 'away' ? game.boxscore?.awayPlayers || [] : game.boxscore?.homePlayers || [];

  return (
    <article
      className={`hub-card rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4 ${
        isFavGame ? 'is-favorite-matchup' : ''
      } ${isPlayingThisGame ? 'is-active-playing' : ''}`}
      data-game-id={game.id}
    >
      <div>
        {/* Metadata Header (unboxed typography with · separators) */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {statusText}
              </span>
              <span aria-hidden="true">·</span>
              <span>{game.tipoff}</span>
              {isFavGame && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold" style={{ color: 'var(--team-accent)' }}>
                    ★ Favoriet
                  </span>
                </>
              )}
            </div>
            {badgesList.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                {badgesList.map((badge) => (
                  <FeatureBadge key={badge.id} badge={badge} compact />
                ))}
              </div>
            )}
            {matchedPlayers.length > 0 && (
              <div className="text-xs font-medium mt-0.5" style={{ color: 'var(--team-accent)' }}>
                ★ Gevolgd: {matchedPlayers.join(', ')}
              </div>
            )}
          </div>

          <button
            type="button"
            data-dpad="card"
            onClick={() => onToggleSpoiler(game.id)}
            aria-label={
              scoreVisible
                ? `Verberg score voor ${game.away.id} tegen ${game.home.id}`
                : `Toon score voor ${game.away.id} tegen ${game.home.id}`
            }
            aria-pressed={scoreVisible}
            title={scoreVisible ? 'Score verbergen' : 'Score onthullen'}
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors"
            style={{ color: scoreVisible ? 'var(--team-accent)' : 'var(--text-secondary)' }}
          >
            {scoreVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span className="hidden sm:inline">{scoreVisible ? 'Zichtbaar' : 'Verborgen'}</span>
          </button>
        </div>

        {/* Away & Home Matchup Rows */}
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {/* Away */}
          <div className="flex items-center justify-between gap-2 sm:gap-3 py-1">
            <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
              <TeamCrest
                teamId={game.away.id}
                teamMeta={game.away}
                showLogos={appState.showTeamLogos}
                theme={appState.theme}
              />
              <div className="flex-1 min-w-0">
                <p
                  className={`text-[15px] sm:text-[17px] font-bold leading-[1.22] line-clamp-2 sm:truncate ${
                    scoreVisible && awayWon ? '' : 'opacity-95'
                  }`}
                >
                  {game.away.name}
                </p>
                <p className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Uit · <span className="font-medium">{scoreVisible ? game.away.record : 'Record verborgen'}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-dpad="card"
                onClick={() => onToggleFollowTeam(game.away.id)}
                aria-pressed={awayFollowed}
                aria-label={awayFollowed ? `Ontvolg ${game.away.name}` : `Volg ${game.away.name}`}
                title={awayFollowed ? 'Favoriet team (klik om los te maken)' : 'Pin team als favoriet'}
                className={`fav-star-btn rounded-xl cursor-pointer shrink-0 ${awayFollowed ? 'is-followed' : ''}`}
              >
                <Star className="w-3.5 h-3.5" fill={awayFollowed ? 'currentColor' : 'none'} />
              </button>
              <div className="score-box text-right shrink-0 min-h-[44px] flex items-center justify-end">
                {scoreVisible ? (
                  <span
                    className={`font-mono text-xl sm:text-3xl font-bold tabular-nums min-w-[2.6rem] text-right ${
                      awayWon ? '' : 'opacity-55'
                    }`}
                  >
                    {game.away.score}
                  </span>
                ) : (
                  <span
                    className="score-masked font-mono text-base sm:text-xl font-bold px-2.5 sm:px-3 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Score verborgen"
                  >
                    •••
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="h-px w-full bg-[var(--border-subtle)]" aria-hidden="true" />

          {/* Home */}
          <div className="flex items-center justify-between gap-2 sm:gap-3 py-1">
            <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
              <TeamCrest
                teamId={game.home.id}
                teamMeta={game.home}
                showLogos={appState.showTeamLogos}
                theme={appState.theme}
              />
              <div className="flex-1 min-w-0">
                <p
                  className={`text-[15px] sm:text-[17px] font-bold leading-[1.22] line-clamp-2 sm:truncate ${
                    scoreVisible && homeWon ? '' : 'opacity-95'
                  }`}
                >
                  {game.home.name}
                </p>
                <p className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Thuis · <span className="font-medium">{scoreVisible ? game.home.record : 'Record verborgen'}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-dpad="card"
                onClick={() => onToggleFollowTeam(game.home.id)}
                aria-pressed={homeFollowed}
                aria-label={homeFollowed ? `Ontvolg ${game.home.name}` : `Volg ${game.home.name}`}
                title={homeFollowed ? 'Favoriet team (klik om los te maken)' : 'Pin team als favoriet'}
                className={`fav-star-btn rounded-xl cursor-pointer shrink-0 ${homeFollowed ? 'is-followed' : ''}`}
              >
                <Star className="w-3.5 h-3.5" fill={homeFollowed ? 'currentColor' : 'none'} />
              </button>
              <div className="score-box text-right shrink-0 min-h-[44px] flex items-center justify-end">
                {scoreVisible ? (
                  <span
                    className={`font-mono text-xl sm:text-3xl font-bold tabular-nums min-w-[2.6rem] text-right ${
                      homeWon ? '' : 'opacity-55'
                    }`}
                  >
                    {game.home.score}
                  </span>
                ) : (
                  <span
                    className="score-masked font-mono text-base sm:text-xl font-bold px-2.5 sm:px-3 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Score verborgen"
                  >
                    •••
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Teaser & Arena Info */}
        <div className="mt-3.5 pt-3 border-t border-[var(--border-subtle)] text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          <p className="leading-relaxed">
            {scoreVisible ? game.topPerformersSpoiler : game.spoilerSafeTeaser || neutralSummary}
          </p>
          <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {game.arena} ·{' '}
            {recaps.length > 0 ? `${recaps.length} bron${recaps.length === 1 ? '' : 'nen'} beschikbaar` : game.durationRecap}
          </p>
        </div>
      </div>

      {/* Samenvattingen-dossier */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold tracking-tight tabular-nums" style={{ color: 'var(--text-primary)' }}>
            Samenvattingen-dossier {recaps.length > 0 ? `(${recaps.length})` : ''}
          </span>
          <div className="flex items-center gap-2 tabular-nums">
            {isPlayingThisGame ? (
              <span className="font-semibold" style={{ color: 'var(--team-accent)' }}>
                Geladen in speler
              </span>
            ) : isWatched || watchedRecapCount > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
                <Check className="w-3.5 h-3.5" />
                <span>{recaps.length > 1 && watchedRecapCount > 0 ? `${watchedRecapCount}/${recaps.length} bekeken` : 'Bekeken'}</span>
              </span>
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>
                {recaps.length > 0
                  ? recaps.length > 1
                    ? 'Kies bron & speel af'
                    : 'Klaar in eigen speler'
                  : game.statusState === 'pre'
                    ? 'Beschikbaar na duel'
                    : 'Zoek of plak link'}
              </span>
            )}
            {recaps.length > 0 && (
              <button
                type="button"
                data-dpad="card"
                onClick={() => onOpenSearchDossier(game.id, false)}
                title="Open in-app zoek-dossier of koppel extra YouTube-link"
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Zoek</span>
              </button>
            )}
          </div>
        </div>

        {recaps.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              data-dpad="card"
              onClick={() => onOpenSearchDossier(game.id, true)}
              className="btn-team-accent flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 text-center sm:whitespace-nowrap cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>Zoek recap in app</span>
            </button>
            <button
              type="button"
              data-dpad="card"
              onClick={() => onOpenSearchDossier(game.id, false)}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              style={{ color: 'var(--text-primary)' }}
            >
              <Link2 className="w-4 h-4 shrink-0" />
              <span>Link plakken</span>
            </button>
          </div>
        ) : recaps.length > 1 && selectedRecap && selectedRecapId ? (
          <div className="space-y-2">
            <div>
              <label htmlFor={`recap-select-${game.id}`} className="sr-only">
                Kies bron of samenvatting voor {game.away.name} tegen {game.home.name}
              </label>
              <select
                id={`recap-select-${game.id}`}
                data-dpad="card"
                value={selectedRecapId}
                onChange={(e) => onSelectRecapSource(game.id, e.target.value)}
                className="w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-card)] cursor-pointer tabular-nums"
                style={{ color: 'var(--text-primary)' }}
              >
                {recaps.map((recap) => {
                  const recapWatched = appState.watchedVideoIds.includes(recap.videoId);
                  const baseSourceText =
                    recap.label && recap.sourceLabel && recap.label.includes(recap.sourceLabel)
                      ? recap.label
                      : `${recap.label} · ${recap.sourceLabel}`;
                  const optLabel =
                    scoreVisible && recap.rawTitle
                      ? `${baseSourceText} — ${recap.rawTitle.replace(/\|/g, '·').slice(0, 48)}`
                      : baseSourceText;
                  return (
                    <option key={recap.videoId} value={recap.videoId}>
                      {optLabel}
                      {recapWatched ? ' ✓' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <button
                type="button"
                data-dpad="card"
                data-action="play-recap"
                data-game-id={game.id}
                onClick={() => onPlayRecap(game.id, selectedRecapId)}
                className="btn-team-accent w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 shrink-0 fill-current" />
                <span className="truncate">
                  {isPlayingThisGame && currentTheaterVideoId === selectedRecapId
                    ? 'Speelt nu in speler'
                    : `Speel: ${selectedRecap.label}`}
                </span>
              </button>
            </div>
          </div>
        ) : (
          selectedRecap && (
            <div
              className="rounded-xl border px-2.5 py-1 transition-colors"
              style={
                isPlayingThisGame && currentTheaterVideoId === selectedRecap.videoId
                  ? { borderColor: 'var(--team-accent)', backgroundColor: 'var(--team-accent-soft)' }
                  : { borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }
              }
            >
              <button
                type="button"
                data-dpad="card"
                data-action="play-recap"
                data-game-id={game.id}
                onClick={() => onPlayRecap(game.id, selectedRecap.videoId)}
                title={scoreVisible && selectedRecap.rawTitle ? selectedRecap.rawTitle : selectedRecap.neutralTitle}
                className="w-full min-w-0 min-h-[44px] text-left flex items-center justify-between gap-2 py-1 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--team-accent)', color: 'var(--team-accent-contrast)' }}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {selectedRecap.label}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                      {scoreVisible && selectedRecap.rawTitle
                        ? selectedRecap.rawTitle.replace(/\|/g, '·')
                        : selectedRecap.sourceLabel}
                    </p>
                  </div>
                </div>
                {isPlayingThisGame && currentTheaterVideoId === selectedRecap.videoId && (
                  <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--team-accent)' }}>
                    Speelt
                  </span>
                )}
              </button>
            </div>
          )
        )}
      </div>

      {/* Bottom Action Row */}
      <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2">
        <button
          type="button"
          data-dpad="card"
          onClick={() => onToggleBoxscore(game.id)}
          aria-expanded={isExpanded}
          className="flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          style={
            isExpanded
              ? {
                  borderColor: 'var(--team-accent)',
                  color: 'var(--team-accent)',
                  backgroundColor: 'var(--team-accent-soft)',
                }
              : { color: 'var(--text-primary)' }
          }
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span>Boxscore</span>
          <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
        </button>

        <button
          type="button"
          data-dpad="card"
          onClick={() => onToggleWatched(game.id, selectedRecapId)}
          aria-pressed={isWatched}
          aria-label={isWatched ? 'Bekeken (klik om ongedaan te maken)' : 'Markeer als bekeken'}
          title={isWatched ? 'Bekeken (score ontgrendeld)' : 'Markeer als bekeken'}
          className="min-h-[44px] min-w-[44px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          style={
            isWatched
              ? {
                  borderColor: 'var(--team-accent)',
                  color: 'var(--team-accent)',
                  backgroundColor: 'var(--team-accent-soft)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          <Check className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">{isWatched ? 'Bekeken' : 'Bekeken?'}</span>
        </button>

        <button
          type="button"
          data-dpad="card"
          onClick={() => onToggleWatchlist(game.id)}
          aria-pressed={inWatchlist}
          aria-label={inWatchlist ? 'Verwijder uit Watch Later' : 'Zet in Watch Later'}
          title={inWatchlist ? 'In Watch Later wachtrij' : 'Toevoegen aan Watch Later'}
          className="min-h-[44px] min-w-[44px] px-3.5 py-2.5 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center cursor-pointer transition-colors"
          style={
            inWatchlist
              ? {
                  borderColor: 'var(--team-accent)',
                  color: 'var(--team-accent)',
                  backgroundColor: 'var(--team-accent-soft)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          <Bookmark className="w-4 h-4" fill={inWatchlist ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Inline Boxscore Accordion */}
      {isExpanded && (
        <div className="mt-2 pt-4 border-t border-[var(--border-subtle)]">
          {game.statusState === 'pre' ? (
            <div
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs sm:text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Deze wedstrijd is nog niet begonnen ({game.status}). Zodra het duel start verschijnen hier de kwartscores, Game Leaders en spelersstatistieken.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Kwartverloop */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 overflow-x-auto">
                <table className="w-full text-xs font-mono tabular-nums text-left">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)]" style={{ color: 'var(--text-muted)' }}>
                      <th className="py-1.5 pr-3 font-medium">Kwart</th>
                      {qData.labels.map((lbl, idx) => (
                        <th
                          key={lbl}
                          className={`py-1.5 px-2 text-right ${idx === qData.labels.length - 1 ? 'font-bold' : 'font-semibold'}`}
                          style={idx === qData.labels.length - 1 ? { color: 'var(--text-primary)' } : undefined}
                        >
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-[var(--border-subtle)]">
                      <td className="py-1.5 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>
                        {game.away.id}
                      </td>
                      {qData.away.map((val, idx) => (
                        <td
                          key={idx}
                          className={`py-1.5 px-2 text-right ${idx === qData.away.length - 1 ? 'font-bold' : ''}`}
                          style={{ color: idx === qData.away.length - 1 ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>
                        {game.home.id}
                      </td>
                      {qData.home.map((val, idx) => (
                        <td
                          key={idx}
                          className={`py-1.5 px-2 text-right ${idx === qData.home.length - 1 ? 'font-bold' : ''}`}
                          style={{ color: idx === qData.home.length - 1 ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Leaders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { teamId: game.away.id, leaders: awayLeaders },
                  { teamId: game.home.id, leaders: homeLeaders },
                ].map((col) => (
                  <div
                    key={col.teamId}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-1.5"
                  >
                    <div className="text-[11px] font-bold tracking-wider" style={{ color: 'var(--team-accent)' }}>
                      {col.teamId} Leaders
                    </div>
                    {col.leaders.length > 0 ? (
                      col.leaders.map((l) => (
                        <div key={l.label} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate" style={{ color: 'var(--text-primary)' }}>
                            <span className="font-mono text-[11px] mr-1" style={{ color: 'var(--text-muted)' }}>
                              {l.label}
                            </span>
                            {l.name}
                          </span>
                          <span className="font-mono font-bold shrink-0 tabular-nums" style={{ color: 'var(--text-primary)' }}>
                            {l.value}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Nog geen leiders beschikbaar.
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Team tabs + Boxscore tabel */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2" role="tablist" aria-label="Kies team boxscore">
                    {(
                      [
                        { side: 'away' as const, label: `Uit · ${game.away.id}` },
                        { side: 'home' as const, label: `Thuis · ${game.home.id}` },
                      ]
                    ).map((t) => {
                      const active = activeSide === t.side;
                      return (
                        <button
                          key={t.side}
                          type="button"
                          role="tab"
                          data-dpad="card"
                          aria-selected={active}
                          onClick={() => onBoxscoreTabChange(game.id, t.side)}
                          className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--team-accent-soft)',
                                  borderColor: 'var(--team-accent)',
                                  color: 'var(--team-accent)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-elevated)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }
                          }
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    data-dpad="card"
                    onClick={() => onToggleBoxscore(game.id)}
                    className="min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Inklappen
                  </button>
                </div>

                {boxscoreState?.loading ? (
                  <div
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs text-center"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Live spelersstatistieken laden...
                  </div>
                ) : boxscoreState?.error ? (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                    {boxscoreState.error}
                  </div>
                ) : activePlayers.length === 0 ? (
                  <div
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs text-center"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Geen individuele spelersstatistieken beschikbaar voor dit duel.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                    <table className="w-full min-w-[540px] text-xs tabular-nums text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)]" style={{ color: 'var(--text-muted)' }}>
                          <th className="boxscore-sticky-col py-2.5 px-3 font-semibold text-left">Speler</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">MIN</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right" style={{ color: 'var(--text-primary)' }}>
                            PTS
                          </th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">REB</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">AST</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">STL</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">BLK</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">FG</th>
                          <th className="py-2.5 px-3 font-semibold text-right">3PT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {activePlayers.map((p) => {
                          const favMatch = isPlayerFollowed(p.name, appState.favoritePlayers);
                          return (
                            <tr
                              key={p.name}
                              className={`${favMatch ? 'is-fav-player' : 'hover:bg-black/5 dark:hover:bg-white/[0.03]'} transition-colors`}
                            >
                              <td className="boxscore-sticky-col py-2 px-3 whitespace-nowrap">
                                <div
                                  className="flex items-center gap-1.5 font-semibold"
                                  style={{ color: favMatch ? '#FBBF24' : 'var(--text-primary)' }}
                                >
                                  {favMatch && <span aria-label="Favoriete speler">★</span>}
                                  <span>{p.shortName || p.name}</span>
                                </div>
                                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                  {p.pos || '-'}
                                  {p.starter ? ' · Starter' : ''}
                                </div>
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono" style={{ color: 'var(--text-muted)' }}>
                                {p.min ?? '-'}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
                                {p.pts ?? 0}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono" style={{ color: 'var(--text-secondary)' }}>
                                {p.reb ?? 0}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono" style={{ color: 'var(--text-secondary)' }}>
                                {p.ast ?? 0}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono" style={{ color: 'var(--text-secondary)' }}>
                                {p.stl ?? 0}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono" style={{ color: 'var(--text-secondary)' }}>
                                {p.blk ?? 0}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono" style={{ color: 'var(--text-muted)' }}>
                                {p.fg ?? '-'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono" style={{ color: 'var(--text-muted)' }}>
                                {p.threePt ?? '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
};

function areGameCardPropsEqual(prev: GameCardProps, next: GameCardProps): boolean {
  if (
    prev.game !== next.game ||
    prev.selectedDateStr !== next.selectedDateStr ||
    prev.scoreVisible !== next.scoreVisible ||
    prev.isPlayingThisGame !== next.isPlayingThisGame ||
    prev.boxscoreState !== next.boxscoreState
  ) {
    return false;
  }

  if (next.isPlayingThisGame && prev.currentTheaterVideoId !== next.currentTheaterVideoId) {
    return false;
  }

  if (
    prev.onToggleSpoiler !== next.onToggleSpoiler ||
    prev.onToggleFollowTeam !== next.onToggleFollowTeam ||
    prev.onToggleWatched !== next.onToggleWatched ||
    prev.onToggleWatchlist !== next.onToggleWatchlist ||
    prev.onSelectRecapSource !== next.onSelectRecapSource ||
    prev.onPlayRecap !== next.onPlayRecap ||
    prev.onOpenSearchDossier !== next.onOpenSearchDossier ||
    prev.onToggleBoxscore !== next.onToggleBoxscore ||
    prev.onBoxscoreTabChange !== next.onBoxscoreTabChange
  ) {
    return false;
  }

  if (prev.appState !== next.appState) {
    const gid = next.game.id;
    if (
      prev.appState.theme !== next.appState.theme ||
      prev.appState.showTeamLogos !== next.appState.showTeamLogos ||
      prev.appState.favoriteTeam !== next.appState.favoriteTeam ||
      prev.appState.favoritePlayers !== next.appState.favoritePlayers ||
      prev.appState.customYoutubeChannels !== next.appState.customYoutubeChannels ||
      prev.appState.watchedVideoIds !== next.appState.watchedVideoIds ||
      prev.appState.watchedGameIds.includes(gid) !== next.appState.watchedGameIds.includes(gid) ||
      prev.appState.watchLaterIds.includes(gid) !== next.appState.watchLaterIds.includes(gid) ||
      prev.appState.favoriteTeams.includes(next.game.away.id) !==
        next.appState.favoriteTeams.includes(next.game.away.id) ||
      prev.appState.favoriteTeams.includes(next.game.home.id) !==
        next.appState.favoriteTeams.includes(next.game.home.id) ||
      prev.appState.selectedRecapByGame?.[gid] !== next.appState.selectedRecapByGame?.[gid] ||
      prev.appState.customRecapsByGame?.[gid] !== next.appState.customRecapsByGame?.[gid]
    ) {
      return false;
    }
  }

  return true;
}

export const GameCard = memo(GameCardComponent, areGameCardPropsEqual);
