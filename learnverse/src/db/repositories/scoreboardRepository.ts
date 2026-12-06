import { getDatabase } from '../sqlite';
import { GRADE3_GAME_REGISTRY } from '../../games/registry';

export interface ScoreboardEntry {
  id: number;
  learner_id: number;
  nickname: string;
  grade: number;
  total_points: number;
  levels_completed: number;
  games_played: number;
  best_accuracy: number;
  last_played_at: number;
  created_at: number;
}

export interface PlayerScoreboardSummary {
  currentPlayer: ScoreboardEntry | null;
  entries: ScoreboardEntry[];
  percentile: number | null;
  rank: number;
  totalInGrade: number;
}

const PLAYER_ID = 1;

export async function getScoreboardEntries(grade?: number): Promise<ScoreboardEntry[]> {
  const db = await getDatabase();
  if (grade) {
    return db.getAllAsync<ScoreboardEntry>(
      `SELECT * FROM scoreboard_entries WHERE grade = ? ORDER BY total_points DESC, last_played_at DESC;`,
      [grade]
    );
  }
  return db.getAllAsync<ScoreboardEntry>(
    `SELECT * FROM scoreboard_entries ORDER BY total_points DESC, last_played_at DESC;`
  );
}

export async function getPlayerScoreboardSummary(grade?: number): Promise<PlayerScoreboardSummary> {
  const db = await getDatabase();
  const entries = await getScoreboardEntries(grade);
  
  // Get current player's entry
  const currentPlayer = await db.getFirstAsync<ScoreboardEntry>(
    `SELECT * FROM scoreboard_entries WHERE learner_id = ? AND (? IS NULL OR grade = ?) LIMIT 1;`,
    [PLAYER_ID, grade ?? null, grade ?? null]
  );
  
  if (!currentPlayer) {
    return { currentPlayer: null, entries, percentile: null, rank: 0, totalInGrade: entries.length };
  }
  
  // Calculate rank
  const rank = entries.findIndex(e => e.learner_id === PLAYER_ID) + 1;
  const totalInGrade = entries.length;
  
  // Calculate percentile: (players with lower score / total players) * 100
  let percentile: number | null = null;
  if (totalInGrade >= 5) {
    const playersBelow = entries.filter(e => e.total_points < currentPlayer.total_points).length;
    percentile = Math.round((playersBelow / totalInGrade) * 100);
  }
  
  return { currentPlayer, entries, percentile, rank, totalInGrade };
}

export async function updateScoreboardEntry(): Promise<void> {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const learner = await transaction.getFirstAsync<{ id: number; nickname: string; grade: number }>(
      `SELECT id, nickname, grade FROM learners WHERE id = ?;`,
      [PLAYER_ID]
    );
    if (!learner) return;

    const pointsRow = await transaction.getFirstAsync<{ total_points: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS total_points FROM points_ledger WHERE learner_id = ? AND amount > 0;`,
      [PLAYER_ID]
    );
    const levelsRow = await transaction.getFirstAsync<{ levels_completed: number }>(
      `SELECT COUNT(*) AS levels_completed FROM progress WHERE learner_id = ? AND completed = 1;`,
      [PLAYER_ID]
    );
    const gamesRow = await transaction.getFirstAsync<{ games_played: number }>(
      `SELECT COUNT(DISTINCT game_id) AS games_played FROM attempts WHERE learner_id = ?;`,
      [PLAYER_ID]
    );
    const accuracyRow = await transaction.getFirstAsync<{ best_accuracy: number }>(
      `SELECT MAX(best_accuracy) AS best_accuracy FROM progress WHERE learner_id = ?;`,
      [PLAYER_ID]
    );
    const now = Date.now();

    await transaction.runAsync(
      `INSERT INTO scoreboard_entries (learner_id, nickname, grade, total_points, levels_completed, games_played, best_accuracy, last_played_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(learner_id) DO UPDATE SET
         nickname = excluded.nickname,
         grade = excluded.grade,
         total_points = excluded.total_points,
         levels_completed = excluded.levels_completed,
         games_played = excluded.games_played,
         best_accuracy = excluded.best_accuracy,
         last_played_at = excluded.last_played_at;`,
      [PLAYER_ID, learner.nickname, learner.grade, pointsRow?.total_points ?? 0,
        levelsRow?.levels_completed ?? 0, gamesRow?.games_played ?? 0,
        accuracyRow?.best_accuracy ?? 0, now, now]
    );
  });
}

export async function getPerGameAccuracy(grade?: number): Promise<Record<string, { correct: number; attempts: number; accuracy: number }>> {
  const db = await getDatabase();
  const gameIds = GRADE3_GAME_REGISTRY.map((game) => game.id);
  const placeholders = gameIds.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{ game_id: string; correct: number; attempts: number }>(
    `SELECT a.game_id, SUM(a.is_correct) AS correct, COUNT(*) AS attempts
     FROM attempts a
     INNER JOIN questions q ON q.id = a.question_id
     WHERE a.learner_id = ? AND a.game_id IN (${placeholders})
       AND (? IS NULL OR q.grade = ?)
     GROUP BY a.game_id;`,
    [PLAYER_ID, ...gameIds, grade ?? null, grade ?? null]
  );
  
  const result: Record<string, { correct: number; attempts: number; accuracy: number }> = {};
  for (const row of rows) {
    result[row.game_id] = {
      correct: row.correct,
      attempts: row.attempts,
      accuracy: row.attempts > 0 ? row.correct / row.attempts : 0,
    };
  }
  return result;
}

export async function getLongestCorrectStreak(grade?: number): Promise<number> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ is_correct: number }>(
    `SELECT a.is_correct FROM attempts a
     INNER JOIN questions q ON q.id = a.question_id
     WHERE a.learner_id = ? AND (? IS NULL OR q.grade = ?)
     ORDER BY a.id;`,
    [PLAYER_ID, grade ?? null, grade ?? null]
  );
  let longest = 0;
  let current = 0;
  for (const row of rows) {
    current = row.is_correct === 1 ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}
