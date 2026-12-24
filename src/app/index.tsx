import { useKeepAwake } from 'expo-keep-awake';
import { type Href, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Mascot, type Mood } from '@/components/mascot';
import { Summon } from '@/components/summon';
import { SIZE } from '@/lib/sprites';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { unitById } from '@/lib/curriculum';
import { greeting, isZh, LANGUAGES, langName } from '@/lib/languages';
import { playWav } from '@/lib/audio-io';
import { speak } from '@/lib/gemini';
import { extractWords, saveSession, saveWordsFromText } from '@/lib/lesson';
import { hasCJK, type Line } from '@/lib/live-core';
import { LiveSession, type Status } from '@/lib/live';
import { MODES, type Mode, modeHint, modeOf, systemPrompt } from '@/lib/prompts';
import { getSetting, useSetting } from '@/lib/settings';
import { displayZh } from '@/lib/zh';

const MOOD: Record<Status, Mood> = {
  idle: 'idle',
  connecting: 'connecting',
  listening: 'listening',
  speaking: 'speaking',
  error: 'sad',
};

const STATUS_TEXT: Record<Status, string> = {
  idle: 'Tap to start talking',
  connecting: 'Connecting…',
  listening: 'Listening',
  speaking: 'Tutor is speaking',
  error: 'Tap to try again',
};

// ponytail: fixed 15 s batching window keeps auto-save to ~4 calls/min max; tune if free quota bites.
const AUTO_SAVE_MS = 15000;
type LineSave = 'saving' | 'failed' | number; // number = words newly added

function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function Talk() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const [storedMode, setMode] = useSetting('mode');
  const mode = modeOf(storedMode);
  const [target, setTarget] = useState(() => getSetting('target'));
  const { unit: unitId } = useLocalSearchParams<{ unit?: string }>();
  const unit = unitId ? unitById(unitId) : undefined;
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [hello, setHello] = useState('');
  const [saved, setSaved] = useState<{
    state: 'saving' | 'done' | 'failed';
    n?: number;
    id?: number;
  } | null>(null);
  const [autoSaved, setAutoSaved] = useState(0);
  const [lineSaves, setLineSaves] = useState<Record<number, LineSave>>({});
  const session = useRef<LiveSession | null>(null);
  const queue = useRef<string[]>([]); // finished tutor turns waiting for auto-save
  const scanned = useRef(0); // lines already checked for auto-save
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scroll = useRef<ScrollView>(null);
  const live = status !== 'idle' && status !== 'error';
  const chatting = lines.length > 0;
  // Welcome Luni: as big as fits a third of the screen height and the width.
  const welcomeScale = Math.max(2, Math.min(6, Math.floor(Math.min(width - 48, height * 0.3) / (SIZE * 1.2))));

  // The language may have been changed in Settings; never mid-session.
  useFocusEffect(
    useCallback(() => {
      if (!session.current) setTarget(getSetting('target'));
    }, []),
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      void session.current?.stop();
    },
    [],
  );

  /** Auto-save: new words from finished Mandarin turns go straight into the lesson, in small batches. */
  async function flushAuto() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = queue.current.splice(0).join('\n');
    if (!text) return;
    try {
      const n = await saveWordsFromText(text);
      if (n) setAutoSaved((x) => x + n);
    } catch (e) {
      console.warn('[auto-save]', e); // the end-of-session sweep still catches these words
    }
  }

  function onLines(ls: Line[]) {
    setLines(ls);
    for (let i = scanned.current; i < ls.length && ls[i].done; i++) {
      const l = ls[i];
      // Mandarin: skip tutor turns with no Chinese at all (saves quota). Other scripts can't be told apart cheaply.
      if (l.role === 'tutor' && (!isZh(target) || hasCJK(l.text))) {
        const learner = ls[i - 1]?.role === 'user' ? `Learner: ${ls[i - 1].text}\n` : '';
        queue.current.push(`${learner}Tutor: ${l.text}`);
      }
      scanned.current = i + 1;
    }
    if (queue.current.length && !timer.current) timer.current = setTimeout(flushAuto, AUTO_SAVE_MS);
  }

  /** "+ Lưu" on one tutor line. */
  async function saveLine(i: number) {
    setLineSaves((m) => ({ ...m, [i]: 'saving' }));
    try {
      const n = await saveWordsFromText(`Tutor: ${lines[i].text}`, true);
      setLineSaves((m) => ({ ...m, [i]: n }));
      if (n) setAutoSaved((x) => x + n);
    } catch (e) {
      console.warn('[save-line]', e);
      setLineSaves((m) => ({ ...m, [i]: 'failed' }));
    }
  }

  /** Save the finished conversation, then pull its new words into today's lesson. */
  async function extract(id: number) {
    setSaved({ state: 'saving', id });
    try {
      const n = await extractWords(id);
      setSaved({ state: 'done', n });
      if (n) setAutoSaved((x) => x + n);
    } catch (e) {
      console.warn('[extract]', e);
      setSaved({ state: 'failed', id });
    }
  }

  async function finish(finished: Line[]) {
    await flushAuto();
    if (finished.some((l) => l.role === 'user' && l.text.trim())) {
      void extract(saveSession(finished, mode));
    }
  }

  /** Capsule opened: Luni says hi in the learner's own language once the jingle ends. */
  function greet() {
    const native = getSetting('native');
    const text = greeting(native);
    // ponytail: one TTS call per app launch; cache the clip on disk if quota ever bites.
    const clip = speak(
      text,
      `${LANGUAGES[native]?.voice ?? `Native ${langName(native)} speaker`}. Warm, friendly and smiling, ` +
        'greeting a close friend. Speak SLOWLY and clearly, every syllable distinct, with a short pause between the two sentences.',
    ).catch(
      (e) => console.warn('[greet]', e), // no key / offline: the text bubble still says hi
    );
    setTimeout(async () => {
      const b64 = await clip;
      setHello(text);
      if (b64 && !session.current) void playWav(b64);
    }, 1900); // after the 1.6 s summon jingle has fully ended
  }

  async function toggle() {
    if (session.current) {
      const s = session.current;
      session.current = null;
      await s.stop();
      void finish(s.lines);
      return;
    }
    const key = getSetting('geminiKey');
    if (!key) {
      router.push('/settings');
      return;
    }
    setError('');
    setSaved(null);
    setLines([]);
    setAutoSaved(0);
    setLineSaves({});
    queue.current = [];
    scanned.current = 0;
    const s = new LiveSession(
      {
        key,
        model: getSetting('model'),
        voice: getSetting('voice'),
        fullDuplex: getSetting('headphones') === '1',
        system: systemPrompt(mode, getSetting('name'), getSetting('native'), target, unit),
      },
      {
        onLines,
        onStatus: (st, err) => {
          setStatus(st);
          if (err) {
            setError(err);
            if (session.current === s) {
              session.current = null;
              void finish(s.lines);
            }
          }
        },
      },
    );
    session.current = s;
    await s.start();
  }

  return (
    <Screen label={`Talk · ${MODES[mode].label}`} title={langName(target)} scroll={false}>
      {live && <KeepAwake />}

      {!chatting && (
        <View style={[styles.modes, { backgroundColor: theme.backgroundElement }]}>
          {(Object.keys(MODES) as Mode[]).map((m) => {
            const on = m === mode;
            return (
              <Pressable
                key={m}
                disabled={live}
                onPress={() => setMode(m)}
                style={[
                  styles.chip,
                  on && {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                  { opacity: live && !on ? 0.4 : 1 },
                ]}>
                <ThemedText type="smallBold" themeColor={on ? 'accent' : 'textSecondary'}>
                  {MODES[m].label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      )}

      {unit && (
        <View style={[styles.topic, { borderColor: theme.border }]}>
          <ThemedText type="small" style={styles.topicText} numberOfLines={1}>
            Topic: {unit.title} · {unit.zh}
          </ThemedText>
          {!live && (
            <Pressable onPress={() => router.setParams({ unit: undefined })} hitSlop={10}>
              <ThemedText type="small" themeColor="textSecondary">
                ✕
              </ThemedText>
            </Pressable>
          )}
        </View>
      )}

      {/* Big on the welcome screen; once talking it shrinks so the whole transcript and every button stay visible. */}
      <Summon size={SIZE * welcomeScale * 1.2} force={live || chatting} onOpen={greet}>
        <Mascot mood={MOOD[status]} scale={chatting ? 2 : welcomeScale} onPress={toggle} />
      </Summon>
      {!!hello && !chatting && (
        <View style={[styles.hello, { backgroundColor: theme.accentSoft }]}>
          <ThemedText type="smallBold" themeColor="accent" style={styles.center}>
            {hello}
          </ThemedText>
        </View>
      )}
      {!chatting && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          Luni · ftb_vo&apos;s Language Monster
        </ThemedText>
      )}

      <ScrollView
        ref={scroll}
        style={styles.transcript}
        contentContainerStyle={styles.transcriptContent}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {lines.length === 0 ? (
          <ThemedText themeColor="textSecondary" style={[styles.empty, styles.center]}>
            {modeHint(mode, target)}.{'\n'}Just speak naturally — mixing languages is fine.
          </ThemedText>
        ) : (
          lines.map((l, i) => (
            <Utterance key={i} line={l} lang={target} save={lineSaves[i]} onSave={() => saveLine(i)} />
          ))
        )}
      </ScrollView>

      <View style={styles.dock}>
        <Orb status={status} onPress={toggle} />
        <ThemedText type="label">{STATUS_TEXT[status]}</ThemedText>
        {autoSaved > 0 && !saved && (
          <ThemedText type="small" themeColor="accent" onPress={() => router.push('/review' as Href)}>
            Auto-saved {autoSaved} new {autoSaved === 1 ? 'word' : 'words'} to Review
          </ThemedText>
        )}
        {saved && (
          <ThemedText
            type="small"
            themeColor={
              saved.state === 'failed' ? 'danger' : saved.state === 'done' && autoSaved ? 'accent' : 'textSecondary'
            }
            style={styles.center}
            onPress={
              saved.state === 'failed'
                ? () => extract(saved.id!)
                : saved.state === 'done' && autoSaved
                  ? () => router.push('/review' as Href)
                  : undefined
            }>
            {saved.state === 'saving'
              ? 'Saving new words…'
              : saved.state === 'failed'
                ? 'Could not save new words · Retry'
                : autoSaved
                  ? `Saved ${autoSaved} new ${autoSaved === 1 ? 'word' : 'words'} to Review →`
                  : 'No new words this session'}
          </ThemedText>
        )}
        {!!error && (
          <ThemedText type="small" themeColor="danger" style={styles.center}>
            {error}
          </ThemedText>
        )}
      </View>
    </Screen>
  );
}

function Utterance({ line, lang, save, onSave }: { line: Line; lang: string; save?: LineSave; onSave: () => void }) {
  const theme = useTheme();
  const tutor = line.role === 'tutor';
  const zh = tutor && isZh(lang) ? displayZh(line.text, lang) : { text: line.text, pinyin: '' };
  const canSave = tutor && line.done && (!isZh(lang) || !!zh.pinyin);
  const saveLabel =
    save === 'saving'
      ? 'Saving…'
      : save === 'failed'
        ? 'Failed · retry'
        : typeof save === 'number'
          ? save
            ? `✓ +${save} ${save === 1 ? 'word' : 'words'}`
            : '✓ Already saved'
          : '+ Save';
  return (
    <View
      style={[
        styles.line,
        tutor
          ? {
              backgroundColor: theme.backgroundElement,
              alignSelf: 'flex-start',
              borderBottomLeftRadius: 6,
            }
          : {
              backgroundColor: theme.accentSoft,
              alignSelf: 'flex-end',
              borderBottomRightRadius: 6,
            },
      ]}>
      <View style={styles.lineHead}>
        <ThemedText type="label" themeColor={tutor ? 'textSecondary' : 'accent'}>
          {tutor ? 'Luni' : 'You'}
        </ThemedText>
        {canSave && (
          <Pressable
            onPress={onSave}
            disabled={save === 'saving' || typeof save === 'number'}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Save the words in this line">
            <ThemedText
              type="small"
              themeColor={save === 'failed' ? 'danger' : typeof save === 'number' ? 'textSecondary' : 'accent'}>
              {saveLabel}
            </ThemedText>
          </Pressable>
        )}
      </View>
      <ThemedText style={tutor && styles.tutorText}>{zh.text}</ThemedText>
      {!!zh.pinyin && (
        <ThemedText type="small" themeColor="accent">
          {zh.pinyin}
        </ThemedText>
      )}
    </View>
  );
}

function Orb({ status, onPress }: { status: Status; onPress: () => void }) {
  const theme = useTheme();
  const pulse = useSharedValue(1);
  const live = status === 'listening' || status === 'speaking' || status === 'connecting';

  useEffect(() => {
    cancelAnimation(pulse);
    pulse.value = 1;
    if (live) {
      const d = status === 'speaking' ? 450 : 1600;
      pulse.value = withRepeat(withTiming(status === 'speaking' ? 1.18 : 1.1, { duration: d }), -1, true);
    }
  }, [status, live, pulse]);

  const ring = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 2.2 - pulse.value * 1.6,
  }));

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={live ? 'Stop' : 'Start talking'}>
      <View style={styles.orbWrap}>
        <Animated.View style={[styles.ring, { borderColor: theme.accent }, ring]} />
        <View
          style={[
            styles.orb,
            {
              backgroundColor: live ? theme.danger : theme.accent,
              borderBottomColor: live ? theme.danger : theme.accentDeep,
            },
          ]}>
          <View style={[live ? styles.stopGlyph : styles.dotGlyph, { backgroundColor: theme.onAccent }]} />
        </View>
      </View>
    </Pressable>
  );
}

const ORB = 76;
const styles = StyleSheet.create({
  modes: {
    flexDirection: 'row',
    borderRadius: Radius.pill,
    padding: Spacing.one,
    alignSelf: 'flex-start',
  },
  chip: {
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  topicText: { flex: 1 },
  transcript: { flex: 1 },
  transcriptContent: { gap: Spacing.three, paddingVertical: Spacing.two },
  empty: { lineHeight: 26 },
  line: {
    gap: Spacing.one,
    maxWidth: '88%',
    borderRadius: Radius.card,
    padding: Spacing.three,
  },
  lineHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.three,
  },
  tutorText: { fontSize: 18, lineHeight: 28 },
  dock: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  center: { textAlign: 'center' },
  hello: {
    alignSelf: 'center',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  orbWrap: {
    width: ORB + 28,
    height: ORB + 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: ORB + 20,
    height: ORB + 20,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  orb: {
    width: ORB,
    height: ORB,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 5,
  },
  dotGlyph: { width: 18, height: 18, borderRadius: 999 },
  stopGlyph: { width: 18, height: 18, borderRadius: 4 },
});
