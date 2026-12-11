import initSqlJs from 'sql.js';
import path from 'node:path';
import { initSchema, SCHEMA_VERSION } from '../src/db/migrations';
import type { SqliteBindValue, SqliteDatabase, SqliteRunResult } from '../src/db/databaseTypes';
import { claimDailyChest, getDailyChestStatus, listTrophies, payForHint, unlockTrophies } from '../src/db/repositories/trophyRepositoryCore';
import { resetLearnerData } from '../src/db/repositories/resetCore';

function createAdapter(database: import('sql.js').Database): SqliteDatabase {
  const getRows = <T>(sql: string, params: SqliteBindValue[] = []): T[] => {
    const statement = database.prepare(sql, params);
    const rows: T[] = [];
    try {
      while (statement.step()) rows.push(statement.getAsObject() as T);
    } finally {
      statement.free();
    }
    return rows;
  };

  const adapter: SqliteDatabase = {
    async execAsync(source) { database.exec(source); },
    async runAsync(source, params = []): Promise<SqliteRunResult> {
      database.run(source, params);
      const row = database.exec('SELECT last_insert_rowid() AS id')[0]?.values[0]?.[0];
      return { changes: database.getRowsModified(), lastInsertRowId: typeof row === 'number' ? row : 0 };
    },
    async getFirstAsync<T>(source, params = []) { return getRows<T>(source, params)[0] ?? null; },
    async getAllAsync<T>(source, params = []) { return getRows<T>(source, params); },
    async withTransactionAsync(task) {
      database.run('BEGIN;');
      try {
        await task();
        database.run('COMMIT;');
      } catch (error) {
        database.run('ROLLBACK;');
        throw error;
      }
    },
    async withExclusiveTransactionAsync(task) { await adapter.withTransactionAsync(() => task(adapter)); },
    async backupAsync(name) { return `memory-backup:${name}`; },
  };
  return adapter;
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const SQL = await initSqlJs({ locateFile: (name) => path.resolve(process.cwd(), 'node_modules/sql.js/dist', name) });
  const database = new SQL.Database();
  const db = createAdapter(database);

  await initSchema(db, { backup: false });
  await db.runAsync(`INSERT INTO learners (id, nickname, grade, created_at) VALUES (1, 'Mina', 3, 100);`);
  await db.runAsync(`INSERT INTO progress (learner_id, game_id, tier, level, unlocked, completed, best_accuracy, completed_at)
    VALUES (1, 'pick_it', 'Beginner', 1, 1, 1, 0.86, 200);`);
  await db.runAsync(`INSERT INTO attempts (learner_id, game_id, tier, level, difficulty, question_id, is_correct, created_at)
    VALUES (1, 'pick_it', 'Beginner', 1, 'Hard', 'migration-question', 1, 150);`);
  await db.runAsync(`INSERT INTO points_ledger (learner_id, amount, reason, created_at) VALUES (1, 12, 'test_reward', 160);`);
  await db.runAsync(`INSERT INTO points_ledger (learner_id, amount, reason, created_at) VALUES (1, -5, 'test_purchase', 170);`);
  await db.runAsync(`INSERT INTO hint_inventory (learner_id, hint_id, "count") VALUES (1, 'hear_it', 2);`);
  await db.runAsync(`INSERT INTO scoreboard_entries
    (learner_id, nickname, grade, total_points, levels_completed, games_played, best_accuracy, last_played_at, created_at)
    VALUES (1, 'Mina', 2, 12, 1, 1, 0.86, 180, 100);`);
  await db.runAsync(`UPDATE settings SET content_grade = 2, content_version = 'legacy', content_seeded_at = 180 WHERE id = 1;`);
  // Reproduce v8 data written by builds that persisted the lowercase values
  // used in the bundled seed JSON.
  await db.execAsync('PRAGMA foreign_keys = OFF;');
  await db.execAsync('PRAGMA ignore_check_constraints = ON;');
  await db.runAsync(`UPDATE levels SET tier = 'beginner' WHERE game_id = 'pick_it' AND tier = 'Beginner' AND level = 1;`);
  await db.runAsync(`UPDATE progress SET tier = 'beginner' WHERE learner_id = 1;`);
  await db.runAsync(`UPDATE attempts SET tier = 'beginner', difficulty = 'hard' WHERE learner_id = 1;`);
  await db.runAsync(`INSERT INTO questions (id, game, grade, tier, level, stage, payload)
    VALUES ('legacy-seed-question', 'pick_it', 2, 'beginner', 1, 'easy', '{}');`);
  await db.execAsync('PRAGMA ignore_check_constraints = OFF;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.runAsync(`INSERT INTO schema_version (id, version, updated_at) VALUES (1, 8, 180)
    ON CONFLICT(id) DO UPDATE SET version = 8, updated_at = 180;`);
  await db.execAsync('PRAGMA user_version = 8;');

  await initSchema(db, { backup: false });

  const learner = await db.getFirstAsync<{ nickname: string; grade: number; avatar: string }>(
    `SELECT nickname, grade, avatar FROM learners WHERE id = 1;`
  );
  const progress = await db.getFirstAsync<{ completed: number; best_accuracy: number }>(
    `SELECT completed, best_accuracy FROM progress WHERE learner_id = 1 AND game_id = 'pick_it' AND tier = 'Beginner' AND level = 1;`
  );
  const points = await db.getFirstAsync<{ balance: number }>(
    `SELECT SUM(amount) AS balance FROM points_ledger WHERE learner_id = 1;`
  );
  const hint = await db.getFirstAsync<{ count: number }>(
    `SELECT "count" FROM hint_inventory WHERE learner_id = 1 AND hint_id = 'hear_it';`
  );
  const version = await db.getFirstAsync<{ version: number }>(`SELECT version FROM schema_version WHERE id = 1;`);
  const userVersion = await db.getFirstAsync<{ user_version: number }>(`PRAGMA user_version;`);
  const scoreboard = await db.getFirstAsync<{ grade: number }>(`SELECT grade FROM scoreboard_entries WHERE learner_id = 1;`);
  const settings = await db.getFirstAsync<{ content_grade: number | null; content_version: string | null; content_seeded_at: number | null; show_glove: number }>(
    `SELECT content_grade, content_version, content_seeded_at, show_glove FROM settings WHERE id = 1;`
  );
  const normalizedQuestion = await db.getFirstAsync<{ tier: string; stage: string }>(
    `SELECT tier, stage FROM questions WHERE id = 'legacy-seed-question';`
  );
  const normalizedAttempt = await db.getFirstAsync<{ tier: string; difficulty: string }>(
    `SELECT tier, difficulty FROM attempts WHERE learner_id = 1;`
  );

  assert(learner?.nickname === 'Mina' && learner.grade === 3 && learner.avatar === '🦊', 'Migration did not preserve the learner profile and default avatar.');
  assert(progress?.completed === 1 && progress.best_accuracy === 0.86, 'Migration lost completed-level progress.');
  assert(points?.balance === 7, 'Migration changed the net point ledger balance.');
  assert(hint?.count === 2, 'Migration lost owned hints.');
  assert(scoreboard?.grade === 3, 'Migration did not migrate the scoreboard grade.');
  assert(settings?.content_grade === null && settings.content_version === null && settings.content_seeded_at === null, 'Migration did not clear obsolete content seed metadata.');
  assert(settings?.show_glove === 1, 'Migration did not add the show_glove setting with its default.');
  assert(normalizedQuestion?.tier === 'Beginner' && normalizedQuestion.stage === 'Easy', 'Migration did not normalize legacy question enums.');
  assert(normalizedAttempt?.tier === 'Beginner' && normalizedAttempt.difficulty === 'Hard', 'Migration did not normalize legacy attempt enums.');
  assert(version?.version === SCHEMA_VERSION && userVersion?.user_version === SCHEMA_VERSION, 'Migration did not record the current schema version.');
  const trophyTables = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('daily_chest', 'trophies');`
  );
  assert(trophyTables.length === 2, 'Migration did not create chest and trophy storage.');

  const violations = await db.getAllAsync<Record<string, unknown>>(`PRAGMA foreign_key_check;`);
  assert(violations.length === 0, 'Migration introduced a foreign-key violation.');

  const firstChestTime = new Date(2025, 0, 1, 12).getTime();
  let chestTime = firstChestTime;
  for (let day = 1; day <= 7; day += 1) {
    const chest = await claimDailyChest(db, chestTime);
    assert(chest.claimed && chest.streak === day, `Daily Chest streak failed on day ${day}.`);
    if (day === 1) assert(chest.stars > 0, 'Daily Chest did not grant its first reward.');
    if (day === 3) assert(chest.newlyUnlocked.includes('streak_3'), 'Three-day streak trophy was not unlocked.');
    if (day === 7) assert(chest.stars === 25 && chest.freeHints === 3, 'Seven-day chest did not grant the larger reward.');
    if (day === 7) assert(chest.newlyUnlocked.includes('streak_7'), 'Seven-day streak trophy was not unlocked.');
    chestTime += 24 * 60 * 60 * 1000;
  }
  const chestStatus = await getDailyChestStatus(db);
  assert(chestStatus.readyAt === chestTime, 'Daily Chest cooldown was not set to 24 hours.');
  const blockedChest = await claimDailyChest(db, chestTime - 1);
  assert(!blockedChest.claimed, 'Daily Chest opened before its cooldown expired.');
  const freeHint = await payForHint(db, 7);
  assert(freeHint.paid && freeHint.free, 'A free hint was not consumed before stars.');
  for (let index = 1; index < chestStatus.freeHints; index += 1) {
    assert((await payForHint(db, 7)).free, 'Remaining free hints were not available.');
  }
  const unaffordableHint = await payForHint(db, 100);
  assert(!unaffordableHint.paid, 'Hint payment spent more stars than the wallet held.');
  const unlocked = await unlockTrophies(db, ['words_100']);
  const repeatedUnlock = await unlockTrophies(db, ['words_100']);
  assert(unlocked.length === 1 && repeatedUnlock.length === 0, 'Trophy unlock was not idempotent.');
  const welcome = (await listTrophies(db)).find((trophy) => trophy.id === 'welcome');
  assert(welcome !== undefined && welcome.unlockedAt !== null, 'The welcome trophy was not unlocked with lifetime evaluation.');
  const words100 = (await listTrophies(db)).find((trophy) => trophy.id === 'words_100');
  assert(words100 !== undefined && words100.unlockedAt !== null, 'Unlocked trophy was not listed.');
  const locked = (await listTrophies(db)).find((trophy) => trophy.id === 'words_500');
  assert(locked !== undefined && locked.unlockedAt === null && locked.progress <= locked.target && locked.target === 500, 'A locked trophy did not report its lifetime progress.');

  await resetLearnerData(db);
  const leftover = await db.getFirstAsync<{ remaining: number }>(
    `SELECT (SELECT COUNT(*) FROM learners) + (SELECT COUNT(*) FROM trophies)
          + (SELECT COUNT(*) FROM trophy_stats)
          + (SELECT COUNT(*) FROM daily_chest) + (SELECT COUNT(*) FROM scoreboard_entries)
          + (SELECT COUNT(*) FROM attempts) + (SELECT COUNT(*) FROM points_ledger)
          + (SELECT COUNT(*) FROM hint_inventory) + (SELECT COUNT(*) FROM seen_questions) AS remaining;`
  );
  assert(leftover?.remaining === 0, 'Reset left learner rows behind, which blocks a fresh onboarding.');
  const resetSettings = await db.getFirstAsync<{ content_grade: number | null }>(
    `SELECT content_grade FROM settings WHERE id = 1;`
  );
  assert(resetSettings?.content_grade === null, 'Reset did not clear the seeded content metadata.');

  database.close();

  // A device that still carries the pre-v6 `owned_hints` table upgrades through
  // a merge that once produced "near DO: syntax error" and blocked startup.
  const legacyDatabase = new SQL.Database();
  const legacyDb = createAdapter(legacyDatabase);
  legacyDatabase.run(`
    CREATE TABLE player (id INTEGER PRIMARY KEY, nickname TEXT, grade_level INTEGER, created_at INTEGER);
    INSERT INTO player VALUES (1, 'Ana', 3, 10);
    CREATE TABLE owned_hints (hint_id TEXT, "count" INTEGER);
    INSERT INTO owned_hints VALUES ('hear_it', 3);
    INSERT INTO owned_hints VALUES ('peek', 1);
    PRAGMA user_version = 5;
  `);

  await initSchema(legacyDb, { backup: false });

  const mergedHints = await legacyDb.getFirstAsync<{ count: number }>(
    `SELECT "count" FROM hint_inventory WHERE learner_id = 1 AND hint_id = 'hear_it';`
  );
  const mergedLearner = await legacyDb.getFirstAsync<{ nickname: string }>(
    `SELECT nickname FROM learners WHERE id = 1;`
  );
  const mergedVersion = await legacyDb.getFirstAsync<{ user_version: number }>(`PRAGMA user_version;`);
  assert(mergedHints?.count === 3, 'Legacy owned hints were not merged into the hint inventory.');
  assert(mergedLearner?.nickname === 'Ana', 'Legacy player row was not merged into the learner row.');
  assert(mergedVersion?.user_version === SCHEMA_VERSION, 'Legacy database did not reach the current schema version.');
  legacyDatabase.close();

  console.log('PASS - v8 upgrade preserves learner progress and v12 chest, hint, and trophy persistence works.');
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
