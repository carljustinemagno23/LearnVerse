import { openDatabaseAsync } from './databaseDriver';
import type { SqliteDatabase } from './databaseTypes';
import { initSchema } from './migrations';

let dbInstance: SqliteDatabase | null = null;
let dbPromise: Promise<SqliteDatabase> | null = null;

/**
 * Opens the single local database and applies the schema/migrations once.
 * All table access lives in `src/db/repositories`; this module only owns the
 * connection lifecycle.
 */
export async function getDatabase(): Promise<SqliteDatabase> {
  if (dbInstance) return dbInstance;

  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await openDatabaseAsync('learnverse.db');
      await initSchema(db);
      dbInstance = db;
      return db;
    })();
  }

  try {
    return await dbPromise;
  } catch (error) {
    dbPromise = null;
    throw error;
  }
}

export type { SqliteDatabase } from './databaseTypes';
