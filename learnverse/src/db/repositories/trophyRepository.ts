import { getDatabase } from '../sqlite';
import type { SqliteDatabase } from '../databaseTypes';
import {
  checkHundredStarTrophy as checkHundredStarTrophyCore,
  claimDailyChest as claimDailyChestCore,
  getDailyChestStatus as getDailyChestStatusCore,
  hasUnlockedTrophy as hasUnlockedTrophyCore,
  listTrophies as listTrophiesCore,
  payForHint as payForHintCore,
  TROPHY_CATALOG,
  unlockTrophies as unlockTrophiesCore,
} from './trophyRepositoryCore';

export type {
  ChestReward,
  DailyChestStatus,
  HintPayment,
  Trophy,
  TrophyId,
} from './trophyRepositoryCore';
export { TROPHY_CATALOG };

async function database(): Promise<SqliteDatabase> {
  return getDatabase();
}

export async function checkHundredStarTrophy(): Promise<boolean> {
  return checkHundredStarTrophyCore(await database());
}

export async function getDailyChestStatus() {
  return getDailyChestStatusCore(await database());
}

export async function claimDailyChest(now = Date.now()) {
  return claimDailyChestCore(await database(), now);
}

export async function payForHint(cost: number) {
  return payForHintCore(await database(), cost);
}

export async function listTrophies() {
  return listTrophiesCore(await database());
}

export async function unlockTrophies(ids: Parameters<typeof unlockTrophiesCore>[1]) {
  return unlockTrophiesCore(await database(), ids);
}

export async function hasUnlockedTrophy(id: Parameters<typeof hasUnlockedTrophyCore>[1]) {
  return hasUnlockedTrophyCore(await database(), id);
}
