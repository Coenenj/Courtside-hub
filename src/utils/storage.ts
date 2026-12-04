import { DEFAULT_PODCAST_FEEDS, NBA_TEAMS } from '../data/nbaTeams';
import type { AppState, CustomRecapEntry, VideoProgressEntry } from '../types';

export const STORAGE_KEY = 'courtside_hub_state_v1';
export const CACHE_STORAGE_KEY = 'courtside_hub_cache_v1';
export const SEASON_RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
export const MAX_VIDEO_PROGRESS_ENTRIES = 50;
export const MAX_ID_HISTORY_ENTRIES = 300;
export const LONG_VIDEO_MIN_DURATION_SEC = 900;

export const DEFAULT_STATE: AppState = {
  schemaVersion: 12,
  theme: 'dark',
  favoriteTeam: '',
  favoriteTeams: [],
  favoritePlayers: [],
  globalSpoilersHidden: true,
  podcastMaskSpoilers: false,
  revealedGameIds: [],
  revealedPodcastIds: [],
  watchedGameIds: [],
  watchedVideoIds: [],
  selectedRecapByGame: {},
  customRecapsByGame: {},
  customNightlyRecapsByDate: {},
  savedNightlyRecapsById: {},
  savedPodcastsById: {},
  videoProgressById: {},
  watchLaterIds: [],
  activeFilter: 'all',
  activeView: 'games',
  defaultView: 'games',
  refreshIntervalMin: 30,
  feedSource: 'all',
  tvMode: false,
  showTeamLogos: true,
  previewAllBadges: false,
  customYoutubeChannels: [],
  podcastFeeds: structuredClone(DEFAULT_PODCAST_FEEDS),
  podcastVolume: 0.85,
  version: '1.19.0-tv-ghpages',
};

export function pruneSeasonState(state: AppState): AppState {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  if (state.customRecapsByGame && typeof state.customRecapsByGame === 'object') {
    const nextCustom: Record<string, CustomRecapEntry[]> = {};
    Object.entries(state.customRecapsByGame).forEach(([gId, list]) => {
      if (!Array.isArray(list)) return;
      const kept = list
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const addedTs = item.addedAt ? Date.parse(item.addedAt) : NaN;
          if (Number.isFinite(addedTs) && now - addedTs > SEASON_RETENTION_MS) return null;
          return {
            ...item,
            addedAt: Number.isFinite(addedTs) ? item.addedAt : nowIso,
          };
        })
        .filter((x): x is CustomRecapEntry => x !== null);
      if (kept.length > 0) nextCustom[gId] = kept;
    });
    state.customRecapsByGame = nextCustom;
  }

  // Prune Watch Later snapshots so only items actually in watchLaterIds (or recent custom links) are retained
  const watchLaterSet = new Set(Array.isArray(state.watchLaterIds) ? state.watchLaterIds : []);
  if (state.savedNightlyRecapsById && typeof state.savedNightlyRecapsById === 'object') {
    const nextNightly: AppState['savedNightlyRecapsById'] = {};
    Object.entries(state.savedNightlyRecapsById).forEach(([id, item]) => {
      if (item && typeof item === 'object' && watchLaterSet.has(id)) {
        nextNightly[id] = item;
      }
    });
    state.savedNightlyRecapsById = nextNightly;
  } else {
    state.savedNightlyRecapsById = {};
  }

  if (state.savedPodcastsById && typeof state.savedPodcastsById === 'object') {
    const nextPods: AppState['savedPodcastsById'] = {};
    Object.entries(state.savedPodcastsById).forEach(([id, ep]) => {
      if (ep && typeof ep === 'object' && watchLaterSet.has(id)) {
        nextPods[id] = ep;
      }
    });
    state.savedPodcastsById = nextPods;
  } else {
    state.savedPodcastsById = {};
  }

  if (state.videoProgressById && typeof state.videoProgressById === 'object' && !Array.isArray(state.videoProgressById)) {
    const validProg = Object.entries(state.videoProgressById)
      .filter(([vId, entry]) => {
        if (!vId || !entry || typeof entry !== 'object') return false;
        if (!Number.isFinite(entry.time) || entry.time < 5) return false;
        if (Number.isFinite(entry.duration) && entry.duration > 0 && entry.time / entry.duration > 0.95) return false;
        const updTs = entry.updatedAt ? Date.parse(entry.updatedAt) : now;
        if (Number.isFinite(updTs) && now - updTs > SEASON_RETENTION_MS) return false;
        return true;
      })
      .map(([vId, entry]): [string, VideoProgressEntry] => [
        vId,
        {
          time: Math.floor(entry.time),
          duration: Number.isFinite(entry.duration) ? Math.floor(entry.duration) : 0,
          updatedAt: typeof entry.updatedAt === 'string' && entry.updatedAt ? entry.updatedAt : nowIso,
        },
      ])
      .sort((a, b) => (Date.parse(b[1].updatedAt) || 0) - (Date.parse(a[1].updatedAt) || 0))
      .slice(0, MAX_VIDEO_PROGRESS_ENTRIES);
    state.videoProgressById = Object.fromEntries(validProg);
  } else {
    state.videoProgressById = {};
  }

  if (Array.isArray(state.watchedVideoIds) && state.watchedVideoIds.length > MAX_ID_HISTORY_ENTRIES) {
    state.watchedVideoIds = state.watchedVideoIds.slice(-MAX_ID_HISTORY_ENTRIES);
  }
  if (Array.isArray(state.watchedGameIds) && state.watchedGameIds.length > MAX_ID_HISTORY_ENTRIES) {
    state.watchedGameIds = state.watchedGameIds.slice(-MAX_ID_HISTORY_ENTRIES);
  }
  if (Array.isArray(state.revealedGameIds) && state.revealedGameIds.length > MAX_ID_HISTORY_ENTRIES) {
    state.revealedGameIds = state.revealedGameIds.slice(-MAX_ID_HISTORY_ENTRIES);
  }
  if (Array.isArray(state.revealedPodcastIds) && state.revealedPodcastIds.length > MAX_ID_HISTORY_ENTRIES) {
    state.revealedPodcastIds = state.revealedPodcastIds.slice(-MAX_ID_HISTORY_ENTRIES);
  }
  if (state.selectedRecapByGame && typeof state.selectedRecapByGame === 'object') {
    const entries = Object.entries(state.selectedRecapByGame);
    if (entries.length > MAX_ID_HISTORY_ENTRIES) {
      state.selectedRecapByGame = Object.fromEntries(entries.slice(-MAX_ID_HISTORY_ENTRIES));
    }
  }

  return state;
}

export function migrateState(parsed: unknown): AppState {
  if (!parsed || typeof parsed !== 'object') {
    return structuredClone(DEFAULT_STATE);
  }
  const obj = parsed as Record<string, unknown>;
  const prevSchemaVersion = Number(obj.schemaVersion) || 0;

  let feeds =
    Array.isArray(obj.podcastFeeds) && obj.podcastFeeds.length > 0
      ? (obj.podcastFeeds as AppState['podcastFeeds']).map((f) => ({ ...f }))
      : structuredClone(DEFAULT_PODCAST_FEEDS);

  if (Array.isArray(obj.customPodcastFeeds) && obj.customPodcastFeeds.length > 0 && !obj.podcastFeeds) {
    (obj.customPodcastFeeds as Array<{ id?: string; name?: string; rssUrl?: string }>).forEach((oldPod) => {
      feeds = [
        ...feeds,
        {
          id: oldPod.id || `pod-${Date.now()}`,
          name: oldPod.name || 'Podcast',
          audioRssUrl: oldPod.rssUrl || '',
          youtubeRssUrl: '',
          titleFilter: '',
          isDefault: false,
        },
      ];
    });
  }

  // Bij upgrade naar schemaVersion 11: voeg nieuwe standaard NBA-podcasts toe zonder bestaande custom feeds te overschrijven
  if (prevSchemaVersion < 11) {
    const existingIds = new Set(feeds.map((f) => f.id));
    feeds = feeds.map((f) =>
      f.id === 'xo-dennis-xhaet' && f.titleFilter === 'X & O'
        ? { ...f, titleFilter: 'X & O, X&O', language: 'BE/NL' }
        : f
    );
    DEFAULT_PODCAST_FEEDS.forEach((defFeed) => {
      if (!existingIds.has(defFeed.id)) {
        feeds.push(structuredClone(defFeed));
        existingIds.add(defFeed.id);
      }
    });
  }

  const validTeamIds = new Set(NBA_TEAMS.map((t) => t.id));
  const cleanFavoriteTeams = Array.isArray(obj.favoriteTeams)
    ? [...new Set(obj.favoriteTeams.filter((id): id is string => typeof id === 'string' && validTeamIds.has(id)))]
    : [];

  const cleanFavoritePlayers = Array.isArray(obj.favoritePlayers)
    ? [...new Set(obj.favoritePlayers.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean))]
    : [];

  const cleanWatchedVideoIds = Array.isArray(obj.watchedVideoIds)
    ? [...new Set(obj.watchedVideoIds.filter((id): id is string => typeof id === 'string' && Boolean(id.trim())))]
    : [];

  const cleanRevealedPodcastIds = Array.isArray(obj.revealedPodcastIds)
    ? [...new Set(obj.revealedPodcastIds.filter((id): id is string => typeof id === 'string' && Boolean(id.trim())))]
    : [];

  const cleanSelectedRecapByGame: Record<string, string> = {};
  if (obj.selectedRecapByGame && typeof obj.selectedRecapByGame === 'object' && !Array.isArray(obj.selectedRecapByGame)) {
    Object.entries(obj.selectedRecapByGame as Record<string, unknown>).forEach(([gId, vId]) => {
      if (typeof gId === 'string' && typeof vId === 'string' && vId.trim()) {
        cleanSelectedRecapByGame[gId] = vId.trim();
      }
    });
  }

  const cleanCustomRecapsByGame: Record<string, CustomRecapEntry[]> = {};
  if (obj.customRecapsByGame && typeof obj.customRecapsByGame === 'object' && !Array.isArray(obj.customRecapsByGame)) {
    Object.entries(obj.customRecapsByGame as Record<string, unknown>).forEach(([gId, list]) => {
      if (typeof gId !== 'string' || !Array.isArray(list)) return;
      const validEntries: CustomRecapEntry[] = list
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && typeof (item as Record<string, unknown>).videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(String((item as Record<string, unknown>).videoId).trim())))
        .map((item) => ({
          videoId: String(item.videoId).trim(),
          label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Eigen Recap (in app)',
          rawTitle: typeof item.rawTitle === 'string' ? item.rawTitle : '',
          type: typeof item.type === 'string' && item.type.trim() ? item.type.trim() : 'custom',
          sourceLabel: typeof item.sourceLabel === 'string' && item.sourceLabel.trim() ? item.sourceLabel.trim() : 'Eigen koppeling',
          shortBadge: typeof item.shortBadge === 'string' ? item.shortBadge : 'In app',
          durationFormatted: typeof item.durationFormatted === 'string' ? item.durationFormatted : '',
          addedAt: typeof item.addedAt === 'string' ? item.addedAt : '',
        }));
      if (validEntries.length > 0) cleanCustomRecapsByGame[gId] = validEntries;
    });
  }

  const cleanCustomNightlyByDate: AppState['customNightlyRecapsByDate'] =
    obj.customNightlyRecapsByDate && typeof obj.customNightlyRecapsByDate === 'object' && !Array.isArray(obj.customNightlyRecapsByDate)
      ? (obj.customNightlyRecapsByDate as AppState['customNightlyRecapsByDate'])
      : {};

  const cleanSavedNightlyById: AppState['savedNightlyRecapsById'] =
    obj.savedNightlyRecapsById && typeof obj.savedNightlyRecapsById === 'object' && !Array.isArray(obj.savedNightlyRecapsById)
      ? (obj.savedNightlyRecapsById as AppState['savedNightlyRecapsById'])
      : {};

  const cleanSavedPodcastsById: AppState['savedPodcastsById'] =
    obj.savedPodcastsById && typeof obj.savedPodcastsById === 'object' && !Array.isArray(obj.savedPodcastsById)
      ? (obj.savedPodcastsById as AppState['savedPodcastsById'])
      : {};

  const migrated: AppState = {
    ...structuredClone(DEFAULT_STATE),
    ...(obj as Partial<AppState>),
    schemaVersion: DEFAULT_STATE.schemaVersion,
    version: DEFAULT_STATE.version,
    theme: obj.theme === 'light' ? 'light' : 'dark',
    favoriteTeams: cleanFavoriteTeams,
    favoritePlayers: cleanFavoritePlayers,
    podcastMaskSpoilers:
      prevSchemaVersion < 12
        ? false
        : typeof obj.podcastMaskSpoilers === 'boolean'
          ? obj.podcastMaskSpoilers
          : false,
    revealedGameIds: Array.isArray(obj.revealedGameIds) ? (obj.revealedGameIds as string[]) : [],
    revealedPodcastIds: cleanRevealedPodcastIds,
    watchedGameIds: Array.isArray(obj.watchedGameIds) ? (obj.watchedGameIds as string[]) : [],
    watchedVideoIds: cleanWatchedVideoIds,
    selectedRecapByGame: cleanSelectedRecapByGame,
    customRecapsByGame: cleanCustomRecapsByGame,
    customNightlyRecapsByDate: cleanCustomNightlyByDate,
    savedNightlyRecapsById: cleanSavedNightlyById,
    savedPodcastsById: cleanSavedPodcastsById,
    videoProgressById:
      obj.videoProgressById && typeof obj.videoProgressById === 'object' && !Array.isArray(obj.videoProgressById)
        ? (obj.videoProgressById as Record<string, VideoProgressEntry>)
        : {},
    showTeamLogos: typeof obj.showTeamLogos === 'boolean' ? obj.showTeamLogos : true,
    previewAllBadges: typeof obj.previewAllBadges === 'boolean' ? obj.previewAllBadges : false,
    watchLaterIds: Array.isArray(obj.watchLaterIds) ? (obj.watchLaterIds as string[]) : [],
    customYoutubeChannels: Array.isArray(obj.customYoutubeChannels)
      ? (obj.customYoutubeChannels as AppState['customYoutubeChannels'])
      : [],
    podcastFeeds: feeds,
  };

  return pruneSeasonState(migrated);
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    return migrateState(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveState(state: AppState): void {
  try {
    const next = pruneSeasonState(structuredClone(state));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // negeer opslaglimiet fouten stilletjes
  }
}

export function getLocalStorageUsageText(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || '';
    const bytes = new Blob([raw]).size;
    const kb = (bytes / 1024).toFixed(2);
    return `${kb} KB (${bytes} B)`;
  } catch {
    return '0 KB';
  }
}

interface CacheEntry<T> {
  fetchedAt: number;
  expiresAt: number;
  data: T;
}

const MAX_CACHE_ENTRIES = 180;
const CACHE_PRUNE_INTERVAL_MS = 60 * 1000;

let memoryCacheMap: Map<string, CacheEntry<unknown>> | null = null;
let lastCachePruneAt = 0;

function isCacheEntryExpired(entry: CacheEntry<unknown> | undefined, now: number): boolean {
  if (!entry || typeof entry !== 'object') return true;
  if (entry.expiresAt && now > entry.expiresAt) return true;
  if (entry.fetchedAt && now - entry.fetchedAt > SEASON_RETENTION_MS) return true;
  return false;
}

function isLegacyBloatedBoxscoreKey(key: string): boolean {
  return key.startsWith('boxscore_') && !key.startsWith('boxscore_v2_');
}

function ensureMemoryCache(): Map<string, CacheEntry<unknown>> {
  const now = Date.now();
  if (memoryCacheMap === null) {
    const map = new Map<string, CacheEntry<unknown>>();
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        Object.entries(parsed as Record<string, CacheEntry<unknown>>).forEach(([k, entry]) => {
          if (isLegacyBloatedBoxscoreKey(k)) return;
          if (!isCacheEntryExpired(entry, now)) {
            map.set(k, entry);
          }
        });
      }
    } catch {
      // Negeer corrupte JSON-cache en start met schone Map
    }
    memoryCacheMap = map;
    lastCachePruneAt = now;
    return memoryCacheMap;
  }

  if (now - lastCachePruneAt > CACHE_PRUNE_INTERVAL_MS) {
    memoryCacheMap.forEach((entry, k) => {
      if (isCacheEntryExpired(entry, now)) {
        memoryCacheMap?.delete(k);
      }
    });
    lastCachePruneAt = now;
  }

  return memoryCacheMap;
}

function evictOldestCacheEntries(map: Map<string, CacheEntry<unknown>>, targetCount: number, protectedKey?: string): void {
  if (map.size <= targetCount) return;

  // Verwijder eerst grotere/tijdelijke keys en oudste items op fetchedAt
  const priorityWeight = (key: string): number => {
    if (key === protectedKey) return 99;
    if (key.startsWith('nightly_recap_')) return 4;
    if (key.startsWith('nba_standings_')) return 3;
    if (key.startsWith('boxscore_v2_')) return 2;
    if (key.startsWith('yt_raw_rss_')) return 0;
    return 1;
  };

  const candidates = Array.from(map.entries()).sort((a, b) => {
    const wa = priorityWeight(a[0]);
    const wb = priorityWeight(b[0]);
    if (wa !== wb) return wa - wb;
    return (a[1]?.fetchedAt || 0) - (b[1]?.fetchedAt || 0);
  });

  for (const [k] of candidates) {
    if (map.size <= targetCount) break;
    if (k === protectedKey) continue;
    map.delete(k);
  }
}

function persistMemoryCache(map: Map<string, CacheEntry<unknown>>, protectedKey?: string): void {
  if (map.size > MAX_CACHE_ENTRIES) {
    evictOldestCacheEntries(map, MAX_CACHE_ENTRIES, protectedKey);
  }

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const serialized = JSON.stringify(Object.fromEntries(map.entries()));
      localStorage.setItem(CACHE_STORAGE_KEY, serialized);
      return;
    } catch {
      if (attempt < 3 && map.size > 1) {
        const nextLimit = Math.max(1, Math.floor(map.size * 0.6));
        evictOldestCacheEntries(map, nextLimit, protectedKey);
      } else {
        try {
          if (protectedKey && map.has(protectedKey)) {
            const kept = map.get(protectedKey)!;
            map.clear();
            map.set(protectedKey, kept);
            localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ [protectedKey]: kept }));
          } else {
            localStorage.removeItem(CACHE_STORAGE_KEY);
          }
        } catch {
          // ignore
        }
        return;
      }
    }
  }
}

export function readCacheStore(): Record<string, CacheEntry<unknown>> {
  const map = ensureMemoryCache();
  return Object.fromEntries(map.entries());
}

export function pruneCacheStore(store: Record<string, CacheEntry<unknown>>): Record<string, CacheEntry<unknown>> {
  const now = Date.now();
  Object.keys(store).forEach((k) => {
    if (isLegacyBloatedBoxscoreKey(k) || isCacheEntryExpired(store[k], now)) {
      delete store[k];
    }
  });
  return store;
}

export function getCachedData<T>(key: string): T | null {
  const map = ensureMemoryCache();
  const entry = map.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (isCacheEntryExpired(entry, Date.now())) {
    map.delete(key);
    return null;
  }
  return entry.data ?? null;
}

export function getCachedEntriesByPrefix<T>(prefix: string): Array<{ key: string; data: T }> {
  const map = ensureMemoryCache();
  const now = Date.now();
  const out: Array<{ key: string; data: T }> = [];
  map.forEach((entry, key) => {
    if (!key.startsWith(prefix)) return;
    if (isCacheEntryExpired(entry, now)) {
      map.delete(key);
      return;
    }
    if (entry.data !== undefined && entry.data !== null) {
      out.push({ key, data: entry.data as T });
    }
  });
  return out;
}

export function setCachedData<T>(key: string, data: T, ttlMs: number): void {
  const map = ensureMemoryCache();
  const now = Date.now();
  map.set(key, { fetchedAt: now, expiresAt: now + ttlMs, data });
  persistMemoryCache(map, key);
}
