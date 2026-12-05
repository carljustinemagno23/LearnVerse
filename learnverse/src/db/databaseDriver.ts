import * as SQLite from 'expo-sqlite';
import type { SqliteDatabase } from './databaseTypes';

function wrapDatabase(database: SQLite.SQLiteDatabase): SqliteDatabase {
  return {
    execAsync: (source) => database.execAsync(source),
    runAsync: (source, params = []) => database.runAsync(source, params),
    getFirstAsync: (source, params = []) => database.getFirstAsync(source, params),
    getAllAsync: (source, params = []) => database.getAllAsync(source, params),
    withTransactionAsync: (task) => database.withTransactionAsync(task),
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
