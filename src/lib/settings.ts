import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';

// ponytail: Gemini key lives on-device (SecureStore) — fine for a personal sideloaded app.
// If the app is ever shared, mint Live API ephemeral tokens from a tiny Worker instead.
const DEFAULTS = {
  geminiKey: '',
  name: '',
  native: 'en', // language the tutor explains in and meanings are written in
  target: 'zh-TW', // language being learned
  model: 'gemini-3.8-live',
  voice: 'Kore',
  headphones: '0', // '1' = full duplex (barge-in); '0' = mute mic while tutor speaks (no echo on speaker)
  mode: 'bridge',
};
export type SettingKey = keyof typeof DEFAULTS;

// Blank → default (a cleared "Live model" field must not break the session); keys get pasted with stray spaces/newlines.
export const getSetting = (k: SettingKey) => SecureStore.getItem(k)?.trim() || DEFAULTS[k];
export const setSetting = (k: SettingKey, v: string) => SecureStore.setItem(k, v);

/** useState that persists to SecureStore. */
export function useSetting(k: SettingKey) {
  const [v, setV] = useState(() => getSetting(k));
  return [
    v,
    (next: string) => {
      setV(next);
      setSetting(k, next);
    },
  ] as const;
}
