import { Share } from 'react-native';

import { db, WORD_COLS } from '@/lib/db';

// Backup = plain JSON shared through Android's share sheet (Drive, chat apps, email, Notes…).
// Audio clips and stroke data are left out: both are re-downloaded on demand.

type Backup = { app: 'language-os'; version: 1 | 2; exported_at: string; words: any[]; sessions: any[]; writing: any[] };

export async function exportBackup() {
  const data: Backup = {
    app: 'language-os',
    version: 2,
    exported_at: new Date().toISOString(),
    words: db.getAllSync(`SELECT ${WORD_COLS}, created_at FROM words`),
    sessions: db.getAllSync('SELECT day, lang, mode, title, transcript, created_at FROM sessions'),
    writing: db.getAllSync('SELECT char, best, reps, last_at FROM writing'),
  };
  await Share.share({ title: 'Language OS backup', message: JSON.stringify(data) });
  return data.words.length;
}

/** Version 1 backups come from the Mandarin-only app (trad / pinyin / en / vi). */
const v1Meaning = (w: any) => [w.vi, w.en].filter(Boolean).join(' · ');

/** Merge a pasted backup into the current data. Never overwrites: keeps the better/newer value. */
export function importBackup(text: string) {
  let data: Backup;
  try {
    data = JSON.parse(text.trim());
  } catch {
    throw new Error('That is not a valid backup.');
  }
  if (data?.app !== 'language-os' || !Array.isArray(data.words)) throw new Error('That is not a Language OS backup.');

  let words = 0;
  db.withTransactionSync(() => {
    for (const w of data.words) {
      const lang = w.lang ?? 'zh-TW';
      const term = w.term ?? w.trad;
      const r = db.runSync(
        `INSERT OR IGNORE INTO words (lang, day, term, reading, meaning, example, example_meaning, card, due, best_score, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        lang, w.day, term, w.reading ?? w.pinyin ?? '', w.meaning ?? v1Meaning(w), w.example ?? '',
        w.example_meaning ?? w.example_vi ?? '', w.card, w.due, w.best_score ?? null, w.created_at ?? Date.now(),
      );
      if (r.changes) words++;
      else if (w.best_score != null) {
        db.runSync(
          'UPDATE words SET best_score = MAX(COALESCE(best_score, 0), ?) WHERE lang = ? AND term = ?',
          w.best_score, lang, term,
        );
      }
    }
    for (const s of data.sessions ?? []) {
      const dup = db.getFirstSync('SELECT 1 FROM sessions WHERE created_at = ?', s.created_at);
      if (!dup) {
        db.runSync(
          'INSERT INTO sessions (day, lang, mode, title, transcript, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          s.day, s.lang ?? 'zh-TW', s.mode, s.title ?? s.title_vi ?? null, s.transcript, s.created_at,
        );
      }
    }
    for (const c of data.writing ?? []) {
      db.runSync(
        `INSERT INTO writing (char, best, reps, last_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(char) DO UPDATE SET best = MAX(best, excluded.best), reps = MAX(reps, excluded.reps), last_at = MAX(last_at, excluded.last_at)`,
        c.char, c.best, c.reps ?? 1, c.last_at ?? Date.now(),
      );
    }
  });
  return words;
}
