// Pixel sprite + lip-sync helpers. Pure (no React Native imports) so node can test them.
// A sprite is a list of equal-length strings; each char is a palette key, '.' is transparent.

export type Layer = { rows: readonly string[]; x?: number; y?: number };
export type Rect = { x: number; y: number; w: number; c: string };

/** Stack layers onto a w×h canvas; a later layer's opaque pixels win. */
export function composite(w: number, h: number, layers: readonly Layer[]): string[] {
  const grid = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  for (const { rows, x = 0, y = 0 } of layers) {
    rows.forEach((row, r) => {
      const gy = y + r;
      if (gy < 0 || gy >= h) return;
      for (let c = 0; c < row.length; c++) {
        const gx = x + c;
        if (row[c] !== '.' && gx >= 0 && gx < w) grid[gy][gx] = row[c];
      }
    });
  }
  return grid.map((r) => r.join(''));
}

/** Merge horizontal runs of one colour into rects — ~5× fewer Views than one per pixel. */
export function runs(grid: readonly string[], palette: Readonly<Record<string, string>>): Rect[] {
  const out: Rect[] = [];
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== '.' && palette[ch]) out.push({ x, y, w: end - x, c: palette[ch] });
      x = end;
    }
  });
  return out;
}

/** RMS loudness per window (0..1 for float PCM). */
export function levels(samples: Float32Array, sampleRate: number, windowMs = 40): number[] {
  const n = Math.max(1, Math.round((sampleRate * windowMs) / 1000));
  const out: number[] = [];
  for (let i = 0; i < samples.length; i += n) {
    const end = Math.min(i + n, samples.length);
    let sum = 0;
    for (let j = i; j < end; j++) sum += samples[j] * samples[j];
    out.push(Math.sqrt(sum / (end - i)));
  }
  return out;
}

export type Mouth = 'closed' | 'small' | 'mid' | 'wide';
const MOUTHS: Mouth[] = ['closed', 'small', 'mid', 'wide'];
// ponytail: amplitude-driven lip-sync with hand-tuned RMS bands (calibration knob);
// upgrade to viseme events if the TTS ever returns them.
export const MOUTH_BANDS = [0.015, 0.05, 0.12]; // closed < small < mid < wide
const HYSTERESIS = 0.8; // drop a band only when clearly below it, so the mouth doesn't flicker

export function mouthFor(level: number, prev: Mouth = 'closed'): Mouth {
  let i = MOUTH_BANDS.filter((b) => level >= b).length;
  const p = MOUTHS.indexOf(prev);
  if (i === p - 1 && level >= MOUTH_BANDS[p - 1] * HYSTERESIS) i = p;
  return MOUTHS[i];
}
