import * as SQLite from 'expo-sqlite';

import { migrate } from '@/lib/schema';

// The app's source of truth — lives on the phone, owned by the user, AI providers are replaceable.
export const db = SQLite.openDatabaseSync('language-os.db');

db.execSync('PRAGMA journal_mode = WAL;');
migrate({ exec: (s) => db.execSync(s), get: (s) => db.getFirstSync(s) });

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
