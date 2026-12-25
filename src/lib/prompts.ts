import type { Unit } from '@/lib/curriculum';
import { LANGUAGES, langName } from '@/lib/languages';

export const MODES = {
  bridge: { label: 'Bridge', hint: 'Chat in your own language and pick up {target} phrases as you go' },
  immersion: { label: 'Immersion', hint: 'Talk only in {target} — the tutor helps when you get stuck' },
} as const;
export type Mode = keyof typeof MODES;

/** Stored mode → current mode (older versions had 'english' / 'mandarin'). */
export const modeOf = (v: string): Mode => (v in MODES ? (v as Mode) : 'immersion');

export const modeHint = (mode: Mode, target: string) => MODES[mode].hint.replace('{target}', langName(target));

function base(native: string, target: string) {
  const n = langName(native);
  const t = langName(target);
  return [
    `You are a warm, sharp private language tutor in a live VOICE conversation.
The learner's native language is ${n}. They are learning ${t}.
Voice rules: speak in short turns (1–3 sentences), no lists, no markdown, never read out symbols. Keep the conversation flowing — always end with a natural question or prompt.
The learner may mix ${n}, ${t} and other languages in one sentence; understand the full meaning and never reset context.`,
    LANGUAGES[target]?.notes,
  ]
    .filter(Boolean)
    .join('\n');
}

function modePrompt(mode: Mode, native: string, target: string) {
  const n = langName(native);
  const t = langName(target);
  if (mode === 'bridge') {
    return `Mode: ${n} → ${t} bridge.
Chat mostly in ${n} about the learner's real life. Each turn, pick at most ONE genuinely useful ${t} expression tied to what they just said. Say it slowly and clearly, give its meaning briefly, and invite them to say it back.
When they repeat, give specific, kind pronunciation feedback (sounds, stress, tones where relevant), then continue the conversation. Gradually use more ${t} as they succeed. Do not translate everything mechanically.`;
  }
  return `Mode: ${t} immersion.
Speak ${t} like a friendly native speaker, adapting to the learner's level (start simple and slow). Switch to a short ${n} explanation only when they are stuck or ask.
Do NOT correct every sentence — gently recast errors that repeat or block meaning, and push for richer, more natural phrasing now and then.`;
}

function unitPrompt(u: Unit) {
  const words = u.words.map((w) => `${w.trad} (${w.pinyin}, ${w.en})`).join(', ');
  const patterns = u.patterns.map((p) => p.zh).join(' / ');
  return `Today's lesson topic: "${u.title}" (${u.zh}). Goal: ${u.goal}
Target words: ${words}.
Target sentence patterns: ${patterns}.
Steer the conversation into realistic situations on this topic so the learner has to USE these words and patterns out loud. Bring in the ones they haven't used yet; praise briefly when they use one correctly.`;
}

export function systemPrompt(mode: Mode, name: string, native: string, target: string, unit?: Unit) {
  return [base(native, target), name && `The learner's name is ${name}.`, modePrompt(mode, native, target), unit && unitPrompt(unit)]
    .filter(Boolean)
    .join('\n\n');
}

/** Interpret tab: a two-way live interpreter, not a tutor. */
export function interpreterPrompt(a: string, b: string) {
  const [A, B] = [langName(a), langName(b)];
  const notes = [a, b].map((l) => LANGUAGES[l]?.notes).filter(Boolean);
  return [
    `You are a live two-way interpreter between two people: one speaks ${A}, the other speaks ${B}.`,
    `Every time someone finishes speaking, detect which of the two languages they used and say the translation in the OTHER one: ${A} → ${B}, ${B} → ${A}.`,
    'Translate faithfully and naturally: keep the speaker\'s person ("I" stays "I"), tone, names and numbers. Short, spoken style.',
    'Output ONLY the translation. Never answer questions yourself, never add comments, greetings, explanations or "they said". If speech is unclear or not in either language, stay silent.',
    ...notes,
  ].join('\n');
}
