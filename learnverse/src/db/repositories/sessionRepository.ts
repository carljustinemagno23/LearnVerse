import { getDatabase } from '../sqlite';
import { PROGRESSION_CONFIG } from '../../progression/config';

function localDateKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export async function getActiveGameSession(): Promise<string | null> {
  // SELECT game_id FROM active_game_session WHERE id = 1
  const db = await getDatabase();
  const session = await db.getFirstAsync<{ game_id: string }>(
    `SELECT game_id FROM active_game_session WHERE id = 1;`
  );
  return session?.game_id ?? null;
}

/**
 * Claims the single gameplay slot and counts the first start of the day toward
 * the daily goal. Starting the same game again does not double-count.
 */
export async function beginActiveGameSession(gameId: string): Promise<void> {
  if (!gameId.trim()) throw new Error('A game ID is required to start a gameplay session.');

  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const activeSession = await transaction.getFirstAsync<{ game_id: string }>(
      `SELECT game_id FROM active_game_session WHERE id = 1;`
    );
    if (activeSession && activeSession.game_id !== gameId) {
      throw new Error(`Cannot start ${gameId} while ${activeSession.game_id} is active.`);
    }

    await transaction.runAsync(
      `INSERT INTO active_game_session (id, game_id, started_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET game_id = excluded.game_id, started_at = excluded.started_at;`,
      [gameId, Date.now()]
    );
    if (!activeSession) {
      await transaction.runAsync(
        `INSERT INTO daily_activity (learner_id, local_date, games_started) VALUES (1, ?, 1)
         ON CONFLICT(learner_id, local_date) DO UPDATE SET games_started = games_started + 1;`,
        [localDateKey()]
      );
    }
  });
}

export async function finishActiveGameSession(gameId: string): Promise<void> {
  // DELETE FROM active_game_session WHERE id = 1 AND game_id = ?
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.runAsync(`DELETE FROM active_game_session WHERE id = 1 AND game_id = ?;`, [gameId]);
  });
}

export async function getDailyGoalProgress(): Promise<{ played: number; goal: number }> {
  // SELECT games_started FROM daily_activity WHERE learner_id = 1 AND local_date = ?
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ games_started: number }>(
    `SELECT games_started FROM daily_activity WHERE learner_id = 1 AND local_date = ?;`,
    [localDateKey()]
  );
  return { played: row?.games_started ?? 0, goal: PROGRESSION_CONFIG.dailyGoalGames };
}

/**
 * v3 rule: leaving a game only releases the gameplay lock; progress persists.
 */
export async function resetGameLiveSessionOnExit(gameId: string): Promise<void> {
  await finishActiveGameSession(gameId);
}
