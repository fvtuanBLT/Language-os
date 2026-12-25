import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';
import type { Status } from '@/lib/live';

/** The big start/stop button shared by Talk and Interpret: pulses while live. */
export function Orb({ status, onPress }: { status: Status; onPress: () => void }) {
  const theme = useTheme();
  const pulse = useSharedValue(1);
  const live = status === 'listening' || status === 'speaking' || status === 'connecting';

  useEffect(() => {
    cancelAnimation(pulse);
    pulse.value = 1;
    if (live) {
      const d = status === 'speaking' ? 450 : 1600;
      pulse.value = withRepeat(withTiming(status === 'speaking' ? 1.18 : 1.1, { duration: d }), -1, true);
    }
  }, [status, live, pulse]);

  const ring = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 2.2 - pulse.value * 1.6,
  }));

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={live ? 'Stop' : 'Start talking'}>
      <View style={styles.orbWrap}>
        <Animated.View style={[styles.ring, { borderColor: theme.accent }, ring]} />
        <View
          style={[
            styles.orb,
            {
              backgroundColor: live ? theme.danger : theme.accent,
              borderBottomColor: live ? theme.danger : theme.accentDeep,
            },
          ]}>
          <View style={[live ? styles.stopGlyph : styles.dotGlyph, { backgroundColor: theme.onAccent }]} />
        </View>
      </View>
    </Pressable>
  );
}

const ORB = 76;
const styles = StyleSheet.create({
  orbWrap: {
    width: ORB + 28,
    height: ORB + 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: ORB + 20,
    height: ORB + 20,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  orb: {
    width: ORB,
    height: ORB,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 5,
  },
  dotGlyph: { width: 18, height: 18, borderRadius: 999 },
  stopGlyph: { width: 18, height: 18, borderRadius: 4 },
});
