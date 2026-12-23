import { createEmptyCard, fsrs, Rating } from 'ts-fsrs';

import { localMeaning, type Unit } from '@/lib/curriculum';
import { db, localDay, WORD_COLS, type Word } from '@/lib/db';
import { askJson, speak } from '@/lib/gemini';
import { hanChars, writingBest } from '@/lib/hanzi';
import { isZh, LANGUAGES, langName } from '@/lib/languages';
import type { Line } from '@/lib/live-core';
import { scorePinyin, type SyllableResult, targetSyllables } from '@/lib/pinyin-score';
import { getSetting } from '@/lib/settings';
import { displayZh } from '@/lib/zh';

const scheduler = fsrs();
const str = { type: 'string' };
const native = () => getSetting('native');
const target = () => getSetting('target');

type Extracted = {
  title: string;
  words: { term: string; reading: string; meaning: string; example: string; example_meaning: string }[];
};

const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    title: str,
    words: {
      type: 'array',
      items: {
        type: 'object',
        properties: { term: str, reading: str, meaning: str, example: str, example_meaning: str },
        required: ['term', 'reading', 'meaning', 'example', 'example_meaning'],
      },
    },
  },
  required: ['title', 'words'],
};

function extractPrompt(lang: string) {
  const t = langName(lang);
  const n = langName(native());
  const reading = LANGUAGES[lang]?.reading;
  return `Below is a voice-lesson transcript between a ${t} tutor and a learner whose native language is ${n}.
Extract the ${t} words / short phrases worth studying: ones the tutor taught, the learner attempted, or that are clearly useful from this conversation. Skip ultra-basic words unless explicitly taught. At most 15, most useful first.
For each item:
- term: the word or phrase written normally in ${t}${LANGUAGES[lang]?.notes ? ` (${LANGUAGES[lang].notes})` : ''}
- reading: ${reading ?? 'empty string'}
- meaning: short meaning in ${n}
- example: one short, natural ${t} sentence using it
- example_meaning: ${n} translation of the example
title: a 2–6 word ${n} title for the lesson topic.
If no ${t} was practiced, return "words": [].

TRANSCRIPT:
`;
}

/** Persist the transcript first (never lost), then extract vocabulary into today's lesson. */
export function saveSession(lines: Line[], mode: string) {
  const r = db.runSync(
    'INSERT INTO sessions (day, lang, mode, transcript, created_at) VALUES (?, ?, ?, ?, ?)',
    localDay(),
    target(),
    mode,
    JSON.stringify(lines),
    Date.now(),
  );
  return Number(r.lastInsertRowId);
}

/** Insert extracted words into a day's lesson; already-known words are skipped. Returns how many were new. */
function insertWords(day: string, lang: string, words: Extracted['words']) {
  const now = Date.now();
  let added = 0;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  for (const w of words ?? []) {
    let term = str(w?.term);
    let reading = str(w?.reading);
    let example = str(w?.example);
    if (isZh(lang)) {
      // Keep only Han characters: the writing canvas and the pinyin scorer both rely on it.
      term = hanChars(displayZh(term, lang).text).join('');
      reading ||= displayZh(term, lang).pinyin;
      example = displayZh(example, lang).text;
    }
    if (!term) continue;
    const r = db.runSync(
      `INSERT OR IGNORE INTO words (lang, day, term, reading, meaning, example, example_meaning, card, due, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      lang,
      day,
      term,
      reading,
      str(w.meaning),
      example,
      str(w.example_meaning),
      JSON.stringify(createEmptyCard(new Date(now))),
      now,
      now,
    );
    added += r.changes;
  }
  return added;
}

/** End-of-session sweep over the whole transcript: names the lesson and catches anything missed. */
export async function extractWords(sessionId: number) {
  const s = db.getFirstSync<{ day: string; lang: string; transcript: string }>(
    'SELECT day, lang, transcript FROM sessions WHERE id = ?',
    sessionId,
  );
  if (!s) return 0;
  const text = (JSON.parse(s.transcript) as Line[])
    .map((l) => `${l.role === 'tutor' ? 'Tutor' : 'Learner'}: ${l.text}`)
    .join('\n');
  const out = await askJson<Extracted>(extractPrompt(s.lang) + text, EXTRACT_SCHEMA);
  db.runSync('UPDATE sessions SET title = ? WHERE id = ?', String(out.title ?? ''), sessionId);
  return insertWords(s.day, s.lang, out.words);
}

const EXPLICIT_NOTE = `The learner tapped "Save" on this exact line: include EVERY useful word or phrase in it (still skip the most basic ones).\n`;

/** Save words from a snippet into TODAY's lesson — used by live auto-save and the "+ Save" button. */
export async function saveWordsFromText(text: string, explicit = false) {
  const lang = target();
  const out = await askJson<Extracted>((explicit ? EXPLICIT_NOTE : '') + extractPrompt(lang) + text, EXTRACT_SCHEMA);
  return insertWords(localDay(), lang, out.words);
}

/** Native-accent reference audio, generated once then served from the DB (offline, no quota). */
export async function wordAudio(w: Word) {
  if (w.audio) return w.audio;
  const cached = db.getFirstSync<{ audio: string | null }>('SELECT audio FROM words WHERE id = ?', w.id)?.audio;
  if (cached) return (w.audio = cached);
  const audio = await speak(w.term, LANGUAGES[w.lang]?.voice ?? `Native ${langName(w.lang)} speaker, clear and slightly slow`);
  db.runSync('UPDATE words SET audio = ? WHERE id = ?', audio, w.id);
  w.audio = audio;
  return audio;
}

export type Assessment = { score: number; heard: string; syllables?: SyllableResult[]; feedback: string };

/**
 * Mandarin: Gemini only transcribes the pinyin it heard; the score is computed on-device per syllable.
 * Other languages: Gemini transcribes and scores directly.
 */
export async function assessPronunciation(w: Word, wav: string): Promise<Assessment> {
  const n = langName(native());
  const audio = { type: 'audio', data: wav, mime_type: 'audio/wav' };
  if (isZh(w.lang)) {
    const syl = targetSyllables(w.term, w.reading);
    const prompt = `The learner is trying to say the ${langName(w.lang)} word 「${w.term}」 (target: ${syl.join(' ')}).
Transcribe EXACTLY the syllables they actually produced as numbered pinyin (tones 1-4, 5 = neutral), one array item per syllable.
Do NOT correct toward the target: if a tone or sound is off, write what you really heard. Silent or unintelligible → empty array.
feedback: 1–2 short, concrete ${n} sentences on the biggest issue (tone / initial / final) and how to fix it; if it was right, praise briefly.`;
    const out = await askJson<{ heard: string[]; feedback: string }>([{ type: 'text', text: prompt }, audio], {
      type: 'object',
      properties: { heard: { type: 'array', items: str }, feedback: str },
      required: ['heard', 'feedback'],
    });
    const heard = Array.isArray(out.heard) ? out.heard.filter((h) => typeof h === 'string') : [];
    return { ...scorePinyin(syl, heard), heard: heard.join(' '), feedback: String(out.feedback ?? '') };
  }
  const prompt = `The learner is trying to say the ${langName(w.lang)} word or phrase "${w.term}".
heard: transcribe EXACTLY what they actually said, in ${langName(w.lang)} spelling — do NOT correct toward the target. Silent or unintelligible → empty string.
score: 0–100 pronunciation accuracy against a native speaker (sounds, stress, rhythm${LANGUAGES[w.lang]?.reading ? ', tones/pitch where relevant' : ''}); 90+ only if a native would hear nothing off.
feedback: 1–2 short, concrete ${n} sentences on the biggest issue and how to fix it; if it was right, praise briefly.`;
  const out = await askJson<{ heard: string; score: number; feedback: string }>([{ type: 'text', text: prompt }, audio], {
    type: 'object',
    properties: { heard: str, score: { type: 'integer' }, feedback: str },
    required: ['heard', 'score', 'feedback'],
  });
  const score = Math.max(0, Math.min(100, Math.round(Number(out.score) || 0)));
  return { score, heard: String(out.heard ?? '').trim(), feedback: String(out.feedback ?? '') };
}

/** Pronunciation score drives the spaced-repetition schedule. */
export function gradeWord(w: Word, score: number) {
  const rating = score >= 90 ? Rating.Easy : score >= 75 ? Rating.Good : score >= 50 ? Rating.Hard : Rating.Again;
  const { card } = scheduler.next(JSON.parse(w.card), new Date(), rating);
  db.runSync(
    'UPDATE words SET card = ?, due = ?, best_score = MAX(COALESCE(best_score, 0), ?) WHERE id = ?',
    JSON.stringify(card),
    card.due.getTime(),
    score,
    w.id,
  );
}

export type DaySummary = { day: string; count: number; titles: string };

/** Lessons of the language currently being learned, newest first. */
export function listDays(): DaySummary[] {
  return db.getAllSync<DaySummary>(
    `SELECT w.day AS day, COUNT(*) AS count,
            COALESCE((SELECT group_concat(title, ' · ') FROM sessions s
                      WHERE s.day = w.day AND s.lang = w.lang AND title IS NOT NULL AND title != ''), '') AS titles
     FROM words w WHERE w.lang = ? GROUP BY w.day ORDER BY w.day DESC`,
    target(),
  );
}

export const wordsForDay = (day: string) =>
  db.getAllSync<Word>(`SELECT ${WORD_COLS} FROM words WHERE lang = ? AND day = ? ORDER BY id`, target(), day);

export const dueWords = () =>
  db.getAllSync<Word>(`SELECT ${WORD_COLS} FROM words WHERE lang = ? AND due <= ? ORDER BY due LIMIT 30`, target(), Date.now());

export const dueCount = () =>
  db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM words WHERE lang = ? AND due <= ?', target(), Date.now())?.n ?? 0;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-09-29' → 'Tue · Sep 29' */
export function dayLabel(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} · ${MONTHS[m - 1]} ${d}`;
}

// ── Curriculum units (Taiwan Mandarin) ───────────────────────────────────────

const UNIT_LANG = 'zh-TW';

/** Add a unit's words to the vocabulary (joins the FSRS review queue); known words are kept as they are. */
export function startUnit(u: Unit) {
  const n = native();
  return insertWords(
    localDay(),
    UNIT_LANG,
    u.words.map((x) => ({ term: x.trad, reading: x.pinyin, meaning: localMeaning(x, n), example: '', example_meaning: '' })),
  );
}

/** The unit's words as stored rows, in curriculum order (words may have been saved earlier from Talk). */
export function unitWords(u: Unit): Word[] {
  const terms = u.words.map((x) => x.trad);
  const rows = db.getAllSync<Word>(
    `SELECT ${WORD_COLS} FROM words WHERE lang = ? AND term IN (${terms.map(() => '?').join(',')})`,
    UNIT_LANG,
    ...terms,
  );
  const byTerm = new Map(rows.map((r) => [r.term, r]));
  return terms.map((t) => byTerm.get(t)).filter((r): r is Word => !!r);
}

export const PASS = 75;

/** Share of the unit's words spoken (best pronunciation ≥ 75) and written (every character ≥ 75). */
export function unitProgress(u: Unit) {
  const rows = new Map(unitWords(u).map((r) => [r.term, r]));
  const best = writingBest(u.words.flatMap((x) => hanChars(x.trad)));
  let spoken = 0;
  let written = 0;
  for (const x of u.words) {
    if ((rows.get(x.trad)?.best_score ?? 0) >= PASS) spoken++;
    if (hanChars(x.trad).every((c) => (best[c] ?? 0) >= PASS)) written++;
  }
  const n = u.words.length;
  return { spoken, written, n, started: rows.size > 0, ratio: (spoken + written) / (2 * n) };
}
