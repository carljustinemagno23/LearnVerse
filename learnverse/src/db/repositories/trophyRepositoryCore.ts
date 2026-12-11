import type { SqliteDatabase } from '../databaseTypes';

const CHEST_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export type TrophyId =
  | 'welcome'
  | 'words_100'
  | 'words_500'
  | 'words_2000'
  | 'hard_perfect_5'
  | 'hard_perfect_25'
  | 'hard_perfect_100'
  | 'streak_3'
  | 'streak_7'
  | 'streak_30'
  | 'hint_free_10'
  | 'boss_slayer'
  | 'night_owl';

/** What a trophy counts. Everything is lifetime, never per session. */
export type TrophyMetric =
  | 'welcome'
  | 'words'
  | 'hard_perfect'
  | 'streak'
  | 'hint_free'
  | 'boss'
  | 'night_owl';

export interface TrophyDefinition {
  id: TrophyId;
  name: string;
  description: string;
  avatar: string;
  metric: TrophyMetric;
  target: number;
  /** Rare trophies stay a mystery until they are earned. */
  hidden?: boolean;
}

export interface Trophy {
  id: TrophyId;
  name: string;
  description: string;
  avatar: string;
  unlockedAt: number | null;
  /** Lifetime count so far, capped at `target` for the progress bar. */
  progress: number;
  target: number;
  hidden: boolean;
}

export interface DailyChestStatus {
  readyAt: number;
  streak: number;
  freeHints: number;
}

export interface ChestReward {
  claimed: boolean;
  stars: number;
  freeHints: number;
  streak: number;
  newlyUnlocked: TrophyId[];
  nextReadyAt: number;
}

export interface HintPayment {
  paid: boolean;
  free: boolean;
  balance: number;
}

function localDate(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function daysBetween(first: string, second: string): number {
  return Math.round((Date.parse(`${second}T00:00:00`) - Date.parse(`${first}T00:00:00`)) / 86_400_000);
}

async function unlockInTransaction(transaction: SqliteDatabase, id: TrophyId, now: number): Promise<boolean> {
  const result = await transaction.runAsync(
    `INSERT OR IGNORE INTO trophies (learner_id, trophy_id, unlocked_at) VALUES (1, ?, ?);`,
    [id, now]
  );
  return result.changes > 0;
}

export async function getDailyChestStatus(database: SqliteDatabase): Promise<DailyChestStatus> {
  await database.runAsync(`INSERT OR IGNORE INTO daily_chest (learner_id) VALUES (1);`);
  const row = await database.getFirstAsync<{ last_opened_at: number | null; streak: number; free_hints: number }>(
    `SELECT last_opened_at, streak, free_hints FROM daily_chest WHERE learner_id = 1;`
  );
  const lastOpenedAt = row?.last_opened_at ?? null;
  return {
    readyAt: lastOpenedAt === null ? 0 : lastOpenedAt + CHEST_COOLDOWN_MS,
    streak: row?.streak ?? 0,
    freeHints: row?.free_hints ?? 0,
  };
}

export async function claimDailyChest(database: SqliteDatabase, now = Date.now()): Promise<ChestReward> {
  let reward: ChestReward = {
    claimed: false,
    stars: 0,
    freeHints: 0,
    streak: 0,
    newlyUnlocked: [],
    nextReadyAt: now,
  };

  await database.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.runAsync(`INSERT OR IGNORE INTO daily_chest (learner_id) VALUES (1);`);
    const row = await transaction.getFirstAsync<{
      last_opened_at: number | null;
      last_opened_date: string | null;
      streak: number;
      free_hints: number;
    }>(`SELECT last_opened_at, last_opened_date, streak, free_hints FROM daily_chest WHERE learner_id = 1;`);
    const lastOpenedAt = row?.last_opened_at ?? null;
    const nextReadyAt = lastOpenedAt === null ? now : lastOpenedAt + CHEST_COOLDOWN_MS;
    if (now < nextReadyAt) {
      reward = { ...reward, streak: row?.streak ?? 0, nextReadyAt };
      return;
    }

    const today = localDate(now);
    const previousDate = row?.last_opened_date ?? null;
    const daysSincePrevious = previousDate ? daysBetween(previousDate, today) : 0;
    const streak = daysSincePrevious === 1 ? (row?.streak ?? 0) + 1 : 1;
    const bigChest = streak % 7 === 0;
    const stars = bigChest ? 25 : streak % 2 === 1 ? 10 : 0;
    const freeHints = bigChest ? 3 : stars === 0 ? 1 : 0;

    await transaction.runAsync(
      `UPDATE daily_chest
       SET last_opened_at = ?, last_opened_date = ?, streak = ?, free_hints = free_hints + ?
       WHERE learner_id = 1;`,
      [now, today, streak, freeHints]
    );
    if (stars > 0) {
      await transaction.runAsync(
        `INSERT INTO points_ledger (learner_id, amount, reason, created_at) VALUES (1, ?, 'daily_chest', ?);`,
        [stars, now]
      );
    }

    const newlyUnlocked: TrophyId[] = [];
    await transaction.runAsync(`INSERT OR IGNORE INTO trophy_stats (learner_id) VALUES (1);`);
    if (streak > 0) {
      await transaction.runAsync(
        `UPDATE trophy_stats SET best_streak = MAX(best_streak, ?) WHERE learner_id = 1;`,
        [streak]
      );
    }
    newlyUnlocked.push(...await evaluateTrophiesInTransaction(transaction, now));
    reward = {
      claimed: true,
      stars,
      freeHints,
      streak,
      newlyUnlocked,
      nextReadyAt: now + CHEST_COOLDOWN_MS,
    };
  });
  return reward;
}

export async function payForHint(database: SqliteDatabase, cost: number): Promise<HintPayment> {
  if (!Number.isInteger(cost) || cost <= 0) throw new Error('Hint cost must be a positive integer.');
  let payment: HintPayment = { paid: false, free: false, balance: 0 };
  await database.withExclusiveTransactionAsync(async (transaction) => {
    const chest = await transaction.getFirstAsync<{ free_hints: number }>(
      `SELECT free_hints FROM daily_chest WHERE learner_id = 1;`
    );
    if ((chest?.free_hints ?? 0) > 0) {
      await transaction.runAsync(
        `UPDATE daily_chest SET free_hints = free_hints - 1 WHERE learner_id = 1 AND free_hints > 0;`
      );
      const current = await transaction.getFirstAsync<{ total: number }>(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM points_ledger WHERE learner_id = 1;`
      );
      payment = { paid: true, free: true, balance: Math.max(0, current?.total ?? 0) };
      return;
    }

    const current = await transaction.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM points_ledger WHERE learner_id = 1;`
    );
    const balance = Math.max(0, current?.total ?? 0);
    if (balance < cost) {
      payment = { paid: false, free: false, balance };
      return;
    }
    await transaction.runAsync(
      `INSERT INTO points_ledger (learner_id, amount, reason, created_at) VALUES (1, ?, 'hint_use', ?);`,
      [-cost, Date.now()]
    );
    payment = { paid: true, free: false, balance: balance - cost };
  });
  return payment;
}

/**
 * Lifetime trophy ladder. Each metric climbs through three tiers, so a learner
 * keeps earning while they play instead of earning one trophy and stopping.
 * Three rare trophies stay hidden until they happen.
 */
export const TROPHY_CATALOG: readonly TrophyDefinition[] = [
  { id: 'welcome', name: 'Welcome Aboard', description: 'Join LearnVerse with Lexi.', avatar: '🦊', metric: 'welcome', target: 1 },

  { id: 'words_100', name: 'Word Catcher', description: 'Answer 100 questions correctly.', avatar: '🐰', metric: 'words', target: 100 },
  { id: 'words_500', name: 'Word Collector', description: 'Answer 500 questions correctly.', avatar: '🐻', metric: 'words', target: 500 },
  { id: 'words_2000', name: 'Word Master', description: 'Answer 2,000 questions correctly.', avatar: '🦁', metric: 'words', target: 2000 },

  { id: 'hard_perfect_5', name: 'Hard Worker', description: 'Finish 5 Hard rounds without a mistake.', avatar: '🐼', metric: 'hard_perfect', target: 5 },
  { id: 'hard_perfect_25', name: 'Hard Hero', description: 'Finish 25 Hard rounds without a mistake.', avatar: '🐨', metric: 'hard_perfect', target: 25 },
  { id: 'hard_perfect_100', name: 'Hard Legend', description: 'Finish 100 Hard rounds without a mistake.', avatar: '🐲', metric: 'hard_perfect', target: 100 },

  { id: 'streak_3', name: 'Three in a Row', description: 'Open the Daily Chest 3 days in a row.', avatar: '🐣', metric: 'streak', target: 3 },
  { id: 'streak_7', name: 'Week of Stars', description: 'Open the Daily Chest 7 days in a row.', avatar: '🦉', metric: 'streak', target: 7 },
  { id: 'streak_30', name: 'Month of Stars', description: 'Open the Daily Chest 30 days in a row.', avatar: '🦄', metric: 'streak', target: 30 },

  { id: 'hint_free_10', name: 'All on My Own', description: 'Pass 10 levels without using a hint.', avatar: '🐢', metric: 'hint_free', target: 10, hidden: true },
  { id: 'boss_slayer', name: 'Boss Slayer', description: 'Win a Boss Battle round.', avatar: '🦖', metric: 'boss', target: 1, hidden: true },
  { id: 'night_owl', name: 'Night Owl', description: 'Practise late in the evening.', avatar: '🦇', metric: 'night_owl', target: 1, hidden: true },
];

interface TrophyCounters {
  words: number;
  hardPerfects: number;
  bestStreak: number;
  hintFreeLevels: number;
  bossWins: number;
  nightOwl: number;
}

async function readCounters(transaction: SqliteDatabase): Promise<TrophyCounters> {
  const words = await transaction.getFirstAsync<{ total: number }>(
    `SELECT COUNT(*) AS total FROM attempts WHERE learner_id = 1 AND is_correct = 1;`
  );
  const stats = await transaction.getFirstAsync<{
    hard_perfects: number;
    best_streak: number;
    hint_free_levels: number;
  }>(`SELECT hard_perfects, best_streak, hint_free_levels FROM trophy_stats WHERE learner_id = 1;`);
  const boss = await transaction.getFirstAsync<{ found: number }>(
    `SELECT 1 AS found FROM attempts
     WHERE learner_id = 1 AND game_id = 'boss_battle' AND is_correct = 1 LIMIT 1;`
  );
  const night = await transaction.getFirstAsync<{ found: number }>(
    `SELECT 1 AS found FROM attempts
     WHERE learner_id = 1
       AND CAST(strftime('%H', created_at / 1000, 'unixepoch', 'localtime') AS INTEGER) IN (21, 22, 23, 0, 1, 2, 3, 4)
     LIMIT 1;`
  );
  return {
    words: words?.total ?? 0,
    hardPerfects: stats?.hard_perfects ?? 0,
    bestStreak: stats?.best_streak ?? 0,
    hintFreeLevels: stats?.hint_free_levels ?? 0,
    bossWins: boss?.found === 1 ? 1 : 0,
    nightOwl: night?.found === 1 ? 1 : 0,
  };
}

function progressFor(metric: TrophyMetric, counters: TrophyCounters): number {
  switch (metric) {
    case 'welcome': return 1;
    case 'words': return counters.words;
    case 'hard_perfect': return counters.hardPerfects;
    case 'streak': return counters.bestStreak;
    case 'hint_free': return counters.hintFreeLevels;
    case 'boss': return counters.bossWins;
    case 'night_owl': return counters.nightOwl;
  }
}

async function evaluateTrophiesInTransaction(transaction: SqliteDatabase, now: number): Promise<TrophyId[]> {
  const counters = await readCounters(transaction);
  const newlyUnlocked: TrophyId[] = [];
  for (const trophy of TROPHY_CATALOG) {
    if (progressFor(trophy.metric, counters) < trophy.target) continue;
    if (await unlockInTransaction(transaction, trophy.id, now)) newlyUnlocked.push(trophy.id);
  }
  return newlyUnlocked;
}

/** Re-checks every trophy. Safe to call after any answer or chest opening. */
export async function evaluateTrophies(database: SqliteDatabase): Promise<TrophyId[]> {
  let newlyUnlocked: TrophyId[] = [];
  await database.withExclusiveTransactionAsync(async (transaction) => {
    newlyUnlocked = await evaluateTrophiesInTransaction(transaction, Date.now());
  });
  return newlyUnlocked;
}

/**
 * Records the lifetime counters that cannot be read back from `attempts`:
 * a flawless Hard round and a level passed with no hints.
 */
export async function recordLevelOutcome(
  database: SqliteDatabase,
  outcome: { hardPerfect: boolean; noHintsUsed: boolean }
): Promise<TrophyId[]> {
  let newlyUnlocked: TrophyId[] = [];
  await database.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.runAsync(`INSERT OR IGNORE INTO trophy_stats (learner_id) VALUES (1);`);
    if (outcome.hardPerfect) {
      await transaction.runAsync(
        `UPDATE trophy_stats SET hard_perfects = hard_perfects + 1 WHERE learner_id = 1;`
      );
    }
    if (outcome.noHintsUsed) {
      await transaction.runAsync(
        `UPDATE trophy_stats SET hint_free_levels = hint_free_levels + 1 WHERE learner_id = 1;`
      );
    }
    newlyUnlocked = await evaluateTrophiesInTransaction(transaction, Date.now());
  });
  return newlyUnlocked;
}

export async function listTrophies(database: SqliteDatabase): Promise<Trophy[]> {
  const rows = await database.getAllAsync<{ trophy_id: TrophyId; unlocked_at: number }>(
    `SELECT trophy_id, unlocked_at FROM trophies WHERE learner_id = 1;`
  );
  const counters = await readCounters(database);
  const unlocked = new Map(rows.map((row) => [row.trophy_id, row.unlocked_at]));
  return TROPHY_CATALOG.map((trophy) => {
    const progress = progressFor(trophy.metric, counters);
    return {
      id: trophy.id,
      name: trophy.name,
      description: trophy.description,
      avatar: trophy.avatar,
      unlockedAt: unlocked.get(trophy.id) ?? null,
      progress: Math.min(progress, trophy.target),
      target: trophy.target,
      hidden: trophy.hidden === true,
    };
  });
}

export async function unlockTrophies(database: SqliteDatabase, ids: readonly TrophyId[]): Promise<TrophyId[]> {
  const newlyUnlocked: TrophyId[] = [];
  await database.withExclusiveTransactionAsync(async (transaction) => {
    for (const id of ids) {
      const result = await transaction.runAsync(
        `INSERT OR IGNORE INTO trophies (learner_id, trophy_id, unlocked_at) VALUES (1, ?, ?);`,
        [id, Date.now()]
      );
      if (result.changes > 0) newlyUnlocked.push(id);
    }
  });
  return newlyUnlocked;
}

export async function hasUnlockedTrophy(database: SqliteDatabase, id: TrophyId): Promise<boolean> {
  const row = await database.getFirstAsync<{ found: number }>(
    `SELECT 1 AS found FROM trophies WHERE learner_id = 1 AND trophy_id = ?;`,
    [id]
  );
  return row?.found === 1;
}
