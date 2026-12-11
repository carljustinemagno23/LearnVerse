import { getDatabase } from '../sqlite';
import type { SqliteDatabase } from '../databaseTypes';
import {
  claimDailyChest as claimDailyChestCore,
  evaluateTrophies as evaluateTrophiesCore,
  getDailyChestStatus as getDailyChestStatusCore,
  hasUnlockedTrophy as hasUnlockedTrophyCore,
  listTrophies as listTrophiesCore,
  payForHint as payForHintCore,
  recordLevelOutcome as recordLevelOutcomeCore,
  TROPHY_CATALOG,
  unlockTrophies as unlockTrophiesCore,
} from './trophyRepositoryCore';

export type {
  ChestReward,
  DailyChestStatus,
  HintPayment,
  Trophy,
  TrophyDefinition,
  TrophyId,
  TrophyMetric,
} from './trophyRepositoryCore';
export { TROPHY_CATALOG };

async function database(): Promise<SqliteDatabase> {
  return getDatabase();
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

export async function evaluateTrophies() {
  return evaluateTrophiesCore(await database());
}

export async function recordLevelOutcome(outcome: Parameters<typeof recordLevelOutcomeCore>[1]) {
  return recordLevelOutcomeCore(await database(), outcome);
}

export async function hasUnlockedTrophy(id: Parameters<typeof hasUnlockedTrophyCore>[1]) {
  return hasUnlockedTrophyCore(await database(), id);
}
