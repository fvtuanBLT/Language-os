import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  BounceIn,
  type SharedValue,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { playSamples } from '@/lib/audio-io';
import { summonJingle } from '@/lib/sfx';
import { runs } from '@/lib/sprite-core';
import { PALETTE } from '@/lib/sprites';

// Luni's capsule: an original pastel pod (purple shell, cream base, star latch), drawn as pixels like Luni.
const N = 24;
const POD = runs(
  Array.from({ length: N }, (_, y) =>
    Array.from({ length: N }, (_, x) => {
      const dx = x + 0.5 - N / 2;
      const dy = y + 0.5 - N / 2;
      const d = Math.hypot(dx, dy);
      if (d > N / 2 - 0.6) return '.';
      if (d > N / 2 - 1.8) return 'o';
      if (Math.abs(dx) + Math.abs(dy) < 2.6) return 'y'; // star latch
      if (Math.abs(dx) + Math.abs(dy) < 4) return 'o';
      if (Math.abs(dy) < 1.1) return 'v'; // seam band
      if (dy < 0) return Math.hypot(dx + 4, dy + 5) < 2.5 ? 'h' : dx + dy > 6 ? 'G' : 'g';
      return dx + dy > 9 ? 'C' : 'c';
    }).join(''),
  ),
  PALETTE,
);

let opened = false; // once per app launch

/** Tap the capsule → it wobbles, bursts, and Luni pops out. `force` skips straight to Luni (e.g. talk started). */
export function Summon({
  size,
  force,
  onOpen,
  children,
}: {
  size: number;
  force?: boolean;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const [phase, setPhase] = useState<'ball' | 'wobble' | 'out'>(opened ? 'out' : 'ball');
  const [pop] = useState(!opened); // Luni bounces in only when the capsule opened on this screen
  const float = useSharedValue(0);
  const tilt = useSharedValue(0);
  const burst = useSharedValue(0);

  useEffect(() => {
    float.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [float]);

  useEffect(() => {
    if (force) opened = true;
  }, [force]);

  function open() {
    if (phase !== 'ball') return;
    setPhase('wobble');
    onOpen?.();
    try {
      playSamples(summonJingle(), 44100);
    } catch (e) {
      console.warn('[summon-sfx]', e); // silent capsule beats a crash
    }
    tilt.value = withSequence(...[-14, 14, -10, 10, 0].map((deg) => withTiming(deg, { duration: 90 })));
    setTimeout(() => {
      opened = true;
      setPhase('out');
      burst.value = 0;
      burst.value = withTiming(1, {
        duration: 700,
        easing: Easing.out(Easing.cubic),
      });
    }, 480);
  }

  const ball = useAnimatedStyle(() => ({
    transform: [{ translateY: -8 * float.value }, { rotate: `${tilt.value}deg` }],
  }));
  const flash = useAnimatedStyle(() => ({
    opacity: burst.value > 0 && burst.value < 1 ? 1 - burst.value : 0,
    transform: [{ scale: 0.3 + burst.value * 1.2 }],
  }));

  const px = Math.floor((size * 0.55) / N);
  if (phase !== 'out' && !force) {
    return (
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel="Open the capsule to meet Luni"
        style={{
          width: size,
          height: size,
          alignSelf: 'center',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}>
        <Animated.View style={[{ width: N * px, height: N * px }, ball]}>
          {POD.map((r, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                left: r.x * px,
                top: r.y * px,
                width: r.w * px,
                height: px,
                backgroundColor: r.c,
              }}
            />
          ))}
        </Animated.View>
        <ThemedText type="label" themeColor="accent">
          Tap to meet Luni
        </ThemedText>
      </Pressable>
    );
  }

  return (
    <View
      style={{
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size,
            backgroundColor: PALETTE.Y,
          },
          flash,
        ]}
      />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <Spark key={i} angle={(i * Math.PI) / 4} reach={size * 0.55} burst={burst} />
      ))}
      <Animated.View entering={pop ? BounceIn.duration(650) : undefined}>{children}</Animated.View>
    </View>
  );
}

function Spark({ angle, reach, burst }: { angle: number; reach: number; burst: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: burst.value > 0 && burst.value < 1 ? 1 - burst.value : 0,
    transform: [
      { translateX: Math.cos(angle) * reach * burst.value },
      { translateY: Math.sin(angle) * reach * burst.value },
    ],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: 10,
          height: 10,
          backgroundColor: angle % (Math.PI / 2) ? PALETTE.y : PALETTE.g,
        },
        style,
      ]}
    />
  );
}
