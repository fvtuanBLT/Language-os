import { type Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LEVELS, type Unit, UNITS } from '@/lib/curriculum';
import { langName } from '@/lib/languages';
import { unitProgress } from '@/lib/lesson';
import { getSetting } from '@/lib/settings';

type Progress = ReturnType<typeof unitProgress>;

function Bar({ value, color, track }: { value: number; color: string; track: string }) {
  return (
    <View style={[styles.bar, { backgroundColor: track }]}>
      <View style={[styles.barFill, { width: `${Math.round(value * 100)}%`, backgroundColor: color }]} />
    </View>
  );
}

export default function Learn() {
  const theme = useTheme();
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [target, setTarget] = useState(() => getSetting('target'));

  useFocusEffect(
    useCallback(() => {
      setTarget(getSetting('target'));
      setProgress(Object.fromEntries(UNITS.map((u) => [u.id, unitProgress(u)])));
    }, []),
  );

  const next = UNITS.find((u) => (progress[u.id]?.ratio ?? 0) < 0.8) ?? UNITS[0];
  const open = (u: Unit) => router.push({ pathname: '/learn/[unit]', params: { unit: u.id } } as unknown as Href);

  // ponytail: only Taiwan Mandarin has a structured path so far; other languages learn through Talk.
  if (target !== 'zh-TW') {
    return (
      <Screen label="Learn" title="Path">
        <ThemedText themeColor="textSecondary">
          A structured path is only available for Mandarin (Taiwan) so far. For {langName(target)}, have conversations in
          Talk — every new word becomes a lesson in Review.
        </ThemedText>
      </Screen>
    );
  }

  return (
    <Screen label="Learn · Mandarin (Taiwan)" title="Path">
      <Pressable onPress={() => open(next)} style={[styles.next, { backgroundColor: theme.text }]}>
        <ThemedText type="label" style={{ color: theme.background }}>
          Next lesson · Level {next.level}
        </ThemedText>
        <ThemedText type="display" style={{ color: theme.background }}>
          {next.title}
        </ThemedText>
        <ThemedText type="small" style={{ color: theme.background }}>
          {next.zh} · {next.goal}
        </ThemedText>
      </Pressable>

      {LEVELS.map((name, li) => (
        <View key={name} style={styles.level}>
          <ThemedText type="label">
            Level {li + 1} · {name}
          </ThemedText>
          {UNITS.filter((u) => u.level === li + 1).map((u) => {
            const p = progress[u.id];
            return (
              <Pressable key={u.id} onPress={() => open(u)} style={[styles.row, { borderBottomColor: theme.border }]}>
                <View style={styles.rowText}>
                  <ThemedText>{u.title}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {u.zh}
                  </ThemedText>
                </View>
                <View style={styles.bars}>
                  <View style={styles.barRow}>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.barLabel}>
                      Say
                    </ThemedText>
                    <Bar value={p ? p.spoken / p.n : 0} color={theme.accent} track={theme.backgroundSelected} />
                  </View>
                  <View style={styles.barRow}>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.barLabel}>
                      Write
                    </ThemedText>
                    <Bar value={p ? p.written / p.n : 0} color={theme.text} track={theme.backgroundSelected} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  next: { borderRadius: 20, padding: Spacing.four, gap: Spacing.one },
  level: { gap: Spacing.one },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: Spacing.half },
  bars: { width: 110, gap: Spacing.one },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  barLabel: { width: 28, fontSize: 11, lineHeight: 14 },
  bar: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2 },
});
