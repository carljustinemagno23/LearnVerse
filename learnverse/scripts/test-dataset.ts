import initSqlJs from 'sql.js';
import path from 'node:path';
import grade2 from '../src/data/generated/grade2.json';
import grade3 from '../src/data/generated/grade3.json';
import starCatcher from '../src/data/generated/star_catcher.json';
import fixTheRobot from '../src/data/generated/fix_the_robot.json';
import { initSchema } from '../src/db/migrations';
import { buildQuestionRows } from '../src/data/buildQuestionRows';
import { buildGameRows } from '../src/data/buildGameRows';
import { getGameRegistry } from '../src/games/registry';
import type { SqliteBindValue, SqliteDatabase, SqliteRunResult } from '../src/db/databaseTypes';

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
      try { await task(); database.run('COMMIT;'); }
      catch (error) { database.run('ROLLBACK;'); throw error; }
    },
    async withExclusiveTransactionAsync(task) { await adapter.withTransactionAsync(() => task(adapter)); },
    async backupAsync(name) { return `memory-backup:${name}`; },
  };
  return adapter;
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function insertGeneratedRows(db: SqliteDatabase, grade: 2 | 3): Promise<void> {
  for (const row of [...buildQuestionRows(grade), ...buildGameRows(grade)]) {
    await db.runAsync(
      `INSERT OR REPLACE INTO questions
       (id, game, grade, tier, level, stage, lesson, payload, competency_id, source, teacher_reviewed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      row
    );
  }
}

async function main() {
  assert(grade2.length === 540 && grade3.length === 540, 'Generated grade banks must contain 540 items.');
  assert(starCatcher.length === 360, 'Star Catcher must contain 360 rounds.');
  assert(fixTheRobot.length === 360, 'Fix the Robot must contain 360 rounds.');

  for (const [grade, items] of [[2, grade2], [3, grade3]] as const) {
    const cells = new Map<string, number>();
    const ids = new Set<string>();
    for (const item of items) {
      assert(item.grade === grade, `Grade ${grade} bank contains cross-grade item ${item.id}.`);
      assert(!ids.has(item.id), `Duplicate item id ${item.id}.`);
      ids.add(item.id);
      assert(item.teacherReviewed === false, `Item ${item.id} must need teacher review.`);
      const key = `${item.tier}/${item.level}/${item.difficulty}`;
      cells.set(key, (cells.get(key) ?? 0) + 1);
    }
    assert(cells.size === 90, `Grade ${grade} must have 90 cells.`);
    for (const [key, count] of cells) {
      assert(count === 6, `Grade ${grade} cell ${key} has ${count} items.`);
    }
  }

  // Star Catcher: 3 tiers x 10 levels x 3 stages x 4 rounds, Grade 2 only.
  const starCells = new Map<string, number>();
  const starIds = new Set<string>();
  for (const round of starCatcher) {
    assert(round.grade === 2, `Star Catcher round ${round.id} must be Grade 2.`);
    assert(round.gameId === 'star_catcher', `Round ${round.id} has the wrong game id.`);
    assert(!starIds.has(round.id), `Duplicate Star Catcher id ${round.id}.`);
    starIds.add(round.id);
    assert(round.teacherReviewed === false, `Round ${round.id} must need teacher review.`);
    const { stars, mustCatch } = round.payload as { stars: { word: string; match: boolean }[]; mustCatch: number };
    assert(stars.filter((star) => star.match).length === mustCatch, `Round ${round.id} has the wrong number of matches.`);
    assert(new Set(stars.map((star) => star.word)).size === stars.length, `Round ${round.id} repeats a word.`);
    const key = `${round.tier}/${round.level}/${round.difficulty}`;
    starCells.set(key, (starCells.get(key) ?? 0) + 1);
  }
  assert(starCells.size === 90, 'Star Catcher must cover 90 tier/level/stage cells.');
  for (const [key, count] of starCells) {
    assert(count === 4, `Star Catcher cell ${key} has ${count} rounds.`);
  }

  // Fix the Robot: 3 tiers x 10 levels x 3 stages x 4 rounds, Grade 3 only.
  type RobotError = { tokenIndex: number; choices: string[]; correctChoice: number };
  const robotCells = new Map<string, number>();
  const robotIds = new Set<string>();
  for (const round of fixTheRobot) {
    assert(round.grade === 3, `Fix the Robot round ${round.id} must be Grade 3.`);
    assert(round.gameId === 'fix_the_robot', `Round ${round.id} has the wrong game id.`);
    assert(!robotIds.has(round.id), `Duplicate Fix the Robot id ${round.id}.`);
    robotIds.add(round.id);
    assert(round.teacherReviewed === false, `Round ${round.id} must need teacher review.`);
    const payload = round.payload as {
      tokens: string[];
      sentenceCorrect: string;
      errors: RobotError[];
      mustFix: number;
    };
    assert(payload.errors.length >= 1 && payload.errors.length <= 2, `Round ${round.id} needs one or two mistakes.`);
    assert(payload.mustFix === payload.errors.length, `Round ${round.id} has a mustFix mismatch.`);
    const repaired = [...payload.tokens];
    for (const error of payload.errors) {
      assert(error.choices.length === 3, `Round ${round.id} needs three fix choices.`);
      assert(new Set(error.choices).size === 3, `Round ${round.id} repeats a fix choice.`);
      repaired[error.tokenIndex] = error.choices[error.correctChoice];
    }
    assert(repaired.join(' ') === payload.sentenceCorrect, `Round ${round.id} fixes do not rebuild the sentence.`);
    const key = `${round.tier}/${round.level}/${round.difficulty}`;
    robotCells.set(key, (robotCells.get(key) ?? 0) + 1);
  }
  assert(robotCells.size === 90, 'Fix the Robot must cover 90 tier/level/stage cells.');
  for (const [key, count] of robotCells) {
    assert(count === 4, `Fix the Robot cell ${key} has ${count} rounds.`);
  }

  // Grade isolation is enforced by the registry, not only by the data.
  const grade2Games = getGameRegistry(2).map((game) => game.id);
  const grade3Games = getGameRegistry(3).map((game) => game.id);
  assert(grade2Games.includes('star_catcher'), 'Grade 2 must show Star Catcher.');
  assert(!grade2Games.includes('fix_the_robot'), 'Grade 2 must never show Fix the Robot.');
  assert(grade3Games.includes('fix_the_robot'), 'Grade 3 must show Fix the Robot.');
  assert(!grade3Games.includes('star_catcher'), 'Grade 3 must never show Star Catcher.');

  const SQL = await initSqlJs({ locateFile: (name) => path.resolve(process.cwd(), 'node_modules/sql.js/dist', name) });
  const database = new SQL.Database();
  const db = createAdapter(database);
  await initSchema(db, { backup: false });
  await db.runAsync(`INSERT INTO learners (id, nickname, grade, created_at) VALUES (1, 'Mina', 2, 100);`);
  await db.runAsync(`INSERT INTO progress (learner_id, game_id, tier, level, unlocked, completed, best_accuracy, completed_at)
    VALUES (1, 'pick_it', 'Beginner', 1, 1, 1, 0.75, 200);`);
  await db.runAsync(`INSERT INTO points_ledger (learner_id, amount, reason, created_at) VALUES (1, 9, 'test_reward', 300);`);

  await db.withTransactionAsync(async () => {
    await insertGeneratedRows(db, 2);
  });
  await db.withTransactionAsync(async () => {
    await insertGeneratedRows(db, 2);
  });
  await db.withTransactionAsync(async () => {
    await insertGeneratedRows(db, 3);
  });
  await db.withTransactionAsync(async () => {
    await insertGeneratedRows(db, 3);
  });

  const questionCount = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM questions WHERE grade = 2;`
  );
  const grade3Count = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM questions WHERE grade = 3;`
  );
  const progress = await db.getFirstAsync<{ completed: number }>(
    `SELECT completed FROM progress WHERE learner_id = 1 AND game_id = 'pick_it' AND tier = 'Beginner' AND level = 1;`
  );
  const points = await db.getFirstAsync<{ balance: number }>(
    `SELECT SUM(amount) AS balance FROM points_ledger WHERE learner_id = 1;`
  );

  assert(questionCount?.count === 900, 'Grade 2 reseeding must remain idempotent at 900 questions (540 bank + 360 Star Catcher).');
  assert(grade3Count?.count === 900, 'Grade 3 reseeding must remain idempotent at 900 questions (540 bank + 360 Fix the Robot).');
  assert(progress?.completed === 1, 'Reseeding changed learner progress.');
  assert(points?.balance === 9, 'Reseeding changed learner points.');
  database.close();
  console.log('PASS - dataset counts, cell sizes, cross-grade separation, idempotent seeding, and progress preservation.');
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
