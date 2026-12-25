import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

const TABS = [
  { name: 'index', label: 'Talk', md: 'graphic_eq' },
  { name: 'interpret', label: 'Interpret', md: 'translate' },
  { name: 'learn', label: 'Learn', md: 'route' },
  { name: 'review', label: 'Review', md: 'style' },
  { name: 'settings', label: 'Settings', md: 'tune' },
] as const;

export default function AppTabs() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundSelected}
      labelStyle={{ selected: { color: colors.text } }}>
      {TABS.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name}>
          <NativeTabs.Trigger.Label>{t.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon md={t.md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
