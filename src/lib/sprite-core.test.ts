// Run: node --test src/lib/*.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { composite, levels, mouthFor, runs } from './sprite-core.ts';

test('composite stacks layers, transparent pixels let the lower layer through', () => {
  const g = composite(4, 2, [{ rows: ['aaaa', 'aaaa'] }, { rows: ['b.b', '.b'], x: 1 }, { rows: ['c'], x: 3, y: 1 }]);
  assert.deepEqual(g, ['abab', 'aabc']);
});

test('composite clips layers outside the canvas', () => {
  assert.deepEqual(composite(2, 1, [{ rows: ['xyz'], x: -1 }, { rows: ['q'], y: 5 }]), ['yz']);
});

test('runs merge same-colour pixels and skip transparent / unknown keys', () => {
  const r = runs(['aab.', '?aaa'], { a: '#1', b: '#2' });
  assert.deepEqual(r, [
    { x: 0, y: 0, w: 2, c: '#1' },
    { x: 2, y: 0, w: 1, c: '#2' },
    { x: 1, y: 1, w: 3, c: '#1' },
  ]);
});

test('levels: RMS of a full-scale sine ≈ 0.707, silence = 0', () => {
  const rate = 24000;
  const sine = Float32Array.from({ length: rate / 10 }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / rate));
  const l = levels(sine, rate, 50);
  assert.equal(l.length, 2);
  for (const v of l) assert.ok(Math.abs(v - Math.SQRT1_2) < 0.01, String(v));
  assert.deepEqual(levels(new Float32Array(960), rate, 40), [0]);
});

test('mouthFor maps loudness to bands, with hysteresis on the way down', () => {
  assert.equal(mouthFor(0), 'closed');
  assert.equal(mouthFor(0.03), 'small');
  assert.equal(mouthFor(0.08), 'mid');
  assert.equal(mouthFor(0.3), 'wide');
  assert.equal(mouthFor(0.11, 'wide'), 'wide', 'just under the band keeps the open mouth');
  assert.equal(mouthFor(0.03, 'wide'), 'small', 'a big drop still closes');
  assert.equal(mouthFor(0.11, 'small'), 'mid', 'rising has no hysteresis');
});
