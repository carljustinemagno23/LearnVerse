import { getDatabase } from '../db/sqlite';
import type { SqliteDatabase } from '../db/databaseTypes';
import { backfillContentSources } from '../db/migrations';
import { DATASET_VERSION } from './version';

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
  if (grade !== 3) throw new Error(`LearnVerse Grade 3 supports grade 3 only`);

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

  // CSV seeding is added by the Grade 3 pipeline phase.
  const questionRows: Cell[][] = [];

  await db.withTransactionAsync(async () => {
    await insertRows(
      db,
      'questions',
      ['id', 'game', 'grade', 'tier', 'level', 'stage', 'lesson', 'payload', 'competency_id', 'source', 'teacher_reviewed'],
      questionRows
    );
    // Link each question to a `content_sources` row (Phase 2 fills in the
    // bibliographic details; the ids stay stable for re-seeds).
    await backfillContentSources(db);
    await db.runAsync(
      `UPDATE settings
       SET content_grade = ?, content_version = ?, content_seeded_at = ?
       WHERE id = 1;`,
      [grade, DATASET_VERSION, Date.now()]
    );
  });

  console.log(`[seed] Grade ${grade} seeded: ${questionRows.length} questions.`);

  return { seeded: true, questions: questionRows.length };
}
