import { getDatabase } from '../db/sqlite';
import type { SqliteDatabase } from '../db/databaseTypes';
import { backfillContentSources } from '../db/migrations';
import { DATASET_VERSION } from './version';
import { buildQuestionRows } from './buildQuestionRows';
import { buildGameRows } from './buildGameRows';

export interface SeedResult {
  seeded: boolean;
  questions: number;
}

type Cell = string | number | null;

function canonicalTier(value: string): 'Beginner' | 'Intermediate' | 'Advanced' {
  const tier = value.toLowerCase();
  if (tier === 'beginner') return 'Beginner';
  if (tier === 'intermediate') return 'Intermediate';
  if (tier === 'advanced') return 'Advanced';
  throw new Error(`Unsupported question tier: ${value}`);
}

function canonicalStage(value: string): 'Easy' | 'Normal' | 'Hard' {
  const stage = value.toLowerCase();
  if (stage === 'easy') return 'Easy';
  if (stage === 'normal') return 'Normal';
  if (stage === 'hard') return 'Hard';
  throw new Error(`Unsupported question difficulty: ${value}`);
}

interface SeedQuestion {
  id: string;
  grade: number;
  gameId: string;
  competencyId: string | null;
  tier: string;
  level: number;
  difficulty: string;
  lesson: string | null;
  prompt: string;
  choices: string[];
  correctAnswer: string;
  hint: string;
  source: string | null;
  teacherReviewed: boolean;
  reviewedBy: string | null;
  reviewedAt: string | null;
  payload: Record<string, unknown>;
}

export async function seedQuestionRows(
  db: SqliteDatabase,
  grade: number
): Promise<number> {
  if (grade !== 2 && grade !== 3) {
    throw new Error(`LearnVerse supports Grade 2 and Grade 3 only; received Grade ${grade}`);
  }

  const questionRows: Cell[][] = [
    ...buildQuestionRows(grade as 2 | 3),
    ...buildGameRows(grade as 2 | 3),
  ].map((row) => [...row]);

  await insertRows(
    db,
    'questions',
    ['id', 'game', 'grade', 'tier', 'level', 'stage', 'lesson', 'payload', 'competency_id', 'source', 'teacher_reviewed'],
    questionRows
  );
  await backfillContentSources(db);
  return questionRows.length;
}

async function insertRows(
  db: SqliteDatabase,
  table: string,
  columns: string[],
  rows: Cell[][],
  chunkSize = 100
): Promise<void> {
  for (let index = 0; index < rows.length; index += chunkSize) {
    const chunk = rows.slice(index, index + chunkSize);
    if (chunk.length === 0) continue;
    const placeholders = chunk
      .map(() => `(${columns.map(() => '?').join(', ')})`)
      .join(', ');
    await db.runAsync(
      `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES ${placeholders};`,
      chunk.flat()
    );
  }
}

/**
 * Seeds one grade's questions into SQLite in a single transaction.
 *
 * Uses upsert by stable question ID (INSERT OR REPLACE), so re-seeding
 * updates existing questions and adds new ones. The questions table is
 * content, not learner data; progress, attempts, and points are never
 * touched. The `settings` row records which grade and content version
 * are loaded so a later dataset update can refresh content without
 * re-seeding on every launch.
 */
export async function seedGradeContent(grade: number, force = false): Promise<SeedResult> {
  if (grade !== 2 && grade !== 3) {
    throw new Error(`LearnVerse supports Grade 2 and Grade 3 only; received Grade ${grade}`);
  }

  const db = await getDatabase();
  const meta = await db.getFirstAsync<{
    content_grade: number | null;
    content_version: string | null;
  }>(`SELECT content_grade, content_version FROM settings WHERE id = 1;`);
  if (
    !force &&
    meta?.content_grade === grade &&
    meta.content_version === DATASET_VERSION
  ) {
    return { seeded: false, questions: 0 };
  }

  let questionCount = 0;
  await db.withTransactionAsync(async () => {
    questionCount = await seedQuestionRows(db, grade);
    await db.runAsync(
      `UPDATE settings
       SET content_grade = ?, content_version = ?, content_seeded_at = ?
       WHERE id = 1;`,
      [grade, DATASET_VERSION, Date.now()]
    );
  });

  console.log(`[seed] Grade ${grade} seeded: ${questionCount} questions.`);

  return { seeded: true, questions: questionCount };
}
