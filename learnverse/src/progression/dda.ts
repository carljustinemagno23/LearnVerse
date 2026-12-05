import {
  MasteryResult,
  ProgressState,
  STAGES,
  STAGE_INDEX,
  Stage,
  StageStat,
  Tier,
  TIER_INDEX,
  TIERS,
} from './types';
import { PROGRESSION_CONFIG } from './config';

/** Correct answers in a row needed to raise the difficulty stage. */
export const CORRECT_STREAK_TO_RAISE = PROGRESSION_CONFIG.dda.correctToRaise;
/** Wrong answers in a row needed to lower the difficulty stage. */
export const WRONG_STREAK_TO_LOWER = PROGRESSION_CONFIG.dda.incorrectToLower;
/** Sliding window used for the accuracy check. */
export const MASTERY_WINDOW = PROGRESSION_CONFIG.mastery.accuracyWindow;
/** Required accuracy across the sliding window. */
export const MASTERY_ACCURACY = PROGRESSION_CONFIG.mastery.accuracyRequired;

/** A new level attempt always starts at Easy while retaining its current location. */
export function startLevelState(state: ProgressState): ProgressState {
  return {
    ...state,
    stage: 'Easy',
    consecutiveCorrect: 0,
    consecutiveIncorrect: 0,
  };
}

export interface MasteryAdvance {
  state: ProgressState;
  unlockedTier: Tier | null;
  gameCompleted: boolean;
}

/** Apply the ordered level/tier transition after mastery has been recorded. */
export function advanceAfterMastery(state: ProgressState): MasteryAdvance {
  if (state.level < 10) {
    return {
      state: { ...startLevelState(state), level: state.level + 1 },
      unlockedTier: null,
      gameCompleted: false,
    };
  }

  const tierIndex = TIER_INDEX[state.tier];
  if (tierIndex < TIERS.length - 1) {
    const unlockedTier = TIERS[tierIndex + 1];
    return {
      state: startLevelState({ ...state, tier: unlockedTier, level: 1 }),
      unlockedTier,
      gameCompleted: false,
    };
  }

  return { state, unlockedTier: null, gameCompleted: true };
}

export function stageUp(stage: Stage): Stage {
  const index = STAGE_INDEX[stage];
  return STAGES[Math.min(index + 1, STAGES.length - 1)];
}

export function stageDown(stage: Stage): Stage {
  const index = STAGE_INDEX[stage];
  return STAGES[Math.max(index - 1, 0)];
}

export interface AnswerOutcome {
  state: ProgressState;
  /** 'up' or 'down' when the streak threshold was reached and moved the stage. */
  stageChange: 'up' | 'down' | null;
  /** True when the DDA correct-answer threshold is reached. */
  stageThresholdReached: boolean;
  /** True when the wrong-answer streak threshold was reached. */
  reshuffle: boolean;
}

/**
 * Applies one answer to the live progress state.
 *
 * Rule A: 5 correct in a row -> Easy>Normal>Hard, then reset the correct counter.
 * Rule B: 3 wrong in a row   -> Hard>Normal>Easy, then reset the wrong counter.
 * Rule C: otherwise keep the current stage.
 *
 * Boundaries never move outside Easy..Hard. At a boundary the streak counter is
 * still reset so it keeps monitoring from zero.
 */
export function applyAnswer(state: ProgressState, isCorrect: boolean): AnswerOutcome {
  if (isCorrect) {
    const nextCorrect = state.consecutiveCorrect + 1;
    const reached = nextCorrect >= CORRECT_STREAK_TO_RAISE;
    const stageThresholdReached = nextCorrect === CORRECT_STREAK_TO_RAISE;
    let stage = state.stage;
    let stageChange: 'up' | 'down' | null = null;

    if (reached) {
      const raised = stageUp(stage);
      if (raised !== stage) {
        stage = raised;
        stageChange = 'up';
      }
    }

    return {
      state: {
        ...state,
        stage,
        consecutiveCorrect: reached ? 0 : nextCorrect,
        consecutiveIncorrect: 0,
      },
      stageChange,
      stageThresholdReached,
      reshuffle: false,
    };
  }

  const nextWrong = state.consecutiveIncorrect + 1;
  const reached = nextWrong >= WRONG_STREAK_TO_LOWER;
  let stage = state.stage;
  let stageChange: 'up' | 'down' | null = null;

  if (reached) {
    const lowered = stageDown(stage);
    if (lowered !== stage) {
      stage = lowered;
      stageChange = 'down';
    }
  }

  return {
    state: {
      ...state,
      stage,
      consecutiveCorrect: 0,
      consecutiveIncorrect: reached ? 0 : nextWrong,
    },
    stageChange,
    stageThresholdReached: false,
    reshuffle: reached,
  };
}

/**
 * A level is mastered after at least one answer at Hard and at least 80%
 * accuracy across the configured recent-answer window.
 */
export function evaluateMastery(stats: StageStat[], recentResults: boolean[]): MasteryResult {
  const stageAttempts: Record<Stage, number> = { Easy: 0, Normal: 0, Hard: 0 };
  const stageCorrect: Record<Stage, number> = { Easy: 0, Normal: 0, Hard: 0 };

  for (const stat of stats) {
    stageAttempts[stat.stage] = stat.attempted;
    stageCorrect[stat.stage] = stat.correct;
  }

  const window = recentResults.slice(-MASTERY_WINDOW);
  const correctInWindow = window.filter(Boolean).length;
  const recentAccuracy = window.length > 0 ? correctInWindow / window.length : 0;
  const reasons: string[] = [];

  if (window.length < MASTERY_WINDOW) {
    reasons.push(`Answer ${MASTERY_WINDOW - window.length} more question(s) for the accuracy window.`);
  }

  if (recentAccuracy < MASTERY_ACCURACY) {
    reasons.push(`Reach 80% accuracy across the last ${MASTERY_WINDOW} answers.`);
  }

  if (stageAttempts.Hard < 1) {
    reasons.push('Answer at least one question at Hard difficulty.');
  }

  return {
    mastered: reasons.length === 0,
    stageAttempts,
    stageCorrect,
    recentCount: window.length,
    recentAccuracy,
    hardCorrect: stageCorrect.Hard,
    reasons,
  };
}
