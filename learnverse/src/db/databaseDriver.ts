import * as SQLite from 'expo-sqlite';
import type { SqliteDatabase } from './databaseTypes';

/**
 * One-line version of a statement for error messages. On a phone there is no
 * console, so a failed query has to say which query failed.
 */
function describe(source: string): string {
  const oneLine = source.replace(/\s+/g, ' ').trim();
  return oneLine.length > 140 ? `${oneLine.slice(0, 137)}...` : oneLine;
}

async function withSqlContext<T>(source: string, task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const wrapped = new Error(`${message} [SQL: ${describe(source)}]`);
    if (error instanceof Error) wrapped.stack = error.stack;
    throw wrapped;
  }
}

function wrapDatabase(database: SQLite.SQLiteDatabase): SqliteDatabase {
  return {
    execAsync: (source) => withSqlContext(source, () => database.execAsync(source)),
    runAsync: (source, params = []) => withSqlContext(source, () => database.runAsync(source, params)),
    getFirstAsync: (source, params = []) =>
      withSqlContext(source, () => database.getFirstAsync(source, params)),
    getAllAsync: (source, params = []) =>
      withSqlContext(source, () => database.getAllAsync(source, params)),
    withTransactionAsync: (task) => database.withTransactionAsync(task),
    // Errors thrown by the task itself (for example a blocked purchase) must
    // keep their own type, so transactions are not wrapped.
    withExclusiveTransactionAsync: (task) =>
      database.withExclusiveTransactionAsync((transaction) => task(wrapDatabase(transaction))),
    backupAsync: async (name) => {
      const path = `${SQLite.defaultDatabaseDirectory}${name}`;
      // VACUUM INTO produces a consistent snapshot and fails rather than
      // overwriting an existing file, which is what a one-time backup wants.
      await database.execAsync(`VACUUM INTO '${path.replace(/'/g, "''")}';`);
      return path;
    },
  };
}

export async function openDatabaseAsync(name: string): Promise<SqliteDatabase> {
  return wrapDatabase(await SQLite.openDatabaseAsync(name));
}
