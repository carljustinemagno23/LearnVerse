import { getDatabase } from '../sqlite';
import HINTS_CONFIG from '../../config/hints.json';
import {
  DEFAULT_STAGE_PARAMS,
  STAGE_PARAMS_FALLBACK,
  Stage,
  StageParams,
  Tier,
} from '../../progression/types';

export interface Question {
  id: string;
  game: string;
  grade: number;
  tier: Tier;
  level: number;
  stage: Stage;
  lesson: string | null;
  competencyId: string | null;
  source: string | null;
  teacherReviewed: boolean;
  payload: Record<string, unknown>;
}

export interface ContentSource {
  id: string;
  title: string;
  author_or_person: string | null;
  publisher_or_org: string | null;
  year: number | null;
  type: string;
  notes: string | null;
}

export interface HintCatalogEntry {
  id: string;
  label: string;
  reliability: 'weak' | 'medium' | 'strong';
  price: number;
}

/**
 * Single content read path for every mini-game and the DDA engine.
 * The grade always comes from the saved learner, never from the UI.
 *
 * Every level has its own Easy / Normal / Hard pool. A pool can be empty when a
 * dataset has a hole, and the DDA will still walk the learner into it, so the
 * read falls back to the next lower difficulty and logs the substitution
 * instead of handing back zero rounds.
 */
export async function getQuestions(
  game: string,
  grade: number,
  tier: Tier,
  level: number,
  stage: Stage
): Promise<Question[]> {
  const rows = await queryQuestions(game, grade, tier, level, stage);
  if (rows.length > 0) return rows;

  const fallback = LOWER_STAGE[stage];
  if (!fallback) return [];

  console.warn(
    `[content] No ${stage} rounds for ${game} grade ${grade} ${tier} L${level}; using ${fallback} rounds instead.`
  );
  return queryQuestions(game, grade, tier, level, fallback);
}

/** Difficulty to try when a stage pool is empty. */
const LOWER_STAGE: Record<Stage, Stage | null> = {
  Easy: null,
  Normal: 'Easy',
  Hard: 'Normal',
};

/**
 * Same pool as `getQuestions`, minus questions this learner already met for
 * that level. When every question has been seen the level starts over, so the
 * learner always gets a round but never the same one twice in a row.
 */
export async function getUnseenQuestions(
  game: string,
  grade: number,
  tier: Tier,
  level: number,
  stage: Stage
): Promise<Question[]> {
  const rows = await getQuestions(game, grade, tier, level, stage);
  if (rows.length === 0) return rows;

  const db = await getDatabase();
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => '?').join(', ');
  const seenRows = await db.getAllAsync<{ question_id: string }>(
    `SELECT question_id FROM seen_questions
     WHERE learner_id = 1 AND question_id IN (${placeholders});`,
    ids
  );
  const seen = new Set(seenRows.map((row) => row.question_id));
  const unseen = rows.filter((row) => !seen.has(row.id));
  if (unseen.length > 0) return unseen;

  await db.runAsync(
    `DELETE FROM seen_questions WHERE learner_id = 1 AND question_id IN (${placeholders});`,
    ids
  );
  return rows;
}

/** Records that the learner has now met this question. */
export async function markQuestionSeen(questionId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR IGNORE INTO seen_questions (learner_id, question_id, seen_at) VALUES (1, ?, ?);`,
    [questionId, Date.now()]
  );
}

async function queryQuestions(
  game: string,
  grade: number,
  tier: Tier,
  level: number,
  stage: Stage
): Promise<Question[]> {
  const db = await getDatabase();
  const bossReview = game === 'boss_battle';
  const rows = await db.getAllAsync<{
    id: string;
    game: string;
    grade: number;
    tier: Tier;
    level: number;
    stage: Stage;
    lesson: string | null;
    competency_id: string | null;
    source: string | null;
    teacher_reviewed: number;
    payload: string;
  }>(
    `SELECT id, game, grade, tier, level, stage, lesson, competency_id, source, teacher_reviewed, payload
     FROM questions
     WHERE ${bossReview ? "game != 'boss_battle'" : 'game = ?'} AND grade = ? AND tier = ? AND level = ? AND stage = ?
     ORDER BY id;`,
    bossReview ? [grade, tier, level, stage] : [game, grade, tier, level, stage]
  );

  const questions: Question[] = [];
  for (const row of rows) {
    try {
      const payload = JSON.parse(row.payload) as Record<string, unknown>;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('payload is not a JSON object');
      }
      questions.push({
        id: row.id,
        game: row.game,
        grade: row.grade,
        tier: row.tier,
        level: row.level,
        stage: row.stage,
        lesson: row.lesson,
        competencyId: row.competency_id,
        source: row.source,
        teacherReviewed: row.teacher_reviewed === 1,
        payload,
      });
    } catch (error) {
      console.error(`[content] Skipping malformed question ${row.id}:`, error);
    }
  }
  return questions;
}

/**
 * Stage parameters are fixed code config. They used to live in a 36-row table
 * whose values were identical to `STAGE_PARAMS_FALLBACK` on every install.
 */
export async function getStageParams(_game: string, stage: Stage): Promise<StageParams> {
  return STAGE_PARAMS_FALLBACK[stage] ?? DEFAULT_STAGE_PARAMS;
}

export function getHintCatalog(game: string): HintCatalogEntry[] {
  void game;
  return [];
}

export async function isGradeSeeded(grade: number): Promise<boolean> {
  // SELECT COUNT(*) FROM questions WHERE grade = ?
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM questions WHERE grade = ?;`,
    [grade]
  );
  return (row?.count ?? 0) > 0;
}

export async function getContentSources(): Promise<ContentSource[]> {
  // SELECT id, title, author_or_person, publisher_or_org, year, type, notes FROM content_sources ORDER BY title
  const db = await getDatabase();
  return db.getAllAsync<ContentSource>(
    `SELECT id, title, author_or_person, publisher_or_org, year, type, notes
     FROM content_sources ORDER BY title;`
  );
}
