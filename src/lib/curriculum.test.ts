// Run: node --test src/lib/*.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LEVELS, UNITS } from './curriculum.ts';

const cjk = (s: string) => [...s].filter((c) => /[㐀-鿿]/.test(c)).length;

test('every level has units, every unit has words and patterns', () => {
  LEVELS.forEach((_, i) => assert.ok(UNITS.some((u) => u.level === i + 1), `level ${i + 1}`));
  for (const u of UNITS) {
    assert.ok(u.words.length >= 6, u.id);
    assert.ok(u.patterns.length >= 1, u.id);
  }
});

test('no duplicate words or unit ids', () => {
  const words = UNITS.flatMap((u) => u.words.map((w) => w.trad));
  assert.equal(new Set(words).size, words.length, 'duplicate trad');
  assert.equal(new Set(UNITS.map((u) => u.id)).size, UNITS.length);
});

test('one pinyin syllable per character (scorer relies on it)', () => {
  for (const u of UNITS) {
    for (const w of u.words) {
      assert.equal(w.pinyin.split(' ').length, cjk(w.trad), `${u.id} ${w.trad} "${w.pinyin}"`);
    }
  }
});
