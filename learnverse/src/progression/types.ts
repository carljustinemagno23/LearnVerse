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

export interface ProgressState {
  tier: Tier;
  level: number;
  stage: Stage;
  barSegments: number;
  consecutiveCorrect: number;
  consecutiveIncorrect: number;
}

