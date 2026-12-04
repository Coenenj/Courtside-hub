import React, { useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { NBA_TEAMS } from '../data/nbaTeams';
import type { AppState, ViewName } from '../types';
import { getTeamById } from '../utils/branding';
import { extractChannelIdFromInput, normalizeYoutubeRssUrl } from '../utils/feeds';
import { FeatureBadgePreviewPanel } from './FeatureBadge';
import { TeamCrest } from './TeamCrest';

interface SettingsModalProps {
  open: boolean;
  appState: AppState;
  swStatusText: string;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallPwa: () => void;
  onClose: () => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onRefreshGames: () => void;
  onRefreshPodcasts: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onShowToast: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  appState,
  swStatusText,
  isInstallable,
  isInstalled,
  isIOS,
  onInstallPwa,
  onClose,
  onUpdateState,
  onRefreshGames,
  onRefreshPodcasts,
  onExportBackup,
  onImportBackup,
  onShowToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFavTeam, setSelectedFavTeam] = useState(NBA_TEAMS[0]?.id || 'BOS');
  const [playerInput, setPlayerInput] = useState('');
  const [ytName, setYtName] = useState('');
  const [ytChannelInput, setYtChannelInput] = useState('');
  const [podName, setPodName] = useState('');
  const [podFilter, setPodFilter] = useState('');
  const [podAudioUrl, setPodAudioUrl] = useState('');
  const [podYtUrl, setPodYtUrl] = useState('');
  const [filterEdits, setFilterEdits] = useState<Record<string, string>>({});

  if (!open) return null;

  const handleAddFavTeam = () => {
    if (!selectedFavTeam) return;
    if (appState.favoriteTeams.includes(selectedFavTeam)) {
      const t = getTeamById(selectedFavTeam);
      onShowToast(`${t?.name || selectedFavTeam} staat al bij je favoriete teams.`);
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      favoriteTeams: [...prev.favoriteTeams, selectedFavTeam],
    }));
    const t = getTeamById(selectedFavTeam);
    onShowToast(`${t?.name || selectedFavTeam} vastgepind als favoriet team.`);
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = playerInput.trim();
    if (!clean) return;
    if (appState.favoritePlayers.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      onShowToast(`${clean} staat al in je favoriete spelers.`);
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      favoritePlayers: [...prev.favoritePlayers, clean],
    }));
    setPlayerInput('');
    onShowToast(`${clean} toegevoegd aan favoriete spelers.`);
  };

  const handleAddYoutubeChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const name = ytName.trim();
    const channelId = extractChannelIdFromInput(ytChannelInput);
    if (!name || !channelId) return;
    onUpdateState((prev) => ({
      ...prev,
      customYoutubeChannels: [...prev.customYoutubeChannels, { id: `custom-yt-${Date.now()}`, name, channelId }],
    }));
    setYtName('');
    setYtChannelInput('');
    onShowToast(`YouTube-kanaal "${name}" toegevoegd.`);
    onRefreshGames();
  };

  const handleAddPodcastFeed = (e: React.FormEvent) => {
    e.preventDefault();
    const name = podName.trim();
    const titleFilter = podFilter.trim();
    const audioRssUrl = podAudioUrl.trim();
    const youtubeRssUrl = normalizeYoutubeRssUrl(podYtUrl);
    if (!name || (!audioRssUrl && !youtubeRssUrl)) {
      onShowToast('Vul minimaal een naam en een Audio RSS of YouTube RSS in.');
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      podcastFeeds: [
        ...prev.podcastFeeds,
        { id: `pod-${Date.now()}`, name, audioRssUrl, youtubeRssUrl, titleFilter, isDefault: false },
      ],
    }));
    setPodName('');
    setPodFilter('');
    setPodAudioUrl('');
    setPodYtUrl('');
    onShowToast(`Podcast "${name}" toegevoegd.`);
    onRefreshPodcasts();
  };

  return (
    <div
      className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-surface w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh] shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-white/10 shrink-0">
          <div>
            <p className="text-xs font-medium text-zinc-400 mb-0.5">Voorkeuren, Podcast-Filters, PWA &amp; Backup</p>
            <h2 id="settings-title" className="text-lg sm:text-xl font-bold text-white">
              Instellingen &amp; Beheerpaneel
            </h2>
          </div>
          <button
            type="button"
            data-dpad="settings"
            onClick={onClose}
            aria-label="Sluit instellingen"
            className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Sluiten</span>
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Algemeen & Verversing */}
          <section className="rounded-xl bg-[#11151D] border border-white/10 p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Algemeen &amp; Verversing</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="setting-default-view" className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Standaard opstartscherm
                </label>
                <select
                  id="setting-default-view"
                  data-dpad="settings"
                  value={appState.defaultView}
                  onChange={(e) => {
                    const val = e.target.value as ViewName;
                    onUpdateState((prev) => ({ ...prev, defaultView: val }));
                    onShowToast('Standaard opstartscherm opgeslagen.');
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white"
                >
                  <option value="games">Wedstrijden &amp; Recaps</option>
                  <option value="standings">Standen &amp; Power Ranking</option>
                  <option value="podcasts">Podcasts (X &amp; O&apos;s)</option>
                  <option value="watchlist">Watch Later Wachtrij</option>
                </select>
              </div>
              <div>
                <label htmlFor="setting-refresh-interval" className="block text-xs font-medium text-zinc-400 mb-1.5">
                  RSS Verversingsfrequentie
                </label>
                <select
                  id="setting-refresh-interval"
                  data-dpad="settings"
                  value={String(appState.refreshIntervalMin)}
                  onChange={(e) => {
                    const mins = Number(e.target.value) || 30;
                    onUpdateState((prev) => ({ ...prev, refreshIntervalMin: mins }));
                    onShowToast(`Verversingsfrequentie ingesteld op ${mins} minuten.`);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white"
                >
                  <option value="15">Elke 15 minuten</option>
                  <option value="30">Elke 30 minuten</option>
                  <option value="60">Elk uur (60 minuten)</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 pt-3 border-t border-white/10 cursor-pointer select-none min-h-[44px]">
              <div className="min-w-0">
                <span className="block text-sm font-medium text-white">Toon officiële NBA-teamlogo&apos;s</span>
                <span className="block text-xs text-zinc-400 mt-0.5">
                  Schakel tussen officiële teamlogo&apos;s of compacte 3-letterbadges in teamkleur.
                </span>
              </div>
              <input
                type="checkbox"
                checked={appState.showTeamLogos}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onUpdateState((prev) => ({ ...prev, showTeamLogos: checked }));
                  onShowToast(checked ? "Officiële NBA-teamlogo's ingeschakeld." : 'Compacte 3-letterbadges ingeschakeld.');
                }}
                className="w-5 h-5 rounded accent-blue-500 shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 pt-3 border-t border-white/10 cursor-pointer select-none min-h-[44px]">
              <div className="min-w-0">
                <span className="block text-sm font-medium text-white">Preview alle kenmerk-badges</span>
                <span className="block text-xs text-zinc-400 mt-0.5">
                  Toon alle categorie-badges en SVG-icoontjes om het uiterlijk te testen zonder op zeldzame stats te wachten.
                </span>
              </div>
              <input
                type="checkbox"
                data-dpad="settings"
                checked={appState.previewAllBadges}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onUpdateState((prev) => ({ ...prev, previewAllBadges: checked }));
                  onShowToast(
                    checked
                      ? 'Badge-preview ingeschakeld op het overzicht en hieronder.'
                      : 'Badge-preview uitgeschakeld.'
                  );
                }}
                className="w-5 h-5 rounded accent-blue-500 shrink-0 cursor-pointer"
              />
            </label>

            {appState.previewAllBadges && (
              <div className="pt-2">
                <FeatureBadgePreviewPanel
                  onClose={() => onUpdateState((prev) => ({ ...prev, previewAllBadges: false }))}
                />
              </div>
            )}
          </section>

          {/* Favoriete Teams & Spelers */}
          <section className="rounded-xl bg-[#11151D] border border-white/10 p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">Favoriete Teams &amp; Spelers (Follow)</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Wedstrijden met jouw favoriete teams worden automatisch bovenaan vastgepind.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedFavTeam}
                  onChange={(e) => setSelectedFavTeam(e.target.value)}
                  data-dpad="settings"
                  aria-label="Favoriet NBA-team kiezen"
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white"
                >
                  {NBA_TEAMS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-dpad="settings"
                  onClick={handleAddFavTeam}
                  className="btn-team-accent min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer shrink-0"
                >
                  Volg Team
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {appState.favoriteTeams.length === 0 ? (
                  <span className="text-xs text-zinc-500">Nog geen favoriete teams vastgepind.</span>
                ) : (
                  appState.favoriteTeams.map((teamId) => {
                    const t = getTeamById(teamId);
                    return (
                      <span
                        key={teamId}
                        className="inline-flex items-center gap-2 pl-2.5 pr-1 min-h-[44px] rounded-lg text-xs font-semibold bg-[#1E2533] border border-white/15 text-white"
                      >
                        <TeamCrest teamId={teamId} size="xs" forceDarkSurface showLogos={appState.showTeamLogos} />
                        <span>{t ? `${t.id} · ${t.name}` : teamId}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateState((prev) => ({
                              ...prev,
                              favoriteTeams: prev.favoriteTeams.filter((id) => id !== teamId),
                            }))
                          }
                          aria-label={`Verwijder ${teamId}`}
                          className="min-h-[44px] min-w-[36px] text-zinc-400 hover:text-red-400 cursor-pointer flex items-center justify-center"
                        >
                          ✕
                        </button>
                      </span>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <form onSubmit={handleAddPlayer} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={playerInput}
                  onChange={(e) => setPlayerInput(e.target.value)}
                  placeholder="Naam speler (bijv. Nikola Jokić of LeBron James)"
                  data-dpad="settings"
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white placeholder-zinc-500"
                />
                <button
                  type="submit"
                  data-dpad="settings"
                  className="btn-team-accent min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer shrink-0"
                >
                  Volg Speler
                </button>
              </form>
              <div className="flex flex-wrap gap-2 pt-1">
                {appState.favoritePlayers.length === 0 ? (
                  <span className="text-xs text-zinc-500">Nog geen favoriete spelers toegevoegd.</span>
                ) : (
                  appState.favoritePlayers.map((pName) => (
                    <span
                      key={pName}
                      className="inline-flex items-center gap-2 pl-3 pr-1 min-h-[44px] rounded-lg text-xs font-semibold bg-[#1E2533] border border-white/15 text-white"
                    >
                      <span>★ {pName}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            favoritePlayers: prev.favoritePlayers.filter((p) => p !== pName),
                          }))
                        }
                        aria-label={`Verwijder ${pName}`}
                        className="min-h-[44px] min-w-[36px] text-zinc-400 hover:text-red-400 cursor-pointer flex items-center justify-center"
                      >
                        ✕
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Extra YouTube-kanalen */}
          <section className="rounded-xl bg-[#11151D] border border-white/10 p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">Extra YouTube-kanalen (Wedstrijd Recaps)</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Voeg een YouTube Channel ID (bijv. <code className="font-mono text-zinc-300">UCWJ2lWNubArHWmf3FIHbfcQ</code>) of kanaal-URL toe.
              </p>
            </div>
            <form onSubmit={handleAddYoutubeChannel} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={ytName}
                onChange={(e) => setYtName(e.target.value)}
                placeholder="Naam (bijv. Chaz NBA)"
                data-dpad="settings"
                className="sm:col-span-4 min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white placeholder-zinc-500"
              />
              <input
                type="text"
                required
                value={ytChannelInput}
                onChange={(e) => setYtChannelInput(e.target.value)}
                placeholder="Channel ID of URL (UC...)"
                data-dpad="settings"
                className="sm:col-span-6 min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white placeholder-zinc-500"
              />
              <button
                type="submit"
                data-dpad="settings"
                className="sm:col-span-2 btn-team-accent min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Toevoegen
              </button>
            </form>
            <ul className="space-y-2 text-sm">
              {appState.customYoutubeChannels.length === 0 ? (
                <li className="text-xs text-zinc-500">Nog geen extra YouTube-kanalen toegevoegd.</li>
              ) : (
                appState.customYoutubeChannels.map((ch) => (
                  <li
                    key={ch.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[#1E2533] border border-white/10"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{ch.name}</p>
                      <p className="text-xs font-mono text-zinc-400 truncate">{ch.channelId}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateState((prev) => ({
                          ...prev,
                          customYoutubeChannels: prev.customYoutubeChannels.filter((c) => c.id !== ch.id),
                        }));
                        onShowToast('YouTube-kanaal verwijderd.');
                        onRefreshGames();
                      }}
                      className="min-h-[44px] px-3.5 py-2 rounded-md text-xs font-medium bg-white/10 hover:bg-red-500/20 hover:text-red-300 text-zinc-200 cursor-pointer shrink-0"
                    >
                      Verwijder
                    </button>
                  </li>
                ))
              )}
            </ul>
          </section>

          {/* Podcast RSS Feeds */}
          <section className="rounded-xl bg-[#11151D] border border-white/10 p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">Podcast RSS-feeds (Audio + YouTube + Trefwoord-filter)</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Gebruik een trefwoord-filter (bijv. <code className="font-mono text-zinc-300">X &amp; O</code>) om uitsluitend jouw NBA-afleveringen te tonen.
              </p>
            </div>
            <form onSubmit={handleAddPodcastFeed} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={podName}
                onChange={(e) => setPodName(e.target.value)}
                placeholder="Podcast naam (bijv. The Lowe Post)"
                data-dpad="settings"
                className="min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white placeholder-zinc-500"
              />
              <input
                type="text"
                value={podFilter}
                onChange={(e) => setPodFilter(e.target.value)}
                placeholder="Filter op trefwoord in titel (optioneel)"
                data-dpad="settings"
                className="min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white placeholder-zinc-500"
              />
              <input
                type="url"
                value={podAudioUrl}
                onChange={(e) => setPodAudioUrl(e.target.value)}
                placeholder="Audio / Spotify RSS URL (https://...)"
                data-dpad="settings"
                className="min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white placeholder-zinc-500"
              />
              <input
                type="text"
                value={podYtUrl}
                onChange={(e) => setPodYtUrl(e.target.value)}
                placeholder="YouTube RSS / Kanaal-ID / Playlist (optioneel)"
                data-dpad="settings"
                className="min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[#1E2533] border border-white/10 text-white placeholder-zinc-500"
              />
              <button
                type="submit"
                data-dpad="settings"
                className="sm:col-span-2 btn-team-accent min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Podcast Toevoegen
              </button>
            </form>

            <ul className="space-y-2.5 text-sm">
              {appState.podcastFeeds.map((pod) => {
                const editVal = filterEdits[pod.id] !== undefined ? filterEdits[pod.id] : pod.titleFilter || '';
                return (
                  <li key={pod.id} className="p-3 rounded-lg bg-[#1E2533] border border-white/10 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{pod.name}</p>
                        <p className="text-xs font-mono text-zinc-400 truncate">Audio: {pod.audioRssUrl || 'Geen'}</p>
                        <p className="text-xs font-mono text-zinc-400 truncate">YouTube: {pod.youtubeRssUrl || 'Geen'}</p>
                      </div>
                      {!pod.isDefault ? (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateState((prev) => ({
                              ...prev,
                              podcastFeeds: prev.podcastFeeds.filter((p) => p.id !== pod.id),
                            }));
                            onShowToast('Podcast-feed verwijderd.');
                            onRefreshPodcasts();
                          }}
                          className="min-h-[44px] px-3.5 py-2 rounded-md text-xs font-medium bg-white/10 hover:bg-red-500/20 hover:text-red-300 text-zinc-200 cursor-pointer shrink-0"
                        >
                          Verwijder
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-zinc-400 px-2 py-1 rounded bg-white/5 shrink-0">
                          Standaard
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label className="text-xs text-zinc-400 shrink-0" htmlFor={`filter-edit-${pod.id}`}>
                        Titel-filter:
                      </label>
                      <input
                        id={`filter-edit-${pod.id}`}
                        type="text"
                        value={editVal}
                        onChange={(e) => setFilterEdits((prev) => ({ ...prev, [pod.id]: e.target.value }))}
                        placeholder="Geen filter (alles tonen)"
                        className="flex-1 min-w-[140px] min-h-[44px] px-3 py-2 rounded text-xs bg-[#11151D] border border-white/10 text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateState((prev) => ({
                            ...prev,
                            podcastFeeds: prev.podcastFeeds.map((p) =>
                              p.id === pod.id ? { ...p, titleFilter: editVal.trim() } : p
                            ),
                          }));
                          onShowToast(`Titel-filter voor "${pod.name}" bijgewerkt.`);
                          onRefreshPodcasts();
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded text-xs font-medium bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      >
                        Filter Toepassen
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Backup & Herstel */}
          <section className="rounded-xl bg-[#11151D] border border-white/10 p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">Backup &amp; Herstel (JSON)</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Exporteer al je voorkeuren, team-branding, spoiler-status, bekeken wedstrijden, Nightly Recaps, podcast-feeds en Watch Later wachtrij naar een <code className="font-mono text-zinc-300">.json</code> bestand.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-dpad="settings"
                onClick={onExportBackup}
                className="btn-team-accent min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Exporteer Backup (.json)</span>
              </button>
              <button
                type="button"
                data-dpad="settings"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium bg-[#1E2533] hover:bg-white/10 border border-white/10 text-white flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Herstel Backup (.json)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportBackup(file);
                  e.target.value = '';
                }}
              />
            </div>
          </section>

          {/* PWA Installatie Sectie */}
          <section className="rounded-xl bg-[#11151D] border border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">App Installeren (PWA &amp; Offline)</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Service Worker: {swStatusText} · Modus: {isInstalled ? 'Geïnstalleerd (Standalone)' : 'Browser'}
                </p>
              </div>
              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  data-dpad="settings"
                  onClick={onInstallPwa}
                  className="btn-team-accent min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Installeer op Apparaat
                </button>
              )}
            </div>
            {isIOS && !isInstalled && (
              <p className="text-xs text-zinc-300 bg-[#1E2533] border border-white/10 rounded-lg p-3">
                Op iPhone/iPad (Safari): tik onderaan op <strong>Deel</strong> en kies <strong>Zet op beginscherm</strong> voor een fullscreen app zonder adresbalk.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
