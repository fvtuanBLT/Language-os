import { findContent } from '@/lib/live-core';
import { getSetting } from '@/lib/settings';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
// Free-tier models, best first. Quota/unknown-model errors fall through to the next one.
const TEXT_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-2.5-flash'];
const TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
const RETRYABLE = new Set([404, 429, 500, 503]);
const TIMEOUT_MS = 45000;

/** Human-readable message for an API error response. */
function explain(status: number, body: string) {
  let msg = body;
  try {
    msg = JSON.parse(body)?.error?.message ?? body;
  } catch {}
  if (status === 400 && /api key/i.test(msg)) return 'Invalid Gemini API key (Settings → Check key).';
  if (status === 403) return 'This key has no access to the Gemini API, or it is blocked.';
  if (status === 429) return 'Free quota used up for now — try again in a few minutes.';
  return `Gemini error ${status}: ${msg.slice(0, 160)}`;
}

async function fetchWithTimeout(url: string, init: RequestInit) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    throw new Error(ctrl.signal.aborted ? 'Gemini took too long to answer — check your connection and try again.' : 'No internet connection.');
  } finally {
    clearTimeout(t);
  }
}

async function interact(models: string[], body: object) {
  const key = getSetting('geminiKey');
  if (!key) throw new Error('No Gemini API key yet (Settings).');
  let last = '';
  for (const model of models) {
    const res = await fetchWithTimeout(`${BASE}/interactions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model, store: false, ...body }),
    });
    if (res.ok) return res.json();
    const text = await res.text();
    console.warn('[gemini]', model, res.status, text.slice(0, 300));
    last = explain(res.status, text);
    if (!RETRYABLE.has(res.status)) break;
  }
  throw new Error(last);
}

/** Structured JSON answer. `input` is a string or a list of content items (text/audio). */
export async function askJson<T>(input: string | object[], schema: object): Promise<T> {
  const res = await interact(TEXT_MODELS, {
    input,
    response_format: { type: 'text', mime_type: 'application/json', schema },
  });
  const text = findContent(res, 'text')?.text;
  if (!text) {
    console.warn('[gemini] no text in', JSON.stringify(res).slice(0, 800));
    throw new Error('Gemini returned an empty answer.');
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    // Some models wrap JSON in prose/code fences despite the schema.
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]) as T;
    throw new Error('Gemini returned an unexpected format.');
  }
}

/** Text → base64 WAV (24 kHz mono PCM16). */
export async function speak(text: string, style: string): Promise<string> {
  const res = await interact(TTS_MODELS, {
    input: [
      {
        type: 'user_input',
        content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }],
      },
    ],
    response_format: { type: 'audio', mime_type: 'audio/wav' },
    generation_config: { speech_config: [{ voice: getSetting('voice') }] },
  });
  const data = findContent(res, 'audio')?.data;
  if (!data) {
    console.warn('[gemini] no audio in', JSON.stringify(res).slice(0, 800));
    throw new Error('Could not generate the voice clip.');
  }
  return data;
}

/** Cheap key check for Settings: lists models (no generation, no quota). */
export async function checkKey(key: string): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(`${BASE}/models?pageSize=1`, { headers: { 'x-goog-api-key': key } });
    return res.ok ? null : explain(res.status, await res.text());
  } catch (e) {
    return (e as Error).message;
  }
}
