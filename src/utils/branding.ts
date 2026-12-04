import { NBA_TEAMS, NBA_TEAM_BRANDING } from '../data/nbaTeams';
import type { NbaTeam, TeamSideInfo, ThemeMode } from '../types';

export function normalizeHexColor(rawHex: unknown): string {
  if (typeof rawHex !== 'string') return '';
  const cleaned = rawHex.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{3}$/.test(cleaned)) {
    return '#' + cleaned.split('').map((c) => c + c).join('').toUpperCase();
  }
  return /^[0-9A-Fa-f]{6}$/.test(cleaned) ? `#${cleaned.toUpperCase()}` : '';
}

export function parseHexRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) || '#3B82F6';
  const clean = normalized.slice(1);
  return [
    parseInt(clean.substring(0, 2), 16),
    parseInt(clean.substring(2, 4), 16),
    parseInt(clean.substring(4, 6), 16),
  ];
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function blendHex(hexA: string, hexB: string, ratio = 0.5): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const t = Math.max(0, Math.min(1, ratio));
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function getHexLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastTextColor(hex: string): string {
  const [r, g, b] = parseHexRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#111827' : '#FFFFFF';
}

export function getTeamById(teamId: string): NbaTeam | null {
  if (NBA_TEAM_BRANDING[teamId]) {
    return { ...NBA_TEAM_BRANDING[teamId], accent: NBA_TEAM_BRANDING[teamId].primary };
  }
  return NBA_TEAMS.find((t) => t.id === teamId) || null;
}

export function getTeamBranding(teamId: string, teamMeta?: Partial<TeamSideInfo> | null) {
  const base = NBA_TEAM_BRANDING[teamId] || null;
  const primary = normalizeHexColor(base?.primary || teamMeta?.primary) || '#3B82F6';
  const secondary = normalizeHexColor(base?.secondary || teamMeta?.secondary) || '#94A3B8';
  const logoUrl =
    teamMeta && typeof teamMeta.logoUrl === 'string' && teamMeta.logoUrl.startsWith('http')
      ? teamMeta.logoUrl
      : base?.logoUrl || '';
  return {
    id: teamId || 'NBA',
    name: teamMeta?.name || base?.name || teamId || 'NBA Team',
    conf: base?.conf || '',
    primary,
    secondary,
    logoUrl,
  };
}

export function getReadableTeamAccent(primaryHex: string, secondaryHex: string, isDark: boolean): string {
  const pLum = getHexLuminance(primaryHex);
  const sLum = getHexLuminance(secondaryHex);
  if (isDark) {
    if (pLum >= 0.12) return primaryHex;
    if (sLum >= 0.12) return secondaryHex;
    return blendHex(primaryHex, '#FFFFFF', 0.42);
  }
  if (pLum <= 0.72) return primaryHex;
  if (sLum <= 0.72) return secondaryHex;
  return '#1D4ED8';
}

export function applyDocumentThemeAndBranding(theme: ThemeMode, favoriteTeamId: string): void {
  const root = document.documentElement;
  const isDark = theme === 'dark';

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? '#0B0E14' : '#F1F4F8');
  }

  const team = getTeamById(favoriteTeamId);
  if (!team) {
    root.style.setProperty('--team-accent', '#3B82F6');
    root.style.setProperty('--team-accent-secondary', '#1D4ED8');
    root.style.setProperty('--team-accent-glow', 'rgba(59, 130, 246, 0.45)');
    root.style.setProperty('--team-accent-soft', 'rgba(59, 130, 246, 0.14)');
    root.style.setProperty('--team-accent-contrast', '#FFFFFF');
    return;
  }

  const brand = getTeamBranding(team.id);
  const readableAccent = getReadableTeamAccent(brand.primary, brand.secondary, isDark);
  const secondaryAccent = getReadableTeamAccent(brand.secondary, brand.primary, isDark);

  root.style.setProperty('--team-accent', readableAccent);
  root.style.setProperty('--team-accent-secondary', secondaryAccent);
  root.style.setProperty('--team-accent-glow', hexToRgba(readableAccent, 0.44));
  root.style.setProperty('--team-accent-soft', hexToRgba(readableAccent, 0.16));
  root.style.setProperty('--team-accent-contrast', getContrastTextColor(readableAccent));
}
