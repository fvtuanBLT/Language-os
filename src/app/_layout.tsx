import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Text, useColorScheme } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { dbReady } from '@/lib/db';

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
  // Native: the database is already open. Web: wait for the SQLite worker (see db.ts).
  const [db, setDb] = useState<'ready' | 'waiting' | Error>(Platform.OS === 'web' ? 'waiting' : 'ready');
  useEffect(() => {
    if (!__DEV__ && Platform.OS !== 'web') void applyLatestUpdate(); // web always loads the latest deploy
    dbReady.then(
      () => setDb('ready'),
      (e: unknown) => setDb(e instanceof Error ? e : new Error(String(e))),
    );
  }, []);
  if (db instanceof Error) {
    return (
      <Text style={{ padding: 24, lineHeight: 22 }}>
        Could not open the local database: {db.message}
        {'\n\n'}Try: turn off Private Browsing, check the connection, then reopen the app.
      </Text>
    );
  }
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {db === 'ready' && <AppTabs />}
    </ThemeProvider>
  );
}
