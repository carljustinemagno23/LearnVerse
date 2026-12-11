import { HINT_META, TIER_PRICE } from '../hints/hintConfig';
import { LEXI_MESSAGES } from '../data/lexiMessages';
import { MINI_GAME_REGISTRY } from '../games/registry';
import type { SqliteDatabase } from './databaseTypes';

export const SCHEMA_VERSION = 15;
export const NORMALIZED_SCHEMA_VERSION = 4;

const TIERS = ['Beginner', 'Intermediate', 'Advanced'] as const;

/** Tables that existed before v6 and are replaced by the target schema. */
const LEGACY_TABLES = [
  'player',
  'player_progress',
  'game_progress',
  'level_progress',
  'tier_progress',
  'level_stage_stats',
  'question_attempts',
  'lessons',
  'words',
  'stage_params',
  'content_meta',
  'app_settings',
  'user_wallet',
  'owned_hints',
];

async function tableExists(db: SqliteDatabase, name: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?;`,
    [name]
  );
  return Boolean(row);
}

async function columnNames(db: SqliteDatabase, table: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${table}");`);
  return rows.map((row) => row.name);
}

async function hasForeignKeyTo(
  db: SqliteDatabase,
  table: string,
  target: string
): Promise<boolean> {
  const rows = await db.getAllAsync<{ table: string }>(`PRAGMA foreign_key_list("${table}");`);
  return rows.some((row) => row.table === target);
}

async function getUserVersion(db: SqliteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>(`PRAGMA user_version;`);
  return row?.user_version ?? 0;
}

async function dropTableIfExists(db: SqliteDatabase, table: string): Promise<void> {
  if (await tableExists(db, table)) {
    await db.execAsync(`DROP TABLE IF EXISTS "${table}";`);
  }
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

const TARGET_SCHEMA = `
CREATE TABLE IF NOT EXISTS schema_version (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS learners (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nickname TEXT NOT NULL,
  grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 3),
  avatar TEXT NOT NULL DEFAULT '🦊',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS levels (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
  UNIQUE (game_id, tier, level),
  FOREIGN KEY (game_id) REFERENCES games(id)
);

CREATE TABLE IF NOT EXISTS content_sources (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author_or_person TEXT,
  publisher_or_org TEXT,
  year INTEGER,
  type TEXT NOT NULL DEFAULT 'other',
  notes TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  game TEXT NOT NULL,
  grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 3),
  tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
  stage TEXT NOT NULL CHECK (stage IN ('Easy', 'Normal', 'Hard')),
  lesson TEXT,
  payload TEXT NOT NULL,
  competency_id TEXT,
  source TEXT,
  source_id TEXT,
  teacher_reviewed INTEGER NOT NULL DEFAULT 0 CHECK (teacher_reviewed IN (0, 1)),
  FOREIGN KEY (source_id) REFERENCES content_sources(id) ON DELETE SET NULL,
  FOREIGN KEY (game) REFERENCES games(id)
);

CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Normal', 'Hard')),
  question_id TEXT NOT NULL,
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
  created_at INTEGER NOT NULL,
  FOREIGN KEY (learner_id) REFERENCES learners(id),
  FOREIGN KEY (game_id) REFERENCES games(id)
);

CREATE TABLE IF NOT EXISTS progress (
  learner_id INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
  unlocked INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  best_accuracy REAL NOT NULL DEFAULT 0,
  completed_at INTEGER,
  PRIMARY KEY (learner_id, game_id, tier, level),
  FOREIGN KEY (learner_id) REFERENCES learners(id),
  FOREIGN KEY (game_id, tier, level) REFERENCES levels(game_id, tier, level)
);

CREATE TABLE IF NOT EXISTS dda_state (
  learner_id INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  current_tier TEXT NOT NULL DEFAULT 'Beginner' CHECK (current_tier IN ('Beginner', 'Intermediate', 'Advanced')),
  current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 10),
  stage TEXT NOT NULL DEFAULT 'Easy' CHECK (stage IN ('Easy', 'Normal', 'Hard')),
  bar_segments INTEGER NOT NULL DEFAULT 0 CHECK (bar_segments BETWEEN 0 AND 12),
  consecutive_correct INTEGER NOT NULL DEFAULT 0,
  consecutive_wrong INTEGER NOT NULL DEFAULT 0,
  total_attempts INTEGER NOT NULL DEFAULT 0,
  total_correct INTEGER NOT NULL DEFAULT 0,
  best_score INTEGER NOT NULL DEFAULT 0,
  highest_tier_ever TEXT NOT NULL DEFAULT 'Beginner' CHECK (highest_tier_ever IN ('Beginner', 'Intermediate', 'Advanced')),
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (learner_id, game_id),
  FOREIGN KEY (learner_id) REFERENCES learners(id),
  FOREIGN KEY (game_id) REFERENCES games(id)
);

CREATE TABLE IF NOT EXISTS points_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS hint_inventory (
  learner_id INTEGER NOT NULL,
  hint_id TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (learner_id, hint_id),
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS shop_items (
  id TEXT PRIMARY KEY,
  hint_id TEXT NOT NULL,
  label TEXT NOT NULL,
  tier TEXT NOT NULL,
  price INTEGER NOT NULL,
  sort_order INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id INTEGER NOT NULL,
  product_id TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (learner_id) REFERENCES learners(id),
  FOREIGN KEY (product_id) REFERENCES shop_items(id)
);

CREATE TABLE IF NOT EXISTS lexi_messages (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('greeting', 'quote', 'tip', 'praise')),
  grade_min INTEGER NOT NULL DEFAULT 1,
  grade_max INTEGER NOT NULL DEFAULT 3,
  text TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  music_volume REAL NOT NULL DEFAULT 0.5,
  sfx_volume REAL NOT NULL DEFAULT 0.8,
  voice_enabled INTEGER NOT NULL DEFAULT 1,
  voice_volume REAL NOT NULL DEFAULT 1.0,
  lexi_voice_enabled INTEGER NOT NULL DEFAULT 1,
  reduce_motion INTEGER NOT NULL DEFAULT 0,
  show_glove INTEGER NOT NULL DEFAULT 1,
  content_grade INTEGER,
  content_version TEXT,
  content_seeded_at INTEGER,
  last_backup_path TEXT
);

CREATE TABLE IF NOT EXISTS active_game_session (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  game_id TEXT NOT NULL,
  started_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_activity (
  learner_id INTEGER NOT NULL,
  local_date TEXT NOT NULL,
  games_started INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (learner_id, local_date),
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS daily_chest (
  learner_id INTEGER PRIMARY KEY,
  last_opened_at INTEGER,
  last_opened_date TEXT,
  streak INTEGER NOT NULL DEFAULT 0,
  free_hints INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS seen_questions (
  learner_id INTEGER NOT NULL,
  question_id TEXT NOT NULL,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (learner_id, question_id),
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS trophies (
  learner_id INTEGER NOT NULL,
  trophy_id TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (learner_id, trophy_id),
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS trophy_stats (
  learner_id INTEGER PRIMARY KEY,
  hard_perfects INTEGER NOT NULL DEFAULT 0,
  hint_free_levels INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS scoreboard_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 3),
  total_points INTEGER NOT NULL DEFAULT 0,
  levels_completed INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  best_accuracy REAL NOT NULL DEFAULT 0,
  last_played_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE INDEX IF NOT EXISTS idx_scoreboard_grade_points
  ON scoreboard_entries(grade, total_points DESC);
CREATE INDEX IF NOT EXISTS idx_scoreboard_learner
  ON scoreboard_entries(learner_id);

CREATE INDEX IF NOT EXISTS idx_questions_lookup
  ON questions(grade, game, tier, level, stage);
CREATE INDEX IF NOT EXISTS idx_questions_game
  ON questions(game, grade);
CREATE INDEX IF NOT EXISTS idx_questions_source
  ON questions(source_id);
CREATE INDEX IF NOT EXISTS idx_attempts_learner_created
  ON attempts(learner_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_window
  ON attempts(learner_id, game_id, tier, level, id);
CREATE INDEX IF NOT EXISTS idx_attempts_difficulty
  ON attempts(learner_id, game_id, tier, level, difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty
  ON questions(grade, game, tier, level, stage);
CREATE INDEX IF NOT EXISTS idx_attempts_difficulty_learner_time
  ON attempts(learner_id, created_at);
CREATE INDEX IF NOT EXISTS idx_points_ledger_learner_time
  ON points_ledger(learner_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_purchases_learner_time
  ON purchases(learner_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_content_sources_title
  ON content_sources(title);
CREATE INDEX IF NOT EXISTS idx_shop_items_sort
  ON shop_items(sort_order);
CREATE INDEX IF NOT EXISTS idx_lexi_messages_type
  ON lexi_messages(type, active, sort_order);
CREATE INDEX IF NOT EXISTS idx_seen_questions_learner
  ON seen_questions(learner_id, seen_at DESC);
`;

async function createTargetSchema(db: SqliteDatabase): Promise<void> {
  await db.execAsync(TARGET_SCHEMA);
}

async function ensureUniqueScoreboardLearner(db: SqliteDatabase): Promise<void> {
  const indexes = await db.getAllAsync<{ name: string; unique: number }>(`PRAGMA index_list("scoreboard_entries");`);
  const learnerIndex = indexes.find((index) => index.name === 'idx_scoreboard_learner');
  if (learnerIndex?.unique === 1) return;

  await db.execAsync(`
    DROP INDEX IF EXISTS idx_scoreboard_learner;
    DELETE FROM scoreboard_entries
    WHERE id NOT IN (
      SELECT MAX(id) FROM scoreboard_entries GROUP BY learner_id
    );
    CREATE UNIQUE INDEX idx_scoreboard_learner ON scoreboard_entries(learner_id);
  `);
}

async function seedReferenceData(db: SqliteDatabase): Promise<void> {
  const gameSeeds = [
    ...MINI_GAME_REGISTRY.map(({ id, title }) => [id, title] as [string, string]),
  ];
  for (const [index, [gameId, title]] of gameSeeds.entries()) {
    await db.runAsync(
      `INSERT INTO games (id, title, sort_order) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, sort_order = excluded.sort_order;`,
      [gameId, title, index]
    );
    for (const tier of TIERS) {
      for (let level = 1; level <= 10; level += 1) {
        await db.runAsync(
          `INSERT OR IGNORE INTO levels (id, game_id, tier, level) VALUES (?, ?, ?, ?);`,
          [`${gameId}:${tier.toLowerCase()}:${level}`, gameId, tier, level]
        );
      }
    }
  }

  let shopOrder = 0;
  for (const [hintId, meta] of Object.entries(HINT_META)) {
    await db.runAsync(
      `INSERT INTO shop_items (id, hint_id, label, tier, price, sort_order, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT(id) DO UPDATE SET
         hint_id = excluded.hint_id,
         label = excluded.label,
         tier = excluded.tier,
         price = excluded.price,
         sort_order = excluded.sort_order,
         active = 1;`,
      [hintId, hintId, meta.label, meta.tier, TIER_PRICE[meta.tier], shopOrder]
    );
    shopOrder += 1;
  }

  const now = Date.now();
  for (const message of LEXI_MESSAGES) {
    await db.runAsync(
      `INSERT INTO lexi_messages (id, type, grade_min, grade_max, text, active, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         type = excluded.type,
         grade_min = excluded.grade_min,
         grade_max = excluded.grade_max,
         text = excluded.text,
         active = 1,
         sort_order = excluded.sort_order;`,
      [message.id, message.type, message.gradeMin, message.gradeMax, message.text, message.sortOrder, now]
    );
  }
}

async function seedDefaults(db: SqliteDatabase): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO settings
       (id, music_volume, sfx_volume, voice_enabled, voice_volume, lexi_voice_enabled, reduce_motion, show_glove)
     VALUES (1, 0.5, 0.8, 1, 1.0, 1, 0, 1);`
  );
}

async function setSchemaVersion(db: SqliteDatabase): Promise<void> {
  await db.runAsync(
    `INSERT INTO schema_version (id, version, updated_at) VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET version = excluded.version, updated_at = excluded.updated_at;`,
    [SCHEMA_VERSION, Date.now()]
  );
  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}

async function backupBeforeMigration(db: SqliteDatabase, startingVersion: number): Promise<string> {
  const name = `learnverse-backup-v${startingVersion}-${Date.now()}.db`;
  return db.backupAsync(name);
}

async function rebuildHintInventory(db: SqliteDatabase): Promise<void> {
  if (!(await tableExists(db, 'hint_inventory'))) return;
  const columns = await columnNames(db, 'hint_inventory');
  if (!columns.includes('player_id')) return;

  const ownerColumn = columns.includes('learner_id') ? 'learner_id' : 'player_id';
  const countColumn = columns.includes('count') ? '"count"' : '0';
  await db.execAsync(`
    CREATE TABLE hint_inventory_v6 (
      learner_id INTEGER NOT NULL,
      hint_id TEXT NOT NULL,
      "count" INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (learner_id, hint_id),
      FOREIGN KEY (learner_id) REFERENCES learners(id)
    );
    INSERT OR REPLACE INTO hint_inventory_v6 (learner_id, hint_id, "count")
      SELECT COALESCE(${ownerColumn}, 1), hint_id, ${countColumn} FROM hint_inventory;
    DROP TABLE hint_inventory;
    ALTER TABLE hint_inventory_v6 RENAME TO hint_inventory;
  `);
}

async function rebuildDdaState(db: SqliteDatabase): Promise<void> {
  if (!(await tableExists(db, 'dda_state'))) return;
  const columns = await columnNames(db, 'dda_state');
  if (!columns.includes('difficulty') || columns.includes('stage')) return;

  await db.execAsync(`
    CREATE TABLE dda_state_v6 (
      learner_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      current_tier TEXT NOT NULL DEFAULT 'Beginner',
      current_level INTEGER NOT NULL DEFAULT 1,
      stage TEXT NOT NULL DEFAULT 'Easy',
      consecutive_correct INTEGER NOT NULL DEFAULT 0,
      consecutive_wrong INTEGER NOT NULL DEFAULT 0,
      total_attempts INTEGER NOT NULL DEFAULT 0,
      total_correct INTEGER NOT NULL DEFAULT 0,
      best_score INTEGER NOT NULL DEFAULT 0,
      highest_tier_ever TEXT NOT NULL DEFAULT 'Beginner',
      updated_at INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (learner_id, game_id),
      FOREIGN KEY (learner_id) REFERENCES learners(id),
      FOREIGN KEY (game_id) REFERENCES games(id)
    );
    INSERT INTO dda_state_v6
      (learner_id, game_id, current_tier, current_level, stage,
       consecutive_correct, consecutive_wrong, total_attempts, total_correct,
       best_score, highest_tier_ever, updated_at)
      SELECT learner_id, game_id, current_tier, current_level, difficulty,
             consecutive_correct, consecutive_wrong, total_attempts, total_correct,
             best_score, highest_tier_ever, updated_at
      FROM dda_state;
    DROP TABLE dda_state;
    ALTER TABLE dda_state_v6 RENAME TO dda_state;
  `);
}

async function rebuildAttempts(db: SqliteDatabase): Promise<void> {
  if (!(await tableExists(db, 'attempts'))) return;
  if (await hasForeignKeyTo(db, 'attempts', 'games')) return;

  await db.execAsync(`
    CREATE TABLE attempts_v6 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      tier TEXT NOT NULL,
      level INTEGER NOT NULL,
      difficulty TEXT NOT NULL,
      question_id TEXT NOT NULL,
      is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
      created_at INTEGER NOT NULL,
      FOREIGN KEY (learner_id) REFERENCES learners(id),
      FOREIGN KEY (game_id) REFERENCES games(id)
    );
    INSERT INTO attempts_v6
      (id, learner_id, game_id, tier, level, difficulty, question_id, is_correct, created_at)
      SELECT id, learner_id, game_id, tier, level, difficulty, question_id, is_correct, created_at
      FROM attempts a
      WHERE EXISTS (SELECT 1 FROM learners WHERE id = a.learner_id)
        AND EXISTS (SELECT 1 FROM games WHERE id = a.game_id);
    DROP TABLE attempts;
    ALTER TABLE attempts_v6 RENAME TO attempts;
    CREATE INDEX IF NOT EXISTS idx_attempts_learner_created ON attempts(learner_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_attempts_window ON attempts(learner_id, game_id, tier, level, id);
    CREATE INDEX IF NOT EXISTS idx_attempts_difficulty ON attempts(learner_id, game_id, tier, level, difficulty);
  `);
}

async function rebuildPurchases(db: SqliteDatabase): Promise<void> {
  if (!(await tableExists(db, 'purchases'))) return;
  if (await hasForeignKeyTo(db, 'purchases', 'shop_items')) return;

  // Unknown legacy product ids are preserved as inactive shop rows so the
  // purchase history survives the new foreign key instead of being deleted.
  await db.execAsync(`
    INSERT OR IGNORE INTO shop_items (id, hint_id, label, tier, price, sort_order, active)
      SELECT DISTINCT product_id, product_id, product_id, 'medium', 0, 999, 0
      FROM purchases
      WHERE product_id NOT IN (SELECT id FROM shop_items);

    CREATE TABLE purchases_v6 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id INTEGER NOT NULL,
      product_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (learner_id) REFERENCES learners(id),
      FOREIGN KEY (product_id) REFERENCES shop_items(id)
    );
    INSERT INTO purchases_v6 (id, learner_id, product_id, amount, created_at)
      SELECT p.id, p.learner_id, p.product_id, p.amount, p.created_at
      FROM purchases p
      WHERE EXISTS (SELECT 1 FROM learners WHERE id = p.learner_id);
    DROP TABLE purchases;
    ALTER TABLE purchases_v6 RENAME TO purchases;
    CREATE INDEX IF NOT EXISTS idx_purchases_learner_time ON purchases(learner_id, created_at, id);
  `);
}

export async function backfillContentSources(db: SqliteDatabase): Promise<void> {
  if (!(await tableExists(db, 'questions'))) return;
  const columns = await columnNames(db, 'questions');
  if (!columns.includes('source')) return;

  if (!columns.includes('source_id')) {
    await db.execAsync(
      `ALTER TABLE questions ADD COLUMN source_id TEXT REFERENCES content_sources(id) ON DELETE SET NULL;`
    );
  }

  const rows = await db.getAllAsync<{ source: string }>(
    `SELECT DISTINCT source FROM questions
     WHERE source IS NOT NULL AND TRIM(source) <> ''
     ORDER BY source;`
  );
  const now = Date.now();
  for (const [index, row] of rows.entries()) {
    const id = `src-${slugify(row.source) || 'source'}-${index + 1}`;
    await db.runAsync(
      `INSERT OR IGNORE INTO content_sources (id, title, type, notes, created_at)
       VALUES (?, ?, 'other', ?, ?);`,
      [id, row.source, 'Imported from existing question source text; needs bibliographic details.', now]
    );
    await db.runAsync(
      `UPDATE questions SET source_id = ? WHERE source = ? AND source_id IS NULL;`,
      [id, row.source]
    );
  }
}

async function mergeLegacyLearner(db: SqliteDatabase): Promise<void> {
  if (await tableExists(db, 'player')) {
    const columns = await columnNames(db, 'player');
    if (columns.includes('grade_level')) {
      await db.runAsync(
        `INSERT OR IGNORE INTO learners (id, nickname, grade, created_at)
         SELECT id, nickname, grade_level, created_at FROM player WHERE id = 1;`
      );
    }
  }
}

async function mergeLegacyProgress(db: SqliteDatabase): Promise<void> {
  if (await tableExists(db, 'player_progress')) {
    const columns = await columnNames(db, 'player_progress');
    if (columns.includes('current_stage')) {
      await db.runAsync(
        `INSERT OR IGNORE INTO dda_state
           (learner_id, game_id, current_tier, current_level, stage,
            consecutive_correct, consecutive_wrong, total_attempts, total_correct,
            best_score, highest_tier_ever, updated_at)
         SELECT player_id, game, current_tier, current_level, current_stage,
                consecutive_correct, consecutive_incorrect, total_attempts, total_correct,
                best_score, highest_tier_ever, updated_at
         FROM player_progress
         WHERE EXISTS (SELECT 1 FROM learners WHERE id = player_progress.player_id)
           AND EXISTS (SELECT 1 FROM games WHERE id = player_progress.game);`
      );
    }
  }

  if (await tableExists(db, 'game_progress')) {
    await db.runAsync(
      `INSERT OR IGNORE INTO dda_state
         (learner_id, game_id, current_tier, current_level, stage,
          consecutive_correct, consecutive_wrong, total_attempts, total_correct,
          best_score, highest_tier_ever, updated_at)
       SELECT 1, game_id, current_tier, 1, 'Easy',
              win_streak, mistake_streak, 0, 0,
              best_score, highest_tier_ever, last_played
       FROM game_progress
       WHERE EXISTS (SELECT 1 FROM learners WHERE id = 1)
         AND EXISTS (SELECT 1 FROM games WHERE id = game_progress.game_id);`
    );
  }

  if (await tableExists(db, 'level_progress')) {
    await db.runAsync(
      `INSERT OR IGNORE INTO progress
         (learner_id, game_id, tier, level, unlocked, completed, best_accuracy, completed_at)
       SELECT player_id, game, tier, level, 1, completed, best_accuracy, completed_at
       FROM level_progress lp
       WHERE EXISTS (SELECT 1 FROM learners WHERE id = lp.player_id)
         AND EXISTS (SELECT 1 FROM levels WHERE game_id = lp.game AND tier = lp.tier AND level = lp.level);`
    );
    await db.runAsync(
      `UPDATE progress SET
         completed = MAX(completed, COALESCE((SELECT lp.completed FROM level_progress lp
           WHERE lp.player_id = progress.learner_id AND lp.game = progress.game_id
             AND lp.tier = progress.tier AND lp.level = progress.level), completed)),
         best_accuracy = MAX(best_accuracy, COALESCE((SELECT lp.best_accuracy FROM level_progress lp
           WHERE lp.player_id = progress.learner_id AND lp.game = progress.game_id
             AND lp.tier = progress.tier AND lp.level = progress.level), 0)),
         completed_at = COALESCE((SELECT lp.completed_at FROM level_progress lp
           WHERE lp.player_id = progress.learner_id AND lp.game = progress.game_id
             AND lp.tier = progress.tier AND lp.level = progress.level), completed_at)
       WHERE EXISTS (SELECT 1 FROM level_progress lp
         WHERE lp.player_id = progress.learner_id AND lp.game = progress.game_id
           AND lp.tier = progress.tier AND lp.level = progress.level);`
    );
  }

  if (await tableExists(db, 'tier_progress')) {
    await db.runAsync(
      `UPDATE progress SET unlocked = 1
       WHERE EXISTS (SELECT 1 FROM tier_progress tp
         WHERE tp.player_id = progress.learner_id AND tp.game = progress.game_id
           AND tp.tier = progress.tier AND tp.unlocked = 1);`
    );
    await db.runAsync(
      `UPDATE progress SET completed = 1, unlocked = 1
       WHERE EXISTS (SELECT 1 FROM tier_progress tp
         WHERE tp.player_id = progress.learner_id AND tp.game = progress.game_id
           AND tp.tier = progress.tier AND tp.completed = 1);`
    );
  }

  if (await tableExists(db, 'question_attempts')) {
    const columns = await columnNames(db, 'question_attempts');
    if (columns.includes('player_id') && columns.includes('stage')) {
      await db.runAsync(
        `INSERT OR IGNORE INTO attempts
           (id, learner_id, game_id, tier, level, difficulty, question_id, is_correct, created_at)
         SELECT id, player_id, game, tier, level, stage, question_id, is_correct, created_at
         FROM question_attempts qa
         WHERE EXISTS (SELECT 1 FROM learners WHERE id = qa.player_id)
           AND EXISTS (SELECT 1 FROM games WHERE id = qa.game);`
      );
    }
  }

  if (await tableExists(db, 'owned_hints')) {
    const columns = await columnNames(db, 'owned_hints');
    const countColumn = columns.includes('count')
      ? '"count"'
      : columns.includes('quantity')
        ? 'quantity'
        : null;
    if (columns.includes('hint_id') && countColumn) {
      await db.runAsync(
        `INSERT INTO hint_inventory (learner_id, hint_id, "count")
         SELECT 1, hint_id, ${countColumn} FROM owned_hints
         WHERE hint_id IS NOT NULL
         ON CONFLICT(learner_id, hint_id) DO UPDATE SET "count" = MAX("count", excluded."count");`
      );
    }
  }
}

async function reconcileWallet(db: SqliteDatabase): Promise<void> {
  if (!(await tableExists(db, 'user_wallet'))) return;
  const columns = await columnNames(db, 'user_wallet');
  if (!columns.includes('points')) return;

  const ownerFilter = columns.includes('player_id') ? 'WHERE player_id = 1' : '';
  const wallet = await db.getFirstAsync<{ points: number }>(
    `SELECT points FROM user_wallet ${ownerFilter} LIMIT 1;`
  );
  const ledger = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM points_ledger WHERE learner_id = 1;`
  );
  const walletPoints = wallet?.points ?? 0;
  const ledgerTotal = ledger?.total ?? 0;
  const difference = walletPoints - ledgerTotal;
  if (difference !== 0) {
    await db.runAsync(
      `INSERT INTO points_ledger (learner_id, amount, reason, created_at)
       VALUES (1, ?, 'wallet_reconciliation_v6', ?);`,
      [difference, Date.now()]
    );
  }
}

async function mergeSettings(db: SqliteDatabase): Promise<void> {
  let musicVolume = 0.5;
  let sfxVolume = 0.8;
  let voiceEnabled = 1;
  let voiceVolume = 1.0;
  let lexiVoiceEnabled = 1;

  if (await tableExists(db, 'app_settings')) {
    const row = await db.getFirstAsync<Record<string, number>>(`SELECT * FROM app_settings LIMIT 1;`);
    if (row) {
      musicVolume = row.music_volume ?? musicVolume;
      sfxVolume = row.sfx_volume ?? sfxVolume;
      voiceEnabled = row.voice_enabled ?? voiceEnabled;
      voiceVolume = row.voice_volume ?? voiceVolume;
      lexiVoiceEnabled = row.lexi_voice_enabled ?? lexiVoiceEnabled;
    }
  }

  let contentGrade: number | null = null;
  let contentVersion: string | null = null;
  let contentSeededAt: number | null = null;
  if (await tableExists(db, 'content_meta')) {
    const row = await db.getFirstAsync<{ grade: number; content_version: string; seeded_at: number }>(
      `SELECT grade, content_version, seeded_at FROM content_meta ORDER BY grade LIMIT 1;`
    );
    if (row) {
      contentGrade = row.grade;
      contentVersion = row.content_version;
      contentSeededAt = row.seeded_at;
    }
  }

  await db.runAsync(
    `INSERT INTO settings
       (id, music_volume, sfx_volume, voice_enabled, voice_volume, lexi_voice_enabled,
        reduce_motion, content_grade, content_version, content_seeded_at)
     VALUES (1, ?, ?, ?, ?, ?, 0, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       music_volume = excluded.music_volume,
       sfx_volume = excluded.sfx_volume,
       voice_enabled = excluded.voice_enabled,
       voice_volume = excluded.voice_volume,
       lexi_voice_enabled = excluded.lexi_voice_enabled,
       content_grade = COALESCE(settings.content_grade, excluded.content_grade),
       content_version = COALESCE(settings.content_version, excluded.content_version),
       content_seeded_at = COALESCE(settings.content_seeded_at, excluded.content_seeded_at);`,
    [musicVolume, sfxVolume, voiceEnabled, voiceVolume, lexiVoiceEnabled, contentGrade, contentVersion, contentSeededAt]
  );
}

async function dropLegacyTables(db: SqliteDatabase): Promise<void> {
  for (const table of LEGACY_TABLES) {
    await dropTableIfExists(db, table);
  }

  const tables = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table';`
  );
  for (const { name } of tables) {
    if (/^[a-z0-9_]+_archive_\d+$/.test(name)) {
      await db.execAsync(`DROP TABLE IF EXISTS "${name}";`);
    }
  }
}

async function migrateToV6(db: SqliteDatabase): Promise<void> {
  await mergeLegacyLearner(db);
  await reconcileWallet(db);
  await mergeSettings(db);
  await rebuildHintInventory(db);
  await rebuildDdaState(db);
  await rebuildAttempts(db);
  await rebuildPurchases(db);
  await mergeLegacyProgress(db);
  await backfillContentSources(db);
  await dropLegacyTables(db);
}

/** Rebuilds v8 progression/content tables with enum and game-key constraints. */
async function migrateToV9(db: SqliteDatabase): Promise<void> {
  // Older v8 builds stored some enum values in lowercase (the seed JSON uses
  // lowercase values). Normalize recognized values before enforcing v9's
  // canonical title-case CHECK constraints. Leave unknown values untouched so
  // the validation below still reports genuinely corrupt rows.
  await db.execAsync(`
    UPDATE levels SET tier = CASE LOWER(tier)
      WHEN 'beginner' THEN 'Beginner'
      WHEN 'intermediate' THEN 'Intermediate'
      WHEN 'advanced' THEN 'Advanced'
      ELSE tier END;
    UPDATE progress SET tier = CASE LOWER(tier)
      WHEN 'beginner' THEN 'Beginner'
      WHEN 'intermediate' THEN 'Intermediate'
      WHEN 'advanced' THEN 'Advanced'
      ELSE tier END;
    UPDATE dda_state SET
      current_tier = CASE LOWER(current_tier)
        WHEN 'beginner' THEN 'Beginner'
        WHEN 'intermediate' THEN 'Intermediate'
        WHEN 'advanced' THEN 'Advanced'
        ELSE current_tier END,
      highest_tier_ever = CASE LOWER(highest_tier_ever)
        WHEN 'beginner' THEN 'Beginner'
        WHEN 'intermediate' THEN 'Intermediate'
        WHEN 'advanced' THEN 'Advanced'
        ELSE highest_tier_ever END,
      stage = CASE LOWER(stage)
        WHEN 'easy' THEN 'Easy'
        WHEN 'normal' THEN 'Normal'
        WHEN 'hard' THEN 'Hard'
        ELSE stage END;
    UPDATE attempts SET
      tier = CASE LOWER(tier)
        WHEN 'beginner' THEN 'Beginner'
        WHEN 'intermediate' THEN 'Intermediate'
        WHEN 'advanced' THEN 'Advanced'
        ELSE tier END,
      difficulty = CASE LOWER(difficulty)
        WHEN 'easy' THEN 'Easy'
        WHEN 'normal' THEN 'Normal'
        WHEN 'hard' THEN 'Hard'
        ELSE difficulty END;
    UPDATE questions SET
      tier = CASE LOWER(tier)
        WHEN 'beginner' THEN 'Beginner'
        WHEN 'intermediate' THEN 'Intermediate'
        WHEN 'advanced' THEN 'Advanced'
        ELSE tier END,
      stage = CASE LOWER(stage)
        WHEN 'easy' THEN 'Easy'
        WHEN 'normal' THEN 'Normal'
        WHEN 'hard' THEN 'Hard'
        ELSE stage END;
  `);

  const invalid = await db.getFirstAsync<{ invalid_rows: number }>(`
    SELECT
      (SELECT COUNT(*) FROM levels WHERE tier NOT IN ('Beginner', 'Intermediate', 'Advanced')) +
      (SELECT COUNT(*) FROM progress WHERE tier NOT IN ('Beginner', 'Intermediate', 'Advanced')) +
      (SELECT COUNT(*) FROM dda_state WHERE current_tier NOT IN ('Beginner', 'Intermediate', 'Advanced')
        OR highest_tier_ever NOT IN ('Beginner', 'Intermediate', 'Advanced')
        OR stage NOT IN ('Easy', 'Normal', 'Hard')) +
      (SELECT COUNT(*) FROM attempts WHERE tier NOT IN ('Beginner', 'Intermediate', 'Advanced')
        OR difficulty NOT IN ('Easy', 'Normal', 'Hard')) +
      (SELECT COUNT(*) FROM questions WHERE tier NOT IN ('Beginner', 'Intermediate', 'Advanced')
        OR stage NOT IN ('Easy', 'Normal', 'Hard')
        OR game NOT IN (SELECT id FROM games)) AS invalid_rows;
  `);
  if ((invalid?.invalid_rows ?? 0) > 0) {
    throw new Error(`Schema v9 found ${invalid?.invalid_rows} row(s) with invalid tier, difficulty, or game IDs.`);
  }

  await ensureUniqueScoreboardLearner(db);

  await db.execAsync(`
    CREATE TABLE levels_v9 (
      id TEXT PRIMARY KEY,
      game_id TEXT NOT NULL,
      tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
      level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
      UNIQUE (game_id, tier, level),
      FOREIGN KEY (game_id) REFERENCES games(id)
    );
    INSERT INTO levels_v9 (id, game_id, tier, level)
      SELECT id, game_id, tier, level FROM levels;

    CREATE TABLE progress_v9 (
      learner_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
      level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
      unlocked INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      best_accuracy REAL NOT NULL DEFAULT 0,
      completed_at INTEGER,
      PRIMARY KEY (learner_id, game_id, tier, level),
      FOREIGN KEY (learner_id) REFERENCES learners(id),
      FOREIGN KEY (game_id, tier, level) REFERENCES levels(game_id, tier, level)
    );
    INSERT INTO progress_v9 (learner_id, game_id, tier, level, unlocked, completed, best_accuracy, completed_at)
      SELECT learner_id, game_id, tier, level, unlocked, completed, best_accuracy, completed_at FROM progress;

    CREATE TABLE dda_state_v9 (
      learner_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      current_tier TEXT NOT NULL DEFAULT 'Beginner' CHECK (current_tier IN ('Beginner', 'Intermediate', 'Advanced')),
      current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 10),
      stage TEXT NOT NULL DEFAULT 'Easy' CHECK (stage IN ('Easy', 'Normal', 'Hard')),
      consecutive_correct INTEGER NOT NULL DEFAULT 0,
      consecutive_wrong INTEGER NOT NULL DEFAULT 0,
      total_attempts INTEGER NOT NULL DEFAULT 0,
      total_correct INTEGER NOT NULL DEFAULT 0,
      best_score INTEGER NOT NULL DEFAULT 0,
      highest_tier_ever TEXT NOT NULL DEFAULT 'Beginner' CHECK (highest_tier_ever IN ('Beginner', 'Intermediate', 'Advanced')),
      updated_at INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (learner_id, game_id),
      FOREIGN KEY (learner_id) REFERENCES learners(id),
      FOREIGN KEY (game_id) REFERENCES games(id)
    );
    INSERT INTO dda_state_v9 (learner_id, game_id, current_tier, current_level, stage,
      consecutive_correct, consecutive_wrong, total_attempts, total_correct, best_score,
      highest_tier_ever, updated_at)
      SELECT learner_id, game_id, current_tier, current_level, stage, consecutive_correct,
        consecutive_wrong, total_attempts, total_correct, best_score, highest_tier_ever, updated_at
      FROM dda_state;

    CREATE TABLE attempts_v9 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
      level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
      difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Normal', 'Hard')),
      question_id TEXT NOT NULL,
      is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
      created_at INTEGER NOT NULL,
      FOREIGN KEY (learner_id) REFERENCES learners(id),
      FOREIGN KEY (game_id) REFERENCES games(id)
    );
    INSERT INTO attempts_v9 (id, learner_id, game_id, tier, level, difficulty, question_id, is_correct, created_at)
      SELECT id, learner_id, game_id, tier, level, difficulty, question_id, is_correct, created_at FROM attempts;

    CREATE TABLE questions_v9 (
      id TEXT PRIMARY KEY,
      game TEXT NOT NULL,
      grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 3),
      tier TEXT NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
      level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
      stage TEXT NOT NULL CHECK (stage IN ('Easy', 'Normal', 'Hard')),
      lesson TEXT,
      payload TEXT NOT NULL,
      competency_id TEXT,
      source TEXT,
      source_id TEXT,
      teacher_reviewed INTEGER NOT NULL DEFAULT 0 CHECK (teacher_reviewed IN (0, 1)),
      FOREIGN KEY (source_id) REFERENCES content_sources(id) ON DELETE SET NULL,
      FOREIGN KEY (game) REFERENCES games(id)
    );
    INSERT INTO questions_v9 (id, game, grade, tier, level, stage, lesson, payload,
      competency_id, source, source_id, teacher_reviewed)
      SELECT id, game, grade, tier, level, stage, lesson, payload, competency_id, source, source_id, teacher_reviewed
      FROM questions;

    DROP TABLE progress;
    DROP TABLE attempts;
    DROP TABLE dda_state;
    DROP TABLE questions;
    DROP TABLE levels;
    ALTER TABLE levels_v9 RENAME TO levels;
    ALTER TABLE progress_v9 RENAME TO progress;
    ALTER TABLE dda_state_v9 RENAME TO dda_state;
    ALTER TABLE attempts_v9 RENAME TO attempts;
    ALTER TABLE questions_v9 RENAME TO questions;

    CREATE INDEX IF NOT EXISTS idx_questions_lookup ON questions(grade, game, tier, level, stage);
    CREATE INDEX IF NOT EXISTS idx_questions_game ON questions(game, grade);
    CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source_id);
    CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions(grade, game, tier, level, stage);
    CREATE INDEX IF NOT EXISTS idx_attempts_learner_created ON attempts(learner_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_attempts_window ON attempts(learner_id, game_id, tier, level, id);
    CREATE INDEX IF NOT EXISTS idx_attempts_difficulty ON attempts(learner_id, game_id, tier, level, difficulty);
    CREATE INDEX IF NOT EXISTS idx_attempts_difficulty_learner_time ON attempts(learner_id, created_at);
  `);
}

async function migrateToV10(db: SqliteDatabase): Promise<void> {
  await db.execAsync(`
    UPDATE learners SET grade = 3 WHERE id = 1;
    UPDATE scoreboard_entries SET grade = 3 WHERE learner_id = 1;
    UPDATE settings
    SET content_grade = NULL, content_version = NULL, content_seeded_at = NULL
    WHERE id = 1;
  `);
}

async function migrateToV11(db: SqliteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(dda_state);`);
  if (!columns.some((column) => column.name === 'bar_segments')) {
    await db.execAsync(
      `ALTER TABLE dda_state ADD COLUMN bar_segments INTEGER NOT NULL DEFAULT 0 CHECK (bar_segments BETWEEN 0 AND 12);`
    );
  }
}

async function migrateToV12(db: SqliteDatabase): Promise<void> {
  const learnerColumns = await columnNames(db, 'learners');
  if (!learnerColumns.includes('avatar')) {
    await db.execAsync(`ALTER TABLE learners ADD COLUMN avatar TEXT NOT NULL DEFAULT '🦊';`);
  }
  await db.execAsync(`
      CREATE TABLE IF NOT EXISTS daily_chest (
        learner_id INTEGER PRIMARY KEY,
        last_opened_at INTEGER,
        last_opened_date TEXT,
        streak INTEGER NOT NULL DEFAULT 0,
        free_hints INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (learner_id) REFERENCES learners(id)
      );
      CREATE TABLE IF NOT EXISTS trophies (
        learner_id INTEGER NOT NULL,
        trophy_id TEXT NOT NULL,
        unlocked_at INTEGER NOT NULL,
        PRIMARY KEY (learner_id, trophy_id),
        FOREIGN KEY (learner_id) REFERENCES learners(id)
      );
    `);
  const chestColumns = await columnNames(db, 'daily_chest');
  if (!chestColumns.includes('free_hints')) {
    await db.execAsync(`ALTER TABLE daily_chest ADD COLUMN free_hints INTEGER NOT NULL DEFAULT 0;`);
  }
}

async function migrateToV13(db: SqliteDatabase): Promise<void> {
  const settingsColumns = await columnNames(db, 'settings');
  if (!settingsColumns.includes('show_glove')) {
    await db.execAsync(`ALTER TABLE settings ADD COLUMN show_glove INTEGER NOT NULL DEFAULT 1;`);
  }
}

export interface InitSchemaOptions {
  /** Set to false only in tests; production upgrades always back up first. */
  backup?: boolean;
}

/**
 * Creates or upgrades the local schema. Every upgrade path takes a backup
 * before the first destructive statement and records the backup location in
 * `settings.last_backup_path`.
 */
export async function initSchema(
  db: SqliteDatabase,
  options: InitSchemaOptions = {}
): Promise<void> {
  const shouldBackup = options.backup !== false;
  await db.execAsync(`PRAGMA foreign_keys = ON;`);
  try {
    await db.execAsync(`PRAGMA journal_mode = WAL;`);
  } catch {
    // In-memory and browser databases may not support WAL.
  }

  const startingVersion = await getUserVersion(db);
  if (startingVersion > SCHEMA_VERSION) {
    throw new Error(
      `Database schema ${startingVersion} is newer than this app supports (${SCHEMA_VERSION}).`
    );
  }

  if (startingVersion === 0) {
    await db.withTransactionAsync(async () => {
      await createTargetSchema(db);
      await ensureUniqueScoreboardLearner(db);
      await seedReferenceData(db);
      await seedDefaults(db);
      await migrateToV10(db);
      await migrateToV11(db);
      await migrateToV12(db);
      await migrateToV13(db);
      await setSchemaVersion(db);
    });
  } else if (startingVersion < SCHEMA_VERSION) {
    const backupPath = shouldBackup ? await backupBeforeMigration(db, startingVersion) : null;
    await db.execAsync(`PRAGMA foreign_keys = OFF;`);
    try {
      await db.withTransactionAsync(async () => {
        await createTargetSchema(db);
        await seedReferenceData(db);
        await migrateToV6(db);
        await migrateToV9(db);
        await seedDefaults(db);
        await migrateToV10(db);
        await migrateToV11(db);
        await migrateToV12(db);
        await migrateToV13(db);
        await setSchemaVersion(db);
        if (backupPath) {
          await db.runAsync(`UPDATE settings SET last_backup_path = ? WHERE id = 1;`, [backupPath]);
        }
      });
    } finally {
      await db.execAsync(`PRAGMA foreign_keys = ON;`);
    }

    const violations = await db.getAllAsync<Record<string, unknown>>(`PRAGMA foreign_key_check;`);
    if (violations.length > 0) {
      throw new Error(`Database migration left ${violations.length} foreign-key violation(s).`);
    }
  } else {
    await createTargetSchema(db);
    await ensureUniqueScoreboardLearner(db);
    await seedReferenceData(db);
    await seedDefaults(db);
  }

  // A process restart terminates any gameplay session left by the old process.
  await db.runAsync(`DELETE FROM active_game_session WHERE id = 1;`);
}
