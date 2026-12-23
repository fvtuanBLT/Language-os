// SQL schema + migrations, kept free of React Native imports so node can test them.

export const VERSION = 1;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    lang TEXT NOT NULL,
    mode TEXT NOT NULL,
    title TEXT,
    transcript TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lang TEXT NOT NULL,
    day TEXT NOT NULL,
    term TEXT NOT NULL,
    reading TEXT NOT NULL DEFAULT '',
    meaning TEXT NOT NULL DEFAULT '',
    example TEXT NOT NULL DEFAULT '',
    example_meaning TEXT NOT NULL DEFAULT '',
    audio TEXT,
    card TEXT NOT NULL,
    due INTEGER NOT NULL,
    best_score INTEGER,
    created_at INTEGER NOT NULL,
    UNIQUE (lang, term)
  );
  CREATE INDEX IF NOT EXISTS words_day ON words(lang, day);
  CREATE INDEX IF NOT EXISTS words_due ON words(lang, due);
  CREATE TABLE IF NOT EXISTS hanzi (
    char TEXT PRIMARY KEY,
    data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS writing (
    char TEXT PRIMARY KEY,
    best INTEGER NOT NULL,
    reps INTEGER NOT NULL DEFAULT 0,
    last_at INTEGER NOT NULL
  );
`;

// v0 = the original Mandarin-only app (words.trad/pinyin/en/vi, sessions.title_vi). All its data is Taiwan Mandarin.
const V0_TO_V1 = `
  BEGIN;
  ALTER TABLE words RENAME TO words_v0;
  DROP INDEX IF EXISTS words_day;
  DROP INDEX IF EXISTS words_due;
  CREATE TABLE words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lang TEXT NOT NULL,
    day TEXT NOT NULL,
    term TEXT NOT NULL,
    reading TEXT NOT NULL DEFAULT '',
    meaning TEXT NOT NULL DEFAULT '',
    example TEXT NOT NULL DEFAULT '',
    example_meaning TEXT NOT NULL DEFAULT '',
    audio TEXT,
    card TEXT NOT NULL,
    due INTEGER NOT NULL,
    best_score INTEGER,
    created_at INTEGER NOT NULL,
    UNIQUE (lang, term)
  );
  INSERT INTO words (id, lang, day, term, reading, meaning, example, example_meaning, audio, card, due, best_score, created_at)
    SELECT id, 'zh-TW', day, trad, pinyin,
           CASE WHEN vi != '' AND en != '' THEN vi || ' · ' || en ELSE vi || en END,
           example, example_vi, audio, card, due, best_score, created_at
    FROM words_v0;
  DROP TABLE words_v0;
  ALTER TABLE sessions RENAME COLUMN title_vi TO title;
  ALTER TABLE sessions ADD COLUMN lang TEXT NOT NULL DEFAULT 'zh-TW';
  COMMIT;
`;

type Db = { exec(sql: string): void; get<T>(sql: string): T | null | undefined };

/** Bring any database (fresh, v0 or current) to the current schema. */
export function migrate(db: Db) {
  const version = db.get<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version < 1 && db.get("SELECT 1 FROM pragma_table_info('words') WHERE name = 'trad'")) {
    try {
      db.exec(V0_TO_V1);
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  db.exec(SCHEMA);
  db.exec(`PRAGMA user_version = ${VERSION}`);
}
