export type Tier = 'Beginner' | 'Intermediate' | 'Advanced';
export type Stage = 'Easy' | 'Normal' | 'Hard';

export const TIERS: Tier[] = ['Beginner', 'Intermediate', 'Advanced'];
export const STAGES: Stage[] = ['Easy', 'Normal', 'Hard'];

/** Kid-facing stage names. The database keeps `Normal`. */
export const STAGE_LABELS: Record<Stage, string> = {
  Easy: 'Easy',
  Normal: 'Medium',
  Hard: 'Hard',
};

export const TIER_INDEX: Record<Tier, number> = {
  Beginner: 0,
  Intermediate: 1,
  Advanced: 2,
};

export const STAGE_INDEX: Record<Stage, number> = {
  Easy: 0,
  Normal: 1,
  Hard: 2,
};

export interface StageParams {
  timer_seconds: number;
  choices: number;
  items: number;
  blanks: number;
  extra_tiles: number;
}

export interface ProgressState {
  tier: Tier;
  level: number;
  stage: Stage;
  barSegments: number;
  consecutiveCorrect: number;
  consecutiveIncorrect: number;
}

export interface StageStat {
  stage: Stage;
  attempted: number;
  correct: number;
}

export interface MasteryResult {
  mastered: boolean;
  stageAttempts: Record<Stage, number>;
  stageCorrect: Record<Stage, number>;
  recentCount: number;
  recentAccuracy: number;
  hardCorrect: number;
  reasons: string[];
}

export const DEFAULT_STAGE_PARAMS: StageParams = {
  timer_seconds: 30,
  choices: 3,
  items: 3,
  blanks: 1,
  extra_tiles: 0,
};

export const STAGE_PARAMS_FALLBACK: Record<Stage, StageParams> = {
  Easy: { timer_seconds: 30, choices: 3, items: 3, blanks: 1, extra_tiles: 0 },
  Normal: { timer_seconds: 25, choices: 4, items: 4, blanks: 1, extra_tiles: 1 },
  Hard: { timer_seconds: 20, choices: 5, items: 5, blanks: 2, extra_tiles: 2 },
};
