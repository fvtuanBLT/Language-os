// Run: node --test src/lib/*.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mediansDown, type Pt, resample, strokeMatches, toCanvas, toUnits, writingScore } from './stroke.ts';

// 一 (horizontal stroke) from Hanzi Writer data, y-up.
const YI: Pt[][] = [[[108, 402], [300, 420], [520, 425], [760, 420], [930, 405]]];
const horiz = mediansDown(YI)[0];

test('coordinate transforms round-trip', () => {
  const c = toCanvas([512, 388], 300);
  assert.deepEqual(c.map(Math.round), [150, 150]);
  const u = toUnits(c, 300);
  assert.deepEqual(u.map(Math.round), [512, 512]);
});

test('resample gives n evenly spaced points', () => {
  const r = resample([[0, 0], [100, 0]], 5);
  assert.deepEqual(r.map((p) => Math.round(p[0])), [0, 25, 50, 75, 100]);
});

test('a stroke drawn along the median matches', () => {
  const user: Pt[] = horiz.map(([x, y]) => [x + 20, y - 25]);
  assert.equal(strokeMatches(user, horiz), true);
});

test('reversed direction, wrong place, or scribble do not match', () => {
  assert.equal(strokeMatches([...horiz].reverse(), horiz), false);
  assert.equal(strokeMatches(horiz.map(([x, y]) => [x, y + 400]), horiz), false);
  assert.equal(strokeMatches([[500, 480], [510, 470]], horiz), false);
  // vertical stroke instead of horizontal
  assert.equal(strokeMatches([[512, 200], [512, 800]], horiz), false);
});

test('writing score', () => {
  assert.equal(writingScore([0, 0, 0]), 100);
  assert.equal(writingScore([1, 0]), 75);
  assert.equal(writingScore([3, 3]), 0);
  assert.equal(writingScore([]), 0);
});
