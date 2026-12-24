// 8-bit capsule-open jingle, synthesized (no audio assets). Timeline matches summon.tsx:
// wobble blips 0–360 ms → pop at 480 ms → rising sparkle arpeggio → Luni's "pi-piu!" chirp.

const square = (phase: number) => (phase % 1 < 0.5 ? 1 : -1);

/** Mono samples in -1..1 for the summon jingle. */
export function summonJingle(rate = 44100): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * 1.6));

  // A note: square wave whose pitch glides f0 → f1, with a quick attack and linear fade.
  function note(at: number, dur: number, f0: number, f1: number, vol: number) {
    let phase = 0;
    const start = Math.round(at * rate);
    const n = Math.round(dur * rate);
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / n;
      phase += (f0 + (f1 - f0) * t) / rate;
      const env = Math.min(1, i / (rate * 0.004)) * (1 - t);
      out[start + i] += square(phase) * env * vol;
    }
  }

  // Pop: a short noise burst with a falling pitch underneath.
  function pop(at: number) {
    const start = Math.round(at * rate);
    const n = Math.round(0.12 * rate);
    let seed = 7;
    for (let i = 0; i < n && start + i < out.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      out[start + i] += ((seed / 0x7fffffff) * 2 - 1) * (1 - i / n) * 0.35;
    }
    note(at, 0.15, 600, 120, 0.3);
  }

  [0, 0.09, 0.18, 0.27].forEach((t, i) => note(t, 0.06, 520 + i * 60, 780 + i * 60, 0.18)); // boing boing
  pop(0.48);
  [1047, 1319, 1568, 2093].forEach((f, i) => note(0.56 + i * 0.07, 0.12, f, f, 0.16)); // C6 E6 G6 C7
  note(0.9, 0.09, 1400, 2000, 0.2); // pi-
  note(1.02, 0.22, 1300, 2400, 0.22); // -piu!

  for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
  return out;
}
