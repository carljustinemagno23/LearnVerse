import { getDatabase } from '../sqlite';
import { GAME_IDS, getGameRegistry } from '../../games/registry';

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

export async function getPerGameAccuracy(grade?: number): Promise<Record<string, { correct: number; attempts: number; accuracy: number }>> {
  const db = await getDatabase();
  const gameIds = grade === 2 || grade === 3
    ? getGameRegistry(grade).map((game) => game.id)
    : [...GAME_IDS];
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
