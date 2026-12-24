import { levels } from '@/lib/sprite-core';

// Loudness the mascot lip-syncs to. Tutor audio is queued back-to-back, so its envelope is laid on a
// timeline starting when the first chunk plays. ponytail: playhead estimate from Date.now(), not the
// native playback position — fine for a mouth, revisit if drift shows on slow phones.
const WINDOW_MS = 40;
let frames: number[] = [];
let start = 0;
let mic = 0;
let micAt = 0;

/** A decoded chunk of tutor / reference audio that is about to play after whatever is queued. */
export function schedule(samples: Float32Array, sampleRate: number) {
  const now = Date.now();
  if (start + frames.length * WINDOW_MS < now) {
    frames = [];
    start = now;
  }
  for (const l of levels(samples, sampleRate, WINDOW_MS)) frames.push(l);
}

/** Playback was cut (interrupt, skip, stop): close the mouth now. */
export function clear() {
  frames = [];
  start = 0;
}

/** Loudness of the voice playing right now, 0 when silent. */
export function voiceLevel(now = Date.now()) {
  const i = Math.floor((now - start) / WINDOW_MS);
  if (i > 250) {
    frames.splice(0, i); // drop what already played
    start += i * WINDOW_MS;
    return frames[0] ?? 0;
  }
  return i >= 0 && i < frames.length ? frames[i] : 0;
}

export const voicePlaying = (now = Date.now()) => start > 0 && now < start + frames.length * WINDOW_MS;

/** Latest mic buffer (the learner speaking). */
export function setMic(samples: Float32Array) {
  mic = levels(samples, samples.length, 1000)[0] ?? 0; // one window = the whole buffer
  micAt = Date.now();
}

export const micLevel = (now = Date.now()) => (now - micAt < 300 ? mic : 0);
