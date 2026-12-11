import type { Tier } from '../progression/types';

/**
 * One navigation param list for every mini-game route. The three game screens
 * share it so `GameRouteScreen` can hand the same props to any of them, and so
 * a game can open the Hint Shop when the learner runs out of hints.
 */
export type GameParamList = {
  Game: { gameId: string; tier?: Tier; level?: number } | undefined;
  Celebration: {
    gameTitle?: string;
    level?: number;
    pointsAwarded?: number;
    message?: string;
    gameId?: string;
    tier?: Tier;
    nextTier?: Tier;
    nextLevel?: number;
    trophyIds?: string[];
  } | undefined;
  LearningPath: { gameId: string } | undefined;
  HintShop: undefined;
};
