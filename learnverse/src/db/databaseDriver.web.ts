import initSqlJs from 'sql.js';
import type { Database as SqlJsDatabase } from 'sql.js';
import type { SqliteBindValue, SqliteDatabase, SqliteRunResult } from './databaseTypes';

const wasmAsset = require('sql.js/dist/sql-wasm.wasm') as string;
const wasmAssetPath = wasmAsset.replace(/^[./]+/, '');
const storageDatabaseName = 'learnverse-sqlite';
const storageStoreName = 'databases';

let sqlRuntime: ReturnType<typeof initSqlJs> | undefined;
let indexedDatabase: Promise<IDBDatabase> | undefined;

/**
 * URLs the wasm file may live at: the emitted asset path first, then the same
 * path resolved against the page so a deploy under a sub-path still works.
 */
function wasmUrls(): string[] {
  const urls = [wasmAsset];
  const base = typeof document === 'undefined' ? undefined : document.baseURI;
  if (base) {
    try {
      urls.push(new URL(wasmAssetPath, base).href);
    } catch {
      // Keep the emitted path when the base cannot be parsed.
    }
  }
  return Array.from(new Set(urls));
}

/**
 * Fetches the wasm bytes ourselves and hands them to sql.js. Passing
 * `wasmBinary` skips the loader's own fetch, which fails silently on hosts
 * that serve .wasm with the wrong content type or from a different path.
 */
const WASM_MAGIC = [0x00, 0x61, 0x73, 0x6d];

/** Hosts with a catch-all rewrite answer missing files with index.html, so check the bytes. */
function isWasmBinary(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 4) return false;
  const head = new Uint8Array(bytes, 0, 4);
  return WASM_MAGIC.every((byte, index) => head[index] === byte);
}

async function loadWasmBinary(): Promise<ArrayBuffer> {
  const failures: string[] = [];
  for (const url of wasmUrls()) {
    try {
      const response = await fetch(url, { credentials: 'same-origin' });
      if (!response.ok) {
        failures.push(`${url} (HTTP ${response.status})`);
        continue;
      }
      const bytes = await response.arrayBuffer();
      if (!isWasmBinary(bytes)) {
        failures.push(`${url} (served ${bytes.byteLength} bytes that are not wasm; check the host's rewrites)`);
        continue;
      }
      return bytes;
    } catch (error) {
      failures.push(`${url} (${error instanceof Error ? error.message : String(error)})`);
    }
  }
  throw new Error(`Unable to load the SQLite web engine: ${failures.join(', ')}.`);
}

function getSqlRuntime(): ReturnType<typeof initSqlJs> {
  if (!sqlRuntime) {
    sqlRuntime = loadWasmBinary().then((wasmBinary) => initSqlJs({ wasmBinary }));
    sqlRuntime.catch(() => {
      sqlRuntime = undefined;
    });
  }
  return sqlRuntime;
}

function getIndexedDatabase(): Promise<IDBDatabase> {
  if (!indexedDatabase) {
    indexedDatabase = new Promise((resolve, reject) => {
      const request = indexedDB.open(storageDatabaseName, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(storageStoreName);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Unable to open browser storage.'));
    });
  }
  return indexedDatabase;
}

async function loadDatabaseBytes(name: string): Promise<Uint8Array | undefined> {
  const storage = await getIndexedDatabase();
  return new Promise((resolve, reject) => {
    const request = storage.transaction(storageStoreName, 'readonly')
      .objectStore(storageStoreName)
      .get(name);
    request.onsuccess = () => {
      const value = request.result as Uint8Array | undefined;
      resolve(value ? new Uint8Array(value) : undefined);
    };
    request.onerror = () => reject(request.error ?? new Error('Unable to read browser database.'));
  });
}

async function saveDatabaseBytes(name: string, bytes: Uint8Array): Promise<void> {
  const storage = await getIndexedDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = storage.transaction(storageStoreName, 'readwrite');
    transaction.objectStore(storageStoreName).put(bytes, name);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Unable to save browser database.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser database save was aborted.'));
  });
}

function normalizeSql(source: string): string {
  return source.replace(/PRAGMA\s+journal_mode\s*=\s*WAL\s*;?/gi, '');
}

function rowsFromStatement<T>(database: SqlJsDatabase, source: string, params?: SqliteBindValue[]): T[] {
  const statement = database.prepare(source, params);
  const rows: T[] = [];
  try {
    while (statement.step()) {
      rows.push(statement.getAsObject() as T);
    }
  } finally {
    statement.free();
  }
  return rows;
}

export async function openDatabaseAsync(name: string): Promise<SqliteDatabase> {
  const runtime = await getSqlRuntime();
  const bytes = await loadDatabaseBytes(name);
  const database = new runtime.Database(bytes);
  database.run('PRAGMA foreign_keys = ON;');

  let transactionDepth = 0;
  let persistenceQueue: Promise<void> = Promise.resolve();
  let exclusiveQueue: Promise<void> = Promise.resolve();

  function persist(): Promise<void> {
    const snapshot = database.export();
    const operation = persistenceQueue.then(() => saveDatabaseBytes(name, snapshot));
    persistenceQueue = operation.catch(() => undefined);
    return operation;
  }

  async function run(source: string, params?: SqliteBindValue[]): Promise<SqliteRunResult> {
    database.run(source, params);
    const changes = database.getRowsModified();
    const rowId = database.exec('SELECT last_insert_rowid() AS id')[0]?.values[0]?.[0];
    if (transactionDepth === 0) await persist();
    return { changes, lastInsertRowId: typeof rowId === 'number' ? rowId : 0 };
  }

  async function exec(source: string): Promise<void> {
    database.exec(normalizeSql(source));
    if (transactionDepth === 0) await persist();
  }

  async function getAll<T>(source: string, params?: SqliteBindValue[]): Promise<T[]> {
    return rowsFromStatement<T>(database, source, params);
  }

  async function getFirst<T>(source: string, params?: SqliteBindValue[]): Promise<T | null> {
    return rowsFromStatement<T>(database, source, params)[0] ?? null;
  }

  async function runTransaction(task: () => Promise<void>): Promise<void> {
    const startingDepth = transactionDepth;
    const savepoint = `learnverse_nested_${startingDepth}`;
    database.run(startingDepth === 0 ? 'BEGIN;' : `SAVEPOINT ${savepoint};`);
    transactionDepth += 1;
    try {
      await task();
      database.run(startingDepth === 0 ? 'COMMIT;' : `RELEASE SAVEPOINT ${savepoint};`);
    } catch (error) {
      database.run(startingDepth === 0 ? 'ROLLBACK;' : `ROLLBACK TO SAVEPOINT ${savepoint}; RELEASE SAVEPOINT ${savepoint};`);
      throw error;
    } finally {
      transactionDepth = startingDepth;
    }
    if (startingDepth === 0) await persist();
  }

  async function backup(name: string): Promise<string> {
    const key = `backup:${name}`;
    await saveDatabaseBytes(key, database.export());
    return `indexeddb:${key}`;
  }

  const transactionDatabase: SqliteDatabase = {
    execAsync: exec,
    runAsync: run,
    getFirstAsync: getFirst,
    getAllAsync: getAll,
    withTransactionAsync: runTransaction,
    withExclusiveTransactionAsync: async (task) => runTransaction(() => task(transactionDatabase)),
    backupAsync: backup,
  };

  async function waitForExclusiveTransaction(): Promise<void> {
    await exclusiveQueue;
  }

  const rootDatabase: SqliteDatabase = {
    execAsync: async (source) => {
      await waitForExclusiveTransaction();
      await exec(source);
    },
    runAsync: async (source, params) => {
      await waitForExclusiveTransaction();
      return run(source, params);
    },
    getFirstAsync: async (source, params) => {
      await waitForExclusiveTransaction();
      return getFirst(source, params);
    },
    getAllAsync: async (source, params) => {
      await waitForExclusiveTransaction();
      return getAll(source, params);
    },
    withTransactionAsync: async (task) => {
      await waitForExclusiveTransaction();
      await runTransaction(task);
    },
    withExclusiveTransactionAsync: async (task) => {
      const previous = exclusiveQueue;
      let release!: () => void;
      exclusiveQueue = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      try {
        await runTransaction(() => task(transactionDatabase));
      } finally {
        release();
      }
    },
    backupAsync: backup,
  };

  return rootDatabase;
}
