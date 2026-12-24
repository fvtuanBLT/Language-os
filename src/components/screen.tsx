import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = { label?: string; title?: string; children?: ReactNode; scroll?: boolean; back?: boolean };

export function Screen({ label, title, children, scroll = true, back }: Props) {
  const theme = useTheme();
  const header = (label || title || back) && (
    <View style={styles.header}>
      {back && (
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <ThemedText type="small" themeColor="textSecondary">‹ Back</ThemedText>
        </Pressable>
      )}
      <View style={styles.labelRow}>
        <ThemedText type="label">{label}</ThemedText>
        <ThemedText type="label" themeColor="accent">
          by ftb_vo
        </ThemedText>
      </View>
      {title && <ThemedText type="display">{title}</ThemedText>}
    </View>
  );
  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: theme.background }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>
          {header}
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.four,
  },
  header: { gap: Spacing.one },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three },
  back: { alignSelf: 'flex-start', paddingBottom: Spacing.two },
});
