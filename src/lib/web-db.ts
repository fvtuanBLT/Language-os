// Web-only database (iPhone / iPad home-screen app): sql.js (SQLite in wasm, synchronous, main thread) with the
// file kept in IndexedDB. expo-sqlite's web build needs OPFS sync access handles, which Safari only has from
// iOS 17, so it can't open a database on e.g. an iPhone 8 (iOS 16). sql.js is vendored in public/sqljs/ and
// loaded with a <script> tag, so Metro never bundles it and Android is untouched.
// ponytail: every save rewrites the whole file (db.export()); fine for word lists + cached clips (a few MB).
// Split heavy blobs (word audio) into their own IndexedDB store if saves ever feel slow.

type Value = string | number | null | Uint8Array;
type Params = unknown[];
type SqlJsStatement = {
  bind(values: Value[]): void;
  step(): boolean;
  getAsObject(): Record<string, unknown>;
  free(): void;
};
type SqlJsDatabase = {
  exec(sql: string): unknown;
  prepare(sql: string): SqlJsStatement;
  getRowsModified(): number;
  export(): Uint8Array;
};
type SqlJs = { Database: new (data?: Uint8Array) => SqlJsDatabase };

const IDB = { name: 'language-os', store: 'files', key: 'language-os.db' };

function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(IDB.name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(IDB.store);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = run(open.result.transaction(IDB.store, mode).objectStore(IDB.store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}

function loadSqlJs(): Promise<SqlJs> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/sqljs/sql-wasm-browser.js';
    s.onerror = () => reject(new Error('Could not load the SQLite engine (check the connection).'));
    s.onload = () => {
      const init = (window as unknown as { initSqlJs: (o: object) => Promise<SqlJs> }).initSqlJs;
      init({ locateFile: (f: string) => `/sqljs/${f}` }).then(resolve, reject);
    };
    document.head.appendChild(s);
  });
}

// Spread args or one array, like expo-sqlite; undefined binds as NULL.
const values = (params: Params): Value[] =>
  (params.length === 1 && Array.isArray(params[0]) ? params[0] : params).map((v) => (v === undefined ? null : (v as Value)));

/** The slice of expo-sqlite's SQLiteDatabase this app uses, on sql.js. */
class WebDb {
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private d: SqlJsDatabase) {
    // iOS can kill a backgrounded home-screen app without warning: flush when it leaves the screen.
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && this.save());
    window.addEventListener('pagehide', () => this.save());
  }

  private dirty() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), 400);
  }

  save() {
    clearTimeout(this.timer);
    const bytes = this.d.export();
    void idb('readwrite', (s) => s.put(bytes, IDB.key)).catch((e) => console.warn('[web-db] save failed', e));
  }

  private all(sql: string, params: Params) {
    const st = this.d.prepare(sql);
    try {
      st.bind(values(params));
      const rows: Record<string, unknown>[] = [];
      while (st.step()) rows.push(st.getAsObject());
      return rows;
    } finally {
      st.free();
    }
  }

  execSync(sql: string) {
    this.d.exec(sql);
    this.dirty();
  }

  runSync(sql: string, ...params: Params) {
    this.all(sql, params);
    const changes = this.d.getRowsModified();
    const id = this.all('SELECT last_insert_rowid() AS id', [])[0]?.id;
    this.dirty();
    return { changes, lastInsertRowId: Number(id ?? 0) };
  }

  getFirstSync<T>(sql: string, ...params: Params): T | null {
    return (this.all(sql, params)[0] as T | undefined) ?? null;
  }

  getAllSync<T>(sql: string, ...params: Params): T[] {
    return this.all(sql, params) as T[];
  }

  withTransactionSync(fn: () => void) {
    this.d.exec('BEGIN');
    try {
      fn();
      this.d.exec('COMMIT');
    } catch (e) {
      this.d.exec('ROLLBACK');
      throw e;
    }
    this.dirty();
  }
}

/** Load the engine and the saved database file (or start empty). */
export async function openWebDb() {
  const [SQL, saved] = await Promise.all([loadSqlJs(), idb<Uint8Array | undefined>('readonly', (s) => s.get(IDB.key))]);
  return new WebDb(new SQL.Database(saved ? new Uint8Array(saved) : undefined));
}
