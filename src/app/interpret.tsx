import { useKeepAwake } from 'expo-keep-awake';
import { type Href, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LanguagePicker } from '@/components/language-picker';
import { Orb } from '@/components/orb';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { detectLang, isZh, langName } from '@/lib/languages';
import { saveWordsFromText } from '@/lib/lesson';
import type { Line } from '@/lib/live-core';
import { LiveSession, type Status } from '@/lib/live';
import { interpreterPrompt } from '@/lib/prompts';
import { getSetting } from '@/lib/settings';
import { displayZh } from '@/lib/zh';

const STATUS_TEXT: Record<Status, string> = {
  idle: 'Tap, then either of you speaks',
  connecting: 'Connecting…',
  listening: 'Listening — speak in either language',
  speaking: 'Translating…',
  error: 'Tap to try again',
};

type Pair = { said: Line; translated?: Line };

/** Each thing someone said, with the interpreter's translation that followed it. */
function toPairs(lines: Line[]): Pair[] {
  const out: Pair[] = [];
  for (const l of lines) {
    if (l.role === 'user') out.push({ said: l });
    else if (out.length && !out[out.length - 1].translated) out[out.length - 1].translated = l;
  }
  return out;
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function Interpret() {
  const theme = useTheme();
  const [a, setA] = useState(() => getSetting('interpA') || getSetting('native'));
  const [b, setB] = useState(() => getSetting('interpB') || getSetting('target'));
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [muted, setMuted] = useState(false);
  const [saved, setSaved] = useState('');
  const session = useRef<LiveSession | null>(null);
  const scroll = useRef<ScrollView>(null);
  const live = status !== 'idle' && status !== 'error';
  const pairs = toPairs(lines);

  useEffect(() => () => void session.current?.stop(), []);

  /** New words in the language being learned go to today's Review lesson. */
  async function saveWords(finished: Line[]) {
    const target = getSetting('target');
    if (![a, b].includes(target) || !finished.some((l) => l.text.trim())) return;
    setSaved('Saving new words…');
    try {
      const text = finished.map((l) => `${l.role === 'user' ? 'Speaker' : 'Interpreter'}: ${l.text}`).join('\n');
      const n = await saveWordsFromText(text);
      setSaved(n ? `Saved ${n} new ${n === 1 ? 'word' : 'words'} to Review →` : '');
    } catch (e) {
      console.warn('[interpret-save]', e);
      setSaved('');
    }
  }

  async function toggle() {
    if (session.current) {
      const s = session.current;
      session.current = null;
      await s.stop();
      void saveWords(s.lines);
      return;
    }
    const key = getSetting('geminiKey');
    if (!key) return router.push('/settings');
    if (LiveSession.running) return setError('A Talk session is running — stop it first.');
    if (a === b) return setError('Pick two different languages.');
    setError('');
    setSaved('');
    setLines([]);
    const s = new LiveSession(
      {
        key,
        model: getSetting('model'),
        voice: getSetting('voice'),
        fullDuplex: getSetting('headphones') === '1',
        system: interpreterPrompt(a, b),
      },
      {
        onLines: setLines,
        onStatus: (st, err) => {
          setStatus(st);
          if (err) {
            setError(err);
            if (session.current === s) session.current = null;
          }
        },
      },
    );
    s.muted = muted;
    session.current = s;
    await s.start();
  }

  function toggleMute() {
    const m = !muted;
    setMuted(m);
    if (session.current) session.current.muted = m;
  }

  return (
    <Screen label="Interpret" title={`${langName(a)} ⇄ ${langName(b)}`} scroll={false}>
      {live && <KeepAwake />}

      {!live && !pairs.length && (
        <View style={styles.pickers}>
          <LanguagePicker k="interpA" label="You speak" fallback={a} row onPick={setA} />
          <LanguagePicker k="interpB" label="They speak" fallback={b} row onPick={setB} />
        </View>
      )}

      <View style={[styles.heads, { borderBottomColor: theme.border }]}>
        <ThemedText type="label" style={styles.col}>
          {langName(a)}
        </ThemedText>
        <ThemedText type="label" style={styles.col}>
          {langName(b)}
        </ThemedText>
      </View>

      <ScrollView
        ref={scroll}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {pairs.length === 0 ? (
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Put the phone between you. Each of you just speaks your own language — Luni hears which one it is, shows
            it, and says the translation for the other person.
          </ThemedText>
        ) : (
          pairs.map((p, i) => <PairCard key={i} pair={p} a={a} b={b} />)
        )}
      </ScrollView>

      <View style={styles.dock}>
        <View style={styles.dockRow}>
          <View style={styles.side} />
          <Orb status={status} onPress={toggle} />
          <Pressable
            onPress={toggleMute}
            hitSlop={10}
            accessibilityRole="switch"
            accessibilityState={{ checked: !muted }}
            accessibilityLabel="Speak translations aloud"
            style={[styles.side, styles.mute, { borderColor: theme.border }]}>
            <ThemedText type="smallBold" themeColor={muted ? 'textSecondary' : 'accent'}>
              {muted ? '🔇 Off' : '🔊 On'}
            </ThemedText>
          </Pressable>
        </View>
        <ThemedText type="label">{STATUS_TEXT[status]}</ThemedText>
        {!!saved && (
          <ThemedText type="small" themeColor="success" onPress={() => router.push('/review' as Href)}>
            {saved}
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

/** One exchange: what was said sits in its language's column, the translation in the other. */
function PairCard({ pair, a, b }: { pair: Pair; a: string; b: string }) {
  const theme = useTheme();
  const t = pair.translated;
  const fromTranslation = t && detectLang(t.text, a, b);
  const saidIn = detectLang(pair.said.text, a, b) ?? (fromTranslation ? (fromTranslation === a ? b : a) : a);
  const cell = (lang: string) => {
    const line = lang === saidIn ? pair.said : t;
    if (!line) return <ThemedText themeColor="textSecondary">…</ThemedText>;
    const zh = isZh(lang) ? displayZh(line.text, lang) : { text: line.text, pinyin: '' };
    const original = line === pair.said;
    return (
      <>
        <ThemedText type={original ? 'default' : 'smallBold'} themeColor={original ? 'text' : 'accent'}>
          {zh.text}
        </ThemedText>
        {!!zh.pinyin && (
          <ThemedText type="small" themeColor="textSecondary">
            {zh.pinyin}
          </ThemedText>
        )}
      </>
    );
  };
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.col}>{cell(a)}</View>
      <View style={[styles.divider, { backgroundColor: theme.border }]} />
      <View style={styles.col}>{cell(b)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  pickers: { gap: Spacing.three },
  heads: { flexDirection: 'row', gap: Spacing.three, paddingBottom: Spacing.two, borderBottomWidth: 1 },
  col: { flex: 1, gap: Spacing.one },
  list: { flex: 1 },
  listContent: { gap: Spacing.three, paddingVertical: Spacing.two },
  card: { flexDirection: 'row', gap: Spacing.three, borderRadius: Radius.card, padding: Spacing.three },
  divider: { width: 1 },
  center: { textAlign: 'center' },
  dock: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  dockRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.four },
  side: { width: 76 },
  mute: { borderWidth: 1, borderRadius: Radius.pill, paddingVertical: Spacing.two, alignItems: 'center' },
});
