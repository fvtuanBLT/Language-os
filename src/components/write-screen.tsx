import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { HanziCanvas, type WriteMode } from '@/components/hanzi-canvas';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { localMeaning, unitById } from '@/lib/curriculum';
import { db, WORD_COLS, type Word } from '@/lib/db';
import { getHanzi, hanChars, saveWriting } from '@/lib/hanzi';
import { PASS, wordsForDay } from '@/lib/lesson';
import { getSetting } from '@/lib/settings';
import { mediansDown, type Pt, writingScore } from '@/lib/stroke';

const MODES: { key: WriteMode; label: string }[] = [
  { key: 'watch', label: 'Watch' },
  { key: 'trace', label: 'Trace' },
  { key: 'recall', label: 'From memory' },
];

type Entry = { term: string; reading: string; meaning: string };
type Item = { char: string; word: Entry; pos: number };

/** Handwriting practice, one character at a time. Params: ?unit= | ?word=<id> | ?day= */
export function WriteScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { unit, word, day } = useLocalSearchParams<{ unit?: string; word?: string; day?: string }>();

  const items = useMemo<Item[]>(() => {
    const native = getSetting('native');
    const words: Entry[] = unit
      ? (unitById(unit)?.words ?? []).map((x) => ({ term: x.trad, reading: x.pinyin, meaning: localMeaning(x, native) }))
      : word
        ? db.getAllSync<Word>(`SELECT ${WORD_COLS} FROM words WHERE id = ?`, Number(word))
        : wordsForDay(day ?? '');
    return words.flatMap((w) => hanChars(w.term).map((char, pos) => ({ char, word: w, pos })));
  }, [unit, word, day]);

  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<WriteMode>('trace');
  const [medians, setMedians] = useState<Pt[][] | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ score: number; missed: number } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [reload, setReload] = useState(0);
  const it = items[idx];
  const size = Math.min(width - Spacing.four * 2, 340);

  useEffect(() => {
    if (!it) return;
    setMedians(null);
    setError('');
    setResult(null);
    getHanzi(it.char)
      .then((d) => setMedians(mediansDown(d.medians)))
      .catch((e) => setError(String(e?.message ?? e)));
  }, [it, reload]);

  function complete(mistakes: number[]) {
    if (mode === 'watch') return;
    const score = writingScore(mistakes);
    setResult({ score, missed: mistakes.filter((m) => m > 0).length });
    if (mode === 'recall') saveWriting(it.char, score); // only writing from memory counts toward progress
  }

  function retry(next: WriteMode = mode) {
    setResult(null);
    setMode(next);
    setAttempt((a) => a + 1);
  }

  function nextChar() {
    if (idx + 1 >= items.length) router.back();
    else {
      setIdx(idx + 1);
      setMode('trace');
    }
  }

  if (!it) {
    return (
      <Screen back label="Writing" title="Nothing to write">
        <ThemedText themeColor="textSecondary">No words to practice writing yet.</ThemedText>
      </Screen>
    );
  }

  const scoreColor: ThemeColor = !result ? 'text' : result.score >= PASS ? 'success' : result.score >= 50 ? 'warn' : 'danger';
  const chars = hanChars(it.word.term);

  return (
    <Screen back label={`Writing · ${idx + 1} / ${items.length}`} scroll={false}>
      <View style={styles.head}>
        <View style={styles.wordRow}>
          {chars.map((c, i) => (
            <ThemedText key={i} themeColor={i === it.pos ? 'text' : 'textSecondary'} style={[styles.wordChar, i === it.pos && styles.wordCharOn]}>
              {mode === 'recall' && i === it.pos && !result ? '？' : c}
            </ThemedText>
          ))}
        </View>
        <ThemedText type="small" themeColor="accent">
          {it.word.reading}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {it.word.meaning}
        </ThemedText>
      </View>

      <View style={styles.modes}>
        {MODES.map((m) => (
          <Pressable
            key={m.key}
            onPress={() => retry(m.key)}
            style={[styles.chip, { borderColor: m.key === mode ? theme.text : theme.border }]}>
            <ThemedText type="small" themeColor={m.key === mode ? 'text' : 'textSecondary'}>
              {m.label}
            </ThemedText>
          </Pressable>
        ))}
      </View>

      {medians ? (
        <HanziCanvas key={`${it.char}-${attempt}`} medians={medians} size={size} mode={mode} onComplete={complete} />
      ) : (
        <View style={[styles.placeholder, { width: size, height: size, borderColor: theme.border }]}>
          <ThemedText
            type="small"
            themeColor={error ? 'danger' : 'textSecondary'}
            style={styles.center}
            onPress={error ? () => setReload((r) => r + 1) : undefined}>
            {error ? `${error}\nTap to retry.` : 'Loading strokes…'}
          </ThemedText>
        </View>
      )}

      <View style={styles.dock}>
        {result ? (
          <>
            <ThemedText type="display" themeColor={scoreColor}>
              {result.score}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {result.missed ? `${result.missed} stroke${result.missed > 1 ? 's' : ''} wrong` : 'Perfect stroke order'}
              {mode === 'trace' ? ' · Now try it from memory' : ''}
            </ThemedText>
            <View style={styles.actions}>
              <Pressable onPress={() => retry(mode === 'trace' ? 'recall' : mode)} hitSlop={8}>
                <ThemedText themeColor="textSecondary">{mode === 'trace' ? 'From memory' : 'Again'}</ThemedText>
              </Pressable>
              <Pressable onPress={nextChar} hitSlop={8}>
                <ThemedText themeColor="accent">{idx + 1 >= items.length ? 'Done' : 'Next character →'}</ThemedText>
              </Pressable>
            </View>
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {mode === 'watch'
              ? 'Watch the stroke order, then choose "Trace".'
              : mode === 'trace'
                ? 'Draw each stroke, in order, over the faded character.'
                : 'Write it from memory. A hint appears after 3 misses. This score counts toward progress.'}
          </ThemedText>
        )}
        {mode === 'watch' && (
          <Pressable onPress={() => retry('watch')} hitSlop={8}>
            <ThemedText type="small" themeColor="accent">
              Replay
            </ThemedText>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: Spacing.half },
  wordRow: { flexDirection: 'row', gap: Spacing.two },
  wordChar: { fontFamily: Fonts.serif, fontSize: 28, lineHeight: 36 },
  wordCharOn: { textDecorationLine: 'underline' },
  modes: { flexDirection: 'row', gap: Spacing.two, justifyContent: 'center' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  placeholder: { alignSelf: 'center', borderWidth: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  dock: { alignItems: 'center', gap: Spacing.two },
  actions: { flexDirection: 'row', gap: Spacing.five },
  center: { textAlign: 'center' },
});
