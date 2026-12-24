import assert from 'node:assert/strict';
import { test } from 'node:test';

import { summonJingle } from './sfx.ts';

test('summon jingle: 1.6 s, audible, never clips past ±1, silent before the first blip ends', () => {
  const s = summonJingle(8000);
  assert.equal(s.length, 12800);
  const peak = s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  assert.ok(peak > 0.1 && peak <= 1);
  assert.equal(s[8000 * 0.07], 0); // gap between blip 1 (ends 60 ms) and blip 2 (90 ms)
});

test('greeting: localized, name optional', async () => {
  const { greeting } = await import('./languages.ts');
  assert.equal(greeting('vi', 'Minh'), 'Chào Minh!');
  assert.equal(greeting('ko', ''), '안녕하세요!');
  assert.equal(greeting('ja', ''), 'こんにちは！');
  assert.equal(greeting('xx', ' Ana '), 'Hi, Ana!');
});
