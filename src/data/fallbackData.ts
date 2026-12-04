import type { GameItem, PodcastEpisode, StandingTeamRow, StandingsData } from '../types';
import { NBA_TEAMS } from './nbaTeams';

export const FALLBACK_NBA_GAMES: GameItem[] = [
  {
    id: 'nba-real-bos-den',
    sourceLabel: 'NBA Official (Fallback)',
    rawTitle: 'CELTICS at NUGGETS | FULL GAME HIGHLIGHTS | OT Thriller',
    away: { id: 'BOS', name: 'Boston Celtics', record: '11-3', score: 124 },
    home: { id: 'DEN', name: 'Denver Nuggets', record: '10-4', score: 121 },
    status: 'Final · OT',
    statusState: 'post',
    arena: 'Ball Arena, Denver',
    tipoff: 'Afgelopen nacht',
    durationRecap: '9:42 Full Highlights',
    teaser: 'Zenuwslopende clash met verlenging tussen Boston en Denver.',
    youtubeVideoId: 'HX-mNTYf4x8',
    topPerformersSpoiler: 'J. Tatum: 38 PTS, 9 REB · N. Jokić: 34 PTS, 14 REB, 11 AST',
    boxscore: {
      quarters: { labels: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', 'T'], away: [29, 27, 30, 26, 12, 124], home: [31, 25, 28, 28, 9, 121] },
      awayPlayers: [
        { name: 'Jayson Tatum', pos: 'F', min: 42, pts: 38, reb: 9, ast: 6, stl: 2, blk: 1 },
        { name: 'Jaylen Brown', pos: 'G-F', min: 39, pts: 27, reb: 5, ast: 4, stl: 1, blk: 0 },
        { name: 'Derrick White', pos: 'G', min: 37, pts: 19, reb: 4, ast: 7, stl: 2, blk: 2 },
        { name: 'Kristaps Porziņģis', pos: 'C', min: 33, pts: 21, reb: 8, ast: 2, stl: 0, blk: 3 },
        { name: 'Jrue Holiday', pos: 'G', min: 35, pts: 11, reb: 6, ast: 6, stl: 3, blk: 1 },
      ],
      homePlayers: [
        { name: 'Nikola Jokić', pos: 'C', min: 41, pts: 34, reb: 14, ast: 11, stl: 2, blk: 1 },
        { name: 'Jamal Murray', pos: 'G', min: 38, pts: 29, reb: 4, ast: 7, stl: 1, blk: 0 },
        { name: 'Aaron Gordon', pos: 'F', min: 35, pts: 22, reb: 7, ast: 3, stl: 1, blk: 2 },
        { name: 'Michael Porter Jr.', pos: 'F', min: 32, pts: 18, reb: 6, ast: 1, stl: 0, blk: 1 },
        { name: 'Christian Braun', pos: 'G', min: 31, pts: 12, reb: 5, ast: 2, stl: 2, blk: 0 },
      ],
    },
  },
  {
    id: 'nba-real-uta-lal',
    sourceLabel: 'NBA Official (Fallback)',
    rawTitle: 'JAZZ at LAKERS | 50 PTS Showtime | FULL GAME HIGHLIGHTS',
    away: { id: 'UTA', name: 'Utah Jazz', record: '4-10', score: 118 },
    home: { id: 'LAL', name: 'Los Angeles Lakers', record: '10-4', score: 126 },
    status: 'Final',
    statusState: 'post',
    arena: 'Crypto.com Arena, Los Angeles',
    tipoff: 'Afgelopen nacht',
    durationRecap: '10:05 Full Highlights',
    teaser: 'Aanvallend spektakel in Los Angeles met een historische scoringsavond.',
    youtubeVideoId: 'VydiM2VuElM',
    topPerformersSpoiler: 'A. Davis: 50 PTS, 12 REB · L. James: 26 PTS, 12 AST',
    boxscore: {
      quarters: { labels: ['Q1', 'Q2', 'Q3', 'Q4', 'T'], away: [30, 28, 31, 29, 118], home: [34, 31, 29, 32, 126] },
      awayPlayers: [
        { name: 'Lauri Markkanen', pos: 'F', min: 37, pts: 31, reb: 8, ast: 3, stl: 1, blk: 1 },
        { name: 'Keyonte George', pos: 'G', min: 35, pts: 24, reb: 4, ast: 8, stl: 1, blk: 0 },
        { name: 'John Collins', pos: 'F-C', min: 32, pts: 20, reb: 9, ast: 2, stl: 0, blk: 2 },
        { name: 'Collin Sexton', pos: 'G', min: 29, pts: 19, reb: 3, ast: 5, stl: 2, blk: 0 },
        { name: 'Walker Kessler', pos: 'C', min: 28, pts: 12, reb: 13, ast: 1, stl: 0, blk: 4 },
      ],
      homePlayers: [
        { name: 'Anthony Davis', pos: 'C-F', min: 39, pts: 50, reb: 12, ast: 3, stl: 2, blk: 4 },
        { name: 'LeBron James', pos: 'F', min: 36, pts: 26, reb: 8, ast: 12, stl: 1, blk: 1 },
        { name: 'Austin Reaves', pos: 'G', min: 34, pts: 21, reb: 4, ast: 6, stl: 1, blk: 0 },
        { name: 'Rui Hachimura', pos: 'F', min: 30, pts: 15, reb: 6, ast: 1, stl: 0, blk: 1 },
        { name: 'Dalton Knecht', pos: 'G-F', min: 27, pts: 14, reb: 3, ast: 2, stl: 1, blk: 0 },
      ],
    },
  },
  {
    id: 'nba-real-phi-orl',
    sourceLabel: 'NBA Official (Fallback)',
    rawTitle: 'EXTENDED: 76ERS at MAGIC | Buzzer Beater & Comeback | FULL GAME HIGHLIGHTS',
    away: { id: 'PHI', name: 'Philadelphia 76ers', record: '6-8', score: 112 },
    home: { id: 'ORL', name: 'Orlando Magic', record: '9-6', score: 114 },
    status: 'Final',
    statusState: 'post',
    arena: 'Kia Center, Orlando',
    tipoff: 'Afgelopen nacht',
    durationRecap: '11:12 Extended Highlights',
    teaser: 'Eastern Conference strijd beslist in de allerlaatste seconden na een late comeback.',
    youtubeVideoId: '2IFgffaqgAQ',
    topPerformersSpoiler: 'P. Banchero: 33 PTS, 9 REB · T. Maxey: 32 PTS, 7 AST',
    boxscore: {
      quarters: { labels: ['Q1', 'Q2', 'Q3', 'Q4', 'T'], away: [31, 29, 27, 25, 112], home: [25, 28, 29, 32, 114] },
      awayPlayers: [
        { name: 'Tyrese Maxey', pos: 'G', min: 39, pts: 32, reb: 4, ast: 7, stl: 2, blk: 0 },
        { name: 'Joel Embiid', pos: 'C', min: 34, pts: 28, reb: 11, ast: 4, stl: 0, blk: 3 },
        { name: 'Paul George', pos: 'F', min: 35, pts: 21, reb: 6, ast: 4, stl: 2, blk: 1 },
        { name: 'Caleb Martin', pos: 'F', min: 30, pts: 13, reb: 5, ast: 2, stl: 1, blk: 0 },
        { name: 'Kelly Oubre Jr.', pos: 'G-F', min: 28, pts: 11, reb: 4, ast: 1, stl: 2, blk: 1 },
      ],
      homePlayers: [
        { name: 'Paolo Banchero', pos: 'F', min: 38, pts: 33, reb: 9, ast: 6, stl: 1, blk: 1 },
        { name: 'Franz Wagner', pos: 'F', min: 36, pts: 27, reb: 6, ast: 5, stl: 2, blk: 1 },
        { name: 'Jalen Suggs', pos: 'G', min: 33, pts: 18, reb: 4, ast: 4, stl: 3, blk: 1 },
        { name: 'Wendell Carter Jr.', pos: 'C', min: 29, pts: 14, reb: 10, ast: 2, stl: 0, blk: 2 },
        { name: 'Kentavious Caldwell-Pope', pos: 'G', min: 30, pts: 12, reb: 3, ast: 2, stl: 2, blk: 0 },
      ],
    },
  },
  {
    id: 'nba-real-phx-sac',
    sourceLabel: 'NBA Official (Fallback)',
    rawTitle: 'SUNS at KINGS | FULL GAME HIGHLIGHTS',
    away: { id: 'PHX', name: 'Phoenix Suns', record: '9-5', score: 115 },
    home: { id: 'SAC', name: 'Sacramento Kings', record: '8-6', score: 108 },
    status: 'Final',
    statusState: 'post',
    arena: 'Golden 1 Center, Sacramento',
    tipoff: 'Afgelopen nacht',
    durationRecap: '9:14 Full Highlights',
    teaser: 'Pacific Division duel tussen Phoenix en Sacramento vol hoogstaand schutterswerk.',
    youtubeVideoId: 'vI7mK5Xx9D8',
    topPerformersSpoiler: 'D. Booker: 35 PTS, 6 AST · D. Fox: 31 PTS, 8 AST',
    boxscore: {
      quarters: { labels: ['Q1', 'Q2', 'Q3', 'Q4', 'T'], away: [29, 30, 28, 28, 115], home: [27, 26, 29, 26, 108] },
      awayPlayers: [
        { name: 'Devin Booker', pos: 'G', min: 38, pts: 35, reb: 4, ast: 6, stl: 1, blk: 0 },
        { name: 'Kevin Durant', pos: 'F', min: 37, pts: 29, reb: 7, ast: 4, stl: 1, blk: 2 },
        { name: 'Bradley Beal', pos: 'G', min: 33, pts: 19, reb: 3, ast: 5, stl: 2, blk: 0 },
        { name: 'Jusuf Nurkić', pos: 'C', min: 28, pts: 12, reb: 13, ast: 4, stl: 0, blk: 1 },
        { name: 'Tyus Jones', pos: 'G', min: 27, pts: 10, reb: 2, ast: 8, stl: 1, blk: 0 },
      ],
      homePlayers: [
        { name: "De'Aaron Fox", pos: 'G', min: 38, pts: 31, reb: 5, ast: 8, stl: 3, blk: 0 },
        { name: 'Domantas Sabonis', pos: 'C', min: 37, pts: 23, reb: 15, ast: 7, stl: 1, blk: 1 },
        { name: 'DeMar DeRozan', pos: 'F', min: 36, pts: 22, reb: 4, ast: 4, stl: 1, blk: 0 },
        { name: 'Keegan Murray', pos: 'F', min: 33, pts: 14, reb: 6, ast: 1, stl: 1, blk: 2 },
        { name: 'Malik Monk', pos: 'G', min: 25, pts: 12, reb: 2, ast: 4, stl: 1, blk: 0 },
      ],
    },
  },
];

export const FALLBACK_PODCAST_EPISODES: PodcastEpisode[] = [
  {
    id: 'xo-fallback-1',
    feedId: 'xo-dennis-xhaet',
    showName: "X & O's · Dennis Xhaët",
    language: 'BE/NL',
    title: "X&O's - Wembanyama Mia",
    titleFilterUsed: 'X & O, X&O',
    description: 'Diepgaande Belgische NBA-analyse met Dennis Xhaët over tactische trends, opvallende rotaties en het spel in de NBA.',
    pubDateFormatted: 'Recent',
    pubTimestamp: Date.now() - 2 * 86400000,
    duration: '58 min',
    audioUrl: 'https://rss.art19.com/episodes/73546dbf-d1c2-480a-afd7-605b7be9365d.mp3',
    youtubeVideoId: 'LHZgj8zerjQ',
    isTacticalXo: true,
  },
  {
    id: 'xo-fallback-2',
    feedId: 'xo-dennis-xhaet',
    showName: "X & O's · Dennis Xhaët",
    language: 'BE/NL',
    title: "X&O'S - Met Flagg en wimpel (Met The Chaotic Three)",
    titleFilterUsed: 'X & O, X&O',
    description: 'Belgische NBA-analyse over rookies, tactische aanpassingen en opvallende reeksen in het Oosten en Westen.',
    pubDateFormatted: 'Vorige week',
    pubTimestamp: Date.now() - 9 * 86400000,
    duration: '56 min',
    audioUrl: 'https://rss.art19.com/episodes/3438306c-1c4c-4e54-b681-05e7380979fc.mp3',
    youtubeVideoId: 'LHZgj8zerjQ',
    isTacticalXo: true,
  },
  {
    id: 'nl-fallback-3',
    feedId: 'de-basketbal-podcast',
    showName: 'De Basketbal Podcast | NBA',
    language: 'NL',
    title: 'De Basketbal Podcast · Weekoverzicht & Verhaallijnen',
    description: 'Nederlandstalige bespreking van de belangrijkste verhaallijnen, rotaties en vormpeilen in de NBA.',
    pubDateFormatted: 'Recent',
    pubTimestamp: Date.now() - 3 * 86400000,
    duration: '52 min',
    audioUrl: '',
    youtubeVideoId: '',
    isTacticalXo: false,
  },
];

export function buildFallbackStandingsData(): StandingsData {
  const eastOrder = ['CLE', 'BOS', 'NYK', 'ORL', 'MIL', 'IND', 'MIA', 'ATL', 'DET', 'CHI', 'BKN', 'PHI', 'TOR', 'CHA', 'WAS'];
  const westOrder = ['OKC', 'MEM', 'HOU', 'DAL', 'DEN', 'GSW', 'LAL', 'LAC', 'MIN', 'SAS', 'PHX', 'SAC', 'POR', 'NOP', 'UTA'];

  const buildRows = (ids: string[], conference: 'Eastern Conference' | 'Western Conference'): StandingTeamRow[] =>
    ids.map((id, i) => {
      const team = NBA_TEAMS.find((t) => t.id === id);
      const wins = Math.max(4, 18 - i);
      const losses = 22 - wins;
      const winPct = wins / (wins + losses);
      const diff = Number(((wins - losses) * 0.65).toFixed(1));
      const ppg = Number((114 + diff * 0.5).toFixed(1));
      const oppg = Number((114 - diff * 0.5).toFixed(1));
      const powerScore = Number((winPct * 100 + diff * 2.2).toFixed(2));
      return {
        teamId: id,
        teamName: team?.name || id,
        conference,
        seed: i + 1,
        wins,
        losses,
        winPct,
        winPctDisplay: winPct.toFixed(3).replace(/^0/, ''),
        gamesBehind: i === 0 ? '-' : String(i),
        homeRecord: `${Math.ceil(wins * 0.58)}-${Math.floor(losses * 0.42)}`,
        awayRecord: `${Math.floor(wins * 0.42)}-${Math.ceil(losses * 0.58)}`,
        lastTen: `${Math.max(2, 8 - Math.floor(i / 2))}-${Math.min(8, 2 + Math.floor(i / 2))}`,
        streak: i < 5 ? `W${(i % 3) + 1}` : `L${(i % 2) + 1}`,
        ppg,
        oppg,
        diff,
        diffDisplay: diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1),
        powerScore,
        powerRank: 1,
      };
    });

  const east = buildRows(eastOrder, 'Eastern Conference');
  const west = buildRows(westOrder, 'Western Conference');
  const powerRanking = [...east, ...west]
    .sort((a, b) => b.powerScore - a.powerScore)
    .map((row, idx) => ({ ...row, powerRank: idx + 1 }));

  return {
    east,
    west,
    powerRanking,
    seasonLabel: 'Offline Voorbeeldstand',
    updatedAt: new Date().toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' }),
    isFallback: true,
  };
}

