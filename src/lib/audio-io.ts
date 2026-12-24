import {
  type AudioBuffer,
  AudioBufferSourceNode,
  AudioContext,
  AudioManager,
  AudioRecorder,
  decodeAudioData,
} from 'react-native-audio-api';

import { LiveSession } from '@/lib/live';
import { base64ToBytes, pcm16WavBase64 } from '@/lib/live-core';
import * as meter from '@/lib/voice-meter';

let ctx: AudioContext | null = null;
let current: AudioBufferSourceNode | null = null;

export function stopPlayback() {
  try {
    current?.stop();
  } catch {}
  current = null;
  meter.clear();
}

/** Play a base64 WAV clip, cutting off whatever was playing. */
export async function playWav(b64: string) {
  ctx ??= new AudioContext();
  const bytes = base64ToBytes(b64);
  play(await decodeAudioData(bytes.buffer as ArrayBuffer));
}

/** Play raw mono samples (synthesized sound effects). */
export function playSamples(samples: Float32Array<ArrayBuffer>, rate: number) {
  ctx ??= new AudioContext();
  const buf = ctx.createBuffer(1, samples.length, rate);
  buf.copyToChannel(samples, 0);
  play(buf);
}

function play(buf: AudioBuffer) {
  stopPlayback();
  const src = ctx!.createBufferSource();
  src.buffer = buf;
  src.connect(ctx!.destination);
  src.start();
  meter.schedule(buf.getChannelData(0), buf.sampleRate);
  current = src;
}

/** Hold-to-talk capture → base64 WAV. */
export function createCapture() {
  const rec = new AudioRecorder();
  let chunks: Float32Array[] = [];
  let rate = 16000;
  return {
    async start() {
      if (LiveSession.running) throw new Error('A Talk session is running — stop it before practicing.');
      const perm = await AudioManager.requestRecordingPermissions();
      if (perm !== 'Granted') throw new Error('Microphone permission needed (phone Settings → Apps → Language OS → Permissions).');
      chunks = [];
      // The lib reports failures as { status: 'error' } instead of throwing — check every result.
      const ready = rec.onAudioReady({ sampleRate: 16000, bufferLength: 1600, channelCount: 1 }, ({ buffer }) => {
        rate = buffer.sampleRate;
        chunks.push(buffer.getChannelData(0).slice()); // copy: native buffer may be reused
        meter.setMic(buffer.getChannelData(0));
      });
      if (ready.status === 'error') throw new Error(`Mic callback: ${ready.message}`);
      const started = await rec.start();
      if (started.status === 'error') throw new Error(`Mic start: ${started.message}`);
    },
    async stop() {
      if (rec.isRecording()) {
        const stopped = await rec.stop();
        if (stopped.status === 'error') console.warn('[capture] stop', stopped.message);
      }
      rec.clearOnAudioReady(); // after stop, so the last buffers are kept
      const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      return { wav: pcm16WavBase64(all, rate), seconds: all.length / rate };
    },
  };
}
