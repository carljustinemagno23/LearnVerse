import initSqlJs from 'sql.js';
import path from 'node:path';
import grade2 from '../src/data/generated/grade2.json';
import grade3 from '../src/data/generated/grade3.json';
import { initSchema } from '../src/db/migrations';
import { buildQuestionRows } from '../src/data/buildQuestionRows';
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
  for (const row of buildQuestionRows(grade)) {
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

  const questionCount = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM questions WHERE grade = 2;`
  );
  const progress = await db.getFirstAsync<{ completed: number }>(
    `SELECT completed FROM progress WHERE learner_id = 1 AND game_id = 'pick_it' AND tier = 'Beginner' AND level = 1;`
  );
  const points = await db.getFirstAsync<{ balance: number }>(
    `SELECT SUM(amount) AS balance FROM points_ledger WHERE learner_id = 1;`
  );

  assert(questionCount?.count === 540, 'Grade 2 reseeding must remain idempotent at 540 questions.');
  assert(progress?.completed === 1, 'Reseeding changed learner progress.');
  assert(points?.balance === 9, 'Reseeding changed learner points.');
  database.close();
  console.log('PASS - dataset counts, cell sizes, cross-grade separation, idempotent seeding, and progress preservation.');
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
