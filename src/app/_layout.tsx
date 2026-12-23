import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import AppTabs from '@/components/app-tabs';

/** Stable app: pull the latest published update on launch and switch to it right away. */
async function applyLatestUpdate() {
  // Lazy require: the current dev client was built before expo-updates was added.
  const Updates = require('expo-updates') as typeof import('expo-updates');
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (!isAvailable) return;
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
  } catch (e) {
    console.warn('[updates]', e); // offline → keep running the bundled/cached version
  }
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  useEffect(() => {
    if (!__DEV__) void applyLatestUpdate();
  }, []);
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}
