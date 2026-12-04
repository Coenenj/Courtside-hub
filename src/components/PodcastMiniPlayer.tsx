import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { PodcastEpisode, VideoProgressEntry } from '../types';
import { formatTimeSec } from '../utils/feeds';
import { LONG_VIDEO_MIN_DURATION_SEC } from '../utils/storage';

interface PodcastMiniPlayerProps {
  episode: PodcastEpisode | null;
  masked?: boolean;
  volume: number;
  savedProgress?: VideoProgressEntry;
  onVolumeChange: (vol: number) => void;
  onSaveProgress: (videoId: string, time: number, duration: number) => void;
  onClearProgress: (videoId: string) => void;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

function getShowShortCode(showName: string): string {
  const clean = (showName || '').trim();
  if (/x\s*&\s*o/i.test(clean)) return 'X&O';
  const words = clean
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter((w) => !['the', 'de', 'and', 'nba', 'podcast', 'show'].includes(w.toLowerCase()));
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return clean.slice(0, 3).toUpperCase() || 'POD';
}

export const PodcastMiniPlayer: React.FC<PodcastMiniPlayerProps> = ({
  episode,
  masked = false,
  volume,
  savedProgress,
  onVolumeChange,
  onSaveProgress,
  onClearProgress,
  onClose,
  onShowToast,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSaveRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    document.body.classList.toggle('miniplayer-active', Boolean(episode));
    return () => document.body.classList.remove('miniplayer-active');
  }, [episode]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !episode || !episode.audioUrl) return;

    audio.src = episode.audioUrl;
    audio.volume = volume;
    setCurrentTime(0);
    setDuration(0);

    const applySaved = () => {
      if (
        savedProgress &&
        savedProgress.time >= 5 &&
        Number.isFinite(audio.duration) &&
        audio.duration > LONG_VIDEO_MIN_DURATION_SEC &&
        savedProgress.time < audio.duration * 0.95
      ) {
        audio.currentTime = savedProgress.time;
        onShowToast(`Podcast hervat vanaf ${formatTimeSec(savedProgress.time)}.`);
      }
    };

    audio.addEventListener('loadedmetadata', applySaved, { once: true });
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        onShowToast('Klik op Speel in de mini-player om audio te starten.');
      });

    return () => {
      audio.removeEventListener('loadedmetadata', applySaved);
    };
  }, [episode?.id]);

  if (!episode) {
    return <audio ref={audioRef} preload="metadata" className="hidden" />;
  }

  const audioKey = `pod_audio_${episode.id}`;

  const handleClose = () => {
    const audio = audioRef.current;
    if (audio) {
      if (Number.isFinite(audio.duration) && audio.duration > LONG_VIDEO_MIN_DURATION_SEC) {
        onSaveProgress(audioKey, audio.currentTime, audio.duration);
      }
      audio.pause();
      audio.removeAttribute('src');
    }
    setIsPlaying(false);
    onClose();
  };

  return (
    <aside
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#131822]/95 backdrop-blur-md text-zinc-100 shadow-2xl"
      aria-label="Podcast Audio Mini-Player"
    >
      <div className="tv-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 md:w-1/3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs"
              style={{ backgroundColor: 'var(--team-accent-soft)', color: 'var(--team-accent)' }}
            >
              {getShowShortCode(episode.showName)}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-zinc-400 truncate">{episode.showName}</p>
              <p className="text-sm font-semibold text-white truncate">
                {masked ? `Aflevering (${episode.pubDateFormatted}) · Spoiler-vrij` : episode.title}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 flex-1 max-w-xl">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              <button
                type="button"
                data-dpad="miniplayer"
                onClick={() => {
                  if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 15);
                }}
                aria-label="15 seconden terug"
                className="min-h-[44px] min-w-[44px] px-3 rounded-lg text-xs font-mono bg-white/10 hover:bg-white/15 cursor-pointer"
              >
                -15s
              </button>

              <button
                type="button"
                data-dpad="miniplayer"
                onClick={() => {
                  const audio = audioRef.current;
                  if (!audio) return;
                  if (audio.paused) {
                    audio.play().then(() => setIsPlaying(true)).catch(() => {});
                  } else {
                    audio.pause();
                    setIsPlaying(false);
                  }
                }}
                aria-label="Afspelen of pauzeren"
                className="btn-team-accent min-h-[44px] min-w-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isPlaying ? 'Pauze' : 'Speel'}</span>
              </button>

              <button
                type="button"
                data-dpad="miniplayer"
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.currentTime = Math.min(
                      audioRef.current.duration || Infinity,
                      audioRef.current.currentTime + 30
                    );
                  }
                }}
                aria-label="30 seconden vooruit"
                className="min-h-[44px] min-w-[44px] px-3 rounded-lg text-xs font-mono bg-white/10 hover:bg-white/15 cursor-pointer"
              >
                +30s
              </button>
            </div>

            <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums text-zinc-400">
              <span>{formatTimeSec(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={duration > 0 ? (currentTime / duration) * 100 : 0}
                data-dpad="miniplayer"
                aria-label="Zoekbalk podcast"
                onChange={(e) => {
                  if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
                    audioRef.current.currentTime = (parseFloat(e.target.value) / 100) * audioRef.current.duration;
                  }
                }}
                className="hub-range flex-1 h-1.5 rounded-lg bg-zinc-700"
              />
              <span>{formatTimeSec(duration)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-dpad="miniplayer"
                onClick={() => {
                  const nextMuted = !muted;
                  setMuted(nextMuted);
                  if (audioRef.current) audioRef.current.muted = nextMuted;
                }}
                aria-label="Geluid dempen of aanzetten"
                className="min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <label htmlFor="mp-volume-slider" className="sr-only">
                Podcast volume
              </label>
              <input
                id="mp-volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                data-dpad="miniplayer"
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onVolumeChange(val);
                  if (audioRef.current) {
                    audioRef.current.volume = val;
                    audioRef.current.muted = val === 0;
                  }
                  setMuted(val === 0);
                }}
                className="hub-range w-20 sm:w-24 h-1.5 rounded-lg bg-zinc-700"
              />
            </div>

            <button
              type="button"
              data-dpad="miniplayer"
              onClick={handleClose}
              aria-label="Sluit podcast mini-player"
              className="min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={() => {
          const audio = audioRef.current;
          if (!audio) return;
          setCurrentTime(audio.currentTime);
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            setDuration(audio.duration);
            if (audio.duration > LONG_VIDEO_MIN_DURATION_SEC) {
              const now = Date.now();
              if (now - lastSaveRef.current >= 10000) {
                lastSaveRef.current = now;
                onSaveProgress(audioKey, audio.currentTime, audio.duration);
              }
            }
          }
        }}
        onPause={() => {
          setIsPlaying(false);
          const audio = audioRef.current;
          if (audio && Number.isFinite(audio.duration) && audio.duration > LONG_VIDEO_MIN_DURATION_SEC) {
            onSaveProgress(audioKey, audio.currentTime, audio.duration);
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onEnded={() => {
          setIsPlaying(false);
          onClearProgress(audioKey);
        }}
      />
    </aside>
  );
};
