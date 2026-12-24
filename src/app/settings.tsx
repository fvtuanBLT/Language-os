import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { exportBackup, importBackup } from '@/lib/backup';
import { checkKey } from '@/lib/gemini';
import { LANGUAGES } from '@/lib/languages';
import { getSetting, type SettingKey, useSetting } from '@/lib/settings';

function Field({ k, label, hint, secret }: { k: SettingKey; label: string; hint?: string; secret?: boolean }) {
  const theme = useTheme();
  const [v, setV] = useSetting(k);
  return (
    <View style={styles.field}>
      <ThemedText type="label">{label}</ThemedText>
      <TextInput
        value={v}
        onChangeText={setV}
        secureTextEntry={secret}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { color: theme.text, borderBottomColor: theme.border }]}
      />
      {hint && (
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
      )}
    </View>
  );
}

function LanguagePicker({ k, label }: { k: SettingKey; label: string }) {
  const theme = useTheme();
  const [v, setV] = useSetting(k);
  return (
    <View style={styles.field}>
      <ThemedText type="label">{label}</ThemedText>
      <View style={styles.chips}>
        {Object.entries(LANGUAGES).map(([code, l]) => {
          const on = code === v;
          return (
            <Pressable
              key={code}
              onPress={() => setV(code)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[styles.chip, { borderColor: on ? theme.text : theme.border }]}>
              <ThemedText type="small" themeColor={on ? 'text' : 'textSecondary'}>
                {l.name}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, { borderColor: theme.border, opacity: disabled ? 0.5 : 1 }]}>
      <ThemedText type="small">{label}</ThemedText>
    </Pressable>
  );
}

type Note = { text: string; color: ThemeColor } | null;

export default function Settings() {
  const theme = useTheme();
  const [headphones, setHeadphones] = useSetting('headphones');
  const [keyNote, setKeyNote] = useState<Note>(null);
  const [backupNote, setBackupNote] = useState<Note>(null);
  const [restoring, setRestoring] = useState(false);
  const [paste, setPaste] = useState('');

  async function testKey() {
    setKeyNote({ text: 'Checking…', color: 'textSecondary' });
    const key = getSetting('geminiKey');
    if (!key) return setKeyNote({ text: 'Paste a key first.', color: 'danger' });
    const err = await checkKey(key);
    setKeyNote(err ? { text: err, color: 'danger' } : { text: '✓ Key works.', color: 'success' });
  }

  async function backup() {
    try {
      const n = await exportBackup();
      setBackupNote({ text: `Backup of ${n} words created. Save it somewhere safe (Drive, email, notes).`, color: 'success' });
    } catch (e) {
      setBackupNote({ text: `Backup failed: ${(e as Error).message}`, color: 'danger' });
    }
  }

  function restore() {
    try {
      const n = importBackup(paste);
      setPaste('');
      setRestoring(false);
      setBackupNote({ text: `Restored. ${n} new words added.`, color: 'success' });
    } catch (e) {
      setBackupNote({ text: (e as Error).message, color: 'danger' });
    }
  }

  return (
    <Screen label="Settings" title="Settings">
      <Field k="geminiKey" label="Gemini API key" secret hint="Free at aistudio.google.com/apikey · stored encrypted on this phone" />
      <View style={styles.inline}>
        <Button label="Check key" onPress={testKey} />
        <ThemedText type="small" themeColor="accent" onPress={() => Linking.openURL('https://aistudio.google.com/apikey')}>
          Get a free key →
        </ThemedText>
      </View>
      {keyNote && (
        <ThemedText type="small" themeColor={keyNote.color}>
          {keyNote.text}
        </ThemedText>
      )}

      <Field k="name" label="Your name" />
      <LanguagePicker k="target" label="I'm learning" />
      <LanguagePicker k="native" label="Explain in (your language)" />

      <View style={[styles.row, { borderBottomColor: theme.border }]}>
        <View style={styles.rowText}>
          <ThemedText>Headphones mode</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Interrupt the tutor any time. Leave off when using the loudspeaker to avoid echo.
          </ThemedText>
        </View>
        <Switch
          value={headphones === '1'}
          onValueChange={(on) => setHeadphones(on ? '1' : '0')}
          trackColor={{ true: theme.accent }}
        />
      </View>

      <View style={styles.section}>
        <ThemedText type="label">Backup</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Words, scores and history live only on this phone. Uninstalling the app deletes them — back up weekly.
        </ThemedText>
        <View style={styles.inline}>
          <Button label="Back up" onPress={backup} />
          <Button label={restoring ? 'Cancel restore' : 'Restore'} onPress={() => setRestoring(!restoring)} />
        </View>
        {restoring && (
          <>
            <TextInput
              value={paste}
              onChangeText={setPaste}
              multiline
              placeholder="Paste the backup text here"
              placeholderTextColor={theme.textSecondary}
              style={[styles.paste, { color: theme.text, borderColor: theme.border }]}
            />
            <Button label="Restore from pasted text" onPress={restore} disabled={!paste.trim()} />
          </>
        )}
        {backupNote && (
          <ThemedText type="small" themeColor={backupNote.color}>
            {backupNote.text}
          </ThemedText>
        )}
      </View>

      <View style={styles.section}>
        <ThemedText type="label">Advanced</ThemedText>
        <Field k="model" label="Live model" hint="Leave empty for the default. The app switches models when one runs out of quota." />
        <Field k="voice" label="Tutor voice" hint="e.g. Kore, Puck, Aoede, Charon" />
      </View>

      <View style={styles.section}>
        <ThemedText type="label">About</ThemedText>
        <ThemedText>Language OS · made by ftb_vo</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Luni is ftb_vo&apos;s Language Monster. Built by ftb_vo together with Claude (Anthropic) in Claude Code. Open
          source, MIT licence.
        </ThemedText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.one },
  input: { fontSize: 16, paddingVertical: Spacing.two, borderBottomWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingTop: Spacing.one },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, flexWrap: 'wrap' },
  button: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingBottom: Spacing.three, borderBottomWidth: 1 },
  rowText: { flex: 1, gap: Spacing.half },
  section: { gap: Spacing.three },
  paste: { borderWidth: 1, borderRadius: 12, minHeight: 100, maxHeight: 200, padding: Spacing.three, fontSize: 12, textAlignVertical: 'top' },
});
