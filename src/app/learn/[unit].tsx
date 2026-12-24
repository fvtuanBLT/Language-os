import { type Href, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LEVELS, localMeaning, unitById } from '@/lib/curriculum';
import { hanChars, writingBest } from '@/lib/hanzi';
import { PASS, startUnit, unitWords } from '@/lib/lesson';
import { getSetting } from '@/lib/settings';

export default function UnitScreen() {
  const theme = useTheme();
  const { unit } = useLocalSearchParams<{ unit: string }>();
  const u = unitById(unit);
  const native = getSetting('native');
  const [spoken, setSpoken] = useState<Record<string, number | null>>({});
  const [written, setWritten] = useState<Record<string, number>>({});

  useFocusEffect(
    useCallback(() => {
      if (!u) return;
      setSpoken(Object.fromEntries(unitWords(u).map((r) => [r.term, r.best_score])));
      setWritten(writingBest(u.words.flatMap((x) => hanChars(x.trad))));
    }, [u]),
  );

  if (!u) {
    return <Screen back label="Learn" title="Lesson not found" />;
  }

  const go = (pathname: string) => {
    startUnit(u); // first real practice puts the unit's words into the review queue (idempotent)
    router.push({ pathname, params: { unit: u.id } } as unknown as Href);
  };

  return (
    <Screen back label={`Level ${u.level} · ${LEVELS[u.level - 1]}`} title={u.title}>
      <View style={styles.intro}>
        <ThemedText style={styles.zh}>{u.zh}</ThemedText>
        <ThemedText themeColor="textSecondary">{u.goal}</ThemedText>
      </View>

      <View style={styles.actions}>
        <Pressable onPress={() => go('./practice')} style={[styles.cta, { backgroundColor: theme.text }]}>
          <ThemedText style={{ color: theme.background }}>🎙 Say each word</ThemedText>
        </Pressable>
        <Pressable onPress={() => go('./write')} style={[styles.cta, styles.ctaOutline, { borderColor: theme.text }]}>
          <ThemedText>✍ Write the characters</ThemedText>
        </Pressable>
        <Pressable onPress={() => go('/')} style={[styles.cta, styles.ctaOutline, { borderColor: theme.border }]}>
          <ThemedText>💬 Talk about this topic</ThemedText>
        </Pressable>
      </View>

      <View>
        <ThemedText type="label">Words</ThemedText>
        {u.words.map((x) => {
          const said = (spoken[x.trad] ?? 0) >= PASS;
          const wrote = hanChars(x.trad).every((c) => (written[c] ?? 0) >= PASS);
          return (
            <View key={x.trad} style={[styles.row, { borderBottomColor: theme.border }]}>
              <View style={styles.zhCol}>
                <ThemedText style={styles.trad}>{x.trad}</ThemedText>
                <ThemedText type="small" themeColor="accent">
                  {x.pinyin}
                </ThemedText>
              </View>
              <View style={styles.meaning}>
                <ThemedText type="small">{localMeaning(x, native)}</ThemedText>
              </View>
              <View style={styles.marks}>
                <ThemedText type="small" themeColor={said ? 'success' : 'textSecondary'}>
                  {said ? '✓' : '·'} say
                </ThemedText>
                <ThemedText type="small" themeColor={wrote ? 'success' : 'textSecondary'}>
                  {wrote ? '✓' : '·'} write
                </ThemedText>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.patterns}>
        <ThemedText type="label">Patterns</ThemedText>
        {u.patterns.map((p) => (
          <View key={p.zh} style={[styles.pattern, { borderLeftColor: theme.accent }]}>
            <ThemedText style={styles.patternZh}>{p.zh}</ThemedText>
            <ThemedText type="small" themeColor="accent">
              {p.pinyin}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {localMeaning(p, native)}
            </ThemedText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: Spacing.one },
  zh: { fontFamily: Fonts.serif, fontSize: 22, lineHeight: 30 },
  actions: { gap: Spacing.two },
  cta: { borderRadius: 999, paddingVertical: Spacing.three, alignItems: 'center' },
  ctaOutline: { borderWidth: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  zhCol: { width: '36%', gap: Spacing.half },
  trad: { fontFamily: Fonts.serif, fontSize: 22, lineHeight: 30 },
  meaning: { flex: 1, gap: Spacing.half },
  marks: { alignItems: 'flex-end', gap: Spacing.half },
  patterns: { gap: Spacing.three },
  pattern: { borderLeftWidth: 2, paddingLeft: Spacing.three, gap: Spacing.half },
  patternZh: { fontFamily: Fonts.serif, fontSize: 18, lineHeight: 26 },
});
