// Run: node --test src/lib/*.test.ts
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { migrate } from './schema.ts';

const open = () => {
  const d = new DatabaseSync(':memory:');
  return { d, db: { exec: (s: string) => d.exec(s), get: (s: string) => d.prepare(s).get() as any } };
};

test('fresh install gets the current schema', () => {
  const { d, db } = open();
  migrate(db);
  migrate(db); // idempotent
  d.prepare("INSERT INTO words (lang, day, term, card, due, created_at) VALUES ('ja', 'x', '猫', '{}', 0, 0)").run();
  d.prepare("INSERT INTO words (lang, day, term, card, due, created_at) VALUES ('zh-TW', 'x', '猫', '{}', 0, 0)").run();
  assert.equal((d.prepare('SELECT COUNT(*) AS n FROM words').get() as any).n, 2, 'same term in two languages');
});

test('v0 Mandarin data survives the move to v1', () => {
  const { d, db } = open();
  d.exec(`
    CREATE TABLE sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, mode TEXT NOT NULL, title_vi TEXT,
      transcript TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE words (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, trad TEXT NOT NULL UNIQUE, pinyin TEXT NOT NULL,
      en TEXT NOT NULL, vi TEXT NOT NULL, example TEXT NOT NULL DEFAULT '', example_vi TEXT NOT NULL DEFAULT '', audio TEXT,
      card TEXT NOT NULL, due INTEGER NOT NULL, best_score INTEGER, created_at INTEGER NOT NULL);
    CREATE INDEX words_day ON words(day);
    CREATE INDEX words_due ON words(due);
    CREATE TABLE writing (char TEXT PRIMARY KEY, best INTEGER NOT NULL, reps INTEGER NOT NULL DEFAULT 0, last_at INTEGER NOT NULL);
    INSERT INTO words VALUES (7, '2026-09-29', '謝謝', 'xiè xie', 'thank you', 'cảm ơn', '謝謝你', 'Cảm ơn bạn', 'AAA', '{"due":1}', 123, 88, 5);
    INSERT INTO words VALUES (8, '2026-09-29', '名字', 'míng zì', '', 'tên', '', '', NULL, '{}', 9, NULL, 6);
    INSERT INTO sessions VALUES (1, '2026-09-29', 'bridge', 'Chào hỏi', '[]', 1);
    INSERT INTO writing VALUES ('謝', 90, 2, 3);
  `);
  migrate(db);
  const w = d.prepare('SELECT * FROM words WHERE id = 7').get() as any;
  assert.deepEqual(
    { ...w },
    {
      id: 7, lang: 'zh-TW', day: '2026-09-29', term: '謝謝', reading: 'xiè xie', meaning: 'cảm ơn · thank you',
      example: '謝謝你', example_meaning: 'Cảm ơn bạn', audio: 'AAA', card: '{"due":1}', due: 123, best_score: 88, created_at: 5,
    },
  );
  assert.equal((d.prepare('SELECT meaning FROM words WHERE id = 8').get() as any).meaning, 'tên');
  const s = d.prepare('SELECT title, lang FROM sessions').get() as any;
  assert.deepEqual({ ...s }, { title: 'Chào hỏi', lang: 'zh-TW' });
  assert.equal((d.prepare('SELECT best FROM writing').get() as any).best, 90);
  migrate(db); // second launch is a no-op
  assert.equal((d.prepare('SELECT COUNT(*) AS n FROM words').get() as any).n, 2);
});
