import { db } from '@/lib/db';
import type { Pt } from '@/lib/stroke';

// Stroke data (Hanzi Writer / Make Me a Hanzi, covers Traditional). Fetched once per character, then offline.
const CDN = 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/';

export type HanziData = { medians: Pt[][] };

export async function getHanzi(char: string): Promise<HanziData> {
  const row = db.getFirstSync<{ data: string }>('SELECT data FROM hanzi WHERE char = ?', char);
  if (row) return JSON.parse(row.data);
  const res = await fetch(CDN + encodeURIComponent(char) + '.json');
  if (!res.ok) throw new Error(`No stroke data for ${char} yet (${res.status})`);
  const { medians } = (await res.json()) as HanziData;
  db.runSync('INSERT OR REPLACE INTO hanzi (char, data) VALUES (?, ?)', char, JSON.stringify({ medians }));
  return { medians };
}

export const hanChars = (s: string) => [...s].filter((c) => /[㐀-鿿]/.test(c));

export function writingBest(chars: string[]): Record<string, number> {
  if (!chars.length) return {};
  const rows = db.getAllSync<{ char: string; best: number }>(
    `SELECT char, best FROM writing WHERE char IN (${chars.map(() => '?').join(',')})`,
    ...chars,
  );
  return Object.fromEntries(rows.map((r) => [r.char, r.best]));
}

export function saveWriting(char: string, score: number) {
  db.runSync(
    `INSERT INTO writing (char, best, reps, last_at) VALUES (?, ?, 1, ?)
     ON CONFLICT(char) DO UPDATE SET best = MAX(best, excluded.best), reps = reps + 1, last_at = excluded.last_at`,
    char,
    score,
    Date.now(),
  );
}
