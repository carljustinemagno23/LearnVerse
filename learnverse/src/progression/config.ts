export const PROGRESSION_CONFIG = {
  dda: {
    barStart: 0,
    barMin: 0,
    barMax: 12,
    passSegments: 9,
    easyMax: 3,
    mediumMax: 7,
    onCorrect: 1,
    onWrong: -1,
    questionsPerLevel: 12,
  },
  mastery: { accuracyWindow: 12, accuracyRequired: 0.75 },
  points: { perWin: 1, streakInterval: 5, streakBonus: 2 },
  dailyGoalGames: 3,
} as const;
