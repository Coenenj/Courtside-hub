import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Headphones,
  RefreshCw,
  Search,
  Settings,
  Tv,
} from 'lucide-react';
import type { AppState, PodcastEpisode, PodcastFilterMode, PodcastLanguageFilter } from '../types';
import { getCurrentNbaSeasonStartTimestamp, isTacticalXoEpisode } from '../utils/feeds';

interface PodcastViewProps {
  episodes: PodcastEpisode[];
  loading: boolean;
  statusText: string;
  currentAudioId: string | null;
  appState: AppState;
  filterMode: PodcastFilterMode;
  onFilterModeChange: (mode: PodcastFilterMode) => void;
  languageFilter: PodcastLanguageFilter;
  onLanguageFilterChange: (lang: PodcastLanguageFilter) => void;
  selectedShow: string;
  onSelectedShowChange: (show: string) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onRefresh: () => void;
  onPlayAudio: (episode: PodcastEpisode) => void;
  onPlayVideo: (episode: PodcastEpisode) => void;
  onToggleWatchlistEpisode: (episode: PodcastEpisode) => void;
  onOpenSettings: () => void;
}

const SEASON_PAGE_SIZE = 12;

export const PodcastView: React.FC<PodcastViewProps> = ({
  episodes,
  loading,
  statusText,
  currentAudioId,
  appState,
  filterMode,
  onFilterModeChange,
  languageFilter,
  onLanguageFilterChange,
  selectedShow,
  onSelectedShowChange,
  searchQuery,
  onSearchQueryChange,
  onRefresh,
  onPlayAudio,
  onPlayVideo,
  onToggleWatchlistEpisode,
  onOpenSettings,
}) => {
  const [visibleLimit, setVisibleLimit] = useState(SEASON_PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(SEASON_PAGE_SIZE);
  }, [filterMode, languageFilter, selectedShow, searchQuery]);

  const showOptions = useMemo(() => {
    const counts = new Map<string, number>();
    episodes.forEach((ep) => {
      counts.set(ep.showName, (counts.get(ep.showName) || 0) + 1);
    });
    const configuredOrder = appState.podcastFeeds.map((f) => f.name);
    const allNames = Array.from(new Set([...configuredOrder, ...Array.from(counts.keys())]));
    return allNames.map((name) => ({
      name,
      count: counts.get(name) || 0,
    }));
  }, [episodes, appState.podcastFeeds]);

  const seasonStartTs = useMemo(() => getCurrentNbaSeasonStartTimestamp(), []);

  const filteredEpisodes = useMemo(() => {
    let list = [...episodes];

    if (languageFilter === 'nl') {
      list = list.filter((ep) => /\b(nl|be)\b/i.test(ep.language || ''));
    } else if (languageFilter === 'eng') {
      list = list.filter((ep) => /\b(en|eng)\b/i.test(ep.language || ''));
    }

    if (selectedShow !== 'all') {
      list = list.filter((ep) => ep.showName === selectedShow);
    }

    if (filterMode === 'season') {
      list = list.filter((ep) => !ep.pubTimestamp || ep.pubTimestamp >= seasonStartTs);
    } else if (filterMode === 'xo-last-10') {
      list = list.filter((ep) => ep.isTacticalXo ?? isTacticalXoEpisode(ep)).slice(0, 10);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (ep) =>
          ep.showName.toLowerCase().includes(q) ||
          ep.pubDateFormatted.toLowerCase().includes(q) ||
          ep.title.toLowerCase().includes(q) ||
          ep.description.toLowerCase().includes(q)
      );
    }

    return list;
  }, [episodes, languageFilter, selectedShow, filterMode, seasonStartTs, searchQuery]);

  const visibleEpisodes =
    filterMode === 'xo-last-10' ? filteredEpisodes.slice(0, 10) : filteredEpisodes.slice(0, visibleLimit);
  const remainingCount = Math.max(0, filteredEpisodes.length - visibleEpisodes.length);
  const nextBatchCount = Math.min(SEASON_PAGE_SIZE, remainingCount);

  return (
    <div className="app-view">
      {/* Header & Controls */}
      <section className="space-y-4 mb-6 pb-5 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs sm:text-sm font-medium mb-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {statusText}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Podcast Hub</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-dpad="podcast-filter"
              onClick={onRefresh}
              disabled={loading}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
              <span>Vernieuw Podcasts</span>
            </button>
          </div>
        </div>

        {/* Mode Tabs, Language Chips (NL / ENG) & Show/Search Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'season' as PodcastFilterMode, label: 'Lopend seizoen' },
                { id: 'xo-last-10' as PodcastFilterMode, label: "Laatste 10 X's and O's" },
                { id: 'all' as PodcastFilterMode, label: 'Alle afleveringen' },
              ]
            ).map((tab) => {
              const active = filterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-dpad="podcast-filter"
                  onClick={() => onFilterModeChange(tab.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border cursor-pointer transition-colors ${
                    active
                      ? 'tab-active'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            <div className="flex items-center gap-1.5 pl-0 sm:pl-2 sm:border-l border-[var(--border-subtle)]">
              {(
                [
                  { id: 'all' as PodcastLanguageFilter, label: 'Alle talen' },
                  { id: 'nl' as PodcastLanguageFilter, label: 'NL' },
                  { id: 'eng' as PodcastLanguageFilter, label: 'ENG' },
                ]
              ).map((langTab) => {
                const active = languageFilter === langTab.id;
                return (
                  <button
                    key={langTab.id}
                    type="button"
                    data-dpad="podcast-filter"
                    onClick={() => onLanguageFilterChange(langTab.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                      active
                        ? 'tab-active'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {langTab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:min-w-[420px]">
            <div className="relative flex-1 min-w-[200px]">
              <label htmlFor="podcast-show-select" className="sr-only">
                Filter op podcast-show
              </label>
              <select
                id="podcast-show-select"
                data-dpad="podcast-filter"
                value={selectedShow}
                onChange={(e) => onSelectedShowChange(e.target.value)}
                className="appearance-none w-full min-h-[44px] pl-3.5 pr-9 py-2 rounded-xl text-xs sm:text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
              >
                <option value="all">Alle podcasts ({episodes.length})</option>
                {showOptions.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} ({s.count})
                  </option>
                ))}
              </select>
              <span
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center"
                style={{ color: 'var(--text-secondary)' }}
                aria-hidden="true"
              >
                <ChevronDown className="w-4 h-4" />
              </span>
            </div>

            <div className="relative flex-1 min-w-[180px]">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder="Zoek aflevering..."
                aria-label="Zoek in podcasts"
                data-dpad="podcast-filter"
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl text-xs sm:text-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
              />
            </div>
          </div>
        </div>
      </section>

      {visibleEpisodes.length === 0 ? (
        <div className="py-14 px-5 text-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <p className="text-lg font-semibold mb-1.5">Geen podcastafleveringen gevonden</p>
          <p className="text-sm mb-5 max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Geen afleveringen gevonden voor het gekozen filter. Probeer &quot;Alle afleveringen&quot; of vernieuw de feeds.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {filterMode !== 'all' || languageFilter !== 'all' || selectedShow !== 'all' || searchQuery ? (
              <button
                type="button"
                data-dpad="podcast-filter"
                onClick={() => {
                  onFilterModeChange('all');
                  onLanguageFilterChange('all');
                  onSelectedShowChange('all');
                  onSearchQueryChange('');
                }}
                className="btn-team-accent min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-center cursor-pointer"
              >
                Toon alle afleveringen
              </button>
            ) : (
              <button
                type="button"
                data-dpad="podcast-filter"
                onClick={onRefresh}
                className="btn-team-accent min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-center cursor-pointer"
              >
                Feeds opnieuw laden
              </button>
            )}
            <button
              type="button"
              data-dpad="podcast-filter"
              onClick={onOpenSettings}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center gap-2 cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <Settings className="w-4 h-4" />
              <span>Feeds &amp; Filters in Instellingen</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="tv-grid grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6" aria-live="polite">
            {visibleEpisodes.map((ep) => {
              const isPlayingAudio = currentAudioId === ep.id;
              const hasAudio = Boolean(ep.audioUrl);
              const hasVideo = Boolean(ep.youtubeVideoId);
              const inWatchlist = appState.watchLaterIds.includes(ep.id);
              const displayDescription =
                ep.description || `${ep.showName} · Aflevering gepubliceerd op ${ep.pubDateFormatted}.`;

              return (
                <article
                  key={ep.id}
                  className={`hub-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                    isPlayingAudio ? 'is-favorite-matchup' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums min-w-0" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-semibold" style={{ color: 'var(--team-accent)' }}>
                          {ep.showName}
                        </span>
                        {ep.language && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold">{ep.language}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{ep.pubDateFormatted}</span>
                        {ep.duration && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{ep.duration}</span>
                          </>
                        )}
                        {ep.isTacticalXo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-500">X&amp;O Tactiek</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-dpad="podcast"
                          onClick={() => onToggleWatchlistEpisode(ep)}
                          aria-pressed={inWatchlist}
                          aria-label={inWatchlist ? 'Verwijder uit Watch Later' : 'Zet in Watch Later'}
                          title={inWatchlist ? 'In Watch Later wachtrij' : 'Toevoegen aan Watch Later'}
                          className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center cursor-pointer"
                          style={
                            inWatchlist
                              ? {
                                  borderColor: 'var(--team-accent)',
                                  backgroundColor: 'var(--team-accent-soft)',
                                  color: 'var(--team-accent)',
                                }
                              : { color: 'var(--text-secondary)' }
                          }
                        >
                          <Bookmark className="w-4 h-4" fill={inWatchlist ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>

                    <h2 className="text-base sm:text-lg font-bold mb-2 leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {ep.title}
                    </h2>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {displayDescription}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      data-dpad="podcast"
                      disabled={!hasAudio}
                      onClick={() => onPlayAudio(ep)}
                      className="btn-team-accent flex-1 min-w-[140px] min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Headphones className="w-4 h-4 shrink-0" />
                      <span>{isPlayingAudio ? 'Nu aan het luisteren' : hasAudio ? 'Luister (Audio)' : 'Geen Audio-link'}</span>
                    </button>

                    <button
                      type="button"
                      data-dpad="podcast"
                      disabled={!hasVideo}
                      onClick={() => onPlayVideo(ep)}
                      className="flex-1 min-w-[140px] min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <Tv className="w-4 h-4 shrink-0" />
                      <span>{hasVideo ? 'Bekijk Video (YouTube)' : 'Geen YouTube-feed'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </section>

          {remainingCount > 0 && filterMode !== 'xo-last-10' && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {visibleEpisodes.length} van {filteredEpisodes.length} afleveringen weergegeven
              </p>
              <button
                type="button"
                data-dpad="podcast-filter"
                onClick={() => setVisibleLimit((prev) => prev + SEASON_PAGE_SIZE)}
                className="min-h-[44px] w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
                style={{ color: 'var(--text-primary)' }}
              >
                Meer laden (+{nextBatchCount} · nog {remainingCount})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
