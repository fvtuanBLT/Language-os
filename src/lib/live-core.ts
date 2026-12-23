// Pure helpers for the Gemini Live pipeline (no React Native imports, testable with node).

function writePcm16(view: DataView, offset: number, samples: Float32Array) {
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Float32 samples [-1,1] → base64 of 16-bit little-endian PCM (what Live API expects). */
export function floatToPcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  writePcm16(new DataView(bytes.buffer), 0, samples);
  return bytesToBase64(bytes);
}

/** Float32 samples → base64 mono 16-bit WAV file (for sending a recording to Gemini). */
export function pcm16WavBase64(samples: Float32Array, sampleRate: number): string {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(bytes.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  writePcm16(v, 44, samples);
  return bytesToBase64(bytes);
}

/** Depth-first search for the first content item of a type ({type:'text',text} / {type:'audio',data}). */
export function findContent(node: unknown, type: 'text' | 'audio'): any {
  if (!node || typeof node !== 'object') return undefined;
  const o = node as Record<string, unknown>;
  if (type === 'text' && typeof o.output_text === 'string') return { type, text: o.output_text };
  if (o.type === type && (type === 'text' ? typeof o.text === 'string' : typeof o.data === 'string')) return o;
  for (const v of Object.values(o)) {
    const hit = findContent(v, type);
    if (hit) return hit;
  }
  return undefined;
}

/** UTF-8 bytes → string. Live API sends JSON in binary frames; Hermes may lack TextDecoder. */
export function utf8Decode(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let cp: number;
    if (b < 0x80) cp = b;
    else if (b < 0xe0) cp = ((b & 0x1f) << 6) | (bytes[i++] & 0x3f);
    else if (b < 0xf0) cp = ((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    else
      cp =
        ((b & 0x07) << 18) |
        ((bytes[i++] & 0x3f) << 12) |
        ((bytes[i++] & 0x3f) << 6) |
        (bytes[i++] & 0x3f);
    out += String.fromCodePoint(cp);
  }
  return out;
}

export type Role = 'user' | 'tutor';
export type Line = { role: Role; text: string; done: boolean };

/** Transcription arrives in fragments; glue them onto the open line of the same role. */
export function appendFragment(lines: Line[], role: Role, text: string): Line[] {
  if (!text) return lines;
  const last = lines[lines.length - 1];
  if (last && last.role === role && !last.done) {
    return [...lines.slice(0, -1), { ...last, text: last.text + text }];
  }
  return [...lines, { role, text: text.trimStart(), done: false }];
}

/** Close all open lines (called on turnComplete / interrupted). */
export function closeLines(lines: Line[]): Line[] {
  return lines.some((l) => !l.done) ? lines.map((l) => (l.done ? l : { ...l, done: true })) : lines;
}

export const hasCJK = (s: string) => /[㐀-鿿]/.test(s);

/** Why a socket closed, from Gemini's close code/reason. */
export function classifyClose(code: number, reason: string): 'key' | 'quota' | 'model' | 'transient' {
  if (/api.?key|permission|unauthenticated|PERMISSION_DENIED|API_KEY/i.test(reason)) return 'key';
  if (/quota|exhaust|rate.?limit|RESOURCE_EXHAUSTED/i.test(reason)) return 'quota';
  if (/not.?found|not supported|NOT_FOUND|unsupported model/i.test(reason)) return 'model';
  if (code === 1008 || code === 1007) return 'key';
  return 'transient';
}
