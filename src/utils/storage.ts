import type { GameId } from '../types/games';

export interface GameStat {
  played: number;
  wins: number;
  bestScore?: number;
  lastPlayedAt?: string;
}

export type StatsMap = Partial<Record<GameId, GameStat>>;

export interface PlayerProfile {
  points: number;
  peakPoints: number;
  winStreak: number;
  lossStreak: number;
  lastDelta: number;
}

export interface RankInfo {
  label: string;
  colorClass: string;
  minPoints: number;
  nextPoints: number | null;
}

const STATS_KEY = 'ludosalon_stats_v1';
const PROFILE_KEY = 'ludosalon_profile_v1';
const STARTING_POINTS = 100;

export const POINTS_CHANGED_EVENT = 'ludosalon-points-changed';

let lastRecordSig: { gameId: GameId; won: boolean; time: number } | null = null;

export function getRankInfo(points: number): RankInfo {
  if (points >= 2000) {
    return { label: 'Diamant', colorClass: 'text-cyan-300', minPoints: 2000, nextPoints: null };
  }
  if (points >= 1000) {
    return { label: 'Platine', colorClass: 'text-indigo-300', minPoints: 1000, nextPoints: 2000 };
  }
  if (points >= 500) {
    return { label: 'Or', colorClass: 'text-amber-300', minPoints: 500, nextPoints: 1000 };
  }
  if (points >= 200) {
    return { label: 'Argent', colorClass: 'text-slate-200', minPoints: 200, nextPoints: 500 };
  }
  return { label: 'Bronze', colorClass: 'text-orange-300', minPoints: 0, nextPoints: 200 };
}

export function getPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      return {
        points: STARTING_POINTS,
        peakPoints: STARTING_POINTS,
        winStreak: 0,
        lossStreak: 0,
        lastDelta: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      points: typeof parsed.points === 'number' ? Math.max(0, parsed.points) : STARTING_POINTS,
      peakPoints: typeof parsed.peakPoints === 'number' ? Math.max(STARTING_POINTS, parsed.peakPoints) : STARTING_POINTS,
      winStreak: typeof parsed.winStreak === 'number' ? parsed.winStreak : 0,
      lossStreak: typeof parsed.lossStreak === 'number' ? parsed.lossStreak : 0,
      lastDelta: typeof parsed.lastDelta === 'number' ? parsed.lastDelta : 0,
    };
  } catch {
    return {
      points: STARTING_POINTS,
      peakPoints: STARTING_POINTS,
      winStreak: 0,
      lossStreak: 0,
      lastDelta: 0,
    };
  }
}

function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent(POINTS_CHANGED_EVENT, { detail: profile }));
  } catch {
    // ignore storage errors
  }
}

export function getAllStats(): StatsMap {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StatsMap;
  } catch {
    return {};
  }
}

export function getGameStats(gameId: GameId): GameStat {
  const all = getAllStats();
  return all[gameId] ?? { played: 0, wins: 0 };
}

export function recordGameResult(
  gameId: GameId,
  won: boolean,
  score?: number,
  lowerIsBetter: boolean = false
): GameStat {
  const now = Date.now();
  if (
    lastRecordSig &&
    lastRecordSig.gameId === gameId &&
    lastRecordSig.won === won &&
    now - lastRecordSig.time < 1500
  ) {
    return getGameStats(gameId);
  }
  lastRecordSig = { gameId, won, time: now };

  const all = getAllStats();
  const prev = all[gameId] ?? { played: 0, wins: 0 };

  let nextBest = prev.bestScore;
  if (score !== undefined) {
    if (nextBest === undefined) {
      nextBest = score;
    } else if (lowerIsBetter) {
      nextBest = Math.min(nextBest, score);
    } else {
      nextBest = Math.max(nextBest, score);
    }
  }

  const updated: GameStat = {
    played: prev.played + 1,
    wins: prev.wins + (won ? 1 : 0),
    bestScore: nextBest,
    lastPlayedAt: new Date().toISOString(),
  };

  all[gameId] = updated;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }

  // Update escalating points balance
  const prof = getPlayerProfile();
  let nextProfile: PlayerProfile;
  if (won) {
    const nextWinStreak = prof.winStreak + 1;
    // Base +25 pts +5 pts per consecutive win (up to +75 pts per win)
    const gained = 25 + Math.min(nextWinStreak - 1, 10) * 5;
    const nextPoints = prof.points + gained;
    nextProfile = {
      points: nextPoints,
      peakPoints: Math.max(prof.peakPoints, nextPoints),
      winStreak: nextWinStreak,
      lossStreak: 0,
      lastDelta: gained,
    };
  } else {
    const nextLossStreak = prof.lossStreak + 1;
    // Base -15 pts -5 pts per consecutive loss (up to -45 pts per loss)
    const penalty = 15 + Math.min(nextLossStreak - 1, 6) * 5;
    const nextPoints = Math.max(0, prof.points - penalty);
    nextProfile = {
      points: nextPoints,
      peakPoints: prof.peakPoints,
      winStreak: 0,
      lossStreak: nextLossStreak,
      lastDelta: -(prof.points - nextPoints),
    };
  }
  savePlayerProfile(nextProfile);

  return updated;
}

export function resetAllStats(): void {
  try {
    localStorage.removeItem(STATS_KEY);
    const resetProfile: PlayerProfile = {
      points: STARTING_POINTS,
      peakPoints: STARTING_POINTS,
      winStreak: 0,
      lossStreak: 0,
      lastDelta: 0,
    };
    savePlayerProfile(resetProfile);
  } catch {
    // ignore
  }
}
