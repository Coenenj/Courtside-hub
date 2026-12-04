import { DEFAULT_YOUTUBE_CHANNELS, NBA_TEAMS, NBA_TEAM_BRANDING } from '../data/nbaTeams';
import { FALLBACK_NBA_GAMES, buildFallbackStandingsData } from '../data/fallbackData';
import type {
  AppState,
  BoxscorePlayer,
  BoxscoreQuarters,
  FeatureBadgeIconKey,
  GameItem,
  MustWatchBadge,
  NbaTeam,
  NightlyRecapItem,
  PodcastEpisode,
  PodcastFeedConfig,
  RecapVideoOption,
  ScoreboardLeader,
  StandingTeamRow,
  StandingsData,
} from '../types';
import { getTeamById } from './branding';
import { getCachedData, getCachedEntriesByPrefix, setCachedData } from './storage';

export const APP_TIMEZONE = 'Europe/Brussels';

export function getBrusselsIsoDateFromDate(dateObj: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dateObj);
    const map: Record<string, string> = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return dateObj.toISOString().slice(0, 10);
  }
}

export function getDefaultBrusselsDateStr(): string {
  return getBrusselsIsoDateFromDate(new Date());
}

export function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = (dateStr || getDefaultBrusselsDateStr()).split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  return utc.toISOString().slice(0, 10);
}

export function formatDutchSlateDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString('nl-BE', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateStripLabel(dateStr: string, todayStr: string): { topLabel: string; shortDate: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const shortDate = dt.toLocaleDateString('nl-BE', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });

  let topLabel = dt.toLocaleDateString('nl-BE', { timeZone: 'UTC', weekday: 'short' }).replace('.', '');
  if (dateStr === todayStr) topLabel = 'Vandaag';
  else if (dateStr === shiftIsoDate(todayStr, -1)) topLabel = 'Gisteren';
  else if (dateStr === shiftIsoDate(todayStr, 1)) topLabel = 'Morgen';

  return { topLabel, shortDate };
}

export function formatTimeSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function normalizeFilterToken(str: string): string {
  return (str || '')
    .toLowerCase()
    .replace(/['’`\s\-_.,!?]+/g, '')
    .replace(/&/g, '&');
}

export function matchesTitleKeyword(title: string, filterExpression: string): boolean {
  if (!filterExpression || !filterExpression.trim()) return true;
  const titleLower = (title || '').toLowerCase();
  const titleCompact = normalizeFilterToken(title);

  const keywords = filterExpression
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  if (keywords.length === 0) return true;

  return keywords.some((kw) => {
    const kwLower = kw.toLowerCase();
    const kwCompact = normalizeFilterToken(kw);
    return titleLower.includes(kwLower) || (kwCompact.length > 0 && titleCompact.includes(kwCompact));
  });
}

export function normalizeYoutubeRssUrl(inputVal: string): string {
  const val = (inputVal || '').trim();
  if (!val) return '';
  if (val.includes('youtube.com/feeds/videos.xml')) return val;

  const plMatch = val.match(/[?&]list=([A-Za-z0-9_-]+)/) || val.match(/^(PL[A-Za-z0-9_-]{10,})$/);
  if (plMatch) {
    return `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(plMatch[1])}`;
  }

  const ucMatch = val.match(/(UC[A-Za-z0-9_-]{20,})/);
  if (ucMatch) {
    return `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(ucMatch[1])}`;
  }

  return val;
}

export function extractChannelIdFromInput(inputVal: string): string {
  const trimmed = (inputVal || '').trim();
  const match = trimmed.match(/UC[A-Za-z0-9_-]{20,}/);
  return match ? match[0] : trimmed;
}

export function extractYouTubeId(rawInput: string | null | undefined): string | null {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const atomMatch = trimmed.match(/yt:video:([A-Za-z0-9_-]{11})/);
  if (atomMatch) return atomMatch[1];

  const urlPatterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube(?:-nocookie)?\.com\/(?:embed|shorts|live|v|vi)\/([A-Za-z0-9_-]{11})/,
  ];
  for (const rx of urlPatterns) {
    const m = trimmed.match(rx);
    if (m && m[1]) return m[1];
  }
  return null;
}

export function detectYouTubeInputInfo(rawInput: string): { videoId: string | null; kind: string } {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return { videoId: null, kind: '' };
  const videoId = extractYouTubeId(trimmed);
  if (!videoId) return { videoId: null, kind: 'Geen geldige YouTube-URL of 11-tekens ID herkend' };

  let kind = 'YouTube URL';
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) kind = 'Los Video-ID';
  else if (/\/shorts\//i.test(trimmed)) kind = 'YouTube Shorts';
  else if (/\/live\//i.test(trimmed)) kind = 'YouTube Live';
  else if (/\/embed\//i.test(trimmed)) kind = 'YouTube Embed';
  else if (/youtu\.be\//i.test(trimmed)) kind = 'youtu.be link';
  else if (/[?&]v=/i.test(trimmed)) kind = 'YouTube watch-link';

  return { videoId, kind };
}

export function normalizePlayerName(name: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function isPlayerFollowed(playerName: string, favoritePlayers: string[]): boolean {
  if (!favoritePlayers || favoritePlayers.length === 0) return false;
  const normName = normalizePlayerName(playerName);
  if (!normName) return false;
  return favoritePlayers.some((fav) => {
    const normFav = normalizePlayerName(fav);
    return normFav.length >= 2 && normName.includes(normFav);
  });
}

export function getMatchedFavoritePlayers(game: GameItem, favoritePlayers: string[]): string[] {
  if (!favoritePlayers || favoritePlayers.length === 0) return [];
  const roster = [...(game.boxscore?.awayPlayers || []), ...(game.boxscore?.homePlayers || [])];
  const matched: string[] = [];
  roster.forEach((player) => {
    if (isPlayerFollowed(player.name, favoritePlayers) && !matched.includes(player.name)) {
      matched.push(player.name);
    }
  });
  if (game.scoreboardLeaders) {
    [...(game.scoreboardLeaders.away || []), ...(game.scoreboardLeaders.home || [])].forEach((l) => {
      if (l.name && isPlayerFollowed(l.name, favoritePlayers) && !matched.includes(l.name)) {
        matched.push(l.name);
      }
    });
  }
  return matched;
}

export function isGameFinished(game: GameItem | null | undefined): boolean {
  if (!game) return false;
  if (game.statusState) return game.statusState === 'post';
  return /^final\b/i.test((game.status || '').trim());
}

const CLASSIC_RIVALRY_PAIRS = new Set([
  'BOS-LAL',
  'LAL-LAC',
  'BKN-NYK',
  'BOS-NYK',
  'MIA-NYK',
  'GSW-LAL',
  'GSW-SAC',
  'DEN-LAL',
  'BOS-PHI',
  'DAL-SAS',
  'DAL-PHX',
  'BOS-MIL',
  'CHI-DET',
  'BOS-MIA',
  'DEN-OKC',
  'DEN-MIN',
]);

function isRivalryMatchup(awayId: string, homeId: string): boolean {
  if (!awayId || !homeId) return false;
  const pair = [awayId, homeId].sort().join('-');
  return CLASSIC_RIVALRY_PAIRS.has(pair);
}

function parseWinPctFromRecord(recordStr: string | undefined): number | null {
  if (!recordStr) return null;
  const m = recordStr.match(/^(\d+)-(\d+)/);
  if (!m) return null;
  const w = Number(m[1]);
  const l = Number(m[2]);
  if (!Number.isFinite(w) || !Number.isFinite(l) || w + l < 6) return null;
  return w / (w + l);
}

function parseMadeAttempted(raw: string | undefined): { made: number; att: number } | null {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.match(/(\d+)\s*[-/]\s*(\d+)/);
  if (!m) return null;
  const made = Number(m[1]);
  const att = Number(m[2]);
  if (!Number.isFinite(made) || !Number.isFinite(att)) return null;
  return { made, att };
}

function detectBackToBackFromCache(game: GameItem): boolean {
  if (!game.gameDateIso) return false;
  const prevDateIso = shiftIsoDate(game.gameDateIso, -1);
  const prevPrevDateIso = shiftIsoDate(game.gameDateIso, -2);
  const candidateKeys = [
    `scoreboard_${prevDateIso.replace(/-/g, '')}`,
    `scoreboard_${prevPrevDateIso.replace(/-/g, '')}`,
  ];
  for (const key of candidateKeys) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cached = getCachedData<any>(key);
    const events = Array.isArray(cached?.events) ? cached.events : [];
    for (const ev of events) {
      if (!ev?.date) continue;
      const evDate = new Date(ev.date);
      if (Number.isNaN(evDate.getTime())) continue;
      if (getBrusselsIsoDateFromDate(evDate) !== prevDateIso) continue;
      const comps = Array.isArray(ev?.competitions?.[0]?.competitors) ? ev.competitions[0].competitors : [];
      for (const c of comps) {
        const mapped = mapEspnTeam(c);
        if (mapped.id === game.away.id || mapped.id === game.home.id) {
          return true;
        }
      }
    }
  }
  return false;
}

function detectHomeAwayStreakFromCache(game: GameItem): 'home-streak' | 'away-streak' | null {
  const checkTeamSide = (teamId: string, expectedSide: 'home' | 'away'): boolean => {
    if (!teamId || !game.gameDateIso) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sched = getCachedData<any>(`team_schedule_${teamId}`);
    const events = Array.isArray(sched?.events) ? sched.events : [];
    if (events.length < 3) return false;

    const priorGames = events
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((ev: any) => {
        const dt = ev?.date ? new Date(ev.date) : null;
        if (!dt || Number.isNaN(dt.getTime())) return null;
        const iso = getBrusselsIsoDateFromDate(dt);
        if (iso > game.gameDateIso!) return null;
        const comps = Array.isArray(ev?.competitions?.[0]?.competitors) ? ev.competitions[0].competitors : [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const matchComp = comps.find((c: any) => mapEspnTeam(c).id === teamId);
        if (!matchComp) return null;
        return { iso, side: matchComp.homeAway as 'home' | 'away' };
      })
      .filter((x: { iso: string; side: 'home' | 'away' } | null): x is { iso: string; side: 'home' | 'away' } => x !== null)
      .sort((a: { iso: string }, b: { iso: string }) => b.iso.localeCompare(a.iso));

    if (priorGames.length < 3) return false;
    return priorGames.slice(0, 3).every((g: { side: 'home' | 'away' }) => g.side === expectedSide);
  };

  if (checkTeamSide(game.home?.id, 'home')) return 'home-streak';
  if (checkTeamSide(game.away?.id, 'away')) return 'away-streak';
  return null;
}

function detectQuarterComeback(quarters: BoxscoreQuarters | undefined, awayScore: number, homeScore: number): string | null {
  if (!quarters || !Array.isArray(quarters.away) || !Array.isArray(quarters.home)) return null;
  if (!Number.isFinite(awayScore) || !Number.isFinite(homeScore) || awayScore === homeScore) return null;
  const periodCount = Math.min(quarters.away.length, quarters.home.length) - 1; // exclude 'T'
  if (periodCount < 3) return null;

  let cumAway = 0;
  let cumHome = 0;
  let maxAwayLead = 0;
  let maxHomeLead = 0;

  for (let i = 0; i < Math.min(periodCount, 3); i++) {
    const a = Number(quarters.away[i]);
    const h = Number(quarters.home[i]);
    if (!Number.isFinite(a) || !Number.isFinite(h)) return null;
    cumAway += a;
    cumHome += h;
    maxAwayLead = Math.max(maxAwayLead, cumAway - cumHome);
    maxHomeLead = Math.max(maxHomeLead, cumHome - cumAway);
  }

  if (homeScore > awayScore && maxAwayLead >= 12) return 'home';
  if (awayScore > homeScore && maxHomeLead >= 12) return 'away';
  return null;
}

export function detectInstantClassics(title: string, extraText = ''): MustWatchBadge[] {
  const haystack = `${title || ''} ${extraText || ''}`;
  const badges: MustWatchBadge[] = [];
  if (/\b(2ot|3ot|4ot|double overtime|triple overtime)\b/i.test(haystack)) {
    badges.push({
      id: 'double-ot',
      label: 'Dubbele OT',
      category: 'tension',
      iconKey: 'double-ot',
      variant: 'overtime',
      spoilerSafe: true,
    });
  } else if (/\b(\d*ot|overtime|verlenging)\b/i.test(haystack)) {
    badges.push({
      id: 'overtime',
      label: 'Overtime (OT)',
      category: 'tension',
      iconKey: 'overtime',
      variant: 'overtime',
      spoilerSafe: true,
    });
  }
  if (/\b(buzzer[- ]?beater|game[- ]?winner|allerlaatste)\b/i.test(haystack)) {
    badges.push({
      id: 'clutch',
      label: 'Buzzer-beater',
      category: 'tension',
      iconKey: 'clutch',
      variant: 'buzzer',
      spoilerSafe: true,
    });
  }
  if (/\b(comeback|rally|20-point|18-point|terugkeer)\b/i.test(haystack)) {
    badges.push({
      id: 'comeback',
      label: 'Comeback / Ommekeer',
      category: 'tension',
      iconKey: 'comeback',
      variant: 'comeback',
      spoilerSafe: true,
    });
  }
  return badges;
}

export function analyzeMustWatchBadges(game: GameItem): MustWatchBadge[] {
  const badges: MustWatchBadge[] = [];
  const finished = isGameFinished(game);

  // 1. Spanning & verloop (ook pre-game voor Topaffiche & Back-to-back)
  const awayPct = parseWinPctFromRecord(game.away?.record);
  const homePct = parseWinPctFromRecord(game.home?.record);
  if (isRivalryMatchup(game.away?.id, game.home?.id)) {
    badges.push({
      id: 'topaffiche',
      label: 'Topaffiche / Rivaliteit',
      category: 'tension',
      iconKey: 'rivalry',
      variant: 'rivalry',
      spoilerSafe: true,
    });
  } else if (awayPct !== null && homePct !== null && awayPct >= 0.58 && homePct >= 0.58) {
    badges.push({
      id: 'topaffiche',
      label: 'Topaffiche',
      category: 'tension',
      iconKey: 'rivalry',
      variant: 'rivalry',
      spoilerSafe: true,
    });
  }

  if (detectBackToBackFromCache(game)) {
    badges.push({
      id: 'back-to-back',
      label: 'Back-to-back',
      category: 'tension',
      iconKey: 'back-to-back',
      variant: 'back-to-back',
      spoilerSafe: true,
    });
  } else {
    const streak = detectHomeAwayStreakFromCache(game);
    if (streak === 'home-streak') {
      badges.push({
        id: 'home-streak',
        label: 'Thuisreeks',
        revealedLabel: `Thuisreeks · ${game.home.id}`,
        category: 'tension',
        iconKey: 'back-to-back',
        variant: 'back-to-back',
        spoilerSafe: true,
      });
    } else if (streak === 'away-streak') {
      badges.push({
        id: 'away-streak',
        label: 'Uitreeks',
        revealedLabel: `Uitreeks · ${game.away.id}`,
        category: 'tension',
        iconKey: 'back-to-back',
        variant: 'back-to-back',
        spoilerSafe: true,
      });
    }
  }

  if (!finished) {
    return badges;
  }

  const awayScore = Number(game.away?.score);
  const homeScore = Number(game.home?.score);
  const hasScores = Number.isFinite(awayScore) && Number.isFinite(homeScore);

  if (hasScores) {
    const margin = Math.abs(awayScore - homeScore);
    if (margin <= 3) {
      badges.push({
        id: 'clutch',
        label: 'Clutche slotfase',
        category: 'tension',
        iconKey: 'clutch',
        variant: 'clutch',
        spoilerSafe: true,
      });
    } else if (margin <= 5) {
      badges.push({
        id: 'nipt-duel',
        label: 'Nipt duel',
        category: 'tension',
        iconKey: 'close-game',
        variant: 'thriller',
        spoilerSafe: true,
      });
    }
    if (awayScore + homeScore >= 240 || (awayScore >= 118 && homeScore >= 118)) {
      badges.push({
        id: 'high-pace',
        label: 'Puntenfestijn',
        category: 'tension',
        iconKey: 'high-pace',
        variant: 'high-pace',
        spoilerSafe: true,
      });
    }
  }

  const quarterLabels = (game.boxscore?.quarters?.labels || []).map((l) => String(l).toUpperCase());
  const otCount = quarterLabels.filter((lbl) => /\b\d*OT\b|OVERTIME/i.test(lbl)).length;
  const hasDoubleOtLabel = quarterLabels.some((lbl) => /\b[2-9]OT\b/i.test(lbl)) || otCount >= 2;
  const hasOtStatus = /\b(\d*ot|overtime|verlenging)\b/i.test(`${game.status || ''} ${game.rawTitle || ''}`);
  const hasDoubleOtStatus = /\b(2ot|3ot|4ot|double overtime|triple overtime)\b/i.test(
    `${game.status || ''} ${game.rawTitle || ''}`
  );

  if (hasDoubleOtLabel || hasDoubleOtStatus) {
    badges.push({
      id: 'double-ot',
      label: 'Dubbele OT',
      category: 'tension',
      iconKey: 'double-ot',
      variant: 'overtime',
      spoilerSafe: true,
    });
  } else if (otCount === 1 || hasOtStatus) {
    badges.push({
      id: 'overtime',
      label: 'Overtime (OT)',
      category: 'tension',
      iconKey: 'overtime',
      variant: 'overtime',
      spoilerSafe: true,
    });
  }

  if (hasScores) {
    const comebackSide = detectQuarterComeback(game.boxscore?.quarters, awayScore, homeScore);
    if (comebackSide) {
      const winnerName = comebackSide === 'home' ? game.home.id : game.away.id;
      badges.push({
        id: 'comeback',
        label: 'Comeback / Ommekeer',
        revealedLabel: `Ommekeer · ${winnerName}`,
        category: 'tension',
        iconKey: 'comeback',
        variant: 'comeback',
        spoilerSafe: true,
      });
    }
  }

  // 2. Aanval & scoren + 3. Verdediging & rebounds uit echte boxscores
  const awayPlayers = game.boxscore?.awayPlayers || [];
  const homePlayers = game.boxscore?.homePlayers || [];
  const allPlayers = [...awayPlayers, ...homePlayers];

  if (allPlayers.length > 0) {
    const topScorer = [...allPlayers].sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0))[0];
    const maxPts = Number(topScorer?.pts) || 0;
    const scorerName = topScorer?.shortName || topScorer?.name || '';
    if (maxPts >= 60) {
      badges.push({
        id: 'points-60',
        label: '60+ punten',
        revealedLabel: `60+ punten · ${scorerName} (${maxPts})`,
        category: 'offense',
        iconKey: 'points-60',
        variant: 'fifty',
        spoilerSafe: true,
      });
    } else if (maxPts >= 50) {
      badges.push({
        id: 'points-50',
        label: '50+ punten',
        revealedLabel: `50+ punten · ${scorerName} (${maxPts})`,
        category: 'offense',
        iconKey: 'points-50',
        variant: 'fifty',
        spoilerSafe: true,
      });
    } else if (maxPts >= 40) {
      badges.push({
        id: 'points-40',
        label: '40+ punten',
        revealedLabel: `40+ punten · ${scorerName} (${maxPts})`,
        category: 'offense',
        iconKey: 'points-40',
        variant: 'performance',
        spoilerSafe: true,
      });
    }

    // Driepunter-regen (8+ 3PM)
    let bestThreePlayer: { name: string; made: number } | null = null;
    allPlayers.forEach((p) => {
      const parsed = parseMadeAttempted(p.threePt);
      if (parsed && parsed.made >= 8 && (!bestThreePlayer || parsed.made > bestThreePlayer.made)) {
        bestThreePlayer = { name: p.shortName || p.name, made: parsed.made };
      }
    });
    if (bestThreePlayer) {
      const p = bestThreePlayer as { name: string; made: number };
      badges.push({
        id: 'threes-rain',
        label: 'Driepunter-regen (8+ 3PM)',
        revealedLabel: `Driepunter-regen · ${p.name} (${p.made} 3PM)`,
        category: 'offense',
        iconKey: 'threes',
        variant: 'threes',
        spoilerSafe: true,
      });
    }

    // 20-20 / Triple-double / Bijna triple-double
    const twentyTwentyPlayer = allPlayers.find((p) => {
      const bigThree = [Number(p.pts) || 0, Number(p.reb) || 0, Number(p.ast) || 0];
      return bigThree.filter((v) => v >= 20).length >= 2;
    });
    if (twentyTwentyPlayer) {
      const n = twentyTwentyPlayer.shortName || twentyTwentyPlayer.name;
      badges.push({
        id: 'twenty-twenty',
        label: '20-20 prestatie',
        revealedLabel: `20-20 · ${n}`,
        category: 'offense',
        iconKey: 'twenty-twenty',
        variant: 'performance',
        spoilerSafe: true,
      });
    }

    const tdPlayer = allPlayers.find((p) => {
      const cats = [p.pts, p.reb, p.ast, p.stl, p.blk].filter((v) => (Number(v) || 0) >= 10).length;
      return cats >= 3;
    });
    if (tdPlayer) {
      const n = tdPlayer.shortName || tdPlayer.name;
      badges.push({
        id: 'triple-double',
        label: 'Triple-double',
        revealedLabel: `Triple-double · ${n}`,
        category: 'offense',
        iconKey: 'triple-double',
        variant: 'performance',
        spoilerSafe: true,
      });
    } else {
      const nearTdPlayer = allPlayers.find((p) => {
        const core = [Number(p.pts) || 0, Number(p.reb) || 0, Number(p.ast) || 0];
        const tens = core.filter((v) => v >= 10).length;
        const eights = core.filter((v) => v >= 8 && v < 10).length;
        return tens === 2 && eights >= 1;
      });
      if (nearTdPlayer) {
        const n = nearTdPlayer.shortName || nearTdPlayer.name;
        badges.push({
          id: 'near-triple-double',
          label: 'Bijna triple-double',
          revealedLabel: `Bijna triple-double · ${n}`,
          category: 'offense',
          iconKey: 'near-triple-double',
          variant: 'performance',
          spoilerSafe: true,
        });
      }
    }

    // Assist-show (15+ AST)
    const topAst = [...allPlayers].sort((a, b) => (Number(b.ast) || 0) - (Number(a.ast) || 0))[0];
    if (topAst && (Number(topAst.ast) || 0) >= 15) {
      badges.push({
        id: 'assist-show',
        label: 'Assist-show (15+ AST)',
        revealedLabel: `Assist-show · ${topAst.shortName || topAst.name} (${topAst.ast} AST)`,
        category: 'offense',
        iconKey: 'assists',
        variant: 'assists',
        spoilerSafe: true,
      });
    }

    // Scoring-duel (min. 1 speler per team met 30+ PTS)
    const awayTop = [...awayPlayers].sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0))[0];
    const homeTop = [...homePlayers].sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0))[0];
    if (awayTop && homeTop && (Number(awayTop.pts) || 0) >= 30 && (Number(homeTop.pts) || 0) >= 30) {
      badges.push({
        id: 'scoring-duel',
        label: 'Scoring-duel',
        revealedLabel: `Scoring-duel · ${awayTop.shortName || awayTop.name} (${awayTop.pts}) vs ${homeTop.shortName || homeTop.name} (${homeTop.pts})`,
        category: 'offense',
        iconKey: 'scoring-duel',
        variant: 'scoring-duel',
        spoilerSafe: true,
      });
    }

    // Efficiënte nacht (28+ PTS op >=70% FG met min. 12 FGA)
    const effPlayer = allPlayers.find((p) => {
      if ((Number(p.pts) || 0) < 28) return false;
      const fg = parseMadeAttempted(p.fg);
      return Boolean(fg && fg.att >= 12 && fg.made / fg.att >= 0.7);
    });
    if (effPlayer) {
      badges.push({
        id: 'efficient-night',
        label: 'Efficiënte nacht',
        revealedLabel: `Efficiënte nacht · ${effPlayer.shortName || effPlayer.name} (${effPlayer.fg} FG)`,
        category: 'offense',
        iconKey: 'efficient',
        variant: 'efficient',
        spoilerSafe: true,
      });
    }

    // Block-party (5+ BLK)
    const topBlk = [...allPlayers].sort((a, b) => (Number(b.blk) || 0) - (Number(a.blk) || 0))[0];
    if (topBlk && (Number(topBlk.blk) || 0) >= 5) {
      badges.push({
        id: 'block-party',
        label: 'Block-party (5+ BLK)',
        revealedLabel: `Block-party · ${topBlk.shortName || topBlk.name} (${topBlk.blk} BLK)`,
        category: 'defense',
        iconKey: 'blocks',
        variant: 'defense',
        spoilerSafe: true,
      });
    }

    // Steal-festijn (5+ STL)
    const topStl = [...allPlayers].sort((a, b) => (Number(b.stl) || 0) - (Number(a.stl) || 0))[0];
    if (topStl && (Number(topStl.stl) || 0) >= 5) {
      badges.push({
        id: 'steal-feast',
        label: 'Steal-festijn (5+ STL)',
        revealedLabel: `Steal-festijn · ${topStl.shortName || topStl.name} (${topStl.stl} STL)`,
        category: 'defense',
        iconKey: 'steals',
        variant: 'defense',
        spoilerSafe: true,
      });
    }

    // Rebound-dominantie (18+ REB)
    const topReb = [...allPlayers].sort((a, b) => (Number(b.reb) || 0) - (Number(a.reb) || 0))[0];
    if (topReb && (Number(topReb.reb) || 0) >= 18) {
      badges.push({
        id: 'rebound-dominance',
        label: 'Rebound-dominantie (18+ REB)',
        revealedLabel: `Rebound-dominantie · ${topReb.shortName || topReb.name} (${topReb.reb} REB)`,
        category: 'defense',
        iconKey: 'rebounds',
        variant: 'defense',
        spoilerSafe: true,
      });
    }
  } else if (game.scoreboardLeaders) {
    // Fallback op basis van ESPN scoreboardLeaders zolang volledige boxscore nog laadt
    const awayLeaders = game.scoreboardLeaders.away || [];
    const homeLeaders = game.scoreboardLeaders.home || [];
    const allLeaders = [...awayLeaders, ...homeLeaders];

    const topPtsL = allLeaders
      .filter((l) => l.statKey === 'points')
      .sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0))[0];
    if (topPtsL) {
      const val = Number(topPtsL.value) || 0;
      const n = topPtsL.shortName || topPtsL.name;
      if (val >= 60) {
        badges.push({
          id: 'points-60',
          label: '60+ punten',
          revealedLabel: `60+ punten · ${n} (${val})`,
          category: 'offense',
          iconKey: 'points-60',
          variant: 'fifty',
          spoilerSafe: true,
        });
      } else if (val >= 50) {
        badges.push({
          id: 'points-50',
          label: '50+ punten',
          revealedLabel: `50+ punten · ${n} (${val})`,
          category: 'offense',
          iconKey: 'points-50',
          variant: 'fifty',
          spoilerSafe: true,
        });
      } else if (val >= 40) {
        badges.push({
          id: 'points-40',
          label: '40+ punten',
          revealedLabel: `40+ punten · ${n} (${val})`,
          category: 'offense',
          iconKey: 'points-40',
          variant: 'performance',
          spoilerSafe: true,
        });
      }
    }

    const awayPtsL = awayLeaders.find((l) => l.statKey === 'points');
    const homePtsL = homeLeaders.find((l) => l.statKey === 'points');
    if (awayPtsL && homePtsL && Number(awayPtsL.value) >= 30 && Number(homePtsL.value) >= 30) {
      badges.push({
        id: 'scoring-duel',
        label: 'Scoring-duel',
        revealedLabel: `Scoring-duel · ${awayPtsL.shortName} (${awayPtsL.value}) vs ${homePtsL.shortName} (${homePtsL.value})`,
        category: 'offense',
        iconKey: 'scoring-duel',
        variant: 'scoring-duel',
        spoilerSafe: true,
      });
    }

    const topAstL = allLeaders
      .filter((l) => l.statKey === 'assists')
      .sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0))[0];
    if (topAstL && Number(topAstL.value) >= 15) {
      badges.push({
        id: 'assist-show',
        label: 'Assist-show (15+ AST)',
        revealedLabel: `Assist-show · ${topAstL.shortName} (${topAstL.value} AST)`,
        category: 'offense',
        iconKey: 'assists',
        variant: 'assists',
        spoilerSafe: true,
      });
    }

    const topRebL = allLeaders
      .filter((l) => l.statKey === 'rebounds')
      .sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0))[0];
    if (topRebL && Number(topRebL.value) >= 18) {
      badges.push({
        id: 'rebound-dominance',
        label: 'Rebound-dominantie (18+ REB)',
        revealedLabel: `Rebound-dominantie · ${topRebL.shortName} (${topRebL.value} REB)`,
        category: 'defense',
        iconKey: 'rebounds',
        variant: 'defense',
        spoilerSafe: true,
      });
    }
  }

  return badges;
}

const BADGE_PRIORITY_ORDER: Record<string, number> = {
  'double-ot': 1,
  overtime: 2,
  'points-60': 3,
  'points-50': 4,
  clutch: 5,
  'triple-double': 6,
  comeback: 7,
  'nipt-duel': 8,
  'twenty-twenty': 9,
  'points-40': 10,
  'threes-rain': 11,
  'scoring-duel': 12,
  'high-pace': 13,
  'block-party': 14,
  'steal-feast': 15,
  'assist-show': 16,
  'rebound-dominance': 17,
  'near-triple-double': 18,
  'efficient-night': 19,
  topaffiche: 20,
  'back-to-back': 21,
  'home-streak': 22,
  'away-streak': 23,
};

export const MAX_BADGES_PER_CARD = 3;

export function enrichGameWithBadges(game: GameItem): GameItem {
  const analyzed = analyzeMustWatchBadges(game);
  const titleExtras = isGameFinished(game) ? detectInstantClassics(game.rawTitle || '', game.teaser || '') : [];

  const combined: MustWatchBadge[] = [];
  const seenIds = new Set<string>();
  const allCandidates = [...analyzed, ...titleExtras];
  const hasDoubleOt = allCandidates.some((b) => b.id === 'double-ot');
  const hasClutch = allCandidates.some((b) => b.id === 'clutch');

  allCandidates.forEach((b) => {
    if (hasDoubleOt && b.id === 'overtime') return;
    if (hasClutch && b.id === 'nipt-duel') return;
    if (!seenIds.has(b.id)) {
      seenIds.add(b.id);
      combined.push(b);
    }
  });

  combined.sort((a, b) => (BADGE_PRIORITY_ORDER[a.id] ?? 99) - (BADGE_PRIORITY_ORDER[b.id] ?? 99));
  const capped = combined.slice(0, MAX_BADGES_PER_CARD);

  return { ...game, mustWatchBadges: capped, instantClassics: capped };
}

export function getVisibleGameBadges(game: GameItem, scoreVisible: boolean): MustWatchBadge[] {
  const rawList = game?.mustWatchBadges || game?.instantClassics || [];
  return rawList
    .filter((b) => scoreVisible || b.spoilerSafe !== false)
    .slice(0, MAX_BADGES_PER_CARD)
    .map((b) => ({
      ...b,
      label: scoreVisible && b.revealedLabel ? b.revealedLabel : b.label,
    }));
}

export interface NightSummaryStats {
  totalGames: number;
  finishedCount: number;
  liveCount: number;
  preCount: number;
  overtimeCount: number;
  closeClutchCount: number;
  fiftyPlusCount: number;
  fortyPlusCount: number;
  tripleDoubleCount: number;
  topMatchupCount: number;
}

export function buildNightSummaryStats(games: GameItem[]): NightSummaryStats {
  let finishedCount = 0;
  let liveCount = 0;
  let preCount = 0;
  let overtimeCount = 0;
  let closeClutchCount = 0;
  let fiftyPlusCount = 0;
  let fortyPlusCount = 0;
  let tripleDoubleCount = 0;
  let topMatchupCount = 0;

  games.forEach((game) => {
    if (game.statusState === 'in') liveCount += 1;
    else if (game.statusState === 'pre') preCount += 1;
    else finishedCount += 1;

    const badgeIds = new Set((game.mustWatchBadges || game.instantClassics || []).map((b) => b.id));
    if (badgeIds.has('overtime') || badgeIds.has('double-ot')) overtimeCount += 1;
    if (badgeIds.has('clutch') || badgeIds.has('nipt-duel')) closeClutchCount += 1;
    if (badgeIds.has('points-60') || badgeIds.has('points-50')) fiftyPlusCount += 1;
    else if (badgeIds.has('points-40')) fortyPlusCount += 1;
    if (badgeIds.has('triple-double')) tripleDoubleCount += 1;
    if (badgeIds.has('topaffiche')) topMatchupCount += 1;
  });

  return {
    totalGames: games.length,
    finishedCount,
    liveCount,
    preCount,
    overtimeCount,
    closeClutchCount,
    fiftyPlusCount,
    fortyPlusCount,
    tripleDoubleCount,
    topMatchupCount,
  };
}

export function getAllPreviewFeatureBadges(): Array<{
  category: 'tension' | 'offense' | 'defense';
  categoryTitle: string;
  badges: MustWatchBadge[];
}> {
  return [
    {
      category: 'tension',
      categoryTitle: 'Spanning & verloop',
      badges: [
        { id: 'prev-nipt', label: 'Nipt duel', category: 'tension', iconKey: 'close-game', variant: 'thriller', spoilerSafe: true },
        { id: 'prev-rivalry', label: 'Topaffiche / Rivaliteit', category: 'tension', iconKey: 'rivalry', variant: 'rivalry', spoilerSafe: true },
        { id: 'prev-b2b', label: 'Thuis- of uitreeks / Back-to-back', revealedLabel: 'Thuisreeks · BOS', category: 'tension', iconKey: 'back-to-back', variant: 'back-to-back', spoilerSafe: true },
        { id: 'prev-ot', label: 'Overtime (OT)', category: 'tension', iconKey: 'overtime', variant: 'overtime', spoilerSafe: true },
        { id: 'prev-2ot', label: 'Dubbele OT', category: 'tension', iconKey: 'double-ot', variant: 'overtime', spoilerSafe: true },
        { id: 'prev-comeback', label: 'Comeback / Ommekeer', revealedLabel: 'Ommekeer · BOS', category: 'tension', iconKey: 'comeback', variant: 'comeback', spoilerSafe: true },
        { id: 'prev-clutch', label: 'Buzzer-beater / Clutche slotfase', category: 'tension', iconKey: 'clutch', variant: 'clutch', spoilerSafe: true },
        { id: 'prev-pace', label: 'Hoog tempo / Puntenfestijn', category: 'tension', iconKey: 'high-pace', variant: 'high-pace', spoilerSafe: true },
      ],
    },
    {
      category: 'offense',
      categoryTitle: 'Aanval & scoren',
      badges: [
        { id: 'prev-40', label: '40+ punten', revealedLabel: '40+ punten · J. Tatum (44)', category: 'offense', iconKey: 'points-40', variant: 'performance', spoilerSafe: true },
        { id: 'prev-50', label: '50+ punten', revealedLabel: '50+ punten · A. Davis (50)', category: 'offense', iconKey: 'points-50', variant: 'fifty', spoilerSafe: true },
        { id: 'prev-60', label: '60+ punten', revealedLabel: '60+ punten · D. Booker (62)', category: 'offense', iconKey: 'points-60', variant: 'fifty', spoilerSafe: true },
        { id: 'prev-3pm', label: 'Driepunter-regen (8+ 3PM)', revealedLabel: 'Driepunter-regen · S. Curry (9 3PM)', category: 'offense', iconKey: 'threes', variant: 'threes', spoilerSafe: true },
        { id: 'prev-td', label: 'Triple-double', revealedLabel: 'Triple-double · N. Jokić', category: 'offense', iconKey: 'triple-double', variant: 'performance', spoilerSafe: true },
        { id: 'prev-neartd', label: 'Bijna triple-double', revealedLabel: 'Bijna triple-double · L. Dončić', category: 'offense', iconKey: 'near-triple-double', variant: 'performance', spoilerSafe: true },
        { id: 'prev-2020', label: '20-20 prestatie', revealedLabel: '20-20 · D. Sabonis', category: 'offense', iconKey: 'twenty-twenty', variant: 'performance', spoilerSafe: true },
        { id: 'prev-ast', label: 'Assist-show (15+ AST)', revealedLabel: 'Assist-show · T. Haliburton (16 AST)', category: 'offense', iconKey: 'assists', variant: 'assists', spoilerSafe: true },
        { id: 'prev-duel', label: 'Scoring-duel', revealedLabel: 'Scoring-duel · Shai (36) vs Edwards (34)', category: 'offense', iconKey: 'scoring-duel', variant: 'scoring-duel', spoilerSafe: true },
        { id: 'prev-eff', label: 'Efficiënte nacht', revealedLabel: 'Efficiënte nacht · K. Durant (13-16 FG)', category: 'offense', iconKey: 'efficient', variant: 'efficient', spoilerSafe: true },
      ],
    },
    {
      category: 'defense',
      categoryTitle: 'Verdediging & rebounds',
      badges: [
        { id: 'prev-blk', label: 'Block-party (5+ BLK)', revealedLabel: 'Block-party · V. Wembanyama (7 BLK)', category: 'defense', iconKey: 'blocks', variant: 'defense', spoilerSafe: true },
        { id: 'prev-stl', label: 'Steal-festijn (5+ STL)', revealedLabel: 'Steal-festijn · D. Daniels (6 STL)', category: 'defense', iconKey: 'steals', variant: 'defense', spoilerSafe: true },
        { id: 'prev-reb', label: 'Rebound-dominantie (18+ REB)', revealedLabel: 'Rebound-dominantie · R. Gobert (21 REB)', category: 'defense', iconKey: 'rebounds', variant: 'defense', spoilerSafe: true },
      ],
    },
  ];
}

export type FeatureBadgeIconLookup = FeatureBadgeIconKey;

export function classifyRecapVideo(title: string, sourceLabel = '') {
  const t = `${title || ''}`;
  if (/\bextended\b|all possessions|every play|2[0-9]\s*min|3[0-9]\s*min|4[0-9]\s*min/i.test(t)) {
    return { type: 'extended', label: 'Langere Recap (~20m+)', shortBadge: '~20m+' };
  }
  if (/\bcondensed\b|1[2-9]\s*min/i.test(t)) {
    return { type: 'condensed', label: 'Uitgebreide Recap (~15m)', shortBadge: '~15m' };
  }
  if (/\b([2-5])\s*[-]?\s*min|\bquick recap\b|\bshort recap\b|\brapid\b|last\s*\d+\s*min|final\s*\d+\s*min|\bending\b|\bclutch\b|buzzer[- ]?beater/i.test(t)) {
    return { type: 'short', label: 'Korte Recap (~3-5m)', shortBadge: '~3-5m' };
  }
  if (/\b(postgame|breakdown|analysis|reaction|press conference|locker room|interview)\b/i.test(t)) {
    return { type: 'context', label: 'Nabeschouwing & Context', shortBadge: 'Context' };
  }
  const isAltChannel = sourceLabel && !/nba official/i.test(sourceLabel);
  return {
    type: 'recap',
    label: isAltChannel ? `Recap (~10m) · ${sourceLabel}` : 'Recap (~10m)',
    shortBadge: '~10m',
  };
}

export function getAllYoutubeChannelsMap(state: AppState) {
  const map: Record<string, { id: string; label: string; channelId: string; rssUrl: string }> = {
    ...DEFAULT_YOUTUBE_CHANNELS,
  };
  (state.customYoutubeChannels || []).forEach((ch) => {
    map[ch.id] = {
      id: ch.id,
      label: ch.name,
      channelId: ch.channelId,
      rssUrl: `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(ch.channelId)}`,
    };
  });
  return map;
}

export function getGameRecaps(game: GameItem, state: AppState): RecapVideoOption[] {
  const baseList: RecapVideoOption[] =
    Array.isArray(game.recaps) && game.recaps.length > 0
      ? [...game.recaps]
      : game.youtubeVideoId
        ? [
            {
              videoId: game.youtubeVideoId,
              title: game.rawTitle || `${game.away.name} @ ${game.home.name}`,
              sourceLabel: game.sourceLabel || 'NBA YouTube',
              ...classifyRecapVideo(game.rawTitle || game.durationRecap || '', game.sourceLabel || ''),
            },
          ]
        : [];

  const savedCustom: RecapVideoOption[] = Array.isArray(state.customRecapsByGame?.[game.id])
    ? state.customRecapsByGame[game.id].map((c) => ({
        videoId: c.videoId,
        label: c.label,
        rawTitle: c.rawTitle,
        type: c.type,
        sourceLabel: c.sourceLabel,
        shortBadge: c.shortBadge || 'In app',
        isCustomSaved: true,
      }))
    : [];

  const seen = new Set<string>();
  return [...baseList, ...savedCustom]
    .filter((r) => r && r.videoId && !seen.has(r.videoId) && seen.add(r.videoId))
    .map((r) => {
      const meta = r.type && r.label ? { type: r.type, label: r.label, shortBadge: r.shortBadge } : classifyRecapVideo(r.title || r.rawTitle || '', r.sourceLabel || '');
      const src = r.sourceLabel || game.sourceLabel || 'NBA YouTube';
      return {
        ...r,
        type: meta.type,
        label: meta.label,
        shortBadge: meta.shortBadge || r.shortBadge || '~10m',
        sourceLabel: src,
        rawTitle: r.rawTitle || r.title || '',
        neutralTitle: `${meta.label} · ${src}`,
      };
    });
}

export function teamMatchesTextBroad(textLower: string, team: { id: string; name: string }): boolean {
  if (!textLower || !team) return false;
  const fullTeam = getTeamById(team.id);
  const tokens = [team.name.toLowerCase(), ...(fullTeam?.aliases || []), team.id.toLowerCase()];
  return tokens.some((tok) => {
    if (!tok) return false;
    if (tok.length <= 3) return new RegExp(`\\b${tok}\\b`, 'i').test(textLower);
    return textLower.includes(tok);
  });
}

export function getCachedRssSuggestionsForGameSync(game: GameItem, state: AppState, selectedDateStr: string): RecapVideoOption[] {
  const channels = Object.values(getAllYoutubeChannelsMap(state));
  const dateMs = selectedDateStr ? Date.parse(`${selectedDateStr}T12:00:00Z`) : null;
  const out: RecapVideoOption[] = [];
  const seen = new Set<string>();

  channels.forEach((ch) => {
    const cached = getCachedData<GameItem[]>(`yt_rss_${ch.id}`);
    if (!Array.isArray(cached)) return;
    cached.forEach((item) => {
      if (!item?.youtubeVideoId || seen.has(item.youtubeVideoId)) return;
      const titleLower = (item.rawTitle || '').toLowerCase();
      if (!teamMatchesTextBroad(titleLower, game.away) || !teamMatchesTextBroad(titleLower, game.home)) return;
      if (dateMs && item.pubTimestamp) {
        const diffDays = (item.pubTimestamp - dateMs) / (24 * 3600 * 1000);
        if (diffDays < -2.5 || diffDays > 4.5) return;
      }
      seen.add(item.youtubeVideoId);
      const meta = classifyRecapVideo(item.rawTitle, ch.label);
      out.push({
        videoId: item.youtubeVideoId,
        title: item.rawTitle || '',
        rawTitle: item.rawTitle || '',
        sourceLabel: `${ch.label} (RSS)`,
        ...meta,
        entryKind: 'rss-cache',
      });
    });
  });

  return out;
}

export function getCachedApiCandidatesForGameSync(gameId: string): RecapVideoOption[] {
  if (!gameId) return [];
  const prefix = `yt_api_v3_${gameId}_`;
  const entries = getCachedEntriesByPrefix<{ items?: RecapVideoOption[] }>(prefix);
  const seen = new Set<string>();
  const out: RecapVideoOption[] = [];
  entries.forEach(({ data }) => {
    if (!data?.items || !Array.isArray(data.items)) return;
    data.items.forEach((cand) => {
      if (!cand || !cand.videoId || seen.has(cand.videoId)) return;
      seen.add(cand.videoId);
      out.push({
        ...cand,
        label: cand.neutralDossierLabel || cand.label || 'Zoekresultaat',
        sourceLabel: cand.sourceLabel || 'YouTube',
        entryKind: 'api-cache',
      });
    });
  });
  return out;
}

export function getGameDossierOptions(game: GameItem, state: AppState, selectedDateStr: string): RecapVideoOption[] {
  const directRecaps = getGameRecaps(game, state).map((r) => ({ ...r, entryKind: 'recap' as const }));
  const cachedRss = getCachedRssSuggestionsForGameSync(game, state, selectedDateStr);
  const cachedApi = getCachedApiCandidatesForGameSync(game.id);
  const seen = new Set<string>();
  return [...directRecaps, ...cachedRss, ...cachedApi].filter((opt) => {
    if (!opt || !opt.videoId || seen.has(opt.videoId)) return false;
    seen.add(opt.videoId);
    return true;
  });
}

/* === RSS & ESPN DATA FETCHING === */
export interface RssFeedItem {
  title: string;
  link: string;
  guid: string;
  pubDate: string;
  description: string;
  enclosure?: { link?: string; url?: string; duration?: string } | null;
}

function parseXmlRssDocument(xmlText: string): { feedTitle: string; items: RssFeedItem[] } {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Ongeldige XML RSS-structuur');
  }

  const atomEntries = Array.from(doc.querySelectorAll('entry'));
  if (atomEntries.length > 0) {
    const feedTitle = doc.querySelector('feed > title')?.textContent || 'YouTube RSS';
    const items: RssFeedItem[] = atomEntries.map((entry) => ({
      title: entry.querySelector('title')?.textContent || '',
      link: entry.querySelector('link')?.getAttribute('href') || '',
      guid: entry.querySelector('id')?.textContent || '',
      pubDate: entry.querySelector('published')?.textContent || entry.querySelector('updated')?.textContent || '',
      description:
        entry.getElementsByTagName('media:description')[0]?.textContent ||
        entry.querySelector('description, summary, content')?.textContent ||
        '',
    }));
    return { feedTitle, items };
  }

  const rssItems = Array.from(doc.querySelectorAll('channel > item'));
  const feedTitle = doc.querySelector('channel > title')?.textContent || 'Podcast RSS';
  const items: RssFeedItem[] = rssItems.map((item) => {
    const enc = item.querySelector('enclosure');
    const itunesDur =
      item.getElementsByTagName('itunes:duration')[0]?.textContent ||
      item.querySelector('duration')?.textContent ||
      '';
    const rawDesc =
      item.querySelector('description')?.textContent ||
      item.getElementsByTagName('content:encoded')[0]?.textContent ||
      item.getElementsByTagName('itunes:summary')[0]?.textContent ||
      '';

    return {
      title: item.querySelector('title')?.textContent || '',
      link: item.querySelector('link')?.textContent || '',
      guid: item.querySelector('guid')?.textContent || '',
      pubDate: item.querySelector('pubDate')?.textContent || '',
      description: rawDesc,
      enclosure: enc
        ? {
            link: enc.getAttribute('url') || undefined,
            duration: itunesDur,
          }
        : null,
    };
  });
  return { feedTitle, items };
}

async function fetchXmlTextViaUrl(url: string, timeoutMs: number): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (!text || (!text.includes('<rss') && !text.includes('<feed') && !text.includes('<channel'))) {
      throw new Error('Geen RSS/Atom XML');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRssViaProxy(
  rssUrl: string,
  timeoutMs = 6000,
  onLog?: (scope: string, msg: string, ok: boolean) => void,
  preferFullXml = false
): Promise<{ feedTitle: string; items: RssFeedItem[] }> {
  const start = performance.now();

  const tryFullXmlProxies = async (): Promise<{ feedTitle: string; items: RssFeedItem[] } | null> => {
    const xmlSources = [
      rssUrl,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(rssUrl)}`,
      `https://corsproxy.io/?url=${encodeURIComponent(rssUrl)}`,
    ];
    for (const srcUrl of xmlSources) {
      try {
        const xmlText = await fetchXmlTextViaUrl(srcUrl, timeoutMs);
        const parsed = parseXmlRssDocument(xmlText);
        if (parsed.items.length > 0) {
          const ms = Math.round(performance.now() - start);
          onLog?.('RSS', `XML (${ms}ms): ${parsed.items.length} items van ${rssUrl}`, true);
          return parsed;
        }
      } catch {
        // probeer volgende proxy
      }
    }
    return null;
  };

  if (preferFullXml) {
    const full = await tryFullXmlProxies();
    if (full) return full;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const proxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;
    const res = await fetch(proxyUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (json.status === 'ok' && Array.isArray(json.items)) {
        const ms = Math.round(performance.now() - start);
        onLog?.('RSS', `rss2json (${ms}ms): ${json.items.length} items van ${rssUrl}`, true);
        return { feedTitle: json.feed?.title || '', items: json.items };
      }
    }
  } catch {
    // fallback naar XML proxy
  }

  if (!preferFullXml) {
    const full = await tryFullXmlProxies();
    if (full) return full;
  }

  onLog?.('RSS', `Mislukt voor ${rssUrl}`, false);
  throw new Error(`RSS feed niet bereikbaar: ${rssUrl}`);
}

const ENGLISH_MONTH_MAP: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

export function getUsEasternIsoDateFromDate(dateObj: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dateObj);
    const map: Record<string, string> = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return dateObj.toISOString().slice(0, 10);
  }
}

export function parseNightlyRecapTitleUsDate(title: string, fallbackPubDate?: string): string | null {
  const clean = (title || '').trim();
  if (!clean) return null;

  // Match e.g. "December 3, 2026" or "Dec 3, 2026" or "March 25"
  const monthRegex =
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/i;
  const m = clean.match(monthRegex);
  if (m) {
    const monthNum = ENGLISH_MONTH_MAP[m[1].toLowerCase()];
    const dayNum = Number(m[2]);
    let yearNum = m[3] ? Number(m[3]) : NaN;
    if (!Number.isFinite(yearNum) && monthNum && dayNum >= 1 && dayNum <= 31) {
      const parsedRef = fallbackPubDate ? new Date(fallbackPubDate) : new Date();
      const refDate = Number.isNaN(parsedRef.getTime()) ? new Date() : parsedRef;
      yearNum = refDate.getUTCFullYear();
      const candidateMs = Date.UTC(yearNum, monthNum - 1, dayNum, 12, 0, 0);
      const diffMs = candidateMs - refDate.getTime();
      // Jaarwisseling: bijv. "December 31" gepubliceerd op 1 januari hoort bij vorig jaar
      if (diffMs > 7 * 86400 * 1000) {
        yearNum -= 1;
      } else if (diffMs < -300 * 86400 * 1000) {
        yearNum += 1;
      }
    }
    if (monthNum && dayNum >= 1 && dayNum <= 31 && yearNum >= 2020) {
      return `${String(yearNum).padStart(4, '0')}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }
  }

  // Match numeric M/D/YYYY
  const numMatch = clean.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
  if (numMatch) {
    const mm = Number(numMatch[1]);
    const dd = Number(numMatch[2]);
    const yyyy = Number(numMatch[3]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(yyyy)}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  return null;
}

export function extractNightlyRecapsFromRssItems(items: RssFeedItem[], sourceLabel: string): NightlyRecapItem[] {
  const out: NightlyRecapItem[] = [];
  const seenDates = new Set<string>();

  (items || []).forEach((item) => {
    const title = item.title || '';
    if (!/nba'?s?\s+nightly\s+recap/i.test(title)) return;
    const videoId = extractYouTubeId(item.link || item.guid);
    if (!videoId) return;

    const pubDateObj = item.pubDate ? new Date(item.pubDate) : null;
    const pubTimestamp = pubDateObj && !Number.isNaN(pubDateObj.getTime()) ? pubDateObj.getTime() : null;
    const titleUsDate = parseNightlyRecapTitleUsDate(title, item.pubDate);

    // Als er geen expliciete datum in de titel staat: vroege uploads (<10u na VS-avond) horen bij die VS-speelavond
    const usDateStr =
      titleUsDate ||
      (pubTimestamp ? getUsEasternIsoDateFromDate(new Date(pubTimestamp - 10 * 3600 * 1000)) : getDefaultBrusselsDateStr());

    // Een VS-speelavond op datum X loopt in Belgische tijd (CET/CEST) tijdens de nacht/ochtend van X+1
    const belgianDateStr = shiftIsoDate(usDateStr, 1);

    if (seenDates.has(belgianDateStr)) return;
    seenDates.add(belgianDateStr);

    const recapItem: NightlyRecapItem = {
      id: `nightly-${belgianDateStr}`,
      belgianDateStr,
      usDateStr,
      videoId,
      rawTitle: title,
      description: stripHtmlToPlainText(item.description || ''),
      sourceLabel: sourceLabel || 'NBA Official YouTube',
      publishedAt: item.pubDate || '',
      pubTimestamp,
    };

    // Bewaar per speeldag 14 dagen in lokale cache zodat oudere avonden niet verloren gaan zodra ze uit de top-15 RSS verdwijnen
    setCachedData(`nightly_recap_${belgianDateStr}`, recapItem, 14 * 24 * 3600 * 1000);
    out.push(recapItem);
  });

  return out;
}

const OFFICIAL_NIGHTLY_RECAP_PLAYLISTS = [
  {
    id: 'nba-nightly-2627',
    label: "NBA's Nightly Recap (2026-27)",
    rssUrl: 'https://www.youtube.com/feeds/videos.xml?playlist_id=PLaMWIRum7wA0',
  },
  {
    id: 'nba-nightly-2526',
    label: "NBA's Nightly Recap (2025-26)",
    rssUrl: 'https://www.youtube.com/feeds/videos.xml?playlist_id=PLlVlyGVtvuVl3-HYumcaTFTwBBe-QVY8Z',
  },
];

export async function fetchNightlyRecapForDate(
  belgianDateStr: string,
  channels: Array<{ id: string; label: string; channelId: string; rssUrl: string }>,
  forceRefresh = false,
  onLog?: (scope: string, msg: string, ok: boolean) => void
): Promise<NightlyRecapItem | null> {
  const cacheKey = `nightly_recap_${belgianDateStr}`;
  if (!forceRefresh) {
    const cached = getCachedData<NightlyRecapItem>(cacheKey);
    if (cached && cached.videoId) {
      onLog?.('Nightly Recap', `Cache hit voor ${belgianDateStr}`, true);
      return cached;
    }
  }

  const targetUsEvening = shiftIsoDate(belgianDateStr, -1);

  const matchRecapFromItems = (items: RssFeedItem[], sourceLabel: string): NightlyRecapItem | null => {
    const recaps = extractNightlyRecapsFromRssItems(items, sourceLabel);
    const exactMatch =
      recaps.find((r) => r.belgianDateStr === belgianDateStr) ||
      recaps.find((r) => {
        if (r.usDateStr !== belgianDateStr || !r.pubTimestamp) return false;
        return getBrusselsIsoDateFromDate(new Date(r.pubTimestamp)) === belgianDateStr;
      }) ||
      recaps.find((r) => r.usDateStr === targetUsEvening);

    if (!exactMatch) return null;
    const normalized: NightlyRecapItem = {
      ...exactMatch,
      id: `nightly-${belgianDateStr}`,
      belgianDateStr,
    };
    setCachedData(cacheKey, normalized, 14 * 24 * 3600 * 1000);
    onLog?.('Nightly Recap', `Gekoppeld voor ${belgianDateStr}: ${normalized.rawTitle}`, true);
    return normalized;
  };

  // 1. Controleer eerst de officiële NBA Nightly Recap playlist-feeds (tot 15 opeenvolgende speeldagen)
  for (const pl of OFFICIAL_NIGHTLY_RECAP_PLAYLISTS) {
    try {
      const plCacheKey = `yt_nightly_pl_${pl.id}`;
      let items = !forceRefresh ? getCachedData<RssFeedItem[]>(plCacheKey) : null;
      if (!items) {
        const data = await fetchRssViaProxy(pl.rssUrl, 6000, onLog, true);
        items = data.items || [];
        if (items.length > 0) {
          setCachedData(plCacheKey, items, 15 * 60 * 1000);
        }
      }
      const matched = matchRecapFromItems(items, 'NBA Official YouTube');
      if (matched) return matched;
    } catch (err) {
      onLog?.('Nightly Recap Playlist', `Fout bij ${pl.label}: ${(err as Error).message || err}`, false);
    }
  }

  // 2. Fallback: controleer kanaal-RSS feeds (NBA Official & eventuele custom kanalen)
  const prioritizedChannels = [...channels].sort((a, b) => {
    const aOfficial = a.id === 'nba' || /nba official/i.test(a.label) ? 0 : 1;
    const bOfficial = b.id === 'nba' || /nba official/i.test(b.label) ? 0 : 1;
    return aOfficial - bOfficial;
  });

  for (const ch of prioritizedChannels) {
    try {
      const rawCacheKey = `yt_raw_rss_${ch.id}`;
      let items = !forceRefresh ? getCachedData<RssFeedItem[]>(rawCacheKey) : null;
      if (!items) {
        const data = await fetchRssViaProxy(ch.rssUrl, 5200, onLog, false);
        items = data.items || [];
        setCachedData(rawCacheKey, items, 15 * 60 * 1000);
      }
      const matched = matchRecapFromItems(items, ch.label);
      if (matched) return matched;
    } catch (err) {
      onLog?.('Nightly Recap', `Fout bij ${ch.label}: ${(err as Error).message || err}`, false);
    }
  }

  return null;
}

function matchTeamsFromTitle(title: string): { away: NbaTeam; home: NbaTeam } | null {
  const lower = (title || '').toLowerCase();
  const hits: Array<{ team: NbaTeam; pos: number }> = [];

  NBA_TEAMS.forEach((team) => {
    let bestPos = Infinity;
    const candidates = [team.name.toLowerCase(), ...team.aliases];
    candidates.forEach((alias) => {
      const idx = lower.indexOf(alias);
      if (idx !== -1 && idx < bestPos) bestPos = idx;
    });
    if (bestPos !== Infinity) hits.push({ team, pos: bestPos });
  });

  hits.sort((a, b) => a.pos - b.pos);
  if (hits.length >= 2) return { away: hits[0].team, home: hits[1].team };
  return null;
}

function buildSyntheticBoxscore(awayTeam: NbaTeam, homeTeam: NbaTeam, seedIdx: number) {
  const qAway = [26 + (seedIdx % 5), 28 + ((seedIdx * 3) % 7), 29, 30 - (seedIdx % 4)];
  const qHome = [27, 25 + (seedIdx % 6), 28 + ((seedIdx * 2) % 5), 27 + (seedIdx % 4)];
  const totalAway = qAway.reduce((a, b) => a + b, 0);
  const totalHome = qHome.reduce((a, b) => a + b, 0);

  const makeRoster = (team: NbaTeam, total: number): BoxscorePlayer[] => [
    { name: `${team.id} Topscorer`, pos: 'G-F', min: 37, pts: Math.round(total * 0.29), reb: 7, ast: 8, stl: 2, blk: 1 },
    { name: `${team.id} Forward`, pos: 'F', min: 35, pts: Math.round(total * 0.22), reb: 9, ast: 3, stl: 1, blk: 1 },
    { name: `${team.id} Guard`, pos: 'G', min: 33, pts: Math.round(total * 0.17), reb: 4, ast: 7, stl: 2, blk: 0 },
    { name: `${team.id} Center`, pos: 'C', min: 30, pts: Math.round(total * 0.14), reb: 11, ast: 2, stl: 0, blk: 3 },
    { name: `${team.id} Wing`, pos: 'F', min: 28, pts: Math.round(total * 0.11), reb: 5, ast: 2, stl: 1, blk: 1 },
  ];

  return {
    awayScore: totalAway,
    homeScore: totalHome,
    boxscore: {
      quarters: { labels: ['Q1', 'Q2', 'Q3', 'Q4', 'T'], away: [...qAway, totalAway], home: [...qHome, totalHome] },
      awayPlayers: makeRoster(awayTeam, totalAway),
      homePlayers: makeRoster(homeTeam, totalHome),
    },
  };
}

export function parseRssItemToGame(item: RssFeedItem, idx: number, sourceLabel: string): GameItem | null {
  const title = item.title || '';
  const isHighlight = /(highlight|recap|full game|extended|condensed|ending|postgame|analysis|min|vs\.?|at\s)/i.test(title);
  if (!isHighlight) return null;

  const matched = matchTeamsFromTitle(title);
  if (!matched) return null;

  const videoId = extractYouTubeId(item.link || item.guid);
  if (!videoId) return null;

  const pubDate = item.pubDate ? new Date(item.pubDate) : new Date();
  const pubTimestamp = Number.isNaN(pubDate.getTime()) ? null : pubDate.getTime();
  const timeFormatted = Number.isNaN(pubDate.getTime())
    ? 'Recent'
    : pubDate.toLocaleDateString('nl-NL', { day: '2-digit', month: 'short' });

  const synthetic = buildSyntheticBoxscore(matched.away, matched.home, idx + 1);
  const topAway = synthetic.boxscore.awayPlayers[0];
  const topHome = synthetic.boxscore.homePlayers[0];
  const recapMeta = classifyRecapVideo(title, sourceLabel);

  return {
    id: `rss-${videoId}`,
    sourceLabel,
    rawTitle: title,
    pubTimestamp,
    away: { id: matched.away.id, name: matched.away.name, record: 'NBA', score: synthetic.awayScore },
    home: { id: matched.home.id, name: matched.home.name, record: 'NBA', score: synthetic.homeScore },
    status: 'Final · YouTube Recap',
    statusState: 'post',
    arena: sourceLabel,
    tipoff: timeFormatted,
    durationRecap: recapMeta.label,
    teaser: title.replace(/\|/g, '·'),
    youtubeVideoId: videoId,
    recaps: [{ videoId, title, sourceLabel, ...recapMeta }],
    topPerformersSpoiler: `${topAway.name}: ${topAway.pts} PTS · ${topHome.name}: ${topHome.pts} PTS`,
    boxscore: synthetic.boxscore,
    isLiveRss: true,
  };
}

export async function fetchChannelRssGames(
  channel: { id: string; label: string; channelId: string; rssUrl: string },
  forceRefresh = false,
  onLog?: (scope: string, msg: string, ok: boolean) => void
): Promise<GameItem[]> {
  const rssCacheKey = `yt_rss_${channel.id}`;
  const cachedRss = !forceRefresh ? getCachedData<GameItem[]>(rssCacheKey) : null;
  if (cachedRss) return cachedRss;
  const data = await fetchRssViaProxy(channel.rssUrl, 5200, onLog, false);
  const items = data.items || [];
  setCachedData(`yt_raw_rss_${channel.id}`, items, 15 * 60 * 1000);
  extractNightlyRecapsFromRssItems(items, channel.label);

  const parsed: GameItem[] = [];
  const seenIds = new Set<string>();
  items.forEach((item, idx) => {
    const game = parseRssItemToGame(item, idx, channel.label);
    if (game && !seenIds.has(game.id)) {
      seenIds.add(game.id);
      parsed.push(game);
    }
  });
  setCachedData(rssCacheKey, parsed, 15 * 60 * 1000);
  return parsed;
}

const ESPN_ABBR_ALIASES: Record<string, string> = {
  NY: 'NYK',
  SA: 'SAS',
  GS: 'GSW',
  NO: 'NOP',
  WSH: 'WAS',
  UTAH: 'UTA',
  UTH: 'UTA',
  PHO: 'PHX',
  NJ: 'BKN',
  SEA: 'OKC',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchJsonWithCorsFallback(url: string, timeoutMs = 5200): Promise<any> {
  const directController = new AbortController();
  const directTimer = setTimeout(() => directController.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: directController.signal });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // fallback naar allorigins met eigen AbortController
  } finally {
    clearTimeout(directTimer);
  }

  const proxyController = new AbortController();
  const proxyTimer = setTimeout(() => proxyController.abort(), timeoutMs);
  try {
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
    const res2 = await fetch(proxyUrl, { signal: proxyController.signal });
    if (!res2.ok) throw new Error(`HTTP ${res2.status}`);
    return await res2.json();
  } finally {
    clearTimeout(proxyTimer);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapEspnTeam(competitor: any): { id: string; name: string } {
  const teamObj = competitor?.team || {};
  const rawAbbr = String(teamObj.abbreviation || '').toUpperCase().trim();
  const mappedId = ESPN_ABBR_ALIASES[rawAbbr] || rawAbbr;
  const byId = getTeamById(mappedId);
  if (byId) return byId;

  const displayLower = String(teamObj.displayName || '').toLowerCase();
  const byName = NBA_TEAMS.find(
    (t) => t.name.toLowerCase() === displayLower || t.aliases.some((alias) => displayLower.includes(alias))
  );
  if (byName) return byName;

  return { id: mappedId || 'NBA', name: teamObj.displayName || mappedId || 'NBA Team' };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseEspnQuartersFromCompetitors(awayComp: any, homeComp: any, awayScore: number | string | null, homeScore: number | string | null): BoxscoreQuarters | null {
  const awayLines = Array.isArray(awayComp?.linescores) ? awayComp.linescores : [];
  const homeLines = Array.isArray(homeComp?.linescores) ? homeComp.linescores : [];
  const count = Math.max(awayLines.length, homeLines.length);
  if (count === 0) return null;

  const labels: string[] = [];
  const awayVals: Array<number | string> = [];
  const homeVals: Array<number | string> = [];

  for (let i = 0; i < count; i++) {
    labels.push(i < 4 ? `Q${i + 1}` : i === 4 ? 'OT' : `${i - 3}OT`);
    awayVals.push(awayLines[i]?.value ?? '-');
    homeVals.push(homeLines[i]?.value ?? '-');
  }
  labels.push('T');
  awayVals.push(awayScore !== null && awayScore !== '' ? awayScore : '-');
  homeVals.push(homeScore !== null && homeScore !== '' ? homeScore : '-');

  return { labels, away: awayVals, home: homeVals };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseEspnScoreboardLeaders(comp: any): ScoreboardLeader[] {
  const leaders = Array.isArray(comp?.leaders) ? comp.leaders : [];
  const out: ScoreboardLeader[] = [];
  ['points', 'rebounds', 'assists'].forEach((statKey) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cat = leaders.find((l: any) => l.name === statKey);
    const top = cat?.leaders?.[0];
    if (!top) return;
    out.push({
      statKey,
      label: statKey === 'points' ? 'PTS' : statKey === 'rebounds' ? 'REB' : 'AST',
      name: top.athlete?.displayName || top.athlete?.shortName || 'Onbekend',
      shortName: top.athlete?.shortName || top.athlete?.displayName || 'Onbekend',
      value: Number(top.value) || 0,
      displayValue: top.displayValue || String(top.value ?? '-'),
    });
  });
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseEspnEventToGame(event: any, rssGames: GameItem[], channelLabel: string, selectedDateStr: string): GameItem | null {
  const comp = event?.competitions?.[0];
  if (!comp) return null;
  const competitors = Array.isArray(comp.competitors) ? comp.competitors : [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const awayComp = competitors.find((c: any) => c.homeAway === 'away') || competitors[1];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const homeComp = competitors.find((c: any) => c.homeAway === 'home') || competitors[0];
  if (!awayComp || !homeComp) return null;

  const awayTeam = mapEspnTeam(awayComp);
  const homeTeam = mapEspnTeam(homeComp);
  const awayBrand = getTeamById(awayTeam.id);
  const homeBrand = getTeamById(homeTeam.id);
  const statusType = comp.status?.type || event.status?.type || {};
  const statusState: 'pre' | 'in' | 'post' =
    statusType.state === 'in' ? 'in' : statusType.state === 'post' ? 'post' : 'pre';

  const rawScore = (compEntry: any): number | string => {
    const val = compEntry?.score;
    if (val === undefined || val === null || val === '') return '-';
    if (typeof val === 'object') {
      const candidate = val.value ?? val.displayValue;
      return candidate !== undefined && candidate !== '' && Number.isFinite(Number(candidate)) ? Number(candidate) : '-';
    }
    return Number.isFinite(Number(val)) ? Number(val) : '-';
  };

  const awayScore = rawScore(awayComp);
  const homeScore = rawScore(homeComp);

  const eventDate = event.date ? new Date(event.date) : null;
  const eventBrusselsDate =
    eventDate && !Number.isNaN(eventDate.getTime()) ? getBrusselsIsoDateFromDate(eventDate) : selectedDateStr;
  const localTipoff =
    eventDate && !Number.isNaN(eventDate.getTime())
      ? eventDate.toLocaleTimeString('nl-BE', { timeZone: APP_TIMEZONE, hour: '2-digit', minute: '2-digit' })
      : 'TBD';

  let statusLabel = statusType.shortDetail || 'Gepland';
  if (statusState === 'pre') statusLabel = `Tip-off ${localTipoff}`;
  else if (statusState === 'in') statusLabel = `LIVE · ${statusType.shortDetail || 'Bezig'}`;
  else if (statusState === 'post') statusLabel = statusType.shortDetail || 'Final';

  const awayLeaders = parseEspnScoreboardLeaders(awayComp);
  const homeLeaders = parseEspnScoreboardLeaders(homeComp);

  const awayPtsL = awayLeaders.find((l) => l.statKey === 'points');
  const homePtsL = homeLeaders.find((l) => l.statKey === 'points');
  const topPerformersSpoiler =
    awayPtsL || homePtsL
      ? [
          awayPtsL ? `${awayPtsL.shortName}: ${awayPtsL.displayValue} PTS` : null,
          homePtsL ? `${homePtsL.shortName}: ${homePtsL.displayValue} PTS` : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : `${awayTeam.name} @ ${homeTeam.name}`;

  const rawMatchedRecaps = (rssGames || []).filter((r) => {
    const samePair =
      (r.away.id === awayTeam.id && r.home.id === homeTeam.id) ||
      (r.away.id === homeTeam.id && r.home.id === awayTeam.id);
    if (!samePair) return false;
    if (!eventDate || !r.pubTimestamp) return true;
    const diffHours = (r.pubTimestamp - eventDate.getTime()) / 3600000;
    return diffHours >= -12 && diffHours <= 48;
  });

  const recapsMap = new Map<string, RecapVideoOption>();
  rawMatchedRecaps.forEach((r) => {
    if (!r.youtubeVideoId || recapsMap.has(r.youtubeVideoId)) return;
    const meta = classifyRecapVideo(r.rawTitle, r.sourceLabel);
    recapsMap.set(r.youtubeVideoId, {
      videoId: r.youtubeVideoId,
      title: r.rawTitle,
      sourceLabel: r.sourceLabel || channelLabel,
      ...meta,
    });
  });

  const typeRank: Record<string, number> = { recap: 1, short: 2, condensed: 3, extended: 4, context: 5, custom: 6 };
  const recaps = Array.from(recapsMap.values()).sort((a, b) => (typeRank[a.type] || 9) - (typeRank[b.type] || 9));
  const primaryRecap = recaps[0] || null;
  const parsedQuarters = parseEspnQuartersFromCompetitors(awayComp, homeComp, awayScore, homeScore);

  const baseGame: GameItem = {
    id: `espn-${event.id}`,
    espnEventId: String(event.id),
    gameDateIso: eventBrusselsDate,
    pubTimestamp: eventDate && !Number.isNaN(eventDate.getTime()) ? eventDate.getTime() : null,
    sourceLabel:
      recaps.length > 1
        ? 'Meerdere YouTube-bronnen + ESPN'
        : primaryRecap
          ? `${primaryRecap.sourceLabel} + ESPN`
          : 'NBA Scoreboard (ESPN)',
    rawTitle: primaryRecap ? (primaryRecap.title || '') : `${awayTeam.name} @ ${homeTeam.name} (${statusLabel})`,
    away: {
      id: awayTeam.id,
      name: awayTeam.name,
      record: awayComp.records?.[0]?.summary || awayComp.record?.[0]?.displayValue || 'NBA',
      score: awayScore,
      logoUrl: awayBrand?.logoUrl || '',
      primary: awayBrand?.primary || '',
      secondary: awayBrand?.secondary || '',
    },
    home: {
      id: homeTeam.id,
      name: homeTeam.name,
      record: homeComp.records?.[0]?.summary || homeComp.record?.[0]?.displayValue || 'NBA',
      score: homeScore,
      logoUrl: homeBrand?.logoUrl || '',
      primary: homeBrand?.primary || '',
      secondary: homeBrand?.secondary || '',
    },
    status: statusLabel,
    statusState,
    arena: comp.venue?.fullName
      ? `${comp.venue.fullName}${comp.venue.address?.city ? ', ' + comp.venue.address.city : ''}`
      : 'NBA Arena',
    tipoff: localTipoff,
    durationRecap:
      recaps.length > 0
        ? `${recaps.length} samenvatting${recaps.length === 1 ? '' : 'en'}`
        : statusState === 'post'
          ? 'Nog geen directe recap'
          : 'Nog niet gespeeld',
    teaser: primaryRecap
      ? (primaryRecap.title || '').replace(/\|/g, '·')
      : statusState === 'pre'
        ? `Aankomend duel om ${localTipoff} (Belgische tijd).`
        : `${awayTeam.name} op bezoek bij ${homeTeam.name}.`,
    spoilerSafeTeaser:
      statusState === 'pre'
        ? `Aankomend duel om ${localTipoff} (Belgische tijd).`
        : `${awayTeam.name} op bezoek bij ${homeTeam.name}${
            recaps.length > 0 ? ` · ${recaps.length} samenvatting${recaps.length === 1 ? '' : 'en'} beschikbaar` : ''
          }.`,
    youtubeVideoId: primaryRecap ? primaryRecap.videoId : null,
    recaps,
    youtubeSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${awayTeam.name} ${homeTeam.name} highlights ${eventBrusselsDate}`
    )}`,
    topPerformersSpoiler,
    scoreboardLeaders: { away: awayLeaders, home: homeLeaders },
    boxscoreDetailedLoaded: false,
    boxscore: {
      quarters: parsedQuarters || {
        labels: ['Q1', 'Q2', 'Q3', 'Q4', 'T'],
        away: ['-', '-', '-', '-', awayScore],
        home: ['-', '-', '-', '-', homeScore],
      },
      awayPlayers: [],
      homePlayers: [],
    },
    isEspnGame: true,
  };

  // Direct hydrateren vanuit lokale compacte cache indien de boxscore al eerder werd opgehaald
  const cachedCompact = getCachedData<CompactBoxscoreData>(`boxscore_v2_${event.id}`);
  if (cachedCompact && cachedCompact.quarters) {
    return {
      ...baseGame,
      away: { ...baseGame.away, score: cachedCompact.awayScore },
      home: { ...baseGame.home, score: cachedCompact.homeScore },
      boxscoreDetailedLoaded: true,
      boxscore: {
        quarters: cachedCompact.quarters,
        awayPlayers: Array.isArray(cachedCompact.awayPlayers) ? cachedCompact.awayPlayers : [],
        homePlayers: Array.isArray(cachedCompact.homePlayers) ? cachedCompact.homePlayers : [],
      },
    };
  }

  return baseGame;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchEspnRawScoreboardYyyymmdd(yyyymmdd: string, onLog?: (s: string, m: string, ok: boolean) => void) {
  const cacheKey = `scoreboard_${yyyymmdd}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cached = getCachedData<any>(cacheKey);
  if (cached) {
    onLog?.('Scoreboard', `Cache hit voor ${yyyymmdd} (${cached.events?.length || 0} duels)`, true);
    return cached;
  }

  const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${yyyymmdd}`;
  const json = await fetchJsonWithCorsFallback(url, 5500);
  const events = Array.isArray(json?.events) ? json.events : [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hasLive = events.some((ev: any) => ev?.competitions?.[0]?.status?.type?.state === 'in');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allPost = events.length > 0 && events.every((ev: any) => ev?.competitions?.[0]?.status?.type?.state === 'post');
  const ttlMs = hasLive ? 120 * 1000 : allPost ? 6 * 3600 * 1000 : 15 * 60 * 1000;

  setCachedData(cacheKey, json, ttlMs);
  onLog?.('Scoreboard', `ESPN opgehaald voor ${yyyymmdd}: ${events.length} duels`, true);
  return json;
}

export async function fetchEspnScoreboardForDate(
  belgianDateStr: string,
  onLog?: (s: string, m: string, ok: boolean) => void
) {
  const targetDate = belgianDateStr || getDefaultBrusselsDateStr();
  const prevUsDate = shiftIsoDate(targetDate, -1).replace(/-/g, '');
  const sameUsDate = targetDate.replace(/-/g, '');

  const [prevJson, currJson] = await Promise.all([
    fetchEspnRawScoreboardYyyymmdd(prevUsDate, onLog).catch(() => null),
    fetchEspnRawScoreboardYyyymmdd(sameUsDate, onLog).catch(() => null),
  ]);

  if (!prevJson && !currJson) {
    throw new Error('ESPN Scoreboard niet bereikbaar');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const combinedEvents: any[] = [];
  const seenEventIds = new Set<string>();

  [...(prevJson?.events || []), ...(currJson?.events || [])].forEach((ev) => {
    if (!ev || !ev.id || seenEventIds.has(ev.id)) return;
    seenEventIds.add(ev.id);
    if (ev.date) {
      const dt = new Date(ev.date);
      if (!Number.isNaN(dt.getTime()) && getBrusselsIsoDateFromDate(dt) !== targetDate) {
        return;
      }
    }
    combinedEvents.push(ev);
  });

  combinedEvents.sort((a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime());
  onLog?.('Scoreboard', `Belgische dag ${targetDate}: ${combinedEvents.length} duels`, true);
  return { events: combinedEvents };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseEspnSummaryBoxscore(summaryJson: any, game: GameItem) {
  const comp = summaryJson?.header?.competitions?.[0];
  const competitors = comp?.competitors || [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const awayComp = competitors.find((c: any) => c.homeAway === 'away');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const homeComp = competitors.find((c: any) => c.homeAway === 'home');

  const awayScore = awayComp?.score !== undefined && awayComp?.score !== '' ? Number(awayComp.score) : game.away.score;
  const homeScore = homeComp?.score !== undefined && homeComp?.score !== '' ? Number(homeComp.score) : game.home.score;
  const parsedQuarters = parseEspnQuartersFromCompetitors(awayComp, homeComp, awayScore, homeScore);
  const boxPlayersGroups = Array.isArray(summaryJson?.boxscore?.players) ? summaryJson.boxscore.players : [];

  const extractRoster = (teamId: string): BoxscorePlayer[] => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const group = boxPlayersGroups.find((g: any) => {
      const abbr = String(g.team?.abbreviation || '').toUpperCase();
      const mapped = ESPN_ABBR_ALIASES[abbr] || abbr;
      return mapped === teamId || abbr === teamId;
    });
    const statBlock = group?.statistics?.[0];
    if (!statBlock || !Array.isArray(statBlock.labels) || !Array.isArray(statBlock.athletes)) return [];

    const labels: string[] = statBlock.labels.map((l: string) => String(l).toUpperCase());
    const idxMap = {
      min: labels.indexOf('MIN'),
      pts: labels.indexOf('PTS'),
      reb: labels.indexOf('REB'),
      ast: labels.indexOf('AST'),
      stl: labels.indexOf('STL'),
      blk: labels.indexOf('BLK'),
      fg: labels.indexOf('FG'),
      threePt: labels.indexOf('3PT'),
    };
    const readStat = (statsArr: string[], idx: number, fallback = '-') =>
      idx >= 0 && statsArr[idx] !== undefined ? statsArr[idx] : fallback;

    return statBlock.athletes
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((a: any) => !a.didNotPlay)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((a: any): BoxscorePlayer => {
        const s = Array.isArray(a.stats) ? a.stats : [];
        return {
          name: a.athlete?.displayName || a.athlete?.shortName || 'Speler',
          shortName: a.athlete?.shortName || a.athlete?.displayName || 'Speler',
          pos: a.athlete?.position?.abbreviation || '-',
          starter: Boolean(a.starter),
          min: readStat(s, idxMap.min, '0'),
          pts: Number(readStat(s, idxMap.pts, '0')) || 0,
          reb: Number(readStat(s, idxMap.reb, '0')) || 0,
          ast: Number(readStat(s, idxMap.ast, '0')) || 0,
          stl: Number(readStat(s, idxMap.stl, '0')) || 0,
          blk: Number(readStat(s, idxMap.blk, '0')) || 0,
          fg: readStat(s, idxMap.fg, '-'),
          threePt: readStat(s, idxMap.threePt, '-'),
        };
      })
      .sort((a: BoxscorePlayer, b: BoxscorePlayer) => b.pts - a.pts || b.reb - a.reb);
  };

  return {
    awayScore,
    homeScore,
    quarters: parsedQuarters || game.boxscore.quarters,
    awayPlayers: extractRoster(game.away.id),
    homePlayers: extractRoster(game.home.id),
  };
}

export interface CompactBoxscoreData {
  awayScore: number | string;
  homeScore: number | string;
  quarters: BoxscoreQuarters;
  awayPlayers: BoxscorePlayer[];
  homePlayers: BoxscorePlayer[];
}

export async function fetchEspnSummaryBoxscore(
  game: GameItem,
  forceRefresh = false
): Promise<CompactBoxscoreData | null> {
  if (!game.espnEventId) return null;
  const cacheKey = `boxscore_v2_${game.espnEventId}`;
  if (!forceRefresh) {
    const cachedCompact = getCachedData<CompactBoxscoreData>(cacheKey);
    if (cachedCompact && cachedCompact.quarters) {
      return cachedCompact;
    }
  }

  const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${encodeURIComponent(game.espnEventId)}`;
  const summaryJson = await fetchJsonWithCorsFallback(url, 6000);
  const parsed = parseEspnSummaryBoxscore(summaryJson, game);
  const compact: CompactBoxscoreData = {
    awayScore: parsed.awayScore,
    homeScore: parsed.homeScore,
    quarters: parsed.quarters,
    awayPlayers: parsed.awayPlayers,
    homePlayers: parsed.homePlayers,
  };
  const ttlMs = game.statusState === 'in' ? 90 * 1000 : 24 * 3600 * 1000;
  setCachedData(cacheKey, compact, ttlMs);
  return compact;
}

export async function prefetchMissingBoxscoresForGames(
  games: GameItem[],
  concurrency = 3,
  onGameHydrated?: (updatedGame: GameItem) => void,
  onLog?: (s: string, m: string, ok: boolean) => void
): Promise<void> {
  const queue = games.filter(
    (g) => g.isEspnGame && g.espnEventId && g.statusState === 'post' && !g.boxscoreDetailedLoaded
  );
  if (queue.length === 0) return;

  let index = 0;
  const worker = async () => {
    while (index < queue.length) {
      const current = queue[index++];
      if (!current) continue;
      try {
        const parsed = await fetchEspnSummaryBoxscore(current, false);
        if (parsed && onGameHydrated) {
          const updated = enrichGameWithBadges({
            ...current,
            away: { ...current.away, score: parsed.awayScore },
            home: { ...current.home, score: parsed.homeScore },
            boxscoreDetailedLoaded: true,
            boxscore: {
              quarters: parsed.quarters,
              awayPlayers: parsed.awayPlayers,
              homePlayers: parsed.homePlayers,
            },
          });
          onGameHydrated(updated);
        }
      } catch (err) {
        onLog?.('Boxscore Prefetch', `Mislukt voor ${current.id}: ${(err as Error).message || err}`, false);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));
}

export async function fetchTeamScheduleGames(
  teamId: string,
  rssGames: GameItem[],
  channelLabel: string,
  forceRefresh = false,
  onLog?: (s: string, m: string, ok: boolean) => void
): Promise<GameItem[]> {
  const team = NBA_TEAM_BRANDING[teamId];
  if (!team) return [];
  const cacheKey = `team_schedule_${team.id}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let scheduleJson = !forceRefresh ? getCachedData<any>(cacheKey) : null;
  if (!scheduleJson) {
    const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${encodeURIComponent(team.espnSlug)}/schedule`;
    scheduleJson = await fetchJsonWithCorsFallback(url, 6500);
    setCachedData(cacheKey, scheduleJson, 15 * 60 * 1000);
    onLog?.('Team Schema', `ESPN teamschema opgehaald voor ${team.id}`, true);
  } else {
    onLog?.('Team Schema', `Cache hit voor ${team.id}`, true);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const events: any[] = Array.isArray(scheduleJson?.events) ? scheduleJson.events : [];
  const parsedGames = events
    .map((ev) => {
      const evDate = ev?.date ? new Date(ev.date) : null;
      const brusselsDate =
        evDate && !Number.isNaN(evDate.getTime()) ? getBrusselsIsoDateFromDate(evDate) : getDefaultBrusselsDateStr();
      return parseEspnEventToGame(ev, rssGames, channelLabel, brusselsDate);
    })
    .filter((g): g is GameItem => g !== null && (g.statusState === 'post' || g.statusState === 'in'))
    .map((g) => enrichGameWithBadges(g));

  parsedGames.sort((a, b) => (b.pubTimestamp || 0) - (a.pubTimestamp || 0));
  return parsedGames;
}

export async function collectBroadRssCandidatesForGame(
  game: GameItem,
  state: AppState,
  selectedDateStr: string,
  preferredType: string,
  failedVideoIds: Set<string>,
  allowLiveFetch = false,
  onLog?: (s: string, m: string, ok: boolean) => void
): Promise<RecapVideoOption[]> {
  const candidates: Array<RecapVideoOption & { relevance: number }> = [];
  const seen = new Set<string>();
  const channels = Object.values(getAllYoutubeChannelsMap(state));
  const dateMs = selectedDateStr ? Date.parse(`${selectedDateStr}T12:00:00Z`) : null;

  const pushCandidate = (videoId: string, rawTitle: string, sourceLabel: string, sourceKind = 'rss') => {
    if (!videoId || seen.has(videoId) || failedVideoIds.has(videoId)) return;
    seen.add(videoId);
    const meta = classifyRecapVideo(rawTitle, sourceLabel);
    let relevance = meta.type === preferredType ? 6 : 3;
    if (/nba official/i.test(sourceLabel || '')) relevance += 1;
    candidates.push({
      videoId,
      rawTitle: rawTitle || '',
      description: '',
      sourceLabel: sourceLabel || 'RSS Feed',
      sourceKind,
      neutralDossierLabel: meta.label,
      neutralKindLabel:
        meta.type === 'extended'
          ? 'Mogelijke uitgebreide recap'
          : meta.type === 'condensed'
            ? 'Mogelijke samenvatting (~15m)'
            : meta.type === 'short'
              ? 'Mogelijke korte recap'
              : meta.type === 'context'
                ? 'Mogelijke nabeschouwing'
                : 'Mogelijke recap',
      relevance,
      ...meta,
    });
  };

  getGameRecaps(game, state).forEach((r) => pushCandidate(r.videoId, r.rawTitle || r.title || '', r.sourceLabel, 'dossier'));

  if (allowLiveFetch) {
    await Promise.all(
      channels.map(async (ch) => {
        const cached = getCachedData<GameItem[]>(`yt_rss_${ch.id}`);
        if (!Array.isArray(cached)) {
          try {
            await fetchChannelRssGames(ch, false, onLog);
          } catch {
            // ignore
          }
        }
      })
    );
  }

  channels.forEach((ch) => {
    const cached = getCachedData<GameItem[]>(`yt_rss_${ch.id}`);
    if (!Array.isArray(cached)) return;
    cached.forEach((item) => {
      const titleLower = (item.rawTitle || '').toLowerCase();
      if (!teamMatchesTextBroad(titleLower, game.away) || !teamMatchesTextBroad(titleLower, game.home) || !item.youtubeVideoId) return;
      if (dateMs && item.pubTimestamp) {
        const diffDays = (item.pubTimestamp - dateMs) / (24 * 3600 * 1000);
        if (diffDays < -2.5 || diffDays > 4.5) return;
      }
      pushCandidate(item.youtubeVideoId, item.rawTitle, `${ch.label} (RSS)`, 'rss');
    });
  });

  FALLBACK_NBA_GAMES.forEach((fg) => {
    const samePair =
      (fg.away.id === game.away.id && fg.home.id === game.home.id) ||
      (fg.away.id === game.home.id && fg.home.id === game.away.id);
    if (samePair && fg.youtubeVideoId) {
      pushCandidate(fg.youtubeVideoId, fg.rawTitle, fg.sourceLabel, 'rss');
    }
  });

  candidates.sort((a, b) => b.relevance - a.relevance);
  return candidates.slice(0, 5);
}

function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').trim();
}

function normalizeEpisodeMatchKey(title: string): string {
  return (title || '')
    .toLowerCase()
    .replace(/['’`\s\-_.,!?|()[\]:]+/g, '')
    .slice(0, 28);
}

function hashStringDeterministic(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function formatPodcastDuration(rawDur: string | undefined): string {
  const val = (rawDur || '').trim();
  if (!val) return 'Audio';
  if (/^\d+$/.test(val)) {
    const totalSec = Number(val);
    if (Number.isFinite(totalSec) && totalSec > 0) {
      const mins = Math.round(totalSec / 60);
      return mins >= 60 ? `${Math.floor(mins / 60)}u ${mins % 60}m` : `${mins} min`;
    }
  }
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(val)) {
    const parts = val.split(':').map(Number);
    if (parts.length === 3) {
      const mins = parts[0] * 60 + parts[1];
      return mins >= 60 ? `${Math.floor(mins / 60)}u ${mins % 60}m` : `${mins} min`;
    }
    return `${parts[0]} min`;
  }
  return val;
}

export function getCurrentNbaSeasonStartTimestamp(): number {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth(); // 0-indexed: 9 = October
  const seasonStartYear = m >= 9 ? y : y - 1;
  return Date.UTC(seasonStartYear, 9, 1, 0, 0, 0);
}

export function isTacticalXoEpisode(ep: {
  feedId?: string;
  showName?: string;
  title?: string;
  description?: string;
}): boolean {
  if (ep.feedId === 'xo-dennis-xhaet') {
    // Sluit eventuele niet-basketbal uitstapjes (zoals NFL) niet onterecht in als X&O NBA tactiek als NFL expliciet in titel staat
    if (/\bnfl\b/i.test(ep.title || '')) return false;
    return true;
  }
  const haystack = `${ep.showName || ''} ${ep.title || ''} ${ep.description || ''}`;
  return /\b(x\s*[&+]\s*o|x's\s*(?:and|&)\s*o's|xs\s*(?:and|&)\s*os|tactiek|tactical|film\s*room|breakdown|scheme|xs\s*and\s*os)\b/i.test(
    haystack
  );
}

async function fetchEpisodesForSingleFeed(
  feed: PodcastFeedConfig,
  forceRefresh: boolean,
  onLog?: (s: string, m: string, ok: boolean) => void
): Promise<PodcastEpisode[]> {
  const filterKey = hashStringDeterministic(`${feed.audioRssUrl}|${feed.youtubeRssUrl}|${feed.titleFilter}`);
  const cacheKey = `podcast_feed_v2_${feed.id}_${filterKey}`;

  if (!forceRefresh) {
    const cached = getCachedData<PodcastEpisode[]>(cacheKey);
    if (Array.isArray(cached) && cached.length > 0) {
      onLog?.('Podcast Cache', `Cache hit ${feed.name}: ${cached.length} afleveringen`, true);
      return cached;
    }
  }

  const audioItems: RssFeedItem[] = [];
  const youtubeItems: Array<RssFeedItem & { videoId: string }> = [];

  if (feed.audioRssUrl) {
    try {
      const audioData = await fetchRssViaProxy(feed.audioRssUrl, 7500, onLog, true);
      (audioData.items || []).forEach((item) => {
        const audioUrl = item.enclosure?.link || item.enclosure?.url || '';
        if (!audioUrl) return;
        if (!matchesTitleKeyword(item.title, feed.titleFilter)) return;
        audioItems.push(item);
      });
    } catch (err) {
      onLog?.('Podcast Audio', `Fout bij ${feed.name}: ${(err as Error).message || err}`, false);
    }
  }

  if (feed.youtubeRssUrl) {
    const normalizedYtUrl = normalizeYoutubeRssUrl(feed.youtubeRssUrl);
    try {
      const ytData = await fetchRssViaProxy(normalizedYtUrl, 5500, onLog, true);
      (ytData.items || []).forEach((item) => {
        if (!matchesTitleKeyword(item.title, feed.titleFilter)) return;
        const videoId = extractYouTubeId(item.link || item.guid);
        if (!videoId) return;
        youtubeItems.push({ ...item, videoId });
      });
    } catch (err) {
      onLog?.('Podcast YouTube', `Fout bij ${feed.name}: ${(err as Error).message || err}`, false);
    }
  }

  const feedEpisodes: PodcastEpisode[] = [];
  const usedYtIds = new Set<string>();

  audioItems.slice(0, 80).forEach((item) => {
    const audioKey = normalizeEpisodeMatchKey(item.title);
    const matchedYt = youtubeItems.find((yt) => {
      const ytKey = normalizeEpisodeMatchKey(yt.title);
      return ytKey === audioKey || ytKey.includes(audioKey.slice(0, 14)) || audioKey.includes(ytKey.slice(0, 14));
    });
    if (matchedYt) usedYtIds.add(matchedYt.videoId);

    const inlineYtId = matchedYt?.videoId || extractYouTubeId(item.link) || extractYouTubeId(item.description) || '';
    const pub = item.pubDate ? new Date(item.pubDate) : null;
    const pubTimestamp = pub && !Number.isNaN(pub.getTime()) ? pub.getTime() : null;
    const dateStr =
      pub && !Number.isNaN(pub.getTime())
        ? pub.toLocaleDateString('nl-BE', { day: '2-digit', month: 'short', year: 'numeric' })
        : 'Recent';

    const audioUrl = item.enclosure?.link || item.enclosure?.url || '';
    const plainDesc = stripHtmlToPlainText(item.description);
    const epId = `pod-${feed.id}-${hashStringDeterministic(item.guid || audioUrl || item.title)}`;

    const ep: PodcastEpisode = {
      id: epId,
      feedId: feed.id,
      showName: feed.name,
      language: feed.language,
      title: item.title || 'Aflevering',
      titleFilterUsed: feed.titleFilter || '',
      description: plainDesc.slice(0, 320) + (plainDesc.length > 320 ? '...' : ''),
      pubDateFormatted: dateStr,
      pubTimestamp,
      duration: formatPodcastDuration(item.enclosure?.duration),
      audioUrl,
      youtubeVideoId: inlineYtId,
    };
    ep.isTacticalXo = isTacticalXoEpisode(ep);
    feedEpisodes.push(ep);
  });

  youtubeItems.slice(0, 30).forEach((yt) => {
    if (usedYtIds.has(yt.videoId)) return;
    const pub = yt.pubDate ? new Date(yt.pubDate) : null;
    const pubTimestamp = pub && !Number.isNaN(pub.getTime()) ? pub.getTime() : null;
    const dateStr =
      pub && !Number.isNaN(pub.getTime())
        ? pub.toLocaleDateString('nl-BE', { day: '2-digit', month: 'short', year: 'numeric' })
        : 'Recent';

    const plainDesc = stripHtmlToPlainText(yt.description || 'YouTube podcast aflevering.');
    const ep: PodcastEpisode = {
      id: `pod-${feed.id}-yt-${yt.videoId}`,
      feedId: feed.id,
      showName: feed.name,
      language: feed.language,
      title: yt.title || 'Video Aflevering',
      titleFilterUsed: feed.titleFilter || '',
      description: plainDesc.slice(0, 320) + (plainDesc.length > 320 ? '...' : ''),
      pubDateFormatted: dateStr,
      pubTimestamp,
      duration: 'YouTube Video',
      audioUrl: '',
      youtubeVideoId: yt.videoId,
    };
    ep.isTacticalXo = isTacticalXoEpisode(ep);
    feedEpisodes.push(ep);
  });

  feedEpisodes.sort((a, b) => (b.pubTimestamp || 0) - (a.pubTimestamp || 0));
  const capped = feedEpisodes.slice(0, 50);

  if (capped.length > 0) {
    setCachedData(cacheKey, capped, 20 * 60 * 1000);
  }
  return capped;
}

export async function fetchAllPodcastEpisodes(
  feeds: PodcastFeedConfig[],
  forceRefresh = false,
  onLog?: (s: string, m: string, ok: boolean) => void
): Promise<PodcastEpisode[]> {
  const results = await Promise.allSettled(
    feeds.map((feed) => fetchEpisodesForSingleFeed(feed, forceRefresh, onLog))
  );

  const collected: PodcastEpisode[] = [];
  const seenIds = new Set<string>();
  results.forEach((res) => {
    if (res.status !== 'fulfilled') return;
    res.value.forEach((ep) => {
      if (!seenIds.has(ep.id)) {
        seenIds.add(ep.id);
        collected.push(ep);
      }
    });
  });

  collected.sort((a, b) => (b.pubTimestamp || 0) - (a.pubTimestamp || 0));
  return collected;
}

function parseRecordWinPct(recStr: string): number {
  const m = (recStr || '').match(/(\d+)\s*-\s*(\d+)/);
  if (!m) return 0.5;
  const w = Number(m[1]) || 0;
  const l = Number(m[2]) || 0;
  return w + l > 0 ? w / (w + l) : 0.5;
}

function parseStreakBonus(streakStr: string): number {
  const m = (streakStr || '').trim().match(/^([WL])(\d+)$/i);
  if (!m) return 0;
  const count = Math.min(6, Number(m[2]) || 0);
  return m[1].toUpperCase() === 'W' ? count * 0.55 : -count * 0.55;
}

export async function fetchNbaStandings(
  forceRefresh = false,
  onLog?: (s: string, m: string, ok: boolean) => void
): Promise<StandingsData> {
  const cacheKey = 'nba_standings_v1';
  if (!forceRefresh) {
    const cached = getCachedData<StandingsData>(cacheKey);
    if (cached && Array.isArray(cached.east) && cached.east.length > 0) {
      onLog?.('Standen', 'Cache hit voor NBA standen & power ranking', true);
      return cached;
    }
  }

  try {
    const url = 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await fetchJsonWithCorsFallback(url, 6500);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const children: any[] = Array.isArray(json?.children) ? json.children : [];
    if (children.length === 0) throw new Error('Lege standen-respons van ESPN');

    let seasonLabel = 'NBA Stand';

    const parseConferenceEntries = (
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      confObj: any,
      confName: 'Eastern Conference' | 'Western Conference'
    ): StandingTeamRow[] => {
      if (confObj?.standings?.seasonDisplayName) {
        seasonLabel = String(confObj.standings.seasonDisplayName);
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const entries: any[] = Array.isArray(confObj?.standings?.entries) ? confObj.standings.entries : [];

      const rows: StandingTeamRow[] = entries.map((entry, idx) => {
        const rawAbbr = String(entry?.team?.abbreviation || '').toUpperCase().trim();
        const teamId = ESPN_ABBR_ALIASES[rawAbbr] || rawAbbr;
        const brand = getTeamById(teamId);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const stats: any[] = Array.isArray(entry?.stats) ? entry.stats : [];
        const statByName = new Map<string, { value?: number; displayValue?: string }>();
        stats.forEach((s) => {
          if (s?.name) statByName.set(String(s.name), s);
        });

        const wins = Math.round(Number(statByName.get('wins')?.value ?? 0));
        const losses = Math.round(Number(statByName.get('losses')?.value ?? 0));
        const winPct = Number(statByName.get('winPercent')?.value ?? (wins + losses > 0 ? wins / (wins + losses) : 0));
        const seed = Math.round(Number(statByName.get('playoffSeed')?.value ?? idx + 1)) || idx + 1;
        const diff = Number(statByName.get('differential')?.value ?? 0);
        const ppg = Number(statByName.get('avgPointsFor')?.value ?? 0);
        const oppg = Number(statByName.get('avgPointsAgainst')?.value ?? 0);
        const lastTen = String(statByName.get('Last Ten Games')?.displayValue || '-');
        const streak = String(statByName.get('streak')?.displayValue || '-');
        const gamesBehind = String(statByName.get('gamesBehind')?.displayValue || '-');
        const homeRecord = String(statByName.get('Home')?.displayValue || '-');
        const awayRecord = String(statByName.get('Road')?.displayValue || '-');

        const l10Pct = parseRecordWinPct(lastTen);
        const streakBonus = parseStreakBonus(streak);
        const powerScore = Number(
          (winPct * 100 + diff * 2.1 + (l10Pct - 0.5) * 14 + streakBonus).toFixed(2)
        );

        return {
          teamId: brand?.id || teamId,
          teamName: brand?.name || String(entry?.team?.displayName || teamId),
          conference: confName,
          seed,
          wins,
          losses,
          winPct,
          winPctDisplay:
            statByName.get('winPercent')?.displayValue || winPct.toFixed(3).replace(/^0/, ''),
          gamesBehind,
          homeRecord,
          awayRecord,
          lastTen,
          streak,
          ppg,
          oppg,
          diff,
          diffDisplay:
            statByName.get('differential')?.displayValue || (diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1)),
          powerScore,
          powerRank: 1,
        };
      });

      rows.sort((a, b) => a.seed - b.seed || b.winPct - a.winPct);
      return rows;
    };

    const eastObj =
      children.find((c) => /east/i.test(String(c?.name || '')) || String(c?.id) === '5') || children[0];
    const westObj =
      children.find((c) => /west/i.test(String(c?.name || '')) || String(c?.id) === '6') || children[1];

    const east = eastObj ? parseConferenceEntries(eastObj, 'Eastern Conference') : [];
    const west = westObj ? parseConferenceEntries(westObj, 'Western Conference') : [];

    const allWithRank = [...east, ...west]
      .sort((a, b) => b.powerScore - a.powerScore || b.winPct - a.winPct || b.diff - a.diff)
      .map((row, idx) => ({ ...row, powerRank: idx + 1 }));

    const rankByTeamId = new Map<string, number>();
    allWithRank.forEach((r) => rankByTeamId.set(r.teamId, r.powerRank));

    const eastRanked = east.map((r) => ({ ...r, powerRank: rankByTeamId.get(r.teamId) || 1 }));
    const westRanked = west.map((r) => ({ ...r, powerRank: rankByTeamId.get(r.teamId) || 1 }));

    const result: StandingsData = {
      east: eastRanked,
      west: westRanked,
      powerRanking: allWithRank,
      seasonLabel: `${seasonLabel} · Regular Season`,
      updatedAt: new Date().toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' }),
      isFallback: false,
    };

    setCachedData(cacheKey, result, 15 * 60 * 1000);
    onLog?.('Standen', `ESPN standen geladen (${eastRanked.length} East, ${westRanked.length} West)`, true);
    return result;
  } catch (err) {
    onLog?.('Standen', `Fout bij ophalen standen: ${(err as Error).message || err}`, false);
    return buildFallbackStandingsData();
  }
}
