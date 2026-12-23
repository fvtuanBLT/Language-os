// Pronunciation score computed on-device from "what Gemini heard" vs the target — the LLM only
// transcribes, it never grades. Per syllable: initial 35% + final 35% + tone 30%.
import { convert, pinyin } from 'pinyin-pro';

export type SyllableResult = { target: string; heard: string; initial: boolean; final: boolean; tone: boolean };

const INITIAL = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(.*)$/;

/** 'Shì' / 'shi4' / 'lü3' / 'de' → { base: 'shi', tone: 4 } (neutral tone = 5). */
export function normSyllable(s: string) {
  let t = s.trim().toLowerCase().replace(/u:/g, 'ü');
  if (/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(t)) t = convert(t, { format: 'symbolToNum' }) as string;
  t = t.replace(/ü/g, 'v').replace(/[^a-z0-5]/g, '');
  const m = t.match(/^([a-z]+)([0-5])?$/);
  if (!m) return { base: t, tone: 5 };
  const tone = Number(m[2] ?? 5);
  return { base: m[1], tone: tone === 0 ? 5 : tone };
}

const split = (base: string) => {
  const m = base.match(INITIAL)!;
  return { initial: m[1] ?? '', final: m[2] };
};

/** Target syllables: trust the stored pinyin when it has one syllable per character. */
export function targetSyllables(trad: string, pinyinText: string): string[] {
  const chars = [...trad].filter((c) => /[\u3400-\u9fff]/.test(c)).length;
  const parts = pinyinText.split(/[\s'’\-]+/).filter(Boolean);
  if (parts.length === chars && chars > 0) return parts;
  return pinyin(trad, { toneType: 'num', type: 'array' }).filter((p) => /[a-z]/i.test(p));
}

// ponytail: position-wise alignment; switch to DP alignment if syllable counts often differ.
export function scorePinyin(target: string[], heard: string[]) {
  const syllables: SyllableResult[] = target.map((t, i) => {
    const a = normSyllable(t);
    const h = heard[i] ? normSyllable(heard[i]) : null;
    if (!h) return { target: t, heard: '', initial: false, final: false, tone: false };
    const sa = split(a.base);
    const sh = split(h.base);
    return {
      target: t,
      heard: heard[i],
      initial: sa.initial === sh.initial,
      final: sa.final === sh.final,
      tone: a.tone === h.tone,
    };
  });
  const per = syllables.map((s) => (s.initial ? 35 : 0) + (s.final ? 35 : 0) + (s.tone ? 30 : 0));
  const score = per.length ? Math.round(per.reduce((x, y) => x + y, 0) / per.length) : 0;
  return { score, syllables };
}
