import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES } from '@/lib/languages';
import { type SettingKey, useSetting } from '@/lib/settings';

/** Language chips bound to a setting. `row`: one horizontally scrolling line instead of a wrapped block. */
export function LanguagePicker({
  k,
  label,
  fallback = '',
  row,
  onPick,
}: {
  k: SettingKey;
  label: string;
  fallback?: string;
  row?: boolean;
  onPick?: (code: string) => void;
}) {
  const theme = useTheme();
  const [stored, setV] = useSetting(k);
  const v = stored || fallback;
  const chips = Object.entries(LANGUAGES).map(([code, l]) => {
    const on = code === v;
    return (
      <Pressable
        key={code}
        onPress={() => {
          setV(code);
          onPick?.(code);
        }}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        style={[
          styles.chip,
          { borderColor: on ? theme.accent : theme.border, backgroundColor: on ? theme.accentSoft : 'transparent' },
        ]}>
        <ThemedText type="small" themeColor={on ? 'accent' : 'textSecondary'}>
          {l.name}
        </ThemedText>
      </Pressable>
    );
  });
  return (
    <View style={styles.field}>
      <ThemedText type="label">{label}</ThemedText>
      {row ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {chips}
        </ScrollView>
      ) : (
        <View style={styles.chips}>{chips}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.one },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingTop: Spacing.one },
  row: { gap: Spacing.two, paddingTop: Spacing.one },
  chip: { borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
});
