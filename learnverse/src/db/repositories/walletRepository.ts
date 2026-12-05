import { getDatabase } from '../sqlite';
import type { SqliteDatabase } from '../databaseTypes';

export interface WalletSummary {
  points: number;
  totalEarned: number;
}

/**
 * The append-only `points_ledger` is the wallet's source of truth. Deriving the
 * balance from it keeps the displayed points and the audit trail from drifting.
 */
export async function getWalletSummary(transaction?: SqliteDatabase): Promise<WalletSummary> {
  const db = transaction ?? await getDatabase();
  const row = await db.getFirstAsync<{ points: number; total_earned: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS points,
            COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0) AS total_earned
     FROM points_ledger WHERE learner_id = 1;`
  );
  return {
    points: Math.max(0, row?.points ?? 0),
    totalEarned: row?.total_earned ?? 0,
  };
}

export async function getWalletPoints(transaction?: SqliteDatabase): Promise<number> {
  // SELECT COALESCE(SUM(amount), 0) FROM points_ledger WHERE learner_id = 1
  return (await getWalletSummary(transaction)).points;
}

/**
 * Appends a ledger entry. Negative deltas are clamped so the balance can never
 * drop below zero, matching the old wallet behaviour.
 */
export async function addWalletPoints(delta: number, reason?: string, transaction?: SqliteDatabase): Promise<number> {
  if (!Number.isInteger(delta) || delta === 0) return getWalletPoints(transaction);

  const db = transaction ?? await getDatabase();
  const append = async (target: SqliteDatabase) => {
    const current = await target.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM points_ledger WHERE learner_id = 1;`
    );
    const balance = current?.total ?? 0;
    const appliedDelta = delta < 0 ? Math.max(-balance, delta) : delta;
    if (appliedDelta === 0) return;
    await target.runAsync(
      `INSERT INTO points_ledger (learner_id, amount, reason, created_at) VALUES (1, ?, ?, ?);`,
      [appliedDelta, reason ?? (appliedDelta > 0 ? 'game_reward' : 'adjustment'), Date.now()]
    );
  };
  if (transaction) await append(transaction);
  else await db.withTransactionAsync(() => append(db));
  return getWalletPoints(db);
}
