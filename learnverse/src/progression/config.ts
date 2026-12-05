/** Prototype values. DDA/level thresholds still require teacher/pilot validation. */
export const PROGRESSION_CONFIG = {
  dda: { correctToRaise: 5, incorrectToLower: 3 },
  mastery: { accuracyWindow: 15, accuracyRequired: 0.8 },
  points: { perWin: 1, streakInterval: 5, streakBonus: 2 },
  dailyGoalGames: 3,
} as const;
