import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import { DebugModal } from './components/DebugModal';
import { FeatureBadgePreviewPanel } from './components/FeatureBadge';
import { GameCard } from './components/GameCard';
import { Header } from './components/Header';
import { NightSummaryBar } from './components/NightSummaryBar';
import { NightlyRecapCard } from './components/NightlyRecapCard';
import { PodcastMiniPlayer } from './components/PodcastMiniPlayer';
import { PodcastView } from './components/PodcastView';
import { SettingsModal } from './components/SettingsModal';
import { StandingsView, type ConfFilter, type StandingsTab } from './components/StandingsView';
import { TeamCrest } from './components/TeamCrest';
import { TeamRecentGames } from './components/TeamRecentGames';
import { TheaterPlayer, type TheaterSession } from './components/TheaterPlayer';
import { WatchlistView, type WatchlistEntry } from './components/WatchlistView';
import {
  buildFallbackStandingsData,
  FALLBACK_NBA_GAMES,
  FALLBACK_PODCAST_EPISODES,
} from './data/fallbackData';
import { usePWAInstall } from './hooks/usePWAInstall';
import type {
  AppState,
  BoxscoreAccordionState,
  DebugLogEntry,
  GameFilter,
  GameItem,
  NightlyRecapItem,
  PodcastEpisode,
  PodcastFilterMode,
  PodcastLanguageFilter,
  RecapVideoOption,
  StandingsData,
  ViewName,
} from './types';
import { applyDocumentThemeAndBranding, getTeamBranding, getTeamById } from './utils/branding';
import {
  enrichGameWithBadges,
  fetchAllPodcastEpisodes,
  fetchChannelRssGames,
  fetchEspnScoreboardForDate,
  fetchEspnSummaryBoxscore,
  fetchNbaStandings,
  fetchNightlyRecapForDate,
  fetchTeamScheduleGames,
  formatDateStripLabel,
  formatDutchSlateDate,
  getAllYoutubeChannelsMap,
  getDefaultBrusselsDateStr,
  getGameRecaps,
  getMatchedFavoritePlayers,
  parseEspnEventToGame,
  prefetchMissingBoxscoresForGames,
  shiftIsoDate,
} from './utils/feeds';
import { loadState, migrateState, saveState } from './utils/storage';

interface ToastItem {
  id: number;
  message: string;
}

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => {
    const loaded = loadState();
    return {
      ...loaded,
      activeView: loaded.defaultView || loaded.activeView || 'games',
    };
  });

  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => getDefaultBrusselsDateStr());
  const [activeGames, setActiveGames] = useState<GameItem[]>(() =>
    FALLBACK_NBA_GAMES.map((g) => enrichGameWithBadges(g))
  );
  const [gamesById, setGamesById] = useState<Record<string, GameItem>>(() => {
    const map: Record<string, GameItem> = {};
    FALLBACK_NBA_GAMES.forEach((g) => {
      const enriched = enrichGameWithBadges(g);
      map[enriched.id] = enriched;
    });
    return map;
  });
  const [gamesLoading, setGamesLoading] = useState(false);
  const [feedStatusText, setFeedStatusText] = useState('Laden van wedstrijden...');
  const [nightlyRecap, setNightlyRecap] = useState<NightlyRecapItem | null>(null);
  const [nightlyRecapLoading, setNightlyRecapLoading] = useState(false);

  const [selectedPinnedRecentTeamId, setSelectedPinnedRecentTeamId] = useState<string>('');
  const [teamRecentGames, setTeamRecentGames] = useState<GameItem[]>([]);
  const [teamRecentLoading, setTeamRecentLoading] = useState(false);
  const [teamRecentError, setTeamRecentError] = useState<string | null>(null);

  const [podcastEpisodes, setPodcastEpisodes] = useState<PodcastEpisode[]>(FALLBACK_PODCAST_EPISODES);
  const [podcastsLoading, setPodcastsLoading] = useState(false);
  const [podcastStatusText, setPodcastStatusText] = useState('Podcast-feeds laden...');
  const [podcastFilterMode, setPodcastFilterMode] = useState<PodcastFilterMode>('season');
  const [podcastLanguageFilter, setPodcastLanguageFilter] = useState<PodcastLanguageFilter>('all');
  const [podcastSelectedShow, setPodcastSelectedShow] = useState<string>('all');
  const [podcastSearchQuery, setPodcastSearchQuery] = useState<string>('');

  const [standingsData, setStandingsData] = useState<StandingsData>(() => buildFallbackStandingsData());
  const [standingsLoading, setStandingsLoading] = useState(false);
  const [standingsTab, setStandingsTab] = useState<StandingsTab>('conferences');
  const [standingsConfFilter, setStandingsConfFilter] = useState<ConfFilter>('both');

  const [expandedBoxscoreMap, setExpandedBoxscoreMap] = useState<Record<string, BoxscoreAccordionState>>({});
  const [theaterSession, setTheaterSession] = useState<TheaterSession | null>(null);
  const [currentPodcastEpisode, setCurrentPodcastEpisode] = useState<PodcastEpisode | null>(null);

  const [marathonActive, setMarathonActive] = useState(false);
  const [marathonNextId, setMarathonNextId] = useState<string | null>(null);
  const [marathonCountdownSec, setMarathonCountdownSec] = useState<number | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [swStatusText, setSwStatusText] = useState('Controleren...');
  const [debugLogs, setDebugLogs] = useState<DebugLogEntry[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const versionClickRef = useRef<{ count: number; timer: number | null }>({ count: 0, timer: null });
  const toastIdRef = useRef(1);
  const rssGamesRef = useRef<GameItem[]>([]);
  const gamesLoadSeqRef = useRef(0);
  const dpadActiveRef = useRef(false);
  const stateRef = useRef(appState);
  stateRef.current = appState;
  const activeGamesRef = useRef(activeGames);
  activeGamesRef.current = activeGames;
  const teamRecentGamesRef = useRef(teamRecentGames);
  teamRecentGamesRef.current = teamRecentGames;
  const gamesByIdRef = useRef(gamesById);
  gamesByIdRef.current = gamesById;
  const expandedBoxscoreMapRef = useRef(expandedBoxscoreMap);
  expandedBoxscoreMapRef.current = expandedBoxscoreMap;

  const { isInstallable, isInstalled, isIOS, install: triggerPwaInstall } = usePWAInstall();

  const showToast = useCallback((message: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const addDebugLog = useCallback((scope: string, message: string, ok = true) => {
    const entry: DebugLogEntry = {
      timestamp: new Date().toLocaleTimeString('nl-BE'),
      ok,
      scope,
      message,
    };
    setDebugLogs((prev) => [...prev.slice(-79), entry]);
  }, []);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setAppState((prev) => {
      const next = updater(prev);
      saveState(next);
      return next;
    });
  }, []);

  // Theme, Branding, TV Mode & Modal Body Locks (saveState gebeurt enkel in updateState / import)
  useEffect(() => {
    applyDocumentThemeAndBranding(appState.theme, appState.favoriteTeam);
    document.body.classList.toggle('tv-mode-active', appState.tvMode);
  }, [appState.theme, appState.favoriteTeam, appState.tvMode]);

  useEffect(() => {
    document.body.classList.toggle('modal-open', settingsOpen || debugOpen);
    return () => document.body.classList.remove('modal-open');
  }, [settingsOpen, debugOpen]);

  // Online/Offline, Service Worker status & Scroll-to-Top
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      showToast('Verbinding hersteld.');
    };
    const onOffline = () => setIsOnline(false);
    const onSwStatus = (ev: Event) => {
      const custom = ev as CustomEvent<{ status?: string }>;
      if (custom.detail?.status) setSwStatusText(custom.detail.status);
    };
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 420);
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg?.active) setSwStatusText('Actief');
          else if (reg) setSwStatusText('Geregistreerd');
          else setSwStatusText('Niet actief');
        })
        .catch(() => setSwStatusText('Onbekend'));
    } else {
      setSwStatusText('Niet ondersteund');
    }

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('courtside-sw-status', onSwStatus);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('courtside-sw-status', onSwStatus);
      window.removeEventListener('scroll', onScroll);
    };
  }, [showToast]);

  // Helper: Spoiler visibility
  const isGameScoreVisible = useCallback(
    (gameId: string, stateOverride?: AppState) => {
      const st = stateOverride || appState;
      if (!st.globalSpoilersHidden) return true;
      return st.revealedGameIds.includes(gameId) || st.watchedGameIds.includes(gameId);
    },
    [appState]
  );

  const handleHydratedGame = useCallback((updatedGame: GameItem) => {
    setActiveGames((prev) => prev.map((g) => (g.id === updatedGame.id ? updatedGame : g)));
    setTeamRecentGames((prev) => prev.map((g) => (g.id === updatedGame.id ? updatedGame : g)));
    setGamesById((prev) => ({ ...prev, [updatedGame.id]: updatedGame }));
  }, []);

  // Load Games Feed (ESPN + YouTube RSS + Nightly Recap) met request-ID bescherming tegen race-conditions
  const loadGamesFeed = useCallback(
    async (forceRefresh = false, overrideDateStr?: string) => {
      const reqId = ++gamesLoadSeqRef.current;
      const targetDate = overrideDateStr || selectedDateStr;
      const currentState = stateRef.current;
      setGamesLoading(true);
      setNightlyRecapLoading(true);
      setFeedStatusText(`Laden voor ${formatDutchSlateDate(targetDate)}...`);

      const channelsMap = getAllYoutubeChannelsMap(currentState);
      const channels = Object.values(channelsMap);
      const primaryChannel = channelsMap[currentState.feedSource] || channels[0];

      const rssPromise = Promise.all(
        channels.map((ch) => fetchChannelRssGames(ch, forceRefresh, addDebugLog).catch(() => [] as GameItem[]))
      );

      const espnPromise = fetchEspnScoreboardForDate(targetDate, addDebugLog)
        .then((data) => ({ ok: true as const, data }))
        .catch((err) => {
          addDebugLog('Scoreboard', (err as Error).message || 'ESPN fout', false);
          return { ok: false as const, data: null };
        });

      const [rssLists, espnResult] = await Promise.all([rssPromise, espnPromise]);
      if (reqId !== gamesLoadSeqRef.current) return;

      const allRssGames = rssLists.flat();
      rssGamesRef.current = allRssGames;

      if (espnResult.ok && espnResult.data) {
        const events = Array.isArray(espnResult.data.events) ? espnResult.data.events : [];
        const mappedGames = events
          .map((ev) => parseEspnEventToGame(ev, allRssGames, primaryChannel?.label || 'NBA YouTube', targetDate))
          .filter((g): g is GameItem => g !== null)
          .map((g) => enrichGameWithBadges(g));

        setActiveGames(mappedGames);
        if (mappedGames.length > 0) {
          setGamesById((prev) => {
            const next = { ...prev };
            mappedGames.forEach((g) => {
              const existing = next[g.id];
              next[g.id] =
                existing?.boxscoreDetailedLoaded && !forceRefresh
                  ? enrichGameWithBadges({
                      ...g,
                      boxscoreDetailedLoaded: true,
                      boxscore: existing.boxscore,
                    })
                  : g;
            });
            return next;
          });
          void prefetchMissingBoxscoresForGames(mappedGames, 3, handleHydratedGame, addDebugLog);
        }

        const timeLabel = new Date().toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
        setFeedStatusText(
          mappedGames.length > 0
            ? `${mappedGames.length} NBA-wedstrijd${mappedGames.length === 1 ? '' : 'en'} · ${formatDutchSlateDate(targetDate)} · Bijgewerkt ${timeLabel}`
            : `Geen NBA-wedstrijden op ${formatDutchSlateDate(targetDate)}`
        );
      } else if (allRssGames.length > 0) {
        const enrichedRss = allRssGames.map((g) => enrichGameWithBadges(g));
        setActiveGames(enrichedRss);
        setGamesById((prev) => {
          const next = { ...prev };
          enrichedRss.forEach((g) => {
            next[g.id] = g;
          });
          return next;
        });
        setFeedStatusText(`YouTube RSS fallback (${enrichedRss.length} recaps)`);
      } else {
        const fallback = FALLBACK_NBA_GAMES.map((g) => enrichGameWithBadges(g));
        setActiveGames(fallback);
        setFeedStatusText('Offline fallback actief (voorbeeldwedstrijden)');
      }

      try {
        const matchedNightly = await fetchNightlyRecapForDate(targetDate, channels, false, addDebugLog);
        if (reqId !== gamesLoadSeqRef.current) return;
        setNightlyRecap(matchedNightly);
      } catch {
        if (reqId === gamesLoadSeqRef.current) {
          setNightlyRecap(null);
        }
      } finally {
        if (reqId === gamesLoadSeqRef.current) {
          setNightlyRecapLoading(false);
          setGamesLoading(false);
        }
      }
    },
    [addDebugLog, handleHydratedGame, selectedDateStr]
  );

  const loadNightlyRecapOnly = useCallback(
    async (forceRefresh = true) => {
      const currentState = stateRef.current;
      const channels = Object.values(getAllYoutubeChannelsMap(currentState));
      setNightlyRecapLoading(true);
      try {
        const matched = await fetchNightlyRecapForDate(selectedDateStr, channels, forceRefresh, addDebugLog);
        setNightlyRecap(matched);
        showToast(
          matched
            ? `NBA's Nightly Recap bijgewerkt voor ${formatDutchSlateDate(selectedDateStr)}.`
            : 'Geen Nightly Recap gevonden in recente YouTube-uploads.'
        );
      } catch {
        showToast('Nightly Recap kon tijdelijk niet worden vernieuwd.');
      } finally {
        setNightlyRecapLoading(false);
      }
    },
    [addDebugLog, selectedDateStr, showToast]
  );

  const effectiveRecentTeamId = useMemo(() => {
    if (appState.favoriteTeam) return appState.favoriteTeam;
    if (selectedPinnedRecentTeamId && appState.favoriteTeams.includes(selectedPinnedRecentTeamId)) {
      return selectedPinnedRecentTeamId;
    }
    return appState.favoriteTeams[0] || '';
  }, [appState.favoriteTeam, appState.favoriteTeams, selectedPinnedRecentTeamId]);

  const recentTeamSelectorIds = useMemo(() => {
    if (appState.favoriteTeam) {
      return [appState.favoriteTeam, ...appState.favoriteTeams.filter((t) => t !== appState.favoriteTeam)];
    }
    return appState.favoriteTeams;
  }, [appState.favoriteTeam, appState.favoriteTeams]);

  const loadTeamRecentSchedule = useCallback(
    async (teamId: string, forceRefresh = false) => {
      if (!teamId) {
        setTeamRecentGames([]);
        setTeamRecentError(null);
        return;
      }
      const currentState = stateRef.current;
      const channelsMap = getAllYoutubeChannelsMap(currentState);
      const primaryChannel = channelsMap[currentState.feedSource] || Object.values(channelsMap)[0];

      setTeamRecentLoading(true);
      setTeamRecentError(null);
      try {
        const teamGames = await fetchTeamScheduleGames(
          teamId,
          rssGamesRef.current,
          primaryChannel?.label || 'NBA YouTube',
          forceRefresh,
          addDebugLog
        );
        setTeamRecentGames(teamGames);
        if (teamGames.length > 0) {
          setGamesById((prev) => {
            const next = { ...prev };
            teamGames.forEach((g) => {
              const existing = next[g.id];
              next[g.id] =
                existing?.boxscoreDetailedLoaded && !forceRefresh
                  ? enrichGameWithBadges({
                      ...g,
                      boxscoreDetailedLoaded: true,
                      boxscore: existing.boxscore,
                    })
                  : g;
            });
            return next;
          });
          void prefetchMissingBoxscoresForGames(teamGames.slice(0, 10), 3, handleHydratedGame, addDebugLog);
        }
      } catch (err) {
        addDebugLog('Team Schema', (err as Error).message || 'Teamschema fout', false);
        setTeamRecentError('Recente teamwedstrijden konden tijdelijk niet worden opgehaald.');
      } finally {
        setTeamRecentLoading(false);
      }
    },
    [addDebugLog, handleHydratedGame]
  );

  useEffect(() => {
    void loadTeamRecentSchedule(effectiveRecentTeamId, false);
  }, [effectiveRecentTeamId, loadTeamRecentSchedule]);

  const loadPodcastsFeed = useCallback(
    async (forceRefresh = false) => {
      const currentState = stateRef.current;
      setPodcastsLoading(true);
      setPodcastStatusText('Podcast-feeds laden...');
      try {
        const eps = await fetchAllPodcastEpisodes(currentState.podcastFeeds, forceRefresh, addDebugLog);
        if (eps.length > 0) {
          setPodcastEpisodes(eps);
          setPodcastStatusText(
            `${eps.length} aflevering${eps.length === 1 ? '' : 'en'} · ${currentState.podcastFeeds.length} podcast${currentState.podcastFeeds.length === 1 ? '' : 's'}`
          );
        } else if (forceRefresh || currentState.podcastFeeds.some((f) => f.titleFilter)) {
          setPodcastEpisodes([]);
          setPodcastStatusText('Geen afleveringen binnen het actieve trefwoord-filter');
        } else {
          setPodcastEpisodes(FALLBACK_PODCAST_EPISODES);
          setPodcastStatusText('Fallback podcast-afleveringen actief');
        }
      } catch {
        setPodcastEpisodes(FALLBACK_PODCAST_EPISODES);
        setPodcastStatusText('Fallback podcast-afleveringen actief');
      } finally {
        setPodcastsLoading(false);
      }
    },
    [addDebugLog]
  );

  const loadStandings = useCallback(
    async (forceRefresh = false) => {
      setStandingsLoading(true);
      try {
        const res = await fetchNbaStandings(forceRefresh, addDebugLog);
        setStandingsData(res);
      } catch {
        setStandingsData((prev) => prev || buildFallbackStandingsData());
      } finally {
        setStandingsLoading(false);
      }
    },
    [addDebugLog]
  );

  // Initial load & date changes
  useEffect(() => {
    void loadGamesFeed(false, selectedDateStr);
  }, [selectedDateStr, loadGamesFeed]);

  useEffect(() => {
    void loadPodcastsFeed(false);
  }, [loadPodcastsFeed]);

  useEffect(() => {
    void loadStandings(false);
  }, [loadStandings]);

  // Auto-refresh interval
  useEffect(() => {
    const mins = Math.max(5, appState.refreshIntervalMin || 30);
    const id = window.setInterval(() => {
      void loadGamesFeed(true, selectedDateStr);
      void loadPodcastsFeed(true);
      void loadStandings(true);
    }, mins * 60 * 1000);
    return () => window.clearInterval(id);
  }, [appState.refreshIntervalMin, selectedDateStr, loadGamesFeed, loadPodcastsFeed, loadStandings]);

  const effectiveNightlyRecap = useMemo(() => {
    return appState.customNightlyRecapsByDate?.[selectedDateStr] || nightlyRecap;
  }, [appState.customNightlyRecapsByDate, selectedDateStr, nightlyRecap]);

  const watchlistEntries = useMemo<WatchlistEntry[]>(() => {
    const list: WatchlistEntry[] = [];
    appState.watchLaterIds.forEach((id) => {
      if (id.startsWith('nightly-')) {
        const dateKey = id.replace(/^nightly-/, '');
        const recap =
          appState.customNightlyRecapsByDate?.[dateKey] ||
          appState.savedNightlyRecapsById?.[id] ||
          (effectiveNightlyRecap?.id === id ? effectiveNightlyRecap : null);
        if (recap) {
          list.push({ kind: 'nightly', id, recap });
        }
        return;
      }
      if (id.startsWith('pod-') || id.startsWith('xo-')) {
        const ep = podcastEpisodes.find((p) => p.id === id) || appState.savedPodcastsById?.[id];
        if (ep) {
          list.push({ kind: 'podcast', id, episode: ep });
        }
        return;
      }
      const game = activeGames.find((g) => g.id === id) || gamesById[id];
      if (game) {
        list.push({ kind: 'game', id, game });
      }
    });
    return list;
  }, [
    appState.watchLaterIds,
    appState.customNightlyRecapsByDate,
    appState.savedNightlyRecapsById,
    appState.savedPodcastsById,
    effectiveNightlyRecap,
    podcastEpisodes,
    activeGames,
    gamesById,
  ]);

  // Marathon countdown timer
  useEffect(() => {
    if (!marathonActive || !marathonNextId || marathonCountdownSec === null) return;
    if (marathonCountdownSec <= 0) {
      const nextId = marathonNextId;
      setMarathonNextId(null);
      setMarathonCountdownSec(null);
      const nextEntry = watchlistEntries.find((e) => e.id === nextId);
      if (nextEntry?.kind === 'game') {
        const recaps = getGameRecaps(nextEntry.game, stateRef.current);
        const preferred =
          recaps.find((r) => r.videoId === stateRef.current.selectedRecapByGame?.[nextId]) || recaps[0] || null;
        setTheaterSession({
          mode: preferred ? 'game' : 'fallback',
          gameId: nextId,
          videoId: preferred ? preferred.videoId : null,
          podcastEpisode: null,
          autoSearch: !preferred,
          forceDossier: !preferred,
        });
      } else if (nextEntry?.kind === 'nightly') {
        setTheaterSession({
          mode: 'nightly',
          gameId: nextEntry.recap.id,
          videoId: nextEntry.recap.videoId,
          podcastEpisode: null,
          nightlyRecap: nextEntry.recap,
        });
      } else if (nextEntry?.kind === 'podcast' && nextEntry.episode.youtubeVideoId) {
        setTheaterSession({
          mode: 'podcast',
          gameId: null,
          videoId: nextEntry.episode.youtubeVideoId,
          podcastEpisode: nextEntry.episode,
        });
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setMarathonCountdownSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [marathonActive, marathonNextId, marathonCountdownSec, watchlistEntries]);

  // Spatial TV D-Pad Keyboard Navigation (geen focus-val op <select> / range / inputs)
  useEffect(() => {
    const getScopeRoot = (): ParentNode => {
      if (debugOpen || settingsOpen) {
        const modal = document.querySelector('[role="dialog"][aria-modal="true"]');
        if (modal) return modal;
      }
      const tvShell = document.querySelector('.theater-player-shell.is-tv-fullscreen');
      if (tvShell) return tvShell;
      return document;
    };

    const getVisibleDpadCandidates = (scopeRoot: ParentNode): HTMLElement[] =>
      Array.from(scopeRoot.querySelectorAll<HTMLElement>('[data-dpad]')).filter((el) => {
        if (el.hasAttribute('disabled') || (el as HTMLButtonElement).disabled) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });

    const clearDpadClasses = () => {
      document.querySelectorAll('.dpad-focused').forEach((el) => el.classList.remove('dpad-focused'));
    };

    const onPointerDown = () => {
      dpadActiveRef.current = false;
      clearDpadClasses();
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!dpadActiveRef.current) return;
      const target = e.target as HTMLElement | null;
      clearDpadClasses();
      if (target && target.hasAttribute('data-dpad')) {
        target.classList.add('dpad-focused');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const tag = active?.tagName || '';

      if (e.key === 'Escape') {
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          return;
        }
        if (debugOpen) {
          setDebugOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        return;
      }

      if (e.key === 'Tab') {
        dpadActiveRef.current = true;
        return;
      }

      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        return;
      }

      dpadActiveRef.current = true;

      if (tag === 'TEXTAREA') {
        return;
      }

      if (tag === 'INPUT') {
        const inputType = ((active as HTMLInputElement).type || 'text').toLowerCase();
        const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
        if (inputType === 'range' || inputType === 'date') {
          if (horizontal) return;
        } else if (['text', 'search', 'url', 'email', 'password', 'number', 'tel'].includes(inputType)) {
          if (horizontal) return;
        }
      }

      const scopeRoot = getScopeRoot();
      const candidates = getVisibleDpadCandidates(scopeRoot);
      if (candidates.length === 0) return;

      e.preventDefault();

      if (!active || !candidates.includes(active)) {
        clearDpadClasses();
        candidates[0].focus();
        candidates[0].classList.add('dpad-focused');
        candidates[0].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      const curRect = active.getBoundingClientRect();
      const curCx = curRect.left + curRect.width / 2;
      const curCy = curRect.top + curRect.height / 2;

      let bestEl: HTMLElement | null = null;
      let bestScore = Infinity;

      candidates.forEach((cand) => {
        if (cand === active) return;
        const r = cand.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = cx - curCx;
        const dy = cy - curCy;

        let isValid = false;
        let primaryDist = 0;
        let orthoDist = 0;

        if (e.key === 'ArrowRight' && dx > 12) {
          isValid = true;
          primaryDist = dx;
          orthoDist = Math.abs(dy);
        } else if (e.key === 'ArrowLeft' && dx < -12) {
          isValid = true;
          primaryDist = -dx;
          orthoDist = Math.abs(dy);
        } else if (e.key === 'ArrowDown' && dy > 12) {
          isValid = true;
          primaryDist = dy;
          orthoDist = Math.abs(dx);
        } else if (e.key === 'ArrowUp' && dy < -12) {
          isValid = true;
          primaryDist = -dy;
          orthoDist = Math.abs(dx);
        }

        if (!isValid) return;
        const score = primaryDist + orthoDist * 2.4;
        if (score < bestScore) {
          bestScore = score;
          bestEl = cand;
        }
      });

      if (bestEl) {
        clearDpadClasses();
        (bestEl as HTMLElement).focus();
        (bestEl as HTMLElement).classList.add('dpad-focused');
        (bestEl as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [mobileMenuOpen, settingsOpen, debugOpen]);

  // Handlers
  const handleSwitchView = (view: ViewName) => {
    setMobileMenuOpen(false);
    updateState((prev) => ({ ...prev, activeView: view }));
  };

  const handleTeamChange = (teamId: string) => {
    updateState((prev) => ({ ...prev, favoriteTeam: teamId }));
    if (teamId) {
      const t = getTeamById(teamId);
      showToast(`Team-thema & filter actief: ${t?.name || teamId}`);
    } else {
      showToast('Neutraal thema actief (alle teams).');
    }
  };

  const handleToggleGlobalSpoilers = () => {
    const nextHidden = !appState.globalSpoilersHidden;
    updateState((prev) => ({ ...prev, globalSpoilersHidden: nextHidden }));
    showToast(
      nextHidden
        ? 'Spoiler-vrije modus ingeschakeld: alle niet-bekeken scores verborgen.'
        : 'Alle scores worden nu weergegeven.'
    );
  };

  const handleToggleSpoiler = useCallback(
    (gameId: string) => {
      const st = stateRef.current;
      if (!st.globalSpoilersHidden) {
        updateState((prev) => ({
          ...prev,
          globalSpoilersHidden: true,
          revealedGameIds: prev.revealedGameIds.filter((id) => id !== gameId),
          watchedGameIds: prev.watchedGameIds.filter((id) => id !== gameId),
        }));
        showToast('Spoiler-modus weer ingeschakeld en score verborgen.');
        return;
      }

      updateState((prev) => {
        const visibleNow = prev.revealedGameIds.includes(gameId) || prev.watchedGameIds.includes(gameId);
        return {
          ...prev,
          revealedGameIds: visibleNow
            ? prev.revealedGameIds.filter((id) => id !== gameId)
            : [...new Set([...prev.revealedGameIds, gameId])],
          watchedGameIds: visibleNow ? prev.watchedGameIds.filter((id) => id !== gameId) : prev.watchedGameIds,
        };
      });
    },
    [showToast, updateState]
  );

  const handleToggleFollowTeam = useCallback(
    (teamId: string) => {
      const already = stateRef.current.favoriteTeams.includes(teamId);
      updateState((prev) => {
        const exists = prev.favoriteTeams.includes(teamId);
        return {
          ...prev,
          favoriteTeams: exists ? prev.favoriteTeams.filter((id) => id !== teamId) : [...prev.favoriteTeams, teamId],
        };
      });
      const t = getTeamById(teamId);
      showToast(
        already
          ? `${t?.name || teamId} verwijderd uit favoriete teams.`
          : `${t?.name || teamId} vastgepind als favoriet team.`
      );
    },
    [showToast, updateState]
  );

  const handleToggleWatched = useCallback(
    (gameId: string, videoId?: string | null) => {
      const wasWatched = stateRef.current.watchedGameIds.includes(gameId);
      updateState((prev) => {
        const isWatchedNow = prev.watchedGameIds.includes(gameId);
        const nextWatchedVideos = videoId
          ? isWatchedNow
            ? prev.watchedVideoIds.filter((v) => v !== videoId)
            : [...new Set([...prev.watchedVideoIds, videoId])]
          : prev.watchedVideoIds;
        return {
          ...prev,
          watchedGameIds: isWatchedNow
            ? prev.watchedGameIds.filter((id) => id !== gameId)
            : [...new Set([...prev.watchedGameIds, gameId])],
          watchedVideoIds: nextWatchedVideos,
          revealedGameIds: isWatchedNow
            ? prev.revealedGameIds
            : [...new Set([...prev.revealedGameIds, gameId])],
        };
      });
      showToast(wasWatched ? 'Wedstrijd gemarkeerd als onbekeken.' : 'Wedstrijd bekeken · Score ontgrendeld!');
    },
    [showToast, updateState]
  );

  const handleToggleWatchlist = useCallback(
    (gameId: string) => {
      const inQueue = stateRef.current.watchLaterIds.includes(gameId);
      updateState((prev) => {
        const exists = prev.watchLaterIds.includes(gameId);
        return {
          ...prev,
          watchLaterIds: exists ? prev.watchLaterIds.filter((id) => id !== gameId) : [...prev.watchLaterIds, gameId],
        };
      });
      showToast(inQueue ? 'Verwijderd uit Watch Later wachtrij.' : 'Toegevoegd aan Watch Later wachtrij.');
    },
    [showToast, updateState]
  );

  const handleToggleWatchlistNightly = (recap: NightlyRecapItem) => {
    const inQueue = appState.watchLaterIds.includes(recap.id);
    updateState((prev) => ({
      ...prev,
      watchLaterIds: inQueue ? prev.watchLaterIds.filter((id) => id !== recap.id) : [...prev.watchLaterIds, recap.id],
      savedNightlyRecapsById: inQueue
        ? prev.savedNightlyRecapsById
        : { ...prev.savedNightlyRecapsById, [recap.id]: recap },
    }));
    showToast(
      inQueue ? 'Nightly Recap verwijderd uit Watch Later.' : 'Nightly Recap toegevoegd aan Watch Later!'
    );
  };

  const handleToggleWatchlistPodcast = (episode: PodcastEpisode) => {
    const inQueue = appState.watchLaterIds.includes(episode.id);
    updateState((prev) => ({
      ...prev,
      watchLaterIds: inQueue ? prev.watchLaterIds.filter((id) => id !== episode.id) : [...prev.watchLaterIds, episode.id],
      savedPodcastsById: inQueue
        ? prev.savedPodcastsById
        : { ...prev.savedPodcastsById, [episode.id]: episode },
    }));
    showToast(
      inQueue ? 'Podcast verwijderd uit Watch Later.' : 'Podcast toegevoegd aan Watch Later!'
    );
  };

  const handleRemoveWatchlistItem = (itemId: string) => {
    updateState((prev) => ({
      ...prev,
      watchLaterIds: prev.watchLaterIds.filter((id) => id !== itemId),
    }));
    showToast('Verwijderd uit Watch Later wachtrij.');
  };

  const handleSaveCustomNightly = (dateStr: string, videoId: string, kind: string) => {
    const id = `nightly-${dateStr}`;
    const item: NightlyRecapItem = {
      id,
      belgianDateStr: dateStr,
      usDateStr: shiftIsoDate(dateStr, -1),
      videoId,
      rawTitle: `NBA's Nightly Recap · ${formatDutchSlateDate(dateStr)}`,
      description: `Handmatig gekoppelde Nightly Recap (${kind || 'YouTube'}).`,
      sourceLabel: 'Eigen YouTube-link',
      publishedAt: new Date().toISOString(),
      pubTimestamp: Date.now(),
      isCustomSaved: true,
    };
    updateState((prev) => ({
      ...prev,
      customNightlyRecapsByDate: { ...prev.customNightlyRecapsByDate, [dateStr]: item },
      savedNightlyRecapsById: { ...prev.savedNightlyRecapsById, [id]: item },
    }));
    showToast(`Nightly Recap opgeslagen voor ${formatDutchSlateDate(dateStr)}!`);
  };

  const handleSelectRecapSource = useCallback(
    (gameId: string, videoId: string) => {
      updateState((prev) => ({
        ...prev,
        selectedRecapByGame: { ...prev.selectedRecapByGame, [gameId]: videoId },
      }));
    },
    [updateState]
  );

  const loadBoxscoreForGame = useCallback(
    async (game: GameItem) => {
      if (!game.isEspnGame || !game.espnEventId || game.statusState === 'pre') return;
      setExpandedBoxscoreMap((prev) => ({
        ...prev,
        [game.id]: {
          open: true,
          teamSide: prev[game.id]?.teamSide || 'away',
          loading: true,
          error: null,
        },
      }));
      try {
        const parsed = await fetchEspnSummaryBoxscore(game, false);
        if (parsed) {
          const patchGame = (g: GameItem): GameItem =>
            enrichGameWithBadges({
              ...g,
              away: { ...g.away, score: parsed.awayScore },
              home: { ...g.home, score: parsed.homeScore },
              boxscoreDetailedLoaded: true,
              boxscore: {
                quarters: parsed.quarters,
                awayPlayers: parsed.awayPlayers,
                homePlayers: parsed.homePlayers,
              },
            });

          setActiveGames((prev) => prev.map((g) => (g.id === game.id ? patchGame(g) : g)));
          setTeamRecentGames((prev) => prev.map((g) => (g.id === game.id ? patchGame(g) : g)));
          setGamesById((prev) => (prev[game.id] ? { ...prev, [game.id]: patchGame(prev[game.id]) } : prev));
        }
        setExpandedBoxscoreMap((prev) => ({
          ...prev,
          [game.id]: {
            open: true,
            teamSide: prev[game.id]?.teamSide || 'away',
            loading: false,
            error: null,
          },
        }));
      } catch (err) {
        addDebugLog('Boxscore', (err as Error).message || 'Boxscore fout', false);
        setExpandedBoxscoreMap((prev) => ({
          ...prev,
          [game.id]: {
            open: true,
            teamSide: prev[game.id]?.teamSide || 'away',
            loading: false,
            error: 'Live boxscore kon tijdelijk niet worden opgehaald.',
          },
        }));
      }
    },
    [addDebugLog]
  );

  const handleToggleBoxscore = useCallback(
    (gameId: string) => {
      const current = expandedBoxscoreMapRef.current[gameId];
      const nextOpen = !current?.open;
      setExpandedBoxscoreMap((prev) => ({
        ...prev,
        [gameId]: {
          open: nextOpen,
          teamSide: prev[gameId]?.teamSide || 'away',
          loading: prev[gameId]?.loading || false,
          error: null,
        },
      }));

      const game =
        activeGamesRef.current.find((g) => g.id === gameId) ||
        teamRecentGamesRef.current.find((g) => g.id === gameId) ||
        gamesByIdRef.current[gameId];
      if (nextOpen && game && !game.boxscoreDetailedLoaded) {
        void loadBoxscoreForGame(game);
      }
    },
    [loadBoxscoreForGame]
  );

  const handleBoxscoreTabChange = useCallback((gameId: string, side: 'away' | 'home') => {
    setExpandedBoxscoreMap((prev) => ({
      ...prev,
      [gameId]: {
        open: true,
        teamSide: side,
        loading: prev[gameId]?.loading || false,
        error: prev[gameId]?.error || null,
      },
    }));
  }, []);

  const handlePlayRecap = useCallback((gameId: string, videoId?: string | null) => {
    setMarathonActive(false);
    setMarathonNextId(null);
    setMarathonCountdownSec(null);

    const game = activeGamesRef.current.find((g) => g.id === gameId) || gamesByIdRef.current[gameId];
    if (!game) return;
    const st = stateRef.current;
    const recaps = getGameRecaps(game, st);
    const chosenId = videoId || st.selectedRecapByGame?.[gameId] || recaps[0]?.videoId || null;

    if (!chosenId) {
      setTheaterSession({
        mode: 'fallback',
        gameId,
        videoId: null,
        podcastEpisode: null,
        autoSearch: true,
        forceDossier: true,
      });
      return;
    }

    setTheaterSession({
      mode: 'game',
      gameId,
      videoId: chosenId,
      podcastEpisode: null,
      autoSearch: false,
      forceDossier: false,
    });
  }, []);

  const handlePlayNightlyRecap = (recap: NightlyRecapItem) => {
    setMarathonActive(false);
    setMarathonNextId(null);
    setMarathonCountdownSec(null);
    setTheaterSession({
      mode: 'nightly',
      gameId: recap.id,
      videoId: recap.videoId,
      podcastEpisode: null,
      nightlyRecap: recap,
    });
  };

  const handleOpenSearchDossier = useCallback((gameId: string, autoSearch = false) => {
    setMarathonActive(false);
    setMarathonNextId(null);
    setMarathonCountdownSec(null);
    setTheaterSession({
      mode: 'fallback',
      gameId,
      videoId: null,
      podcastEpisode: null,
      autoSearch,
      forceDossier: true,
    });
  }, []);

  const handleFinishAndUnlock = (
    mode: 'game' | 'podcast' | 'nightly' | 'fallback',
    gameId: string | null,
    videoId: string | null
  ) => {
    if (mode === 'game' || mode === 'fallback' || mode === 'nightly') {
      updateState((prev) => ({
        ...prev,
        watchedVideoIds: videoId ? [...new Set([...prev.watchedVideoIds, videoId])] : prev.watchedVideoIds,
        watchedGameIds: gameId ? [...new Set([...prev.watchedGameIds, gameId])] : prev.watchedGameIds,
        revealedGameIds: gameId ? [...new Set([...prev.revealedGameIds, gameId])] : prev.revealedGameIds,
      }));
      if (mode === 'nightly') {
        showToast("NBA's Nightly Recap afgerond & gemarkeerd als bekeken!");
      } else if (gameId) {
        showToast('Samenvatting afgerond · Wedstrijdscore ontgrendeld!');
      }
    }

    if (marathonActive) {
      const currentMarathonId =
        mode === 'podcast' ? theaterSession?.podcastEpisode?.id || null : gameId;
      const idx = currentMarathonId ? watchlistEntries.findIndex((e) => e.id === currentMarathonId) : -1;
      const nextEntry = watchlistEntries
        .slice(idx + 1)
        .find(
          (e) =>
            e.kind === 'game' ||
            e.kind === 'nightly' ||
            (e.kind === 'podcast' && Boolean(e.episode.youtubeVideoId))
        );
      if (nextEntry) {
        setMarathonNextId(nextEntry.id);
        setMarathonCountdownSec(5);
        return;
      }
      setMarathonActive(false);
      setMarathonNextId(null);
      setMarathonCountdownSec(null);
      showToast('Watch Later Marathon voltooid!');
    }
    setTheaterSession(null);
  };

  const handleSwitchTheaterVideo = (gameId: string, videoId: string) => {
    updateState((prev) => ({
      ...prev,
      selectedRecapByGame: { ...prev.selectedRecapByGame, [gameId]: videoId },
    }));
    setTheaterSession({
      mode: 'game',
      gameId,
      videoId,
      podcastEpisode: null,
      autoSearch: false,
      forceDossier: false,
    });
  };

  const handleSaveCustomRecap = (gameId: string, entry: RecapVideoOption, persistToDossier: boolean) => {
    if (!persistToDossier) return;
    updateState((prev) => {
      const existing = prev.customRecapsByGame[gameId] || [];
      const filtered = existing.filter((c) => c.videoId !== entry.videoId);
      return {
        ...prev,
        selectedRecapByGame: { ...prev.selectedRecapByGame, [gameId]: entry.videoId },
        customRecapsByGame: {
          ...prev.customRecapsByGame,
          [gameId]: [
            ...filtered,
            {
              videoId: entry.videoId,
              label: entry.label,
              rawTitle: entry.rawTitle,
              type: entry.type,
              sourceLabel: entry.sourceLabel,
              shortBadge: entry.shortBadge,
              addedAt: new Date().toISOString(),
            },
          ],
        },
      };
    });
    showToast('Video opgeslagen in het samenvattingen-dossier.');
  };

  const handleRemoveCustomRecap = (gameId: string, videoId: string) => {
    updateState((prev) => {
      const nextList = (prev.customRecapsByGame[gameId] || []).filter((c) => c.videoId !== videoId);
      const nextMap = { ...prev.customRecapsByGame };
      if (nextList.length > 0) nextMap[gameId] = nextList;
      else delete nextMap[gameId];
      return {
        ...prev,
        customRecapsByGame: nextMap,
      };
    });
    showToast('Gekoppelde video verwijderd uit dossier.');
  };

  const handleSaveProgress = useCallback(
    (videoId: string, time: number, duration: number) => {
      if (!videoId || time < 5) return;
      updateState((prev) => ({
        ...prev,
        videoProgressById: {
          ...prev.videoProgressById,
          [videoId]: {
            time: Math.floor(time),
            duration: Math.floor(duration),
            updatedAt: new Date().toISOString(),
          },
        },
      }));
    },
    [updateState]
  );

  const handleClearProgress = useCallback(
    (videoId: string) => {
      if (!videoId) return;
      updateState((prev) => {
        if (!prev.videoProgressById[videoId]) return prev;
        const next = { ...prev.videoProgressById };
        delete next[videoId];
        return { ...prev, videoProgressById: next };
      });
    },
    [updateState]
  );

  // Watchlist Actions
  const handleMoveWatchlistItem = (gameId: string, delta: number) => {
    updateState((prev) => {
      const list = [...prev.watchLaterIds];
      const idx = list.indexOf(gameId);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return prev;
      [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
      return { ...prev, watchLaterIds: list };
    });
  };

  const handleReorderWatchlistByDrop = (sourceId: string, targetId: string) => {
    updateState((prev) => {
      const list = [...prev.watchLaterIds];
      const fromIdx = list.indexOf(sourceId);
      const toIdx = list.indexOf(targetId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, watchLaterIds: list };
    });
  };

  const handlePlayWatchlistEntry = (entry: WatchlistEntry) => {
    if (entry.kind === 'game') {
      handlePlayRecap(entry.game.id);
      return;
    }
    if (entry.kind === 'nightly') {
      handlePlayNightlyRecap(entry.recap);
      return;
    }
    if (entry.episode.audioUrl) {
      setCurrentPodcastEpisode(entry.episode);
      return;
    }
    if (entry.episode.youtubeVideoId) {
      setTheaterSession({
        mode: 'podcast',
        gameId: null,
        videoId: entry.episode.youtubeVideoId,
        podcastEpisode: entry.episode,
      });
      return;
    }
    showToast('Geen afspeelbare media gevonden voor deze aflevering.');
  };

  const handleStartMarathon = () => {
    const firstEntry = watchlistEntries.find(
      (e) =>
        e.kind === 'game' ||
        e.kind === 'nightly' ||
        (e.kind === 'podcast' && Boolean(e.episode.youtubeVideoId))
    );
    if (!firstEntry) {
      showToast('Voeg eerst beschikbare video-items toe aan Watch Later.');
      return;
    }
    setMarathonActive(true);
    setMarathonNextId(null);
    setMarathonCountdownSec(null);

    if (firstEntry.kind === 'game') {
      const recaps = getGameRecaps(firstEntry.game, appState);
      const chosenId = appState.selectedRecapByGame?.[firstEntry.id] || recaps[0]?.videoId || null;
      setTheaterSession({
        mode: chosenId ? 'game' : 'fallback',
        gameId: firstEntry.id,
        videoId: chosenId,
        podcastEpisode: null,
        autoSearch: !chosenId,
        forceDossier: !chosenId,
      });
    } else if (firstEntry.kind === 'nightly') {
      setTheaterSession({
        mode: 'nightly',
        gameId: firstEntry.recap.id,
        videoId: firstEntry.recap.videoId,
        podcastEpisode: null,
        nightlyRecap: firstEntry.recap,
      });
    } else if (firstEntry.kind === 'podcast' && firstEntry.episode.youtubeVideoId) {
      setTheaterSession({
        mode: 'podcast',
        gameId: null,
        videoId: firstEntry.episode.youtubeVideoId,
        podcastEpisode: firstEntry.episode,
      });
    }
    showToast('Watch Later Marathon gestart!');
  };

  // Backup Export / Import
  const handleExportBackup = () => {
    const payload = JSON.stringify(appState, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `courtside-hub-backup-${getDefaultBrusselsDateStr()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup (.json) gedownload!');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const nextState = migrateState(parsed);
        setAppState(nextState);
        saveState(nextState);
        showToast('Backup succesvol hersteld!');
        void loadGamesFeed(true, selectedDateStr);
        void loadPodcastsFeed(true);
        void loadStandings(true);
      } catch {
        showToast('Ongeldig backup-bestand (.json).');
      }
    };
    reader.readAsText(file);
  };

  // Filtered & Pinned Games List
  const filteredGames = useMemo(() => {
    let list = [...activeGames];

    if (appState.favoriteTeam) {
      list = list.filter((g) => g.away.id === appState.favoriteTeam || g.home.id === appState.favoriteTeam);
    }

    if (appState.activeFilter === 'classics') {
      list = list.filter((g) => (g.mustWatchBadges?.length || 0) > 0 || (g.instantClassics?.length || 0) > 0);
    } else if (appState.activeFilter === 'unwatched') {
      list = list.filter((g) => !appState.watchedGameIds.includes(g.id));
    }

    return list
      .map((game, idx) => {
        const isFavTeam =
          appState.favoriteTeams.includes(game.away.id) ||
          appState.favoriteTeams.includes(game.home.id) ||
          (Boolean(appState.favoriteTeam) &&
            (game.away.id === appState.favoriteTeam || game.home.id === appState.favoriteTeam));
        const hasFavPlayer = getMatchedFavoritePlayers(game, appState.favoritePlayers).length > 0;
        return { game, idx, pinned: isFavTeam || hasFavPlayer };
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return a.idx - b.idx;
      })
      .map((entry) => entry.game);
  }, [
    activeGames,
    appState.favoriteTeam,
    appState.favoriteTeams,
    appState.favoritePlayers,
    appState.activeFilter,
    appState.watchedGameIds,
  ]);

  // Focusbehoud bij tabwissels, modals en dynamische her-renders in D-pad modus
  useEffect(() => {
    if (!dpadActiveRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      const active = document.activeElement as HTMLElement | null;
      const focusLost =
        !active ||
        active === document.body ||
        active === document.documentElement ||
        !document.contains(active);
      if (!focusLost) return;

      let scopeRoot: ParentNode = document;
      if (debugOpen || settingsOpen) {
        const modal = document.querySelector('[role="dialog"][aria-modal="true"]');
        if (modal) scopeRoot = modal;
      } else {
        const tvShell = document.querySelector('.theater-player-shell.is-tv-fullscreen');
        if (tvShell) scopeRoot = tvShell;
      }

      const candidates = Array.from(scopeRoot.querySelectorAll<HTMLElement>('[data-dpad]')).filter((el) => {
        if (el.hasAttribute('disabled') || (el as HTMLButtonElement).disabled) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (candidates.length === 0) return;

      const activeTabEl = candidates.find((el) => el.getAttribute('data-view') === appState.activeView);
      const target = activeTabEl || candidates[0];
      document.querySelectorAll('.dpad-focused').forEach((el) => el.classList.remove('dpad-focused'));
      target.focus({ preventScroll: true });
      target.classList.add('dpad-focused');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [
    appState.activeView,
    settingsOpen,
    debugOpen,
    theaterSession?.mode,
    standingsTab,
    podcastFilterMode,
    filteredGames.length,
  ]);

  const activeTheaterGame = useMemo(() => {
    if (!theaterSession?.gameId || theaterSession.mode === 'nightly') return null;
    return activeGames.find((g) => g.id === theaterSession.gameId) || gamesById[theaterSession.gameId] || null;
  }, [theaterSession?.gameId, theaterSession?.mode, activeGames, gamesById]);

  const marathonNextEntry = useMemo(() => {
    if (!marathonNextId) return null;
    return watchlistEntries.find((e) => e.id === marathonNextId) || null;
  }, [marathonNextId, watchlistEntries]);

  const marathonNextGame = marathonNextEntry?.kind === 'game' ? marathonNextEntry.game : null;
  const marathonNextLabel = useMemo(() => {
    if (!marathonNextEntry) return null;
    if (marathonNextEntry.kind === 'nightly') {
      return `NBA's Nightly Recap · ${formatDutchSlateDate(marathonNextEntry.recap.belgianDateStr)}`;
    }
    if (marathonNextEntry.kind === 'podcast') {
      return `${marathonNextEntry.episode.showName} · ${marathonNextEntry.episode.pubDateFormatted}`;
    }
    return null;
  }, [marathonNextEntry]);

  const todayBrussels = getDefaultBrusselsDateStr();
  const dateStripOffsets = [-3, -2, -1, 0, 1, 2, 3];
  const activeBrandTeam = appState.favoriteTeam ? getTeamById(appState.favoriteTeam) : null;
  const activeBrand = activeBrandTeam ? getTeamBranding(activeBrandTeam.id) : null;

  const handleVersionTap = () => {
    const cur = versionClickRef.current;
    if (cur.timer) window.clearTimeout(cur.timer);
    cur.count += 1;
    if (cur.count >= 5) {
      cur.count = 0;
      setDebugOpen(true);
      showToast('Debug Console geopend.');
      return;
    }
    cur.timer = window.setTimeout(() => {
      versionClickRef.current.count = 0;
    }, 1500);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="bg-amber-500/15 border-b border-amber-500/35 px-4 py-2 text-xs sm:text-sm font-medium text-amber-200 flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0 text-amber-400" />
          <span>Je bent momenteel offline — opgeslagen gegevens en gecachte wedstrijden blijven beschikbaar.</span>
        </div>
      )}

      {/* Header */}
      <Header
        activeView={appState.activeView}
        onSwitchView={handleSwitchView}
        favoriteTeam={appState.favoriteTeam}
        onTeamChange={handleTeamChange}
        globalSpoilersHidden={appState.globalSpoilersHidden}
        onToggleGlobalSpoilers={handleToggleGlobalSpoilers}
        theme={appState.theme}
        onToggleTheme={() =>
          updateState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
        gamesCount={activeGames.length}
        podcastsCount={podcastEpisodes.length}
        watchlistCount={watchlistEntries.length}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onInstallPwa={() => {
          void triggerPwaInstall().then((accepted) => {
            if (accepted) showToast('CourtSide Hub geïnstalleerd!');
          });
        }}
      />

      {/* Active Team Branding Strip */}
      {activeBrand && activeBrandTeam && (
        <div
          className="border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/90"
          style={{ boxShadow: 'inset 0 2px 0 0 var(--team-accent-soft)' }}
        >
          <div className="tv-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <TeamCrest
                teamId={activeBrandTeam.id}
                size="sm"
                showLogos={appState.showTeamLogos}
                theme={appState.theme}
              />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {activeBrandTeam.name}
                </p>
                <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  {activeBrandTeam.conf} · Team-branding &amp; filter actief
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 ml-2" aria-hidden="true">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/20"
                  style={{ backgroundColor: activeBrand.primary }}
                />
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/20"
                  style={{ backgroundColor: activeBrand.secondary }}
                />
              </div>
            </div>

            <button
              type="button"
              data-dpad="brandbar"
              onClick={() => handleTeamChange('')}
              className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="w-3.5 h-3.5" />
              <span>Neutraal</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="tv-container max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1">
        {/* Docked YouTube Theater Player */}
        <TheaterPlayer
          session={theaterSession}
          game={activeTheaterGame}
          appState={appState}
          selectedDateStr={selectedDateStr}
          scoreVisible={
            theaterSession?.mode === 'nightly'
              ? true
              : theaterSession?.gameId
                ? isGameScoreVisible(theaterSession.gameId)
                : !appState.globalSpoilersHidden
          }
          maskedPodcast={false}
          marathonNextGame={marathonNextGame}
          marathonNextLabel={marathonNextLabel}
          marathonCountdownSec={marathonCountdownSec}
          onStartMarathonNow={() => setMarathonCountdownSec(0)}
          onCancelMarathon={() => {
            setMarathonActive(false);
            setMarathonNextId(null);
            setMarathonCountdownSec(null);
            setTheaterSession(null);
            showToast('Watch Later Marathon geannuleerd.');
          }}
          onClose={() => {
            setMarathonActive(false);
            setMarathonNextId(null);
            setMarathonCountdownSec(null);
            setTheaterSession(null);
          }}
          onFinishAndUnlock={handleFinishAndUnlock}
          onSwitchVideo={handleSwitchTheaterVideo}
          onSaveCustomRecap={handleSaveCustomRecap}
          onRemoveCustomRecap={handleRemoveCustomRecap}
          onSaveProgress={handleSaveProgress}
          onClearProgress={handleClearProgress}
          onRefreshFeeds={() => loadGamesFeed(true, selectedDateStr)}
          onShowToast={showToast}
          onLog={addDebugLog}
        />

        {/* View 1: Wedstrijden & Recaps */}
        {appState.activeView === 'games' && (
          <div className="app-view">
            {/* Header + Date Strip */}
            <section className="space-y-4 mb-6 pb-5 border-b border-[var(--border-subtle)]">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <p className="text-xs sm:text-sm font-medium mb-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {feedStatusText}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                    Wedstrijden &amp; Recaps
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all' as GameFilter, label: 'Alle' },
                      { id: 'classics' as GameFilter, label: 'Spannende Duels' },
                      { id: 'unwatched' as GameFilter, label: 'Onbekeken' },
                    ]
                  ).map((f) => {
                    const active = appState.activeFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        data-dpad="filter"
                        onClick={() => updateState((prev) => ({ ...prev, activeFilter: f.id }))}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border cursor-pointer transition-colors ${
                          active
                            ? 'tab-active'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    data-dpad="filter"
                    onClick={() => {
                      const nextTv = !appState.tvMode;
                      updateState((prev) => ({ ...prev, tvMode: nextTv }));
                      showToast(nextTv ? 'TV Focus (10-foot UI) geactiveerd.' : 'TV Focus uitgeschakeld.');
                    }}
                    aria-pressed={appState.tvMode}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      appState.tvMode
                        ? 'tab-active'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Tv className="w-4 h-4" />
                    <span>TV Focus</span>
                  </button>
                </div>
              </div>

              {/* Horizontale Europe/Brussels Datumstrip */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
                  <button
                    type="button"
                    data-dpad="datestrip"
                    onClick={() => setSelectedDateStr((d) => shiftIsoDate(d, -1))}
                    aria-label="Vorige speeldag"
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="grid grid-cols-3 md:grid-cols-7 gap-1.5 flex-1 min-w-0">
                    {dateStripOffsets.map((offset) => {
                      const iso = shiftIsoDate(todayBrussels, offset);
                      const { topLabel, shortDate } = formatDateStripLabel(iso, todayBrussels);
                      const isActive = iso === selectedDateStr;
                      const isToday = iso === todayBrussels;
                      const isExtended = Math.abs(offset) > 1;
                      return (
                        <button
                          key={iso}
                          type="button"
                          data-dpad="datestrip"
                          onClick={() => setSelectedDateStr(iso)}
                          className={`date-strip-btn ${isExtended ? 'date-strip-btn--extended' : ''} ${
                            isActive ? 'is-active' : ''
                          } ${isToday ? 'is-today' : ''}`}
                        >
                          <span className="text-[11px] font-bold capitalize truncate max-w-full">{topLabel}</span>
                          <span className="text-[11px] opacity-80 truncate max-w-full">{shortDate}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    data-dpad="datestrip"
                    onClick={() => setSelectedDateStr((d) => shiftIsoDate(d, 1))}
                    aria-label="Volgende speeldag"
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedDateStr !== todayBrussels && (
                    <button
                      type="button"
                      data-dpad="datestrip"
                      onClick={() => setSelectedDateStr(todayBrussels)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      Vandaag
                    </button>
                  )}

                  <label htmlFor="date-picker-input" className="sr-only">
                    Kies specifieke speeldag
                  </label>
                  <input
                    id="date-picker-input"
                    type="date"
                    value={selectedDateStr}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDateStr(e.target.value);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
                  />

                  <button
                    type="button"
                    data-dpad="datestrip"
                    onClick={() => void loadGamesFeed(true, selectedDateStr)}
                    disabled={gamesLoading}
                    aria-label="Vernieuw wedstrijden"
                    className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-4 h-4 ${gamesLoading ? 'animate-spin' : ''}`} />
                    <span>Vernieuw</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Preview alle kenmerk-badges indien ingeschakeld in Instellingen */}
            {appState.previewAllBadges && (
              <FeatureBadgePreviewPanel
                onClose={() => updateState((prev) => ({ ...prev, previewAllBadges: false }))}
              />
            )}

            {/* NBA's Nightly Recap per speeldag */}
            <NightlyRecapCard
              selectedDateStr={selectedDateStr}
              recap={effectiveNightlyRecap}
              loading={nightlyRecapLoading}
              appState={appState}
              isPlaying={
                theaterSession?.mode === 'nightly' &&
                theaterSession?.gameId === (effectiveNightlyRecap?.id || `nightly-${selectedDateStr}`)
              }
              onRefresh={() => void loadNightlyRecapOnly(true)}
              onPlay={handlePlayNightlyRecap}
              onToggleWatched={(recapId, videoId) => handleToggleWatched(recapId, videoId)}
              onToggleWatchlist={handleToggleWatchlistNightly}
              onSaveCustomNightly={handleSaveCustomNightly}
            />

            {/* Favoriet team: recente wedstrijden (standaard ingeklapt, max 5 per pagina) */}
            {effectiveRecentTeamId && (
              <TeamRecentGames
                teamId={effectiveRecentTeamId}
                teamSelectorIds={recentTeamSelectorIds}
                games={teamRecentGames}
                loading={teamRecentLoading}
                error={teamRecentError}
                appState={appState}
                isGameScoreVisible={isGameScoreVisible}
                expandedBoxscoreMap={expandedBoxscoreMap}
                currentTheaterGameId={theaterSession?.gameId || null}
                onSelectSwitchTeam={(tId) => {
                  if (appState.favoriteTeam) {
                    handleTeamChange(tId);
                  } else {
                    setSelectedPinnedRecentTeamId(tId);
                  }
                }}
                onRefresh={() => void loadTeamRecentSchedule(effectiveRecentTeamId, true)}
                onToggleSpoiler={handleToggleSpoiler}
                onToggleWatched={handleToggleWatched}
                onToggleWatchlist={handleToggleWatchlist}
                onPlayRecap={handlePlayRecap}
                onOpenSearchDossier={handleOpenSearchDossier}
                onToggleBoxscore={handleToggleBoxscore}
                onLoadMoreGames={(batch) =>
                  void prefetchMissingBoxscoresForGames(batch, 3, handleHydratedGame, addDebugLog)
                }
              />
            )}

            {/* Spoiler-vrije Avond in 1 oogopslag */}
            <NightSummaryBar
              games={activeGames}
              filteredCount={filteredGames.length}
              hasActiveFilter={Boolean(appState.favoriteTeam) || appState.activeFilter !== 'all'}
            />

            {/* Games Grid or Empty State */}
            {filteredGames.length === 0 ? (
              <section className="py-14 px-5 text-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
                <p className="text-lg font-semibold mb-1.5">Geen wedstrijden gevonden voor deze selectie</p>
                <p className="text-sm mb-5 max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {activeGames.length === 0
                    ? `Er staan geen NBA-duels gepland op ${formatDutchSlateDate(selectedDateStr)}.`
                    : 'Er zijn wel NBA-wedstrijden op deze dag, maar je actieve team- of statusfilter verbergt ze.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {(appState.favoriteTeam || appState.activeFilter !== 'all') && (
                    <button
                      type="button"
                      data-dpad="card"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          favoriteTeam: '',
                          activeFilter: 'all',
                        }))
                      }
                      className="btn-team-accent min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                    >
                      Toon alle wedstrijden
                    </button>
                  )}
                  <button
                    type="button"
                    data-dpad="card"
                    onClick={() => setSelectedDateStr((d) => shiftIsoDate(d, -1))}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    Bekijk vorige speeldag
                  </button>
                </div>
              </section>
            ) : (
              <section className="tv-grid grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6" aria-live="polite">
                {filteredGames.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    appState={appState}
                    selectedDateStr={selectedDateStr}
                    scoreVisible={isGameScoreVisible(game.id)}
                    isPlayingThisGame={theaterSession?.gameId === game.id}
                    currentTheaterVideoId={theaterSession?.videoId || null}
                    boxscoreState={expandedBoxscoreMap[game.id]}
                    onToggleSpoiler={handleToggleSpoiler}
                    onToggleFollowTeam={handleToggleFollowTeam}
                    onToggleWatched={handleToggleWatched}
                    onToggleWatchlist={handleToggleWatchlist}
                    onSelectRecapSource={handleSelectRecapSource}
                    onPlayRecap={handlePlayRecap}
                    onOpenSearchDossier={handleOpenSearchDossier}
                    onToggleBoxscore={handleToggleBoxscore}
                    onBoxscoreTabChange={handleBoxscoreTabChange}
                  />
                ))}
              </section>
            )}
          </div>
        )}

        {/* View 2: NBA Standen & Power Ranking */}
        {appState.activeView === 'standings' && (
          <StandingsView
            data={standingsData}
            loading={standingsLoading}
            appState={appState}
            activeTab={standingsTab}
            onActiveTabChange={setStandingsTab}
            confFilter={standingsConfFilter}
            onConfFilterChange={setStandingsConfFilter}
            onRefresh={() => void loadStandings(true)}
            onSelectFavoriteTeam={handleTeamChange}
            onGoToGames={() => handleSwitchView('games')}
          />
        )}

        {/* View 3: Podcasts */}
        {appState.activeView === 'podcasts' && (
          <PodcastView
            episodes={podcastEpisodes}
            loading={podcastsLoading}
            statusText={podcastStatusText}
            currentAudioId={currentPodcastEpisode?.id || null}
            appState={appState}
            filterMode={podcastFilterMode}
            onFilterModeChange={setPodcastFilterMode}
            languageFilter={podcastLanguageFilter}
            onLanguageFilterChange={setPodcastLanguageFilter}
            selectedShow={podcastSelectedShow}
            onSelectedShowChange={setPodcastSelectedShow}
            searchQuery={podcastSearchQuery}
            onSearchQueryChange={setPodcastSearchQuery}
            onRefresh={() => void loadPodcastsFeed(true)}
            onPlayAudio={(ep) => setCurrentPodcastEpisode(ep)}
            onPlayVideo={(ep) => {
              if (!ep.youtubeVideoId) {
                showToast('Geen YouTube-video gevonden voor deze aflevering.');
                return;
              }
              setTheaterSession({
                mode: 'podcast',
                gameId: null,
                videoId: ep.youtubeVideoId,
                podcastEpisode: ep,
              });
            }}
            onToggleWatchlistEpisode={handleToggleWatchlistPodcast}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {/* View 3: Watch Later */}
        {appState.activeView === 'watchlist' && (
          <WatchlistView
            entries={watchlistEntries}
            appState={appState}
            isGameScoreVisible={isGameScoreVisible}
            onMoveItem={handleMoveWatchlistItem}
            onReorderByDrop={handleReorderWatchlistByDrop}
            onPlayEntry={handlePlayWatchlistEntry}
            onRemoveItem={handleRemoveWatchlistItem}
            onStartMarathon={handleStartMarathon}
            onClearWatchlist={() => {
              updateState((prev) => ({ ...prev, watchLaterIds: [] }));
              showToast('Watch Later wachtrij geleegd.');
            }}
            onGoToGames={() => handleSwitchView('games')}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/60 py-5 mt-8">
        <div className="tv-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
            <span>CourtSide Hub · Advertentievrij</span>
            <span aria-hidden="true">·</span>
            <span>TV &amp; D-Pad: pijltjestoetsen + Enter</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleVersionTap}
              className="font-mono hover:underline cursor-pointer"
              title="5x klikken voor diagnostiek"
            >
              v{appState.version}
            </button>
          </div>

          <button
            type="button"
            data-dpad="footer"
            onClick={() => {
              updateState((prev) => ({
                ...prev,
                globalSpoilersHidden: true,
                revealedGameIds: [],
                revealedPodcastIds: [],
                watchedGameIds: [],
                watchedVideoIds: [],
              }));
              showToast('Alle spoiler- en kijkstatussen gereset.');
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            Reset spoiler-status
          </button>
        </div>
      </footer>

      {/* Scroll-to-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Terug naar boven"
          className={`fixed left-4 z-30 min-h-[44px] min-w-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)]/95 shadow-lg flex items-center justify-center cursor-pointer transition-transform hover:scale-105 ${
            currentPodcastEpisode ? 'bottom-28 md:bottom-24' : 'bottom-5'
          }`}
          style={{ color: 'var(--text-primary)' }}
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Persistent Podcast Audio Mini-Player */}
      <PodcastMiniPlayer
        episode={currentPodcastEpisode}
        masked={false}
        volume={appState.podcastVolume}
        savedProgress={
          currentPodcastEpisode ? appState.videoProgressById[`pod_audio_${currentPodcastEpisode.id}`] : undefined
        }
        onVolumeChange={(vol) => updateState((prev) => ({ ...prev, podcastVolume: vol }))}
        onSaveProgress={handleSaveProgress}
        onClearProgress={handleClearProgress}
        onClose={() => setCurrentPodcastEpisode(null)}
        onShowToast={showToast}
      />

      {/* Settings & Debug Modals */}
      <SettingsModal
        open={settingsOpen}
        appState={appState}
        swStatusText={swStatusText}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onInstallPwa={() => {
          void triggerPwaInstall().then((accepted) => {
            if (accepted) showToast('CourtSide Hub geïnstalleerd!');
          });
        }}
        onClose={() => setSettingsOpen(false)}
        onUpdateState={updateState}
        onRefreshGames={() => void loadGamesFeed(true, selectedDateStr)}
        onRefreshPodcasts={() => void loadPodcastsFeed(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onShowToast={showToast}
      />

      <DebugModal
        open={debugOpen}
        appState={appState}
        swStatusText={swStatusText}
        isStandalone={isInstalled}
        activeGamesCount={activeGames.length}
        podcastEpisodesCount={podcastEpisodes.length}
        logs={debugLogs}
        onClose={() => setDebugOpen(false)}
        onShowToast={showToast}
      />

      {/* Toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className={`fixed right-4 z-[70] flex flex-col gap-2 max-w-sm pointer-events-none ${
            currentPodcastEpisode ? 'bottom-28 md:bottom-24' : 'bottom-5'
          }`}
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-[#161B24]/95 text-white border border-white/15 shadow-2xl backdrop-blur-md"
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
