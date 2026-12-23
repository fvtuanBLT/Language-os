// Run: node --test src/lib/*.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normSyllable, scorePinyin, targetSyllables } from './pinyin-score.ts';

test('normalises marks, numbers, ü and neutral tone', () => {
  assert.deepEqual(normSyllable('Shì'), { base: 'shi', tone: 4 });
  assert.deepEqual(normSyllable('lü3'), { base: 'lv', tone: 3 });
  assert.deepEqual(normSyllable('de'), { base: 'de', tone: 5 });
  assert.deepEqual(normSyllable('ma0'), { base: 'ma', tone: 5 });
});

test('perfect = 100, wrong tone loses 30% of that syllable', () => {
  const t = ['shí', 'yàn', 'shì'];
  assert.equal(scorePinyin(t, ['shi2', 'yan4', 'shi4']).score, 100);
  const r = scorePinyin(t, ['shi4', 'yan4', 'shi4']);
  assert.equal(r.score, 90);
  assert.deepEqual(r.syllables[0], { target: 'shí', heard: 'shi4', initial: true, final: true, tone: false });
});

test('wrong initial (zh vs z) and missing syllable', () => {
  const r = scorePinyin(['zhōng', 'wén'], ['zong1']);
  assert.equal(r.syllables[0].initial, false);
  assert.equal(r.syllables[0].final, true);
  assert.equal(r.score, Math.round((65 + 0) / 2));
});

test('target syllables: stored Taiwan pinyin wins when counts match, else pinyin-pro', () => {
  assert.deepEqual(targetSyllables('垃圾', 'lè sè'), ['lè', 'sè']);
  assert.deepEqual(targetSyllables('實驗室', 'shíyànshì'), ['shi2', 'yan4', 'shi4']);
});
