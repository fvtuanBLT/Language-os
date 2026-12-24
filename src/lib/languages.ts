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

// Luni's hello when it pops out of the capsule, in the learner's own language.
const HELLO: Record<string, string> = {
  en: 'Hi, {name}!',
  'zh-TW': '你好，{name}！',
  'zh-CN': '你好，{name}！',
  ja: 'こんにちは、{name}さん！',
  ko: '안녕하세요, {name}님!',
  vi: 'Chào {name}!',
  fr: 'Salut, {name} !',
  de: 'Hallo, {name}!',
  es: '¡Hola, {name}!',
  it: 'Ciao, {name}!',
  pt: 'Olá, {name}!',
  ru: 'Привет, {name}!',
  th: 'สวัสดี {name}!',
  id: 'Halo, {name}!',
};

/** "Chào Minh!" — or just the hello when no name is set. */
export const greeting = (lang: string, name: string) => {
  const t = HELLO[lang] ?? HELLO.en;
  return name.trim() ? t.replace('{name}', name.trim()) : t.replace(/[,，、 ]*\{name\}(さん|님)?/, '');
};

/** Mandarin gets the extras: pinyin scoring, character writing, the structured path. */
export const isZh = (code: string) => code.startsWith('zh');
