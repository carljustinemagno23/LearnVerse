import type { SqliteDatabase } from '../databaseTypes';

const CHEST_COOLDOWN_MS = 24 * 60 * 60 * 1000;

async function resolveDatabase(database?: SqliteDatabase): Promise<SqliteDatabase> {
  if (database) return database;
  const { getDatabase } = await import('../sqlite');
  return getDatabase();
}

export type TrophyId =
  | 'first_win'
  | 'perfect_round'
  | 'no_hint_hero'
  | 'five_day_streak'
  | 'hundred_stars'
  | 'beginner_cleared'
  | 'intermediate_cleared'
  | 'advanced_cleared';

export interface Trophy {
  id: TrophyId;
  name: string;
  description: string;
  unlockedAt: number | null;
  avatar: string;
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

async function checkHundredStars(transaction: SqliteDatabase, now: number): Promise<boolean> {
  const row = await transaction.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM points_ledger WHERE learner_id = 1 AND amount > 0;`
  );
  if ((row?.total ?? 0) < 100) return false;
  return unlockInTransaction(transaction, 'hundred_stars', now);
}

export async function checkHundredStarTrophy(database?: SqliteDatabase): Promise<boolean> {
  const db = await resolveDatabase(database);
  let unlocked = false;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    unlocked = await checkHundredStars(transaction, Date.now());
  });
  return unlocked;
}

export async function getDailyChestStatus(database?: SqliteDatabase): Promise<DailyChestStatus> {
  const db = await resolveDatabase(database);
  await db.runAsync(`INSERT OR IGNORE INTO daily_chest (learner_id) VALUES (1);`);
  const row = await db.getFirstAsync<{ last_opened_at: number | null; streak: number; free_hints: number }>(
    `SELECT last_opened_at, streak, free_hints FROM daily_chest WHERE learner_id = 1;`
  );
  const lastOpenedAt = row?.last_opened_at ?? null;
  return {
    readyAt: lastOpenedAt === null ? 0 : lastOpenedAt + CHEST_COOLDOWN_MS,
    streak: row?.streak ?? 0,
    freeHints: row?.free_hints ?? 0,
  };
}

export async function claimDailyChest(now = Date.now(), database?: SqliteDatabase): Promise<ChestReward> {
  const db = await resolveDatabase(database);
  let reward: ChestReward = {
    claimed: false,
    stars: 0,
    freeHints: 0,
    streak: 0,
    newlyUnlocked: [],
    nextReadyAt: now,
  };

  await db.withExclusiveTransactionAsync(async (transaction) => {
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
    if (streak >= 5 && await unlockInTransaction(transaction, 'five_day_streak', now)) {
      newlyUnlocked.push('five_day_streak');
    }
    if (await checkHundredStars(transaction, now)) newlyUnlocked.push('hundred_stars');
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

export async function payForHint(cost: number, database?: SqliteDatabase): Promise<HintPayment> {
  if (!Number.isInteger(cost) || cost <= 0) throw new Error('Hint cost must be a positive integer.');
  const db = await resolveDatabase(database);
  let payment: HintPayment = { paid: false, free: false, balance: 0 };
  await db.withExclusiveTransactionAsync(async (transaction) => {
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

export const TROPHY_CATALOG: readonly Omit<Trophy, 'unlockedAt'>[] = [
  { id: 'first_win', name: 'First Win', description: 'Pass your first level.', avatar: '🐰' },
  { id: 'perfect_round', name: 'Perfect Round', description: 'Finish a level with all 12 segments.', avatar: '🐻' },
  { id: 'no_hint_hero', name: 'No-Hint Hero', description: 'Pass a level without using a hint.', avatar: '🐼' },
  { id: 'five_day_streak', name: '5-Day Streak', description: 'Open your Daily Chest five days in a row.', avatar: '🦁' },
  { id: 'hundred_stars', name: '100 Stars', description: 'Earn 100 stars.', avatar: '🦄' },
  { id: 'beginner_cleared', name: 'Beginner Cleared', description: 'Complete all Beginner levels in a game.', avatar: '🐉' },
  { id: 'intermediate_cleared', name: 'Intermediate Cleared', description: 'Complete all Intermediate levels in a game.', avatar: '🦉' },
  { id: 'advanced_cleared', name: 'Advanced Cleared', description: 'Complete all Advanced levels in a game.', avatar: '🐲' },
];

export async function listTrophies(database?: SqliteDatabase): Promise<Trophy[]> {
  const db = await resolveDatabase(database);
  const rows = await db.getAllAsync<{ trophy_id: TrophyId; unlocked_at: number }>(
    `SELECT trophy_id, unlocked_at FROM trophies WHERE learner_id = 1;`
  );
  const unlocked = new Map(rows.map((row) => [row.trophy_id, row.unlocked_at]));
  return TROPHY_CATALOG.map((trophy) => ({
    ...trophy,
    unlockedAt: unlocked.get(trophy.id) ?? null,
  }));
}

export async function unlockTrophies(ids: readonly TrophyId[], database?: SqliteDatabase): Promise<TrophyId[]> {
  const db = await resolveDatabase(database);
  const newlyUnlocked: TrophyId[] = [];
  await db.withExclusiveTransactionAsync(async (transaction) => {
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

export async function hasUnlockedTrophy(id: TrophyId, database?: SqliteDatabase): Promise<boolean> {
  const db = await resolveDatabase(database);
  const row = await db.getFirstAsync<{ found: number }>(
    `SELECT 1 AS found FROM trophies WHERE learner_id = 1 AND trophy_id = ?;`,
    [id]
  );
  return row?.found === 1;
}
