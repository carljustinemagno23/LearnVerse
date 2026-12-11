import { getDatabase } from '../sqlite';
import { HINT_META, HintId, TIER_PRICE } from '../../hints/hintConfig';
import { PurchaseBlockedByActiveGameError } from './errors';

export interface ShopItem {
  id: string;
  hint_id: HintId;
  label: string;
  tier: 'weak' | 'medium' | 'strong';
  price: number;
  sort_order: number;
}

/** Active hint products, in display order. */
export async function getShopItems(): Promise<ShopItem[]> {
  const db = await getDatabase();
  return db.getAllAsync<ShopItem>(
    `SELECT id, hint_id, label, tier, price, sort_order
     FROM shop_items WHERE active = 1 ORDER BY sort_order;`
  );
}

export async function getOwnedHints(): Promise<Partial<Record<HintId, number>>> {
  // SELECT hint_id, "count" AS count FROM hint_inventory WHERE learner_id = 1
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ hint_id: HintId; count: number }>(
    `SELECT hint_id, "count" AS count FROM hint_inventory WHERE learner_id = 1;`
  );
  const result: Partial<Record<HintId, number>> = {};
  for (const row of rows) {
    result[row.hint_id] = row.count;
  }
  return result;
}

/**
 * Buys one hint. The price comes from `shop_items` so the shop screen and the
 * purchase always agree. Shopping is blocked while a game session is active.
 */
export async function buyHint(hintId: HintId): Promise<boolean> {
  const meta = HINT_META[hintId];
  if (!meta) throw new Error(`Unknown hint ID: ${hintId}`);

  const db = await getDatabase();
  let purchased = false;
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const activeSession = await transaction.getFirstAsync<{ game_id: string }>(
      `SELECT game_id FROM active_game_session WHERE id = 1;`
    );
    if (activeSession) throw new PurchaseBlockedByActiveGameError();

    const item = await transaction.getFirstAsync<{ id: string; price: number }>(
      `SELECT id, price FROM shop_items WHERE hint_id = ? AND active = 1 LIMIT 1;`,
      [hintId]
    );
    const cost = item?.price ?? TIER_PRICE[meta.tier];

    const balanceRow = await transaction.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM points_ledger WHERE learner_id = 1;`
    );
    if ((balanceRow?.total ?? 0) < cost) return;

    await transaction.runAsync(
      `INSERT INTO points_ledger (learner_id, amount, reason, created_at)
       VALUES (1, ?, 'hint_purchase', ?);`,
      [-cost, Date.now()]
    );
    await transaction.runAsync(
      `INSERT INTO hint_inventory (learner_id, hint_id, "count") VALUES (1, ?, 1)
       ON CONFLICT(learner_id, hint_id) DO UPDATE SET "count" = "count" + 1;`,
      [hintId]
    );
    await transaction.runAsync(
      `INSERT INTO purchases (learner_id, product_id, amount, created_at) VALUES (1, ?, ?, ?);`,
      [item?.id ?? hintId, cost, Date.now()]
    );
    purchased = true;
  });
  return purchased;
}

export type HintUseResult = 'free' | 'owned' | 'none';

/**
 * Spends one hint in a game. A free hint from the daily chest is always spent
 * first so that reward never goes to waste; after that the learner's own stock
 * for that hint is used. Stars are never taken inside a game, only in the shop.
 */
export async function useHint(hintId: HintId): Promise<HintUseResult> {
  const db = await getDatabase();
  let result: HintUseResult = 'none';
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const chest = await transaction.getFirstAsync<{ free_hints: number }>(
      `SELECT free_hints FROM daily_chest WHERE learner_id = 1;`
    );
    if ((chest?.free_hints ?? 0) > 0) {
      await transaction.runAsync(
        `UPDATE daily_chest SET free_hints = free_hints - 1 WHERE learner_id = 1 AND free_hints > 0;`
      );
      result = 'free';
      return;
    }

    const spent = await transaction.runAsync(
      `UPDATE hint_inventory SET "count" = "count" - 1
       WHERE learner_id = 1 AND hint_id = ? AND "count" > 0;`,
      [hintId]
    );
    if (spent.changes > 0) result = 'owned';
  });
  return result;
}
