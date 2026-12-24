import { type Href, router, useLocalSearchParams } from 'expo-router';
import { convert } from 'pinyin-pro';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AudioManager } from 'react-native-audio-api';

import { Mascot } from '@/components/mascot';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { createCapture, playWav, stopPlayback } from '@/lib/audio-io';
import type { Word } from '@/lib/db';
import { unitById } from '@/lib/curriculum';
import { isZh } from '@/lib/languages';
import { type Assessment, assessPronunciation, dueWords, gradeWord, unitWords, wordAudio, wordsForDay } from '@/lib/lesson';
import type { SyllableResult } from '@/lib/pinyin-score';

type Phase = 'idle' | 'recording' | 'assessing';

const toMarks = (p: string) => (/\d/.test(p) ? (convert(p, { format: 'numToSymbol' }) as string) : p);

function syllableColor(s: SyllableResult): ThemeColor {
  if (s.initial && s.final && s.tone) return 'success';
  if (s.initial && s.final) return 'warn'; // right sounds, wrong tone
  return 'danger';
}

export default function Practice() {
  const theme = useTheme();
  const { day, due, start, unit } = useLocalSearchParams<{ day?: string; due?: string; start?: string; unit?: string }>();
  const [words] = useState<Word[]>(() => {
    const u = unit ? unitById(unit) : undefined;
    if (u) return unitWords(u);
    return due ? dueWords() : wordsForDay(day ?? '');
  });
  const [idx, setIdx] = useState(() => Math.min(Number(start ?? 0), Math.max(words.length - 1, 0)));
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<Assessment | null>(null);
  const [note, setNote] = useState('');
  const capture = useRef(createCapture());
  const starting = useRef<Promise<void> | null>(null);
  const startFailed = useRef(false);
  const graded = useRef(new Set<number>()); // only the first attempt per word moves the schedule
  const w = words[idx];
  const current = useRef(idx);
  current.current = idx;

  async function listen(word = w) {
    const at = idx;
    try {
      setNote('');
      const audio = await wordAudio(word);
      if (current.current === at) await playWav(audio); // don't play a card the user already skipped
    } catch (e) {
      console.warn('[tts]', e);
      if (current.current === at) setNote(`Could not load the reference voice. ${(e as Error)?.message ?? ''}`);
    }
  }

  // Ask for the mic up front so the permission dialog doesn't swallow the first hold-to-talk;
  // on leave: release the mic and stop any playback.
  useEffect(() => {
    void AudioManager.requestRecordingPermissions();
    const cap = capture.current;
    return () => {
      stopPlayback();
      void cap.stop().catch(() => {});
    };
  }, []);

  // Auto-play the model pronunciation when a card appears.
  useEffect(() => {
    if (w) void listen(w);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  function pressIn() {
    setResult(null);
    setNote('');
    setPhase('recording');
    startFailed.current = false;
    starting.current = capture.current.start().catch((e) => {
      startFailed.current = true;
      setNote(String(e?.message ?? e));
      setPhase('idle');
    });
  }

  async function pressOut() {
    await starting.current;
    if (startFailed.current) return; // keep the real mic error on screen
    const { wav, seconds } = await capture.current.stop();
    if (seconds < 0.4) {
      setPhase('idle');
      setNote(`Only ${seconds.toFixed(1)} s recorded — keep holding the button while you speak.`);
      return;
    }
    setPhase('assessing');
    try {
      const r = await assessPronunciation(w, wav);
      if (!r.heard) {
        setNote("Couldn't hear you clearly — speak louder, closer to the mic, and try again.");
        setPhase('idle');
        return; // silence must not count as a failed review
      }
      setResult(r);
      if (!graded.current.has(w.id)) {
        graded.current.add(w.id);
        gradeWord(w, r.score);
      }
    } catch (e) {
      console.warn('[assess]', e);
      setNote(`Could not score that (${seconds.toFixed(1)}s): ${String((e as Error)?.message ?? e).slice(0, 220)}`);
    }
    setPhase('idle');
  }

  function next() {
    stopPlayback();
    setResult(null);
    setNote('');
    if (idx + 1 >= words.length) router.back();
    else setIdx(idx + 1);
  }

  if (!w) {
    return (
      <Screen back label="Review" title="No words">
        <ThemedText themeColor="textSecondary">Nothing left to practice.</ThemedText>
      </Screen>
    );
  }

  const scoreColor: ThemeColor = !result ? 'text' : result.score >= 75 ? 'success' : result.score >= 50 ? 'warn' : 'danger';
  const recording = phase === 'recording';

  return (
    <Screen back label={`${idx + 1} / ${words.length}`}>
      <Mascot
        mood={
          recording ? 'listening' : phase === 'assessing' ? 'connecting' : !result ? 'idle' : result.score >= 75 ? 'happy' : 'encourage'
        }
        scale={result ? 2 : 3}
      />
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText style={isZh(w.lang) ? styles.han : styles.term}>{w.term}</ThemedText>
        {!!w.reading && (
          <ThemedText themeColor="accent" style={styles.reading}>
            {w.reading}
          </ThemedText>
        )}
        <ThemedText style={styles.center}>{w.meaning}</ThemedText>
        {!!w.example && (
          <View style={[styles.example, { borderLeftColor: theme.border }]}>
            <ThemedText type="small">{w.example}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {w.example_meaning}
            </ThemedText>
          </View>
        )}
      </View>

      <View style={styles.tools}>
        <Pressable onPress={() => listen()} style={[styles.listen, { borderColor: theme.border }]}>
          <ThemedText type="smallBold" themeColor="accent">▶ Listen</ThemedText>
        </Pressable>
        {isZh(w.lang) && (
          <Pressable
            onPress={() => router.push({ pathname: './write', params: { word: String(w.id) } } as unknown as Href)}
            style={[styles.listen, { borderColor: theme.border }]}>
            <ThemedText type="smallBold" themeColor="accent">✍ Write</ThemedText>
          </Pressable>
        )}
      </View>

      {result && (
        <View style={styles.result}>
          <ThemedText type="display" themeColor={scoreColor}>
            {result.score}
          </ThemedText>
          {result.syllables ? (
            <>
              <View style={styles.syllables}>
                {result.syllables.map((s, i) => (
                  <View key={i} style={styles.syllable}>
                    <ThemedText themeColor={syllableColor(s)} style={styles.syllableTarget}>
                      {toMarks(s.target)}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {s.heard ? toMarks(s.heard) : '—'}
                    </ThemedText>
                  </View>
                ))}
              </View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                Top: target · Bottom: what you said · green right · yellow wrong tone · red wrong sound
              </ThemedText>
            </>
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Heard: {result.heard}
            </ThemedText>
          )}
          <ThemedText style={styles.center}>{result.feedback}</ThemedText>
        </View>
      )}

      {!!note && (
        <ThemedText type="small" themeColor="danger" style={styles.center}>
          {note}
        </ThemedText>
      )}

      <View style={styles.dock}>
        <Pressable
          disabled={phase === 'assessing'}
          onPressIn={pressIn}
          onPressOut={pressOut}
          accessibilityRole="button"
          accessibilityLabel="Hold to speak"
          style={[
            styles.mic,
            {
              backgroundColor: recording ? theme.danger : theme.accent,
              borderBottomColor: recording ? theme.danger : theme.accentDeep,
              opacity: phase === 'assessing' ? 0.5 : 1,
            },
          ]}>
          <View style={[styles.micDot, { backgroundColor: theme.onAccent }]} />
        </Pressable>
        <ThemedText type="label">
          {recording ? 'Listening… release when done' : phase === 'assessing' ? 'Scoring…' : 'Hold to speak'}
        </ThemedText>
        <Pressable onPress={next} hitSlop={12}>
          <ThemedText type="small" themeColor="textSecondary">
            {idx + 1 >= words.length ? 'Done' : 'Next →'}
          </ThemedText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: Spacing.two, padding: Spacing.four, borderRadius: Radius.card },
  han: { fontFamily: Fonts.serif, fontSize: 64, lineHeight: 80 },
  term: { fontFamily: Fonts.serif, fontSize: 40, lineHeight: 52, textAlign: 'center' },
  reading: { fontSize: 22, lineHeight: 30 },
  example: { alignSelf: 'stretch', borderLeftWidth: 2, paddingLeft: Spacing.three, gap: Spacing.half, marginTop: Spacing.two },
  tools: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
  listen: { borderWidth: 2, borderBottomWidth: 4, borderRadius: Radius.pill, paddingHorizontal: Spacing.four, paddingVertical: Spacing.two },
  result: { alignItems: 'center', gap: Spacing.two },
  syllables: { flexDirection: 'row', gap: Spacing.three, flexWrap: 'wrap', justifyContent: 'center' },
  syllable: { alignItems: 'center' },
  syllableTarget: { fontSize: 20, lineHeight: 28 },
  center: { textAlign: 'center' },
  dock: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  mic: { width: 84, height: 84, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5 },
  micDot: { width: 18, height: 18, borderRadius: 999 },
});
