import type { SqliteDatabase } from '../databaseTypes';

/**
 * Removes every learner-owned row in foreign-key order, then clears the seeded
 * content markers so onboarding can seed the new grade.
 *
 * Kept dependency-free (no `getDatabase`) so the migration test can run it in
 * Node, the same way `trophyRepositoryCore` is tested.
 */
export async function resetLearnerData(db: SqliteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM active_game_session;`);
    await db.runAsync(`DELETE FROM attempts;`);
    await db.runAsync(`DELETE FROM progress;`);
    await db.runAsync(`DELETE FROM dda_state;`);
    await db.runAsync(`DELETE FROM points_ledger;`);
    await db.runAsync(`DELETE FROM purchases;`);
    await db.runAsync(`DELETE FROM hint_inventory;`);
    await db.runAsync(`DELETE FROM daily_activity;`);
    await db.runAsync(`DELETE FROM daily_chest;`);
    await db.runAsync(`DELETE FROM trophies;`);
    await db.runAsync(`DELETE FROM trophy_stats;`);
    await db.runAsync(`DELETE FROM seen_questions;`);
    await db.runAsync(`DELETE FROM scoreboard_entries;`);
    await db.runAsync(`DELETE FROM questions;`);
    await db.runAsync(`DELETE FROM learners;`);
    await db.runAsync(
      `UPDATE settings
       SET content_grade = NULL, content_version = NULL, content_seeded_at = NULL
       WHERE id = 1;`
    );
  });
}
