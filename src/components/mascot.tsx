import { memo, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { composite, type Mouth, mouthFor, runs } from '@/lib/sprite-core';
import { LAYERS, type LayerName, PALETTE, SIZE } from '@/lib/sprites';
import { micLevel, voiceLevel, voicePlaying } from '@/lib/voice-meter';

export type Mood = 'idle' | 'connecting' | 'listening' | 'speaking' | 'happy' | 'encourage' | 'sad';

// Each layer → horizontal runs once at load; a 48×48 layer becomes a few dozen Views.
const RUNS = Object.fromEntries(
  (Object.keys(LAYERS) as LayerName[]).map((n) => {
    const l = LAYERS[n];
    return [n, runs(composite(SIZE, SIZE, [{ rows: l.rows, x: l.x, y: l.y }]), PALETTE)];
  }),
) as Record<LayerName, ReturnType<typeof runs>>;

const Layer = memo(function Layer({ name, px }: { name: LayerName; px: number }) {
  return (
    <>
      {RUNS[name].map((r, i) => (
        <View
          key={i}
          style={{ position: 'absolute', left: r.x * px, top: r.y * px, width: r.w * px, height: px, backgroundColor: r.c }}
        />
      ))}
    </>
  );
});

type Frame = { tail: string; ears: string; paws: string; eyes: string; mouth: string; dy: number };
const REST: Frame = { tail: 'a', ears: 'normal', paws: 'rest', eyes: 'open', mouth: 'closed', dy: 0 };
const FPS = 12;

type Anim = { tick: number; blinkAt: number; mouth: Mouth; held: number };

/** One animation step. Reads the voice meter, so it runs in the timer, never during render. */
function step(a: Anim, mood: Mood, reduce: boolean): Frame {
  const t = ++a.tick;
  const f: Frame = { ...REST, tail: t % 16 < 8 ? 'a' : 'b', dy: reduce ? 0 : t % 24 < 12 ? 0 : 1 };
  if (t >= a.blinkAt) {
    f.eyes = 'closed';
    if (t >= a.blinkAt + 2) a.blinkAt = t + 24 + Math.floor(Math.random() * 36);
  }
  if (mood === 'connecting') Object.assign(f, { eyes: 'half', mouth: 'small' });
  if (mood === 'listening') {
    Object.assign(f, { ears: 'perked', paws: 'cupEar', eyes: f.eyes === 'open' ? 'look' : f.eyes });
    f.dy = !reduce && micLevel() > 0.05 ? 1 : 0; // nods along while the learner talks
  }
  if (mood === 'happy') Object.assign(f, { ears: 'perked', paws: 'cheer', eyes: 'happy', mouth: 'smile', dy: reduce ? 0 : t % 8 < 4 ? -2 : 0 });
  if (mood === 'encourage') Object.assign(f, { paws: reduce || t % 12 < 6 ? 'waveA' : 'waveB', mouth: 'smile' });
  if (mood === 'sad') Object.assign(f, { eyes: 'sad', mouth: 'frown', dy: 1 });

  // Any voice playing (tutor or reference word) drives the mouth, whatever the mood.
  if (voicePlaying()) {
    a.mouth = mouthFor(voiceLevel(), a.mouth);
    f.mouth = a.mouth === 'mid' && a.held++ % 6 > 3 ? 'round' : a.mouth;
    if (!reduce && mood !== 'happy') f.paws = ['rest', 'waveA', 'waveB', 'waveA'][Math.floor(t / 6) % 4];
  } else {
    a.mouth = 'closed';
  }
  return f;
}

/** Luni, the pixel tutor. Mouth follows the voice meter; gestures follow the mood. */
export function Mascot({ mood, scale = 2, onPress }: { mood: Mood; scale?: number; onPress?: () => void }) {
  const [frame, setFrame] = useState(REST);
  const moodRef = useRef(mood);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const anim: Anim = { tick: 0, blinkAt: 30, mouth: 'closed', held: 0 };
    let reduce = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((r) => (reduce = r));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (r) => (reduce = r));
    const id = setInterval(() => setFrame(step(anim, moodRef.current, reduce)), 1000 / FPS);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  const theme = useTheme();
  const px = scale;
  const f = frame;
  const stage = SIZE * px * 1.2;
  const layers = [`tail.${f.tail}`, `ears.${f.ears}`, 'base', `paws.${f.paws}`, `eyes.${f.eyes}`, `mouth.${f.mouth}`] as LayerName[];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel="Luni, your tutor"
      style={{ alignSelf: 'center', width: stage, height: stage, alignItems: 'center', justifyContent: 'center' }}>
      {/* Soft halo + floor shadow: Luni stands on a little stage. */}
      <View style={{ position: 'absolute', width: stage, height: stage, borderRadius: stage, backgroundColor: theme.accentSoft }} />
      <View
        style={{
          position: 'absolute',
          bottom: stage * 0.1,
          width: SIZE * px * 0.55,
          height: 4 * px,
          borderRadius: 999,
          backgroundColor: theme.backgroundSelected,
        }}
      />
      <View style={{ width: SIZE * px, height: SIZE * px, transform: [{ translateY: f.dy * px }] }}>
        {layers.map((n) => (
          <Layer key={n.split('.')[0]} name={n} px={px} />
        ))}
      </View>
    </Pressable>
  );
}
