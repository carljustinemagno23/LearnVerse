import { getDatabase } from '../sqlite';
import { Stage, Tier } from '../../progression/types';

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

/**
 * Games that replay an existing item pool instead of owning rows of their own.
 * Word Twins and Punctuation Patrol read the synonym/antonym and the
 * capitalization/punctuation multiple-choice items in the Grade 3 bank.
 * Letter Sound Match reads the Grade 2 phoneme, onset, and rime items. Progress,
 * hints, seen questions and points stay separate because the game id is different.
 */
const CONTENT_ALIAS: Record<string, { game: string; lesson: RegExp }> = {
  word_twins: { game: 'pick_it', lesson: /synonym|antonym/i },
  punctuation_patrol: { game: 'pick_it', lesson: /capitalization|punctuation/i },
  letter_sound_match: { game: 'pick_it', lesson: /phonemes|onset/i },
};

/**
 * Single content read path for every mini-game and the DDA engine.
 * The grade always comes from the saved learner, never from the UI.
 *
 * Every level has its own Easy / Normal / Hard pool. A pool can be empty when a
 * dataset has a hole, and the DDA will still walk the learner into it, so the
 * read falls back to the next lower difficulty and logs the substitution
 * instead of handing back zero rounds.
 *
 * Aliased games (Word Twins) draw from another game's rows and may only have
 * content on some levels. When the level pool is empty they fall back to the
 * whole grade pool for that game, so the learner never meets a dead level.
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
  if (fallback) {
    console.warn(
      `[content] No ${stage} rounds for ${game} grade ${grade} ${tier} L${level}; using ${fallback} rounds instead.`
    );
    const lower = await queryQuestions(game, grade, tier, level, fallback);
    if (lower.length > 0) return lower;
  }

  if (CONTENT_ALIAS[game]) {
    const pool = await queryAliasPool(game, grade);
    if (pool.length > 0) {
      console.warn(
        `[content] No rounds for ${game} grade ${grade} ${tier} L${level}; using the whole grade pool instead.`
      );
      return pool;
    }
  }

  return [];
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

interface QuestionRow {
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
}

const QUESTION_COLUMNS =
  'id, game, grade, tier, level, stage, lesson, competency_id, source, teacher_reviewed, payload';

/** Parses rows and drops malformed payloads instead of failing the level. */
function toQuestions(rows: QuestionRow[], lessonFilter?: RegExp): Question[] {
  const questions: Question[] = [];
  for (const row of rows) {
    if (lessonFilter && !lessonFilter.test(row.lesson ?? '')) continue;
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

async function queryQuestions(
  game: string,
  grade: number,
  tier: Tier,
  level: number,
  stage: Stage
): Promise<Question[]> {
  const db = await getDatabase();
  const alias = CONTENT_ALIAS[game] ?? null;
  const sourceGame = alias?.game ?? game;
  const bossReview = sourceGame === 'boss_battle';
  const rows = await db.getAllAsync<QuestionRow>(
    `SELECT ${QUESTION_COLUMNS}
     FROM questions
     WHERE ${bossReview ? "game != 'boss_battle'" : 'game = ?'} AND grade = ? AND tier = ? AND level = ? AND stage = ?
     ORDER BY id;`,
    bossReview ? [grade, tier, level, stage] : [sourceGame, grade, tier, level, stage]
  );
  return toQuestions(rows, alias?.lesson);
}

/** Whole-grade pool for an aliased game, used when a level has no items. */
async function queryAliasPool(game: string, grade: number): Promise<Question[]> {
  const alias = CONTENT_ALIAS[game];
  if (!alias) return [];
  const db = await getDatabase();
  const rows = await db.getAllAsync<QuestionRow>(
    `SELECT ${QUESTION_COLUMNS}
     FROM questions
     WHERE game = ? AND grade = ?
     ORDER BY id;`,
    [alias.game, grade]
  );
  return toQuestions(rows, alias.lesson);
}

