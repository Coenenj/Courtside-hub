import React from 'react';
import { ChevronDown, Download, Eye, EyeOff, Menu, Moon, Settings, Sun, X } from 'lucide-react';
import { NBA_TEAMS } from '../data/nbaTeams';
import type { ThemeMode, ViewName } from '../types';

interface HeaderProps {
  activeView: ViewName;
  onSwitchView: (view: ViewName) => void;
  favoriteTeam: string;
  onTeamChange: (teamId: string) => void;
  globalSpoilersHidden: boolean;
  onToggleGlobalSpoilers: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  gamesCount: number;
  podcastsCount: number;
  watchlistCount: number;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onCloseMobileMenu: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallPwa: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSwitchView,
  favoriteTeam,
  onTeamChange,
  globalSpoilersHidden,
  onToggleGlobalSpoilers,
  theme,
  onToggleTheme,
  onOpenSettings,
  gamesCount,
  podcastsCount,
  watchlistCount,
  mobileMenuOpen,
  onToggleMobileMenu,
  onCloseMobileMenu,
  isInstallable,
  isInstalled,
  onInstallPwa,
}) => {
  const renderTeamOptions = () => (
    <>
      <option value="">Alle Teams (Neutraal)</option>
      {(['Eastern Conference', 'Western Conference'] as const).map((conf) => (
        <optgroup key={conf} label={conf}>
          {NBA_TEAMS.filter((t) => t.conf === conf).map((team) => (
            <option key={team.id} value={team.id}>
              {team.id} — {team.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );

  return (
    <>
      <header className="sticky top-0 z-40 header-glass border-b border-[var(--border-subtle)]">
        <div className="tv-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 w-full py-2.5 sm:py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-200"
                style={{ backgroundColor: 'var(--team-accent-soft)', color: 'var(--team-accent)' }}
                aria-hidden="true"
              >
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9.5" />
                  <path d="M12 2.5v19" />
                  <path d="M2.5 12h19" />
                  <path d="M5.5 5.5c3.2 3.2 3.2 9.8 0 13" />
                  <path d="M18.5 5.5c-3.2 3.2-3.2 9.8 0 13" />
                </svg>
              </div>
              <span
                className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                CourtSide Hub
              </span>
              {activeView !== 'games' && (
                <span
                  className="md:hidden text-xs font-semibold truncate max-w-[110px] shrink-0"
                  style={{ color: 'var(--team-accent)' }}
                >
                  ·{' '}
                  {activeView === 'standings'
                    ? 'Standen'
                    : activeView === 'podcasts'
                      ? 'Podcasts'
                      : 'Watch Later'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  data-dpad="header"
                  onClick={onInstallPwa}
                  className="hidden md:flex btn-team-accent h-11 min-h-[44px] px-3 rounded-lg text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Installeer</span>
                </button>
              )}

              <button
                type="button"
                data-dpad="header"
                onClick={onToggleGlobalSpoilers}
                aria-pressed={globalSpoilersHidden}
                aria-label={
                  globalSpoilersHidden
                    ? 'Scores verborgen — klik om alle scores te tonen'
                    : 'Alle scores zichtbaar — klik om scores te verbergen'
                }
                title={globalSpoilersHidden ? 'Scores Verborgen' : 'Alle Scores Zichtbaar'}
                className={`w-11 h-11 min-w-[44px] min-h-[44px] p-0 rounded-lg border border-[var(--border-subtle)] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  globalSpoilersHidden
                    ? 'bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5'
                    : 'btn-team-accent'
                }`}
              >
                {globalSpoilersHidden ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>

              <button
                type="button"
                data-dpad="header"
                onClick={onOpenSettings}
                aria-label="Instellingen, kanalen en backup beheren"
                title="Instellingen & Backup"
                className="hidden md:flex w-11 h-11 min-w-[44px] min-h-[44px] p-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Settings className="w-5 h-5" />
              </button>

              <button
                type="button"
                data-dpad="header"
                onClick={onToggleTheme}
                aria-label="Wissel tussen donkere en lichte modus"
                title="Thema wisselen"
                className="hidden md:flex w-11 h-11 min-w-[44px] min-h-[44px] p-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              <button
                type="button"
                data-dpad="header"
                onClick={onToggleMobileMenu}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={mobileMenuOpen ? 'Sluit navigatiemenu' : 'Open navigatiemenu'}
                title="Menu"
                className="md:hidden w-11 h-11 min-w-[44px] min-h-[44px] p-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="hidden md:flex md:items-center md:justify-between md:gap-3 pb-3">
            <nav className="grid grid-cols-4 gap-2 w-auto min-w-[470px] lg:min-w-[540px]" aria-label="Hoofdnavigatie">
              {(
                [
                  { id: 'games' as const, label: 'Wedstrijden' },
                  { id: 'standings' as const, label: 'Standen' },
                  { id: 'podcasts' as const, label: `Podcasts (${podcastsCount})` },
                  { id: 'watchlist' as const, label: `Watch Later (${watchlistCount})` },
                ]
              ).map((tab) => {
                const active = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-view={tab.id}
                    data-dpad="nav"
                    onClick={() => onSwitchView(tab.id)}
                    className={`view-tab min-h-[44px] w-full min-w-0 px-2.5 py-2 rounded-lg text-xs lg:text-sm font-medium border flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors ${
                      active ? 'tab-active' : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <div className="relative w-[220px] lg:w-[260px] shrink-0">
              <label htmlFor="team-selector" className="sr-only">
                Kies favoriet NBA-team
              </label>
              <select
                id="team-selector"
                data-dpad="header"
                value={favoriteTeam}
                onChange={(e) => onTeamChange(e.target.value)}
                className="appearance-none w-full min-h-[44px] pl-3.5 pr-9 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                {renderTeamOptions()}
              </select>
              <span
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center"
                style={{ color: 'var(--text-secondary)' }}
                aria-hidden="true"
              >
                <ChevronDown className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xl"
            role="dialog"
            aria-label="Mobiel navigatiemenu"
          >
            <div className="tv-container max-w-7xl mx-auto px-4 py-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Navigatie
                </span>
                <button
                  type="button"
                  onClick={onCloseMobileMenu}
                  aria-label="Sluit navigatiemenu"
                  className="w-11 h-11 min-w-[44px] min-h-[44px] p-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex flex-col gap-2" aria-label="Mobiele hoofdnavigatie">
                {(
                  [
                    { id: 'games' as const, label: 'Wedstrijden', badge: String(gamesCount) },
                    { id: 'standings' as const, label: 'Standen & Power Ranking', badge: 'East & West' },
                    { id: 'podcasts' as const, label: 'Podcasts', badge: String(podcastsCount) },
                    { id: 'watchlist' as const, label: 'Watch Later', badge: String(watchlistCount) },
                  ]
                ).map((item) => {
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSwitchView(item.id)}
                      className={`min-h-[48px] w-full px-3.5 py-2.5 rounded-xl text-sm font-medium border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'tab-active'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="text-xs font-mono font-semibold tabular-nums">{item.badge}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="space-y-1.5">
                <label htmlFor="mobile-team-selector" className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Filter op team
                </label>
                <div className="relative w-full">
                  <select
                    id="mobile-team-selector"
                    value={favoriteTeam}
                    onChange={(e) => onTeamChange(e.target.value)}
                    className="appearance-none w-full min-h-[44px] pl-3.5 pr-9 py-2 rounded-xl text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
                  >
                    {renderTeamOptions()}
                  </select>
                  <span
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-hidden="true"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="min-h-[48px] w-full px-3 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center gap-2 cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>{theme === 'dark' ? 'Lichte modus' : 'Donkere modus'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobileMenu();
                    onOpenSettings();
                  }}
                  className="min-h-[48px] w-full px-3 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center gap-2 cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Settings className="w-4 h-4" />
                  <span>Instellingen</span>
                </button>
              </div>

              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="btn-team-accent min-h-[48px] w-full px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>App Installeren</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="team-brand-line" aria-hidden="true" />
      </header>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/55 md:hidden"
          onClick={onCloseMobileMenu}
          aria-hidden="true"
        />
      )}
    </>
  );
};
