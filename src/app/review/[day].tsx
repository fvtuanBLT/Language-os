import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Word } from '@/lib/db';
import { dayLabel, listDays, wordsForDay } from '@/lib/lesson';

export default function DayLesson() {
  const theme = useTheme();
  const { day } = useLocalSearchParams<{ day: string }>();
  const [words, setWords] = useState<Word[]>([]);
  const [titles, setTitles] = useState('');

  useFocusEffect(
    useCallback(() => {
      setWords(wordsForDay(day));
      setTitles(listDays().find((d) => d.day === day)?.titles ?? '');
    }, [day]),
  );

  const practice = (start = 0) =>
    router.push({ pathname: '/review/practice', params: { day, start: String(start) } });

  return (
    <Screen back label={dayLabel(day)} title={titles || 'Lesson'}>
      <Pressable onPress={() => practice()} style={[styles.cta, { backgroundColor: theme.text }]}>
        <ThemedText style={{ color: theme.background }}>Practice all · {words.length} {words.length === 1 ? 'word' : 'words'} →</ThemedText>
      </Pressable>

      <View>
        {words.map((w, i) => (
          <Pressable
            key={w.id}
            onPress={() => practice(i)}
            style={[styles.row, { borderBottomColor: theme.border }]}>
            <View style={styles.term}>
              <ThemedText style={styles.trad}>{w.term}</ThemedText>
              {!!w.reading && (
                <ThemedText type="small" themeColor="accent">
                  {w.reading}
                </ThemedText>
              )}
            </View>
            <View style={styles.meaning}>
              <ThemedText type="small">{w.meaning}</ThemedText>
            </View>
            {w.best_score != null && (
              <ThemedText type="small" themeColor={w.best_score >= 75 ? 'success' : 'warn'}>
                {w.best_score}
              </ThemedText>
            )}
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cta: { borderRadius: 999, paddingVertical: Spacing.three, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  term: { width: '42%', gap: Spacing.half },
  trad: { fontFamily: Fonts.serif, fontSize: 24, lineHeight: 32 },
  meaning: { flex: 1, gap: Spacing.half },
});
