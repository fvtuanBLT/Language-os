import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { type Pt, strokeMatches, toUnits } from '@/lib/stroke';

export type WriteMode = 'watch' | 'trace' | 'recall';

type Props = {
  medians: Pt[][]; // y-down unit space (mediansDown)
  size: number;
  mode: WriteMode;
  onComplete: (mistakes: number[]) => void;
};

const toPx = (pts: Pt[], size: number): Pt[] => pts.map(([x, y]) => [(x / 1024) * size, (y / 1024) * size]);

/** A thick rounded polyline built from rotated Views — no SVG/native drawing lib needed. */
function Polyline({ points, width, color }: { points: Pt[]; width: number; color: string }) {
  return (
    <>
      {points.map(([x, y], i) => (
        <View
          key={`d${i}`}
          style={{ position: 'absolute', left: x - width / 2, top: y - width / 2, width, height: width, borderRadius: width / 2, backgroundColor: color }}
        />
      ))}
      {points.slice(1).map(([x2, y2], i) => {
        const [x1, y1] = points[i];
        const len = Math.hypot(x2 - x1, y2 - y1);
        return (
          <View
            key={`s${i}`}
            style={{
              position: 'absolute',
              left: (x1 + x2) / 2 - len / 2,
              top: (y1 + y2) / 2 - width / 2,
              width: len,
              height: width,
              backgroundColor: color,
              transform: [{ rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` }],
            }}
          />
        );
      })}
    </>
  );
}

export function HanziCanvas({ medians, size, mode, onComplete }: Props) {
  const theme = useTheme();
  const [done, setDone] = useState(0);
  const [drawing, setDrawing] = useState<Pt[]>([]);
  const [hint, setHint] = useState<number | null>(null);
  const [wrong, setWrong] = useState<Pt[] | null>(null);
  const mistakes = useRef<number[]>([]);
  const state = useRef({ done: 0, mode, medians, size, pts: [] as Pt[] });
  state.current.mode = mode;
  state.current.medians = medians;
  state.current.size = size;
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  // New character or mode → start over.
  useEffect(() => {
    mistakes.current = medians.map(() => 0);
    state.current.done = 0;
    setDone(0);
    setHint(null);
    setDrawing([]);
    if (mode !== 'watch') return;
    let i = 0;
    const t = setInterval(() => {
      i++;
      state.current.done = i;
      setDone(i);
      if (i >= medians.length) clearInterval(t);
    }, 650);
    return () => clearInterval(t);
  }, [medians, mode]);

  function release() {
    const s = state.current;
    const pts = s.pts;
    s.pts = [];
    setDrawing([]);
    if (s.mode === 'watch' || s.done >= s.medians.length || pts.length < 2) return;
    const user = pts.map((p) => toUnits(p, s.size));
    if (strokeMatches(user, s.medians[s.done], s.mode === 'trace' ? 1.25 : 1)) {
      s.done++;
      setDone(s.done);
      setHint(null);
      if (s.done === s.medians.length) completeRef.current([...mistakes.current]);
    } else {
      const m = ++mistakes.current[s.done];
      setWrong(pts);
      setTimeout(() => setWrong(null), 350);
      if (m >= 3) setHint(s.done); // show the expected stroke after 3 misses
    }
  }

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => state.current.mode !== 'watch',
        onMoveShouldSetPanResponder: () => state.current.mode !== 'watch',
        onPanResponderGrant: (e) => {
          const p: Pt = [e.nativeEvent.locationX, e.nativeEvent.locationY];
          state.current.pts = [p];
          setDrawing([p]);
        },
        onPanResponderMove: (e) => {
          const p: Pt = [e.nativeEvent.locationX, e.nativeEvent.locationY];
          const pts = state.current.pts;
          const last = pts[pts.length - 1];
          if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return; // keep the View count low
          pts.push(p);
          setDrawing([...pts]);
        },
        onPanResponderRelease: release,
        onPanResponderTerminate: release,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const ink = size * 0.075;
  const guide = mode === 'trace';
  return (
    <View
      {...responder.panHandlers}
      style={[styles.box, { width: size, height: size, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {/* 田字格 guide lines */}
        <View style={[styles.hLine, { top: size / 2, backgroundColor: theme.border }]} />
        <View style={[styles.vLine, { left: size / 2, backgroundColor: theme.border }]} />

        {medians.map((m, i) => {
          if (i < done) return <Polyline key={i} points={toPx(m, size)} width={ink} color={theme.text} />;
          if (i === hint) return <Polyline key={i} points={toPx(m, size)} width={ink} color={theme.accent} />;
          if (guide) return <Polyline key={i} points={toPx(m, size)} width={ink} color={theme.backgroundSelected} />;
          return null;
        })}

        {wrong && <Polyline points={wrong} width={ink * 0.7} color={theme.danger} />}
        {drawing.length > 0 && <Polyline points={drawing} width={ink * 0.7} color={theme.accent} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', alignSelf: 'center' },
  hLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  vLine: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth },
});
