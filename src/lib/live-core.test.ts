// Run: node --test src/lib/live-core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  appendFragment,
  closeLines,
  findContent,
  floatToPcm16Base64,
  hasCJK,
  pcm16WavBase64,
  utf8Decode,
} from './live-core.ts';

test('wav header + samples', () => {
  const b = Buffer.from(pcm16WavBase64(new Float32Array([0, 1]), 16000), 'base64');
  assert.equal(b.length, 48);
  assert.equal(b.toString('ascii', 0, 4), 'RIFF');
  assert.equal(b.toString('ascii', 8, 12), 'WAVE');
  assert.equal(b.readUInt32LE(24), 16000);
  assert.equal(b.readUInt32LE(40), 4);
  assert.equal(b.readInt16LE(46), 0x7fff);
});

test('findContent digs through any envelope', () => {
  const res = { steps: [{ type: 'thought' }, { content: [{ type: 'text', text: '{"a":1}' }] }] };
  assert.equal(findContent(res, 'text').text, '{"a":1}');
  assert.equal(findContent({ outputs: [{ type: 'audio', data: 'QUJD', mime_type: 'audio/wav' }] }, 'audio').data, 'QUJD');
  assert.equal(findContent({ output_text: 'hi' }, 'text').text, 'hi');
  assert.equal(findContent({ steps: [] }, 'audio'), undefined);
});

test('pcm16 little-endian, clipped', () => {
  const b = Buffer.from(floatToPcm16Base64(new Float32Array([0, 1, -1, 2])), 'base64');
  assert.deepEqual([...b], [0, 0, 0xff, 0x7f, 0x00, 0x80, 0xff, 0x7f]);
});

test('utf8 decode matches Buffer for mixed EN/VI/ZH/emoji', () => {
  const s = '{"t":"hôm nay 我去實驗室 debug 🔧"}';
  assert.equal(utf8Decode(new Uint8Array(Buffer.from(s))), s);
});

test('fragments merge per role, turns close', () => {
  let l = appendFragment([], 'user', ' I went');
  l = appendFragment(l, 'user', ' to the lab');
  l = appendFragment(l, 'tutor', '實驗室');
  assert.deepEqual(l.map((x) => x.text), ['I went to the lab', '實驗室']);
  l = closeLines(l);
  l = appendFragment(l, 'tutor', 'Again');
  assert.equal(l.length, 3);
  assert.ok(hasCJK(l[1].text) && !hasCJK(l[2].text));
});

test('close classification drives retry / model fallback / hard fail', async () => {
  const { classifyClose } = await import('./live-core.ts');
  assert.equal(classifyClose(1008, 'API key not valid. Please pass a valid API key.'), 'key');
  assert.equal(classifyClose(1011, 'RESOURCE_EXHAUSTED: You exceeded your current quota'), 'quota');
  assert.equal(classifyClose(1008, 'models/gemini-9-live is not found for API version v1beta'), 'model');
  assert.equal(classifyClose(1006, ''), 'transient');
  assert.equal(classifyClose(1011, 'Internal error encountered.'), 'transient');
});
