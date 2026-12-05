import { PROGRESSION_CONFIG } from './config';

export const POINTS_PER_WIN = PROGRESSION_CONFIG.points.perWin;
export const POINTS_STREAK_INTERVAL = PROGRESSION_CONFIG.points.streakInterval;
export const POINTS_STREAK_BONUS = PROGRESSION_CONFIG.points.streakBonus;

/** Returns the reward for this answer using the preceding learner-wide win streak. */
export function pointsAwardForAnswer(isCorrect: boolean, consecutiveWinsBefore: number): number {
  if (!isCorrect) return 0;
  const nextStreak = Math.max(0, Math.floor(consecutiveWinsBefore)) + 1;
  const earnsBonus = nextStreak % POINTS_STREAK_INTERVAL === 0;
  return POINTS_PER_WIN + (earnsBonus ? POINTS_STREAK_BONUS : 0);
}
