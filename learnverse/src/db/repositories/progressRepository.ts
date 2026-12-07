import { getDatabase } from '../sqlite';
import type { SqliteDatabase } from '../databaseTypes';
import {
  ProgressState,
  STAGES,
  Stage,
  StageStat,
  TIERS,
  Tier,
} from '../../progression/types';
import { startLevelState } from '../../progression/dda';
import { GRADE3_GAME_REGISTRY } from '../../games/registry';

const PLAYER_ID = 1;

export interface ProgressRow extends ProgressState {
  totalAttempts: number;
  totalCorrect: number;
  bestScore: number;
  highestTierEver: Tier;
  updatedAt: number;
}

export interface TierState {
  tier: Tier;
  unlocked: boolean;
  completed: boolean;
}

export interface LevelState {
  level: number;
  unlocked: boolean;
  completed: boolean;
  bestAccuracy: number;
}

export interface MistakeReviewItem {
  game: string;
  tier: Tier;
  level: number;
  stage: Stage;
  questionId: string;
  lesson: string | null;
  competencyId: string | null;
  source: string | null;
  teacherReviewed: boolean;
  mistakeCount: number;
  lastMissedAt: number;
  payload: Record<string, unknown>;
}

export interface LearnerProgressSummary {
  completedLevels: number;
  gamesStarted: number;
  totalAttempts: number;
  totalCorrect: number;
  accuracy: number;
}

export interface GameAccuracySummary {
  gameId: string;
  title: string;
  attempts: number;
  correct: number;
  accuracy: number;
  bestLevelAccuracy: number;
  difficultyReached: Stage | null;
}

export interface LocalScoreboardSummary {
  nickname: string;
  grade: number;
  points: number;
  totalEarned: number;
  games: GameAccuracySummary[];
}

/** Accuracy and score details for the single learner profile saved on this device. */
export async function getLocalScoreboardSummary(): Promise<LocalScoreboardSummary | null> {
  const db = await getDatabase();
  const learner = await db.getFirstAsync<{
    nickname: string;
    grade: number;
    points: number;
    total_earned: number;
  }>(
    `SELECT l.nickname, l.grade,
            (SELECT COALESCE(SUM(amount), 0) FROM points_ledger WHERE learner_id = l.id) AS points,
            (SELECT COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0)
               FROM points_ledger WHERE learner_id = l.id) AS total_earned
     FROM learners l WHERE l.id = ?;`,
    [PLAYER_ID]
  );
  if (!learner) return null;

  const gameIds = GRADE3_GAME_REGISTRY.map((game) => game.id);
  const gamePlaceholders = gameIds.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{
    game_id: string;
    title: string;
    attempts: number;
    correct: number;
    best_level_accuracy: number;
    difficulty_reached: number | null;
  }>(
    `WITH attempt_totals AS (
       SELECT game_id, COUNT(*) AS attempts, SUM(is_correct) AS correct
       FROM attempts WHERE learner_id = ? GROUP BY game_id
     ), level_bests AS (
       SELECT game_id, MAX(best_accuracy) AS best_level_accuracy
       FROM progress WHERE learner_id = ? GROUP BY game_id
     ), difficulty_bests AS (
       SELECT game_id, MAX(CASE difficulty WHEN 'Easy' THEN 1 WHEN 'Normal' THEN 2 WHEN 'Hard' THEN 3 END) AS difficulty_reached
       FROM attempts WHERE learner_id = ? GROUP BY game_id
     )
     SELECT g.id AS game_id, g.title,
            COALESCE(a.attempts, 0) AS attempts,
            COALESCE(a.correct, 0) AS correct,
            COALESCE(b.best_level_accuracy, 0) AS best_level_accuracy,
            d.difficulty_reached
     FROM games g
     LEFT JOIN attempt_totals a ON a.game_id = g.id
     LEFT JOIN level_bests b ON b.game_id = g.id
     LEFT JOIN difficulty_bests d ON d.game_id = g.id
     WHERE g.id IN (${gamePlaceholders})
     ORDER BY g.sort_order;`,
    [PLAYER_ID, PLAYER_ID, PLAYER_ID, ...gameIds]
  );
  const gameOrder = new Map<string, number>(gameIds.map((gameId, index) => [gameId, index]));
  rows.sort((a, b) => (gameOrder.get(a.game_id) ?? 0) - (gameOrder.get(b.game_id) ?? 0));
  return {
    nickname: learner.nickname,
    grade: learner.grade,
    points: Math.max(0, learner.points),
    totalEarned: learner.total_earned,
    games: rows.map((row) => ({
      gameId: row.game_id,
      title: row.title,
      attempts: row.attempts,
      correct: row.correct,
      accuracy: row.attempts > 0 ? row.correct / row.attempts : 0,
      bestLevelAccuracy: row.best_level_accuracy,
      difficultyReached: row.difficulty_reached === 3 ? 'Hard' : row.difficulty_reached === 2 ? 'Normal' : row.difficulty_reached === 1 ? 'Easy' : null,
    })),
  };
}

/** Aggregated display-only progress for the home screen. */
export async function getLearnerProgressSummary(): Promise<LearnerProgressSummary> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    completed_levels: number;
    games_started: number;
    total_attempts: number;
    total_correct: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM progress WHERE learner_id = ? AND completed = 1) AS completed_levels,
       (SELECT COUNT(*) FROM dda_state WHERE learner_id = ? AND total_attempts > 0) AS games_started,
       (SELECT COUNT(*) FROM attempts WHERE learner_id = ?) AS total_attempts,
       (SELECT COUNT(*) FROM attempts WHERE learner_id = ? AND is_correct = 1) AS total_correct;`,
    [PLAYER_ID, PLAYER_ID, PLAYER_ID, PLAYER_ID]
  );
  const totalAttempts = row?.total_attempts ?? 0;
  const totalCorrect = row?.total_correct ?? 0;
  return {
    completedLevels: row?.completed_levels ?? 0,
    gamesStarted: row?.games_started ?? 0,
    totalAttempts,
    totalCorrect,
    accuracy: totalAttempts > 0 ? totalCorrect / totalAttempts : 0,
  };
}

export async function ensureProgress(game: string, transaction?: SqliteDatabase): Promise<ProgressRow> {
  // INSERT OR IGNORE INTO dda_state ... ; INSERT OR IGNORE INTO progress ...
  const db = transaction ?? await getDatabase();
  await db.runAsync(
    `INSERT OR IGNORE INTO dda_state
       (learner_id, game_id, current_tier, current_level, stage,
        bar_segments, consecutive_correct, consecutive_wrong, total_attempts, total_correct,
        best_score, highest_tier_ever, updated_at)
     VALUES (?, ?, 'Beginner', 1, 'Easy', 0, 0, 0, 0, 0, 0, 'Beginner', ?);`,
    [PLAYER_ID, game, Date.now()]
  );
  await ensureGameProgressRows(db, game);

  return loadProgress(game, db);
}

/** Start or resume the current level attempt at Easy with fresh DDA streaks. */
export async function startLevelAttempt(game: string): Promise<ProgressRow> {
  const db = await getDatabase();
  let started: ProgressRow | null = null;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const current = await ensureProgress(game, transaction);
    const state = startLevelState(current);
    await transaction.runAsync(
      `UPDATE dda_state
       SET stage = ?, bar_segments = ?, consecutive_correct = ?, consecutive_wrong = ?, updated_at = ?
       WHERE learner_id = ? AND game_id = ?;`,
      [state.stage, state.barSegments, state.consecutiveCorrect, state.consecutiveIncorrect, Date.now(), PLAYER_ID, game]
    );
    started = await loadProgress(game, transaction);
  });
  if (!started) throw new Error(`Could not start level for ${game}.`);
  return started;
}

export async function startLevelAt(game: string, tier: Tier, level: number): Promise<ProgressRow> {
  const db = await getDatabase();
  let started: ProgressRow | null = null;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    await ensureProgress(game, transaction);
    await ensureGameProgressRows(transaction, game);
    const state = startLevelState({
      tier,
      level,
      stage: 'Easy',
      barSegments: 0,
      consecutiveCorrect: 0,
      consecutiveIncorrect: 0,
    });
    await transaction.runAsync(
      `UPDATE dda_state
       SET current_tier = ?, current_level = ?, stage = ?, bar_segments = ?,
           consecutive_correct = 0, consecutive_wrong = 0, updated_at = ?
       WHERE learner_id = ? AND game_id = ?;`,
      [tier, level, state.stage, state.barSegments, Date.now(), PLAYER_ID, game]
    );
    started = await loadProgress(game, transaction);
  });
  if (!started) throw new Error(`Could not start ${tier} level ${level}.`);
  return started;
}

async function ensureGameProgressRows(
  db: Awaited<ReturnType<typeof getDatabase>>,
  game: string
): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO progress (learner_id, game_id, tier, level, unlocked)
     SELECT ?, game_id, tier, level, CASE WHEN tier = 'Beginner' AND level = 1 THEN 1 ELSE 0 END
     FROM levels WHERE game_id = ?;`,
    [PLAYER_ID, game]
  );
}

export async function loadProgress(game: string, transaction?: SqliteDatabase): Promise<ProgressRow> {
  // SELECT ... FROM dda_state WHERE learner_id = ? AND game_id = ?
  const db = transaction ?? await getDatabase();
  const row = await db.getFirstAsync<{
    current_tier: Tier;
    current_level: number;
    stage: Stage;
    bar_segments: number;
    consecutive_correct: number;
    consecutive_incorrect: number;
    total_attempts: number;
    total_correct: number;
    best_score: number;
    highest_tier_ever: Tier;
    updated_at: number;
  }>(
    `SELECT current_tier, current_level, stage, bar_segments,
            consecutive_correct, consecutive_wrong AS consecutive_incorrect,
            total_attempts, total_correct, best_score, highest_tier_ever, updated_at
     FROM dda_state WHERE learner_id = ? AND game_id = ?;`,
    [PLAYER_ID, game]
  );

  if (!row) return ensureProgress(game, db);

  return {
    tier: row.current_tier,
    level: row.current_level,
    stage: row.stage,
    barSegments: row.bar_segments,
    consecutiveCorrect: row.consecutive_correct,
    consecutiveIncorrect: row.consecutive_incorrect,
    totalAttempts: row.total_attempts,
    totalCorrect: row.total_correct,
    bestScore: row.best_score,
    highestTierEver: row.highest_tier_ever,
    updatedAt: row.updated_at,
  };
}

export async function saveProgress(game: string, state: ProgressState, transaction?: SqliteDatabase): Promise<void> {
  // UPDATE dda_state SET current_tier=?, current_level=?, stage=?, consecutive_correct=?, consecutive_wrong=?, updated_at=? WHERE learner_id=? AND game_id=?
  const db = transaction ?? await getDatabase();
  await db.runAsync(
    `UPDATE dda_state
     SET current_tier = ?, current_level = ?, stage = ?,
         bar_segments = ?, consecutive_correct = ?, consecutive_wrong = ?, updated_at = ?
     WHERE learner_id = ? AND game_id = ?;`,
    [
      state.tier,
      state.level,
      state.stage,
      state.barSegments,
      state.consecutiveCorrect,
      state.consecutiveIncorrect,
      Date.now(),
      PLAYER_ID,
      game,
    ]
  );
}

export async function recordAttempt(
  game: string,
  tier: Tier,
  level: number,
  stage: Stage,
  questionId: string,
  isCorrect: boolean,
  transaction?: SqliteDatabase
): Promise<void> {
  // INSERT INTO attempts ... ; UPDATE dda_state SET total_attempts=total_attempts+1, total_correct=total_correct+?, updated_at=? WHERE learner_id=? AND game_id=?
  const db = transaction ?? await getDatabase();
  const persist = async (target: SqliteDatabase) => {
    await target.runAsync(
      `INSERT INTO attempts
         (learner_id, game_id, tier, level, difficulty, question_id, is_correct, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [PLAYER_ID, game, tier, level, stage, questionId, isCorrect ? 1 : 0, Date.now()]
    );

    await target.runAsync(
      `UPDATE dda_state
       SET total_attempts = total_attempts + 1,
           total_correct = total_correct + ?,
           updated_at = ?
       WHERE learner_id = ? AND game_id = ?;`,
      [isCorrect ? 1 : 0, Date.now(), PLAYER_ID, game]
    );
  };
  if (transaction) await persist(transaction);
  else await db.withExclusiveTransactionAsync(persist);
}

export async function getStageStats(
  game: string,
  tier: Tier,
  level: number,
  transaction?: SqliteDatabase
): Promise<StageStat[]> {
  // SELECT difficulty AS stage, COUNT(*) AS attempted, SUM(is_correct) AS correct FROM attempts WHERE learner_id=? AND game_id=? AND tier=? AND level=? GROUP BY difficulty
  const db = transaction ?? await getDatabase();
  const rows = await db.getAllAsync<{ stage: Stage; attempted: number; correct: number }>(
    `SELECT difficulty AS stage, COUNT(*) AS attempted, SUM(is_correct) AS correct
     FROM attempts
     WHERE learner_id = ? AND game_id = ? AND tier = ? AND level = ?
     GROUP BY difficulty;`,
    [PLAYER_ID, game, tier, level]
  );

  const map: Record<Stage, StageStat> = {
    Easy: { stage: 'Easy', attempted: 0, correct: 0 },
    Normal: { stage: 'Normal', attempted: 0, correct: 0 },
    Hard: { stage: 'Hard', attempted: 0, correct: 0 },
  };
  for (const row of rows) {
    map[row.stage] = { stage: row.stage, attempted: row.attempted, correct: row.correct };
  }
  return STAGES.map((stage) => map[stage]);
}

/** Returns the last `limit` answers for a level, oldest first. */
export async function getRecentResults(
  game: string,
  tier: Tier,
  level: number,
  limit: number,
  transaction?: SqliteDatabase
): Promise<boolean[]> {
  const db = transaction ?? await getDatabase();
  const rows = await db.getAllAsync<{ is_correct: number }>(
    `SELECT is_correct FROM attempts
     WHERE learner_id = ? AND game_id = ? AND tier = ? AND level = ?
     ORDER BY id DESC LIMIT ?;`,
    [PLAYER_ID, game, tier, level, limit]
  );
  return rows.reverse().map((row) => row.is_correct === 1);
}

/** Consecutive learner wins across games; derived from the durable attempt log. */
export async function getConsecutiveCorrectAnswers(transaction?: SqliteDatabase): Promise<number> {
  const db = transaction ?? await getDatabase();
  const row = await db.getFirstAsync<{ streak: number }>(
    `SELECT COUNT(*) AS streak FROM attempts
     WHERE learner_id = ? AND is_correct = 1
       AND id > COALESCE((SELECT MAX(id) FROM attempts
                          WHERE learner_id = ? AND is_correct = 0), 0);`,
    [PLAYER_ID, PLAYER_ID]
  );
  return row?.streak ?? 0;
}

/** Returns unique missed questions for the learner's selected grade, newest first. */
export async function getRecentMistakes(grade: number, limit = 30): Promise<MistakeReviewItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    game: string;
    tier: Tier;
    level: number;
    stage: Stage;
    question_id: string;
    lesson: string | null;
    competency_id: string | null;
    source: string | null;
    teacher_reviewed: number;
    mistake_count: number;
    last_missed_at: number;
    payload: string;
  }>(
    `SELECT qa.game_id AS game, qa.tier, qa.level, qa.difficulty AS stage, qa.question_id,
            q.lesson, q.competency_id, q.source, q.teacher_reviewed,
            COUNT(*) AS mistake_count, MAX(qa.created_at) AS last_missed_at,
            q.payload
     FROM attempts qa
     INNER JOIN questions q ON q.id = qa.question_id
     WHERE qa.learner_id = ? AND qa.is_correct = 0 AND q.grade = ?
     GROUP BY qa.game_id, qa.question_id
     ORDER BY last_missed_at DESC
     LIMIT ?;`,
    [PLAYER_ID, grade, Math.max(1, Math.floor(limit))]
  );

  const mistakes: MistakeReviewItem[] = [];
  for (const row of rows) {
    try {
      const payload = JSON.parse(row.payload) as Record<string, unknown>;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue;
      mistakes.push({
        game: row.game,
        tier: row.tier,
        level: row.level,
        stage: row.stage,
        questionId: row.question_id,
        lesson: row.lesson,
        competencyId: row.competency_id,
        source: row.source,
        teacherReviewed: row.teacher_reviewed === 1,
        mistakeCount: row.mistake_count,
        lastMissedAt: row.last_missed_at,
        payload,
      });
    } catch (error) {
      console.error(`[review] Skipping malformed question ${row.question_id}:`, error);
    }
  }
  return mistakes;
}

export async function getLevelState(
  game: string,
  tier: Tier,
  level: number
): Promise<{ completed: boolean; bestAccuracy: number }> {
  // SELECT completed, best_accuracy FROM progress WHERE learner_id=? AND game_id=? AND tier=? AND level=?
  const db = await getDatabase();
  await ensureGameProgressRows(db, game);
  const row = await db.getFirstAsync<{ completed: number; best_accuracy: number }>(
    `SELECT completed, best_accuracy FROM progress
     WHERE learner_id = ? AND game_id = ? AND tier = ? AND level = ?;`,
    [PLAYER_ID, game, tier, level]
  );
  return { completed: (row?.completed ?? 0) === 1, bestAccuracy: row?.best_accuracy ?? 0 };
}

export async function markLevelCompleted(
  game: string,
  tier: Tier,
  level: number,
  accuracy: number,
  transaction?: SqliteDatabase
): Promise<void> {
  // UPDATE progress SET completed=1, unlocked=1, best_accuracy=MAX(best_accuracy,?), completed_at=? WHERE learner_id=? AND game_id=? AND tier=? AND level=? ; UPDATE progress SET unlocked=1 ... level = level + 1
  const db = transaction ?? await getDatabase();
  await ensureGameProgressRows(db, game);
  await db.runAsync(
    `UPDATE progress SET completed = 1, unlocked = 1,
       best_accuracy = MAX(best_accuracy, ?), completed_at = ?
     WHERE learner_id = ? AND game_id = ? AND tier = ? AND level = ?;`,
    [accuracy, Date.now(), PLAYER_ID, game, tier, level]
  );
  if (level < 10) {
    await db.runAsync(
      `UPDATE progress SET unlocked = 1
       WHERE learner_id = ? AND game_id = ? AND tier = ? AND level = ?;`,
      [PLAYER_ID, game, tier, level + 1]
    );
  }
}

export async function countCompletedLevels(game: string, tier: Tier): Promise<number> {
  // SELECT COUNT(*) AS count FROM progress WHERE learner_id=? AND game_id=? AND tier=? AND completed=1
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM progress
     WHERE learner_id = ? AND game_id = ? AND tier = ? AND completed = 1;`,
    [PLAYER_ID, game, tier]
  );
  return row?.count ?? 0;
}

export async function getLevelProgressMap(
  game: string,
  tier: Tier
): Promise<Record<number, LevelState>> {
  // SELECT level, completed, best_accuracy FROM progress WHERE learner_id=? AND game_id=? AND tier=?
  const db = await getDatabase();
  await ensureGameProgressRows(db, game);
  const rows = await db.getAllAsync<{ level: number; unlocked: number; completed: number; best_accuracy: number }>(
    `SELECT level, unlocked, completed, best_accuracy FROM progress
     WHERE learner_id = ? AND game_id = ? AND tier = ?;`,
    [PLAYER_ID, game, tier]
  );
  const map: Record<number, LevelState> = {};
  for (let level = 1; level <= 10; level += 1) {
    map[level] = { level, unlocked: tier === 'Beginner' && level === 1, completed: false, bestAccuracy: 0 };
  }
  for (const row of rows) {
    map[row.level] = {
      level: row.level,
      unlocked: row.unlocked === 1,
      completed: row.completed === 1,
      bestAccuracy: row.best_accuracy,
    };
  }
  return map;
}

/**
 * Stages the learner has already reached inside each level of one tier.
 * Read from recorded attempts, so the level grid can fill its stage pips.
 */
export async function getLevelStageReach(
  game: string,
  tier: Tier
): Promise<Record<number, Stage[]>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ level: number; stage: Stage }>(
    `SELECT level, difficulty AS stage
     FROM attempts
     WHERE learner_id = ? AND game_id = ? AND tier = ?
     GROUP BY level, difficulty
     ORDER BY level;`,
    [PLAYER_ID, game, tier]
  );
  const reach: Record<number, Stage[]> = {};
  for (const row of rows) {
    const stages = reach[row.level] ?? [];
    stages.push(row.stage);
    reach[row.level] = stages;
  }
  return reach;
}

/** First unfinished level for a tier (used by the level map). */export async function getNextLevelForTier(game: string, tier: Tier): Promise<number> {
  const db = await getDatabase();
  await ensureGameProgressRows(db, game);
  const row = await db.getFirstAsync<{ max_level: number | null }>(
    `SELECT MAX(level) AS max_level FROM progress
     WHERE learner_id = ? AND game_id = ? AND tier = ? AND completed = 1;`,
    [PLAYER_ID, game, tier]
  );
  const maxCompleted = row?.max_level ?? 0;
  return Math.min(Math.max(maxCompleted + 1, 1), 10);
}

export async function getTierStates(game: string): Promise<TierState[]> {
  // SELECT tier, MAX(unlocked) AS unlocked, MIN(completed) AS completed, COUNT(*) AS level_count, SUM(completed) AS completed_count FROM progress WHERE learner_id=? AND game_id=? GROUP BY tier
  const db = await getDatabase();
  await ensureGameProgressRows(db, game);
  const rows = await db.getAllAsync<{
    tier: Tier;
    unlocked: number;
    completed: number;
    level_count: number;
    completed_count: number;
  }>(
    `SELECT tier, MAX(unlocked) AS unlocked, MIN(completed) AS completed,
            COUNT(*) AS level_count, SUM(completed) AS completed_count
     FROM progress WHERE learner_id = ? AND game_id = ? GROUP BY tier;`,
    [PLAYER_ID, game]
  );
  const map: Record<string, { unlocked: boolean; completed: boolean }> = {};
  for (const row of rows) {
    map[row.tier] = {
      unlocked: row.unlocked === 1,
      completed: row.level_count === 10 && row.completed_count === 10,
    };
  }
  return TIERS.map((tier) => ({
    tier,
    unlocked: map[tier]?.unlocked ?? tier === 'Beginner',
    completed: map[tier]?.completed ?? false,
  }));
}

export async function ensureTierUnlocked(game: string, tier: Tier, transaction?: SqliteDatabase): Promise<void> {
  // UPDATE progress SET unlocked=1 WHERE learner_id=? AND game_id=? AND tier=?
  const db = transaction ?? await getDatabase();
  await ensureGameProgressRows(db, game);
  await db.runAsync(
    `UPDATE progress SET unlocked = 1 WHERE learner_id = ? AND game_id = ? AND tier = ?;`,
    [PLAYER_ID, game, tier]
  );
}

export async function markTierCompleted(game: string, tier: Tier, transaction?: SqliteDatabase): Promise<void> {
  // UPDATE progress SET completed=1, unlocked=1, completed_at=? WHERE learner_id=? AND game_id=? AND tier=?
  const db = transaction ?? await getDatabase();
  await ensureGameProgressRows(db, game);
  await db.runAsync(
    `UPDATE progress SET completed = 1, unlocked = 1, completed_at = ?
     WHERE learner_id = ? AND game_id = ? AND tier = ?;`,
    [Date.now(), PLAYER_ID, game, tier]
  );
}
