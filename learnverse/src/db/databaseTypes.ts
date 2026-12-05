export type SqliteBindValue = string | number | null | Uint8Array;

export interface SqliteRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SqliteDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: SqliteBindValue[]): Promise<SqliteRunResult>;
  getFirstAsync<T>(source: string, params?: SqliteBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params?: SqliteBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
  withExclusiveTransactionAsync(task: (transaction: SqliteDatabase) => Promise<void>): Promise<void>;
  /**
   * Writes a one-time, consistent copy of the database before a destructive
   * migration. Native builds use `VACUUM INTO`; the web driver serializes the
   * sql.js database into IndexedDB. Returns the backup location/key.
   */
  backupAsync(name: string): Promise<string>;
}
