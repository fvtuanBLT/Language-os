import * as OpenCC from 'opencc-js/cn2t';
import { pinyin } from 'pinyin-pro';

import { hasCJK } from '@/lib/live-core';

// Built lazily: constructing the dictionary is the costly part and must not slow app start.
let toTW: ((s: string) => string) | null = null;

/** Mandarin text for display + its pinyin. Taiwan learners see Taiwan Traditional (transcripts may come back Simplified). */
export function displayZh(text: string, lang = 'zh-TW') {
  if (!hasCJK(text)) return { text, pinyin: '' };
  if (lang === 'zh-TW') {
    toTW ??= OpenCC.Converter({ from: 'cn', to: 'twp' });
    text = toTW(text);
  }
  return { text, pinyin: pinyin(text, { toneType: 'symbol', nonZh: 'consecutive' }) };
}
