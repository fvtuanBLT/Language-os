// Stroke-order checking for handwriting practice (pure, tested).
// Character data = Hanzi Writer / Make Me a Hanzi: 1024-unit box, y axis up, baseline shifted (y' = 900 - y).

export type Pt = [number, number];

const BOX = 1024;

/** Hanzi Writer point → canvas pixels (y flipped). */
export const toCanvas = ([x, y]: Pt, size: number): Pt => [(x / BOX) * size, ((900 - y) / BOX) * size];

/** Canvas pixels → Hanzi Writer-like units, but with y already pointing down (same space as toCanvas output × BOX/size). */
export const toUnits = ([x, y]: Pt, size: number): Pt => [(x / size) * BOX, (y / size) * BOX];

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function length(pts: Pt[]) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

/** Evenly spaced points along a polyline. */
export function resample(pts: Pt[], n = 16): Pt[] {
  if (pts.length < 2) return pts.length ? Array.from({ length: n }, () => pts[0]) : [];
  const total = length(pts);
  if (total === 0) return Array.from({ length: n }, () => pts[0]);
  const step = total / (n - 1);
  const out: Pt[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    let a = pts[i - 1];
    const b = pts[i];
    let d = dist(a, b);
    while (acc + d >= step && out.length < n) {
      const t = (step - acc) / d;
      const p: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(p);
      a = p;
      d = dist(a, b);
      acc = 0;
    }
    acc += d;
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}

function distToSegment(p: Pt, a: Pt, b: Pt) {
  const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  if (l2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2));
  return dist(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
}

const distToPolyline = (p: Pt, line: Pt[]) =>
  line.length === 1 ? dist(p, line[0]) : Math.min(...line.slice(1).map((b, i) => distToSegment(p, line[i], b)));

/**
 * Does a user stroke match the expected stroke's median? Both in the same y-down unit space (1024 box).
 * ponytail: simple geometric check in the spirit of Hanzi Writer; tune `leniency` if it feels too strict/loose.
 */
export function strokeMatches(user: Pt[], median: Pt[], leniency = 1) {
  if (user.length < 2 || median.length < 1) return false;
  const u = resample(user);
  const m = resample(median);
  const avg = u.reduce((s, p) => s + distToPolyline(p, median), 0) / u.length;
  const startOk = dist(u[0], m[0]) < 250 * leniency;
  const endOk = dist(u[u.length - 1], m[m.length - 1]) < 250 * leniency;
  const uv: Pt = [u[u.length - 1][0] - u[0][0], u[u.length - 1][1] - u[0][1]];
  const mv: Pt = [m[m.length - 1][0] - m[0][0], m[m.length - 1][1] - m[0][1]];
  const mLen = Math.hypot(...mv);
  // Dots / very short strokes have no reliable direction.
  const dirOk = mLen < 60 || (uv[0] * mv[0] + uv[1] * mv[1]) / (Math.hypot(...uv) * mLen || 1) > 0;
  const ratio = length(u) / Math.max(length(m), 1);
  const lengthOk = mLen < 60 ? length(u) < 400 * leniency : ratio > 0.35 / leniency && ratio < 2.5 * leniency;
  return avg < 150 * leniency && startOk && endOk && dirOk && lengthOk;
}

/** 0–100: each stroke is worth full marks when right first time, half after one miss, nothing after more. */
export function writingScore(mistakes: number[]) {
  if (!mistakes.length) return 0;
  const per = mistakes.map((m): number => (m === 0 ? 1 : m === 1 ? 0.5 : 0));
  return Math.round((100 * per.reduce((a, b) => a + b, 0)) / mistakes.length);
}

/** Medians from Hanzi Writer data, converted into the y-down unit space used by strokeMatches. */
export const mediansDown = (medians: Pt[][]): Pt[][] => medians.map((s) => s.map(([x, y]) => [x, 900 - y] as Pt));
