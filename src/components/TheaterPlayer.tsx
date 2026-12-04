import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppState,
  GameItem,
  NightlyRecapItem,
  PodcastEpisode,
  RecapVideoOption,
} from '../types';
import {
  collectBroadRssCandidatesForGame,
  detectYouTubeInputInfo,
  formatDutchSlateDate,
  formatTimeSec,
  getGameDossierOptions,
} from '../utils/feeds';
import { LONG_VIDEO_MIN_DURATION_SEC } from '../utils/storage';
import { TeamCrest } from './TeamCrest';

interface YTPlayerInstance {
  destroy?: () => void;
  playVideo?: () => void;
  stopVideo?: () => void;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  seekTo?: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getPlayerState?: () => number;
  getAvailableQualityLevels?: () => string[];
  setPlaybackQuality?: (quality: string) => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        config: {
          videoId: string;
          playerVars?: Record<string, unknown>;
          events?: {
            onReady?: (ev: { target: YTPlayerInstance }) => void;
            onStateChange?: (ev: { target: YTPlayerInstance; data: number }) => void;
            onPlaybackQualityChange?: (ev: { data: string }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayerInstance;
    };
  }
}

export interface TheaterSession {
  mode: 'game' | 'podcast' | 'nightly' | 'fallback';
  gameId: string | null;
  videoId: string | null;
  podcastEpisode: PodcastEpisode | null;
  nightlyRecap?: NightlyRecapItem | null;
  autoSearch?: boolean;
  forceDossier?: boolean;
}

interface TheaterPlayerProps {
  session: TheaterSession | null;
  game: GameItem | null;
  appState: AppState;
  selectedDateStr: string;
  scoreVisible: boolean;
  maskedPodcast?: boolean;
  marathonNextGame: GameItem | null;
  marathonNextLabel?: string | null;
  marathonCountdownSec: number | null;
  onStartMarathonNow: () => void;
  onCancelMarathon: () => void;
  onClose: () => void;
  onFinishAndUnlock: (mode: 'game' | 'podcast' | 'nightly' | 'fallback', gameId: string | null, videoId: string | null) => void;
  onSwitchVideo: (gameId: string, videoId: string) => void;
  onSaveCustomRecap: (gameId: string, entry: RecapVideoOption, persistToDossier: boolean) => void;
  onRemoveCustomRecap: (gameId: string, videoId: string) => void;
  onSaveProgress: (videoId: string, time: number, duration: number) => void;
  onClearProgress: (videoId: string) => void;
  onRefreshFeeds: () => Promise<void>;
  onShowToast: (msg: string) => void;
  onLog: (scope: string, msg: string, ok: boolean) => void;
}

export const TheaterPlayer: React.FC<TheaterPlayerProps> = ({
  session,
  game,
  appState,
  selectedDateStr,
  scoreVisible,
  maskedPodcast = false,
  marathonNextGame,
  marathonNextLabel = null,
  marathonCountdownSec,
  onStartMarathonNow,
  onCancelMarathon,
  onClose,
  onFinishAndUnlock,
  onSwitchVideo,
  onSaveCustomRecap,
  onRemoveCustomRecap,
  onSaveProgress,
  onClearProgress,
  onRefreshFeeds,
  onShowToast,
  onLog,
}) => {
  const dockSectionRef = useRef<HTMLElement | null>(null);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const mountHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const muteCheckTimerRef = useRef<number | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFloatingPip, setIsFloatingPip] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [qualityBadge, setQualityBadge] = useState('1080p voorkeur');
  const [facadeVisible, setFacadeVisible] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  const [failedVideoIds, setFailedVideoIds] = useState<Set<string>>(new Set());

  // Zoek-dossier state
  const [searchCandidates, setSearchCandidates] = useState<RecapVideoOption[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchStatusText, setSearchStatusText] = useState('');
  const [activeVariantIdx, setActiveVariantIdx] = useState(0);
  const [copiedQuery, setCopiedQuery] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [persistCustom, setPersistCustom] = useState(true);

  const recaps = game ? getGameDossierOptions(game, appState, selectedDateStr) : [];
  const activeRecap = recaps.find((r) => r.videoId === session?.videoId) || null;
  const savedProgress = session?.videoId ? appState.videoProgressById?.[session.videoId] : undefined;
  const validSavedTime =
    savedProgress &&
    savedProgress.time >= 5 &&
    (!savedProgress.duration || savedProgress.time / savedProgress.duration <= 0.95)
      ? Math.floor(savedProgress.time)
      : 0;

  const searchVariants = game
    ? [
        {
          id: 'primary',
          label: `${game.away.name} ${game.home.name} highlights ${selectedDateStr}`,
          query: `${game.away.name} ${game.home.name} highlights ${selectedDateStr}`,
          preferredType: 'recap',
        },
        {
          id: 'full',
          label: `${game.away.name} vs ${game.home.name} full game highlights`,
          query: `${game.away.name} vs ${game.home.name} full game highlights`,
          preferredType: 'extended',
        },
        {
          id: 'recap',
          label: `${game.away.name} ${game.home.name} recap`,
          query: `${game.away.name} ${game.home.name} recap`,
          preferredType: 'short',
        },
      ]
    : [];

  const saveCurrentPlayerProgress = () => {
    const vid = session?.videoId;
    const p = ytPlayerRef.current;
    if (!vid || !p || typeof p.getCurrentTime !== 'function' || typeof p.getDuration !== 'function') return;
    try {
      const cur = p.getCurrentTime();
      const dur = p.getDuration();
      if (Number.isFinite(dur) && dur > LONG_VIDEO_MIN_DURATION_SEC) {
        onSaveProgress(vid, cur, dur);
      }
    } catch {
      // ignore
    }
  };

  const destroyPlayer = () => {
    window.clearInterval(progressTimerRef.current ?? undefined);
    window.clearTimeout(muteCheckTimerRef.current ?? undefined);
    progressTimerRef.current = null;
    muteCheckTimerRef.current = null;
    if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === 'function') {
      try {
        ytPlayerRef.current.stopVideo?.();
        ytPlayerRef.current.destroy();
      } catch {
        // ignore
      }
    }
    ytPlayerRef.current = null;
    if (mountHostRef.current) {
      mountHostRef.current.innerHTML = '';
    }
  };

  useEffect(() => {
    if (!session) {
      destroyPlayer();
      setIsFloatingPip(false);
      setIsFullscreen(false);
      setDossierOpen(false);
      return;
    }

    const tvActive = appState.tvMode || window.innerWidth >= 1920;
    setIsFullscreen(tvActive);
    setIsFloatingPip(false);

    if (!tvActive) {
      requestAnimationFrame(() => {
        dockSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [session?.mode, session?.gameId, session?.videoId, appState.tvMode]);

  // IntersectionObserver voor Floating PiP bij omlaag scrollen
  useEffect(() => {
    if (!session || isFullscreen || !slotRef.current) return;
    const slot = slotRef.current;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const scrolledPastTop = !entry.isIntersecting && entry.boundingClientRect.bottom < 80;
        if (scrolledPastTop && shellRef.current && !isFloatingPip) {
          const rect = shellRef.current.getBoundingClientRect();
          if (rect.height > 120) slot.style.minHeight = `${Math.round(rect.height)}px`;
          setIsFloatingPip(true);
        } else if (!scrolledPastTop && isFloatingPip) {
          setIsFloatingPip(false);
          slot.style.minHeight = '';
        }
      },
      { threshold: [0, 0.15] }
    );
    obs.observe(slot);
    return () => {
      obs.disconnect();
      slot.style.minHeight = '';
    };
  }, [session, isFullscreen, isFloatingPip]);

  // Esc key to exit fullscreen or close player
  useEffect(() => {
    if (!session) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          saveCurrentPlayerProgress();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, isFullscreen]);

  // Mount YouTube IFrame Player whenever videoId changes (and dossier is not forced open)
  useEffect(() => {
    if (!session) return;

    if (session.mode === 'fallback' || session.forceDossier || !session.videoId) {
      destroyPlayer();
      setDossierOpen(true);
      setFacadeVisible(false);
      if (game) {
        void runRssSearch(0, Boolean(session.autoSearch));
      }
      return;
    }

    setDossierOpen(false);
    setFacadeVisible(true);
    setIsMuted(false);

    const videoId = session.videoId;
    const sourcePrefix =
      session.mode === 'podcast'
        ? session.podcastEpisode?.showName || 'Podcast'
        : session.mode === 'nightly'
          ? session.nightlyRecap?.sourceLabel || 'NBA Official YouTube'
          : activeRecap?.sourceLabel || game?.sourceLabel || 'NBA YouTube';
    setQualityBadge(`${sourcePrefix} · 1080p voorkeur`);

    destroyPlayer();
    if (!mountHostRef.current) return;
    const playerDiv = document.createElement('div');
    playerDiv.id = 'yt-player-mount';
    mountHostRef.current.appendChild(playerDiv);

    const startSeconds = validSavedTime;

    if (window.YT?.Player) {
      const playerVars: Record<string, unknown> = {
        autoplay: 1,
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
        fs: 1,
        vq: 'hd1080',
        origin: window.location.origin,
      };
      if (startSeconds >= 5) playerVars.start = startSeconds;

      ytPlayerRef.current = new window.YT.Player(playerDiv, {
        videoId,
        playerVars,
        events: {
          onReady: (ev) => {
            try {
              const levels = ev.target.getAvailableQualityLevels?.() || [];
              if (levels.includes('hd1080')) {
                ev.target.setPlaybackQuality?.('hd1080');
                setQualityBadge(`${sourcePrefix} · 1080p HD`);
              } else if (levels.includes('hd720')) {
                ev.target.setPlaybackQuality?.('hd720');
                setQualityBadge(`${sourcePrefix} · 720p HD`);
              }
              ev.target.playVideo?.();

              muteCheckTimerRef.current = window.setTimeout(() => {
                const st = ytPlayerRef.current?.getPlayerState?.();
                if (st !== 1 && st !== 3) {
                  ytPlayerRef.current?.mute?.();
                  ytPlayerRef.current?.playVideo?.();
                  setIsMuted(true);
                }
                setFacadeVisible(false);
              }, 950);
            } catch {
              setFacadeVisible(false);
            }
          },
          onStateChange: (ev) => {
            if (ev.data === 1 || ev.data === 3) {
              setFacadeVisible(false);
              if (ev.data === 1) {
                window.clearInterval(progressTimerRef.current ?? undefined);
                progressTimerRef.current = window.setInterval(saveCurrentPlayerProgress, 10000);
              }
            } else if (ev.data === 2) {
              window.clearInterval(progressTimerRef.current ?? undefined);
              saveCurrentPlayerProgress();
            } else if (ev.data === 0) {
              window.clearInterval(progressTimerRef.current ?? undefined);
              onClearProgress(videoId);
              onFinishAndUnlock(session.mode, session.gameId, videoId);
            }
          },
          onPlaybackQualityChange: (ev) => {
            if (ev.data === 'hd1080') setQualityBadge(`${sourcePrefix} · 1080p HD`);
            else if (ev.data === 'hd720') setQualityBadge(`${sourcePrefix} · 720p HD`);
          },
          onError: () => {
            window.clearInterval(progressTimerRef.current ?? undefined);
            setFacadeVisible(false);
            setFailedVideoIds((prev) => new Set(prev).add(videoId));
            const nextRecap = game
              ? recaps.find((r) => r.videoId !== videoId && !failedVideoIds.has(r.videoId))
              : null;
            if (nextRecap && game) {
              onShowToast(`Embed niet beschikbaar — overgeschakeld naar ${nextRecap.label}.`);
              onSwitchVideo(game.id, nextRecap.videoId);
            } else {
              setDossierOpen(true);
              if (game) void runRssSearch(0, true);
            }
          },
        },
      });
    } else {
      const iframe = document.createElement('iframe');
      const startParam = startSeconds >= 5 ? `&start=${startSeconds}` : '';
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&rel=0&vq=hd1080&enablejsapi=1${startParam}`;
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      iframe.addEventListener('load', () => setFacadeVisible(false));
      playerDiv.appendChild(iframe);
      setIsMuted(true);
    }

    return () => {
      saveCurrentPlayerProgress();
      destroyPlayer();
    };
  }, [session?.videoId, session?.mode, session?.forceDossier]);

  const runRssSearch = async (variantIdx: number, allowLiveFetch = true) => {
    if (!game) return;
    setActiveVariantIdx(variantIdx);
    setSearchLoading(true);
    const variant = searchVariants[variantIdx] || searchVariants[0];
    setSearchStatusText(`Zoeken in RSS-feeds naar "${variant?.label || ''}"...`);
    try {
      const results = await collectBroadRssCandidatesForGame(
        game,
        appState,
        selectedDateStr,
        variant?.preferredType || 'recap',
        failedVideoIds,
        allowLiveFetch,
        onLog
      );
      setSearchCandidates(results);
      setSearchStatusText(
        results.length > 0
          ? `${results.length} resultaat${results.length === 1 ? '' : 'en'} gevonden in geconfigureerde kanalen`
          : 'Geen directe match gevonden — plak hieronder een YouTube-URL of Video-ID'
      );
    } finally {
      setSearchLoading(false);
    }
  };

  if (!session) return null;

  const isPodcast = session.mode === 'podcast';
  const isNightly = session.mode === 'nightly';
  const nightly = session.nightlyRecap || null;

  const titleText = isPodcast
    ? maskedPodcast && session.podcastEpisode
      ? `${session.podcastEpisode.showName} · Aflevering (${session.podcastEpisode.pubDateFormatted})`
      : session.podcastEpisode?.title || 'Podcast Video'
    : isNightly && nightly
      ? nightly.rawTitle
      : game
        ? `${game.away.name} @ ${game.home.name} — ${activeRecap ? activeRecap.label : 'Zoek-dossier'}`
        : 'Video Afspelen';

  const subtitleText = isPodcast
    ? maskedPodcast
      ? 'Podcast Theater Modus · Titel gemaskeerd'
      : 'Podcast Theater Modus'
    : isNightly
      ? 'Officiële NBA Dag-Recap · In-app theaterspeler'
      : dossierOpen
        ? scoreVisible
          ? 'Score reeds onthuld'
          : 'Spoiler-vrije modus actief'
        : scoreVisible && activeRecap?.rawTitle
          ? activeRecap.rawTitle.replace(/\|/g, '·')
          : 'Spoiler-vrije modus · Samenvatting in app';

  const allowFacadeThumb =
    (isPodcast && !maskedPodcast) || isNightly || (Boolean(session.gameId) && scoreVisible);

  const detectedInput = customInput.trim() ? detectYouTubeInputInfo(customInput) : null;

  const handleCopyQuery = async () => {
    const q = searchVariants[0]?.query || '';
    if (!q) return;
    try {
      await navigator.clipboard.writeText(q);
      setCopiedQuery(true);
      onShowToast('Zoekterm gekopieerd naar klembord.');
      setTimeout(() => setCopiedQuery(false), 2200);
    } catch {
      onShowToast('Kopiëren niet gelukt in deze browser.');
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!game) return;
    const info = detectYouTubeInputInfo(customInput);
    if (!info.videoId) {
      onShowToast('Plak een geldige YouTube-URL (watch, youtu.be, shorts, live) of 11-tekens Video-ID.');
      return;
    }
    const entry: RecapVideoOption = {
      videoId: info.videoId,
      title: `${game.away.name} @ ${game.home.name}`,
      rawTitle: '',
      sourceLabel: info.kind || 'Eigen link',
      type: 'custom',
      label: 'Eigen Recap (in app)',
      shortBadge: 'In app',
    };
    onSaveCustomRecap(game.id, entry, persistCustom);
    setCustomInput('');
    onSwitchVideo(game.id, info.videoId);
  };

  const handleToggleMute = () => {
    const p = ytPlayerRef.current;
    if (!p || typeof p.isMuted !== 'function') return;
    if (p.isMuted()) {
      p.unMute?.();
      setIsMuted(false);
    } else {
      p.mute?.();
      setIsMuted(true);
    }
  };

  const handleRestartFromZero = () => {
    if (!session.videoId) return;
    onClearProgress(session.videoId);
    ytPlayerRef.current?.seekTo?.(0, true);
    ytPlayerRef.current?.playVideo?.();
    onShowToast('Video opnieuw gestart vanaf 0:00.');
  };

  return (
    <section ref={dockSectionRef} className="mb-6 sm:mb-8" aria-label="Actieve videospeler">
      <div ref={slotRef} className="theater-dock-slot max-w-5xl mx-auto">
        <div
          ref={shellRef}
          className={`theater-player-shell ${isFloatingPip ? 'is-floating-pip' : ''} ${
            isFullscreen ? 'is-tv-fullscreen' : ''
          }`}
        >
          {/* Compacte Floating PiP balk */}
          <div className="theater-pip-bar items-center justify-between gap-2 px-3 py-2 bg-[#131822] border-b border-white/10">
            <p className="text-xs font-semibold text-white truncate flex-1">{titleText}</p>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => dockSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-zinc-100 cursor-pointer"
              >
                ▲ Terug
              </button>
              <button
                type="button"
                onClick={() => {
                  saveCurrentPlayerProgress();
                  onClose();
                }}
                aria-label="Sluit zwevende speler"
                className="min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-red-500/30 text-zinc-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Theater Header */}
          <div className="theater-dock-header flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {game && (
                <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <TeamCrest teamId={game.away.id} teamMeta={game.away} size="sm" forceDarkSurface showLogos={appState.showTeamLogos} />
                  <span className="text-[11px] font-bold text-zinc-400 px-0.5">@</span>
                  <TeamCrest teamId={game.home.id} teamMeta={game.home} size="sm" forceDarkSurface showLogos={appState.showTeamLogos} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span>{qualityBadge}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{subtitleText}</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white truncate">{titleText}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-dpad="theater"
                onClick={handleToggleMute}
                className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-zinc-100 flex items-center gap-1.5 cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{isMuted ? 'Geluid Uit' : 'Geluid Aan'}</span>
              </button>

              <button
                type="button"
                data-dpad="theater"
                onClick={() => setIsFullscreen((v) => !v)}
                className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-zinc-100 hidden sm:flex items-center gap-1.5 cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                <span>{isFullscreen ? 'Standaard' : 'TV Fullscreen'}</span>
              </button>

              <button
                type="button"
                data-dpad="theater"
                onClick={() => {
                  saveCurrentPlayerProgress();
                  onClose();
                }}
                aria-label="Sluit videospeler"
                className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Sluiten</span>
              </button>
            </div>
          </div>

          {/* Recap Switcher */}
          {game && (
            <div className="theater-recap-switcher flex flex-wrap items-center gap-2 px-4 sm:px-6 py-2.5 bg-[#0F131A] border-b border-white/10">
              <span className="text-[11px] font-semibold text-zinc-400 mr-1">Bron ({recaps.length}):</span>
              {recaps.map((r) => {
                const isCurrent = r.videoId === session.videoId && !dossierOpen;
                const isWatched = appState.watchedVideoIds.includes(r.videoId);
                return (
                  <div
                    key={r.videoId}
                    className="inline-flex items-center rounded-lg border overflow-hidden"
                    style={
                      isCurrent
                        ? {
                            backgroundColor: 'var(--team-accent)',
                            borderColor: 'var(--team-accent)',
                            color: 'var(--team-accent-contrast)',
                          }
                        : {
                            backgroundColor: '#1A2130',
                            borderColor: 'rgba(255,255,255,0.14)',
                            color: '#D4D4D8',
                          }
                    }
                  >
                    <button
                      type="button"
                      data-dpad="theater"
                      onClick={() => onSwitchVideo(game.id, r.videoId)}
                      className="min-h-[44px] px-3.5 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <span>{isCurrent ? '▶' : isWatched ? '✓' : '○'}</span>
                      <span>{r.label}</span>
                    </button>
                    {r.isCustomSaved && (
                      <button
                        type="button"
                        data-dpad="theater"
                        onClick={() => onRemoveCustomRecap(game.id, r.videoId)}
                        title="Ontkoppel uit wedstrijddossier"
                        aria-label="Ontkoppel samenvatting uit dossier"
                        className="min-h-[44px] min-w-[44px] px-2.5 text-xs opacity-75 hover:opacity-100 border-l border-white/15 cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                data-dpad="theater"
                onClick={() => {
                  const next = !dossierOpen;
                  setDossierOpen(next);
                  if (next && game) void runRssSearch(0, true);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors inline-flex items-center gap-1"
                style={
                  dossierOpen
                    ? {
                        backgroundColor: 'var(--team-accent-soft)',
                        borderColor: 'var(--team-accent)',
                        color: 'var(--team-accent)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        borderColor: 'rgba(255,255,255,0.18)',
                        color: '#E4E4E7',
                      }
                }
              >
                <span>+ Zoek-dossier</span>
              </button>
            </div>
          )}

          {/* Video Stage */}
          <div className={`theater-video-wrap ${dossierOpen ? 'is-dossier-open' : ''}`}>
            <div ref={mountHostRef} className="absolute inset-0 w-full h-full" />

            {/* Spoiler-vrije Thumbnail Facade */}
            {facadeVisible && !dossierOpen && (
              <button
                type="button"
                onClick={() => {
                  setFacadeVisible(false);
                  ytPlayerRef.current?.playVideo?.();
                }}
                aria-label="Start videospeler"
                className="theater-facade flex flex-col items-center justify-center cursor-pointer border-0 p-0 text-white"
              >
                {allowFacadeThumb && session.videoId && (
                  <img
                    src={`https://i.ytimg.com/vi/${session.videoId}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-55"
                  />
                )}
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2.5 p-4 text-center">
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center shadow-xl"
                    style={{ backgroundColor: 'var(--team-accent)', color: 'var(--team-accent-contrast)' }}
                  >
                    <Play className="w-7 h-7 ml-0.5 fill-current" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-zinc-100">
                    {isNightly && nightly
                      ? `NBA's Nightly Recap · ${formatDutchSlateDate(nightly.belgianDateStr)}`
                      : game && activeRecap
                        ? `${game.away.id} @ ${game.home.id} · ${activeRecap.label}`
                        : '1080p speler laden...'}
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    {validSavedTime >= 5
                      ? `Hervat automatisch vanaf ${formatTimeSec(validSavedTime)}`
                      : !scoreVisible && (!isPodcast || maskedPodcast)
                        ? 'Thumbnail verborgen (spoiler-vrij)'
                        : 'Video wordt voorbereid...'}
                  </span>
                </div>
              </button>
            )}

            {/* In-app Zoek-Dossier (Spoiler-vrij) */}
            {dossierOpen && game && (
              <div className="relative z-10 bg-[#12161F] flex flex-col items-center justify-start p-4 sm:p-6 text-left overflow-y-auto min-h-[420px]">
                <div className="w-full max-w-2xl mx-auto space-y-4">
                  <div className="text-center space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
                      <TeamCrest teamId={game.away.id} teamMeta={game.away} size="sm" forceDarkSurface showLogos={appState.showTeamLogos} />
                      <span className="text-xs font-extrabold text-zinc-100 tabular-nums">{game.away.id}</span>
                      <span className="text-xs text-zinc-500 px-1">@</span>
                      <span className="text-xs font-extrabold text-zinc-100 tabular-nums">{game.home.id}</span>
                      <TeamCrest teamId={game.home.id} teamMeta={game.home} size="sm" forceDarkSurface showLogos={appState.showTeamLogos} />
                    </div>
                    <p className="text-sm sm:text-lg font-bold text-white">In-app Samenvattingen Zoek-dossier</p>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      Zoek in je geconfigureerde NBA YouTube RSS-feeds of plak direct een YouTube-URL / Video-ID.
                    </p>
                  </div>

                  {/* Zoekterm + varianten */}
                  <div className="rounded-xl bg-[#1A2130] border border-white/10 p-3.5 space-y-3">
                    <div className="flex items-stretch gap-2">
                      <button
                        type="button"
                        data-dpad="theater"
                        onClick={() => void runRssSearch(0, true)}
                        className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold text-left bg-[#131822] hover:bg-white/10 border border-white/15 text-white flex items-center gap-2 cursor-pointer"
                      >
                        <Search className="w-4 h-4 shrink-0 text-zinc-300" />
                        <span className="font-mono truncate">{searchVariants[0]?.query}</span>
                      </button>
                      <button
                        type="button"
                        data-dpad="theater"
                        onClick={() => void handleCopyQuery()}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium bg-[#131822] hover:bg-white/10 border border-white/15 text-zinc-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedQuery ? 'Gekopieerd' : 'Kopieer'}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {searchVariants.slice(1).map((v, i) => {
                        const idx = i + 1;
                        const active = idx === activeVariantIdx;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            data-dpad="theater"
                            onClick={() => void runRssSearch(idx, true)}
                            className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
                            style={
                              active
                                ? {
                                    backgroundColor: 'var(--team-accent)',
                                    borderColor: 'var(--team-accent)',
                                    color: 'var(--team-accent-contrast)',
                                  }
                                : {
                                    backgroundColor: '#131822',
                                    borderColor: 'rgba(255,255,255,0.14)',
                                    color: '#D4D4D8',
                                  }
                            }
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Gevonden RSS-kandidaten */}
                  <div className="rounded-xl bg-[#1A2130] border border-white/10 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span className="font-semibold">Resultaten uit YouTube RSS-feeds (max. 5)</span>
                      <span>{searchLoading ? 'Zoeken...' : searchStatusText}</span>
                    </div>
                    {searchCandidates.length === 0 ? (
                      <p className="text-xs text-zinc-400 py-2">
                        {searchLoading ? 'Kanalen doorzoeken...' : 'Geen automatische RSS-treffer gevonden voor deze wedstrijd.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {searchCandidates.map((cand, idx) => (
                          <button
                            key={cand.videoId}
                            type="button"
                            data-dpad="theater"
                            onClick={() => {
                              onSaveCustomRecap(game.id, cand, true);
                              onSwitchVideo(game.id, cand.videoId);
                            }}
                            className="w-full text-left flex items-center gap-2.5 rounded-lg border border-white/12 bg-[#131822] hover:bg-white/5 px-3 py-2 cursor-pointer"
                          >
                            <span
                              className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 text-xs font-bold"
                              style={{ backgroundColor: 'var(--team-accent)', color: 'var(--team-accent-contrast)' }}
                            >
                              ▶
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white truncate">
                                {scoreVisible && cand.rawTitle
                                  ? `Resultaat ${idx + 1} · ${cand.rawTitle.replace(/\|/g, '·')}`
                                  : `Resultaat ${idx + 1} · ${cand.neutralKindLabel || cand.label}`}
                              </p>
                              <p className="text-[11px] text-zinc-400 truncate">
                                {cand.sourceLabel} {!scoreVisible ? '· Titel verborgen (spoiler-vrij)' : ''}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Handmatige URL / ID invoer */}
                  <form onSubmit={handleCustomSubmit} className="rounded-xl bg-[#1A2130] border border-white/10 p-3.5 space-y-2.5">
                    <label htmlFor="theater-custom-video-input" className="block text-xs font-semibold text-zinc-300">
                      Zelf plakken: YouTube-URL of 11-tekens Video-ID
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="theater-custom-video-input"
                        type="text"
                        data-dpad="theater"
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        placeholder="Plak watch?v=, youtu.be/, shorts/, live/ of los Video-ID"
                        className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg text-xs bg-[#131822] border border-white/15 text-white placeholder-zinc-500"
                      />
                      <button
                        type="submit"
                        data-dpad="theater"
                        className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold btn-team-accent cursor-pointer shrink-0"
                      >
                        Speel in app
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={persistCustom}
                          onChange={(e) => setPersistCustom(e.target.checked)}
                          className="w-4 h-4 rounded"
                        />
                        <span>Koppel blijvend aan samenvattingen-dossier</span>
                      </label>
                      {detectedInput && (
                        <span className="text-[11px] font-mono text-zinc-400">
                          {detectedInput.videoId ? `Herkend (${detectedInput.kind}): ${detectedInput.videoId}` : detectedInput.kind}
                        </span>
                      )}
                    </div>
                  </form>

                  {/* Acties onderaan dossier */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-dpad="theater"
                        onClick={() => void onRefreshFeeds().then(() => runRssSearch(0, true))}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/15 text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>RSS-feeds verversen</span>
                      </button>
                      <button
                        type="button"
                        data-dpad="theater"
                        onClick={() => onFinishAndUnlock(session.mode, session.gameId, session.videoId)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/15 text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Markeer als bekeken</span>
                      </button>
                    </div>

                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                        searchVariants[activeVariantIdx]?.query || 'NBA highlights'
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-dpad="theater"
                      className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-300 hover:bg-white/10 inline-flex items-center gap-1.5"
                    >
                      <span>Open op YouTube</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Watch Later Marathon Countdown Overlay */}
            {(marathonNextGame || marathonNextLabel) && marathonCountdownSec !== null && (
              <div className="absolute inset-0 z-20 bg-[#0B0E14]/95 flex flex-col items-center justify-center p-6 text-center">
                <div className="max-w-md w-full rounded-2xl bg-[#161B24] border border-white/15 p-5 sm:p-6 space-y-4 shadow-2xl">
                  <span className="text-xs font-semibold tracking-wider" style={{ color: 'var(--team-accent)' }}>
                    Watch Later Marathon
                  </span>
                  <div className="space-y-1">
                    <p className="text-lg sm:text-xl font-bold text-white">
                      Volgende item over {marathonCountdownSec}{' '}
                      {marathonCountdownSec === 1 ? 'seconde' : 'seconden'}
                    </p>
                    <p className="text-xs sm:text-sm text-zinc-300 truncate">
                      Volgende in wachtrij:{' '}
                      {marathonNextGame
                        ? `${marathonNextGame.away.name} @ ${marathonNextGame.home.name}`
                        : marathonNextLabel}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      data-dpad="theater"
                      onClick={onStartMarathonNow}
                      className="btn-team-accent min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      ▶ Nu starten
                    </button>
                    <button
                      type="button"
                      data-dpad="theater"
                      onClick={onCancelMarathon}
                      className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/15 text-zinc-200 cursor-pointer"
                    >
                      Annuleren
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Theater Footer */}
          <div className="theater-dock-footer flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-white/10 text-xs text-zinc-400 shrink-0 bg-[#131822]">
            <span>
              Scrol gerust omlaag voor boxscores: speler zweeft automatisch rechtsonder mee.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {validSavedTime >= 5 && (
                <button
                  type="button"
                  data-dpad="theater"
                  onClick={handleRestartFromZero}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border border-white/15 bg-[#0F131A] hover:bg-white/10 text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Opnieuw vanaf 0:00 (hervat op {formatTimeSec(validSavedTime)})</span>
                </button>
              )}
              <button
                type="button"
                data-dpad="theater"
                onClick={() => onFinishAndUnlock(session.mode, session.gameId, session.videoId)}
                className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-zinc-200 cursor-pointer"
              >
                Afronden &amp; Sluiten
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
