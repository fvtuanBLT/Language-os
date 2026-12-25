// Languages the tutor can teach / explain in. Add one by adding an entry — Gemini handles the rest.
// reading: what to store as the pronunciation aid (omit for Latin-script languages).
// voice: style hint for the reference-pronunciation TTS. notes: extra rules for the live tutor.
type Lang = { name: string; reading?: string; voice: string; notes?: string };

export const LANGUAGES: Record<string, Lang> = {
  en: { name: 'English', voice: 'Native English speaker, clear and slightly slow, like a teacher modelling a word' },
  'zh-TW': {
    name: 'Mandarin (Taiwan)',
    reading: 'pinyin with tone marks, ONE syllable per character separated by spaces, Taiwan pronunciation (e.g. 垃圾 → "lè sè")',
    voice: 'Native Taiwanese Mandarin speaker, Taiwan accent, clear and slightly slow, like a teacher modelling a word',
    notes:
      'Use TAIWAN Mandarin: Taiwan vocabulary (捷運, 腳踏車, 計程車, 便利商店, 影片, 軟體, 網路), Taiwan pronunciation, and Traditional characters in any written form.',
  },
  'zh-CN': {
    name: 'Mandarin (Mainland)',
    reading: 'pinyin with tone marks, ONE syllable per character separated by spaces',
    voice: 'Native Mandarin speaker, standard Beijing accent, clear and slightly slow, like a teacher modelling a word',
    notes: 'Use standard Mainland Mandarin and Simplified characters in any written form.',
  },
  ja: { name: 'Japanese', reading: 'hiragana reading', voice: 'Native Japanese speaker, standard Tokyo accent, clear and slightly slow' },
  ko: { name: 'Korean', reading: 'Revised Romanization', voice: 'Native Korean speaker, Seoul accent, clear and slightly slow' },
  vi: { name: 'Vietnamese', voice: 'Native Vietnamese speaker, clear and slightly slow' },
  fr: { name: 'French', voice: 'Native French speaker from Paris, clear and slightly slow' },
  de: { name: 'German', voice: 'Native German speaker, standard accent, clear and slightly slow' },
  es: { name: 'Spanish', voice: 'Native Spanish speaker, clear and slightly slow' },
  it: { name: 'Italian', voice: 'Native Italian speaker, clear and slightly slow' },
  pt: { name: 'Portuguese', voice: 'Native Brazilian Portuguese speaker, clear and slightly slow' },
  ru: { name: 'Russian', reading: 'Latin transliteration with the stressed vowel marked', voice: 'Native Russian speaker, clear and slightly slow' },
  th: { name: 'Thai', reading: 'RTGS romanization with tone marks', voice: 'Native Thai speaker, Bangkok accent, clear and slightly slow' },
  id: { name: 'Indonesian', voice: 'Native Indonesian speaker, clear and slightly slow' },
};

export const langName = (code: string) => LANGUAGES[code]?.name ?? code;

// Luni's hello when it pops out of the capsule, from Luni and the author, in the learner's own language.
const HELLO: Record<string, string> = {
  en: 'Hello from Luni and Ftb_vo! Have a wonderful day.',
  'zh-TW': 'Luni 和 Ftb_vo 跟你說哈囉！祝你有美好的一天。',
  'zh-CN': 'Luni 和 Ftb_vo 向你问好！祝你有美好的一天。',
  ja: 'Luni と Ftb_vo から、こんにちは！素敵な一日を。',
  ko: 'Luni와 Ftb_vo가 인사드려요! 즐거운 하루 보내세요.',
  vi: 'Luni và Ftb_vo xin chào, chúc bạn một ngày vui vẻ.',
  fr: 'Luni et Ftb_vo vous disent bonjour ! Passez une belle journée.',
  de: 'Hallo von Luni und Ftb_vo! Hab einen schönen Tag.',
  es: '¡Luni y Ftb_vo te saludan! Que tengas un día feliz.',
  it: 'Ciao da Luni e Ftb_vo! Buona giornata.',
  pt: 'Olá, Luni e Ftb_vo te cumprimentam! Tenha um ótimo dia.',
  ru: 'Привет от Luni и Ftb_vo! Хорошего тебе дня.',
  th: 'Luni และ Ftb_vo ขอทักทาย ขอให้มีวันที่สดใสนะ',
  id: 'Halo dari Luni dan Ftb_vo! Semoga harimu menyenangkan.',
};

export const greeting = (lang: string) => HELLO[lang] ?? HELLO.en;

/** Mandarin gets the extras: pinyin scoring, character writing, the structured path. */
export const isZh = (code: string) => code.startsWith('zh');

// Which of two languages a transcript line is in, from its script. Latin-vs-Latin pairs fall back to Vietnamese
// diacritics; anything else undecidable returns null. ponytail: script heuristic, ask Gemini to tag lines if
// two same-script languages (e.g. French ⇄ Spanish) start landing in the wrong column.
const SCRIPT: Record<string, RegExp> = {
  'zh-TW': /\p{Script=Han}/u,
  'zh-CN': /\p{Script=Han}/u,
  ja: /[\p{Script=Hiragana}\p{Script=Katakana}]/u,
  ko: /\p{Script=Hangul}/u,
  ru: /\p{Script=Cyrillic}/u,
  th: /\p{Script=Thai}/u,
  vi: /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/iu,
};

export function detectLang(text: string, a: string, b: string): string | null {
  const hit = (l: string) => SCRIPT[l]?.test(text) ?? false;
  // Japanese text also contains Han: kana decides first.
  for (const l of [a, b].sort((x) => (x === 'ja' ? -1 : 1))) if (hit(l)) return l;
  const latin = /\p{Script=Latin}/u.test(text);
  if (!latin) return null;
  const aLatin = !SCRIPT[a] || a === 'vi';
  const bLatin = !SCRIPT[b] || b === 'vi';
  if (aLatin && !bLatin) return a;
  if (bLatin && !aLatin) return b;
  return null; // two Latin languages and no Vietnamese marks to tell them apart
}
