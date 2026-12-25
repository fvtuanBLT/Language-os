import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import { migrate } from '@/lib/schema';
import { openWebDb } from '@/lib/web-db';

// The app's source of truth — lives on the phone, owned by the user, AI providers are replaceable.
// The slice of expo-sqlite's API the app uses; on web it's served by sql.js (web-db.ts).
export type Db = {
  execSync(sql: string): void;
  runSync(sql: string, ...params: any[]): { changes: number; lastInsertRowId: number };
  getFirstSync<T>(sql: string, ...params: any[]): T | null;
  getAllSync<T>(sql: string, ...params: any[]): T[];
  withTransactionSync(fn: () => void): void;
};

const setup = (d: Db) => {
  d.execSync('PRAGMA journal_mode = WAL;');
  migrate({ exec: (s) => d.execSync(s), get: (s) => d.getFirstSync(s) });
};

// Native and server rendering open synchronously at import. A browser loads sql.js + the saved file first,
// so _layout waits for dbReady and nothing may touch db at import time.
const browser = Platform.OS === 'web' && typeof window !== 'undefined';
export let db: Db = browser ? (null as never) : SQLite.openDatabaseSync('language-os.db');
if (!browser) setup(db);
export const dbReady: Promise<void> = browser
  ? openWebDb().then((d) => {
      setup(d);
      db = d;
    })
  : Promise.resolve();

export type Word = {
  id: number;
  lang: string;
  day: string;
  term: string;
  reading: string; // pinyin / kana / romanization; '' for languages written in Latin script
  meaning: string; // in the learner's native language
  example: string;
  example_meaning: string;
  audio?: string | null; // not loaded by list queries (heavy); wordAudio() fetches it on demand
  card: string;
  due: number;
  best_score: number | null;
};

/** Local calendar day, 'YYYY-MM-DD'. */
export function localDay(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Every words column except the heavy `audio` blob — use for lists. */
export const WORD_COLS = 'id, lang, day, term, reading, meaning, example, example_meaning, card, due, best_score';
