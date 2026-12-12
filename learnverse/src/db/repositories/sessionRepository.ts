import { getDatabase } from '../sqlite';

export async function getActiveGameSession(): Promise<string | null> {
  // SELECT game_id FROM active_game_session WHERE id = 1
  const db = await getDatabase();
  const session = await db.getFirstAsync<{ game_id: string }>(
    `SELECT game_id FROM active_game_session WHERE id = 1;`
  );
  return session?.game_id ?? null;
}

