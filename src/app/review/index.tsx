import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { langName } from '@/lib/languages';
import { type DaySummary, dayLabel, dueCount, listDays } from '@/lib/lesson';
import { getSetting } from '@/lib/settings';

export default function Review() {
  const theme = useTheme();
  const [days, setDays] = useState<DaySummary[]>([]);
  const [due, setDue] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setDays(listDays());
      setDue(dueCount());
    }, []),
  );

  const fg = due ? theme.background : theme.textSecondary;
  return (
    <Screen label={`Review · ${langName(getSetting('target'))}`} title="Lessons">
      <Pressable
        disabled={!due}
        onPress={() => router.push({ pathname: '/review/practice', params: { due: '1' } })}
        style={[styles.due, { backgroundColor: due ? theme.text : theme.backgroundElement }]}>
        <ThemedText type="label" style={{ color: fg }}>
          Due today
        </ThemedText>
        <ThemedText type="display" style={{ color: fg }}>
          {due} {due === 1 ? 'word' : 'words'}
        </ThemedText>
        <ThemedText type="small" style={{ color: fg }}>
          {due ? 'Start practicing →' : 'All caught up. Have a chat in Talk to collect new words.'}
        </ThemedText>
      </Pressable>

      {days.length === 0 ? (
        <ThemedText themeColor="textSecondary">
          No lessons yet. After each Talk session, new words are saved automatically as that day's lesson.
        </ThemedText>
      ) : (
        <View>
          {days.map((d) => (
            <Pressable
              key={d.day}
              onPress={() => router.push({ pathname: '/review/[day]', params: { day: d.day } })}
              style={[styles.row, { borderBottomColor: theme.border }]}>
              <View style={styles.rowText}>
                <ThemedText>{dayLabel(d.day)}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {d.titles || 'Lesson'}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="accent">
                {d.count} {d.count === 1 ? 'word' : 'words'}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  due: { borderRadius: 20, padding: Spacing.four, gap: Spacing.one },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: Spacing.half },
});
