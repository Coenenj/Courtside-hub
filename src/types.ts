export type ViewName = 'games' | 'standings' | 'podcasts' | 'watchlist';
export type GameFilter = 'all' | 'classics' | 'unwatched';
export type ThemeMode = 'dark' | 'light';
export type PodcastFilterMode = 'season' | 'xo-last-10' | 'all';
export type PodcastLanguageFilter = 'all' | 'nl' | 'eng';

export interface NbaTeam {
  id: string;
  name: string;
  aliases: string[];
  conf: 'Eastern Conference' | 'Western Conference';
  primary: string;
  secondary: string;
  espnSlug: string;
  logoUrl: string;
  accent?: string;
}

export interface CustomYoutubeChannel {
  id: string;
  name: string;
  channelId: string;
}

export interface PodcastFeedConfig {
  id: string;
  name: string;
  audioRssUrl: string;
  youtubeRssUrl: string;
  titleFilter: string;
  language?: string;
  isDefault?: boolean;
}

export interface NightlyRecapItem {
  id: string;
  belgianDateStr: string;
  usDateStr: string;
  videoId: string;
  rawTitle: string;
  description: string;
  sourceLabel: string;
  publishedAt: string;
  pubTimestamp: number | null;
  isCustomSaved?: boolean;
}

export interface CustomRecapEntry {
  videoId: string;
  label: string;
  rawTitle?: string;
  type: string;
  sourceLabel: string;
  shortBadge?: string;
  durationFormatted?: string;
  addedAt: string;
}

export interface VideoProgressEntry {
  time: number;
  duration: number;
  updatedAt: string;
}

export interface AppState {
  schemaVersion: number;
  theme: ThemeMode;
  favoriteTeam: string;
  favoriteTeams: string[];
  favoritePlayers: string[];
  globalSpoilersHidden: boolean;
  podcastMaskSpoilers: boolean;
  revealedGameIds: string[];
  revealedPodcastIds: string[];
  watchedGameIds: string[];
  watchedVideoIds: string[];
  selectedRecapByGame: Record<string, string>;
  customRecapsByGame: Record<string, CustomRecapEntry[]>;
  customNightlyRecapsByDate: Record<string, NightlyRecapItem>;
  savedNightlyRecapsById: Record<string, NightlyRecapItem>;
  savedPodcastsById: Record<string, PodcastEpisode>;
  videoProgressById: Record<string, VideoProgressEntry>;
  watchLaterIds: string[];
  activeFilter: GameFilter;
  activeView: ViewName;
  defaultView: ViewName;
  refreshIntervalMin: number;
  feedSource: string;
  tvMode: boolean;
  showTeamLogos: boolean;
  previewAllBadges: boolean;
  customYoutubeChannels: CustomYoutubeChannel[];
  podcastFeeds: PodcastFeedConfig[];
  podcastVolume: number;
  version: string;
}

export interface TeamSideInfo {
  id: string;
  name: string;
  record: string;
  score: number | string;
  logoUrl?: string;
  primary?: string;
  secondary?: string;
}

export interface BoxscorePlayer {
  name: string;
  shortName?: string;
  pos: string;
  starter?: boolean;
  min: number | string;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  fg?: string;
  threePt?: string;
}

export interface BoxscoreQuarters {
  labels: string[];
  away: Array<number | string>;
  home: Array<number | string>;
}

export interface ScoreboardLeader {
  statKey: string;
  label: string;
  name: string;
  shortName: string;
  value: number;
  displayValue: string;
}

export type FeatureBadgeCategory = 'tension' | 'offense' | 'defense';

export type FeatureBadgeIconKey =
  | 'close-game'
  | 'rivalry'
  | 'back-to-back'
  | 'overtime'
  | 'double-ot'
  | 'comeback'
  | 'clutch'
  | 'high-pace'
  | 'points-40'
  | 'points-50'
  | 'points-60'
  | 'threes'
  | 'triple-double'
  | 'near-triple-double'
  | 'twenty-twenty'
  | 'assists'
  | 'scoring-duel'
  | 'efficient'
  | 'blocks'
  | 'steals'
  | 'rebounds';

export interface MustWatchBadge {
  id: string;
  label: string;
  revealedLabel?: string;
  category: FeatureBadgeCategory;
  iconKey: FeatureBadgeIconKey;
  variant: string;
  spoilerSafe?: boolean;
}

export interface RecapVideoOption {
  videoId: string;
  title?: string;
  rawTitle?: string;
  sourceLabel: string;
  type: string;
  label: string;
  shortBadge: string;
  neutralTitle?: string;
  neutralDossierLabel?: string;
  neutralKindLabel?: string;
  durationFormatted?: string;
  durationSeconds?: number;
  description?: string;
  sourceKind?: string;
  isCustomSaved?: boolean;
  entryKind?: 'recap' | 'rss-cache' | 'api-cache';
}

export interface GameItem {
  id: string;
  espnEventId?: string;
  gameDateIso?: string;
  sourceLabel: string;
  rawTitle: string;
  pubTimestamp?: number | null;
  away: TeamSideInfo;
  home: TeamSideInfo;
  status: string;
  statusState: 'pre' | 'in' | 'post';
  arena: string;
  tipoff: string;
  durationRecap: string;
  teaser: string;
  spoilerSafeTeaser?: string;
  youtubeVideoId: string | null;
  recaps?: RecapVideoOption[];
  youtubeSearchUrl?: string;
  topPerformersSpoiler: string;
  scoreboardLeaders?: {
    away: ScoreboardLeader[];
    home: ScoreboardLeader[];
  };
  boxscoreDetailedLoaded?: boolean;
  boxscore: {
    quarters: BoxscoreQuarters;
    awayPlayers: BoxscorePlayer[];
    homePlayers: BoxscorePlayer[];
  };
  mustWatchBadges?: MustWatchBadge[];
  instantClassics?: MustWatchBadge[];
  isEspnGame?: boolean;
  isLiveRss?: boolean;
}

export interface PodcastEpisode {
  id: string;
  feedId?: string;
  showName: string;
  language?: string;
  title: string;
  titleFilterUsed?: string;
  description: string;
  pubDateFormatted: string;
  pubTimestamp?: number | null;
  duration: string;
  audioUrl: string;
  youtubeVideoId: string;
  isTacticalXo?: boolean;
}

export interface BoxscoreAccordionState {
  open: boolean;
  teamSide: 'away' | 'home';
  loading: boolean;
  error: string | null;
}

export interface StandingTeamRow {
  teamId: string;
  teamName: string;
  conference: 'Eastern Conference' | 'Western Conference';
  seed: number;
  wins: number;
  losses: number;
  winPct: number;
  winPctDisplay: string;
  gamesBehind: string;
  homeRecord: string;
  awayRecord: string;
  lastTen: string;
  streak: string;
  ppg: number;
  oppg: number;
  diff: number;
  diffDisplay: string;
  powerScore: number;
  powerRank: number;
}

export interface StandingsData {
  east: StandingTeamRow[];
  west: StandingTeamRow[];
  powerRanking: StandingTeamRow[];
  seasonLabel: string;
  updatedAt: string;
  isFallback?: boolean;
}

export interface DebugLogEntry {
  timestamp: string;
  ok: boolean;
  scope: string;
  message: string;
}
