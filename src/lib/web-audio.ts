// Web stand-in for react-native-audio-api (metro.config.js aliases it on web only).
// Its own web build lacks AudioRecorder and the buffer-queue source, so this covers exactly what
// live.ts / audio-io.ts use, on the browser's Web Audio API + getUserMedia.
// ponytail: ScriptProcessorNode (deprecated but works everywhere incl. iOS Safari); move to AudioWorklet if it
// ever gets removed.

type Ok = { status: 'success' };
const OK: Ok = { status: 'success' };
const fail = (e: unknown) => ({ status: 'error' as const, message: e instanceof Error ? e.message : String(e) });

// iOS only lets audio start inside a user gesture: resume every context on the next tap.
const contexts = new Set<globalThis.AudioContext>();
if (typeof document !== 'undefined') {
  const unlock = () => contexts.forEach((c) => void c.resume().catch(() => {}));
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('touchend', unlock, true);
}
function newContext() {
  const c = new globalThis.AudioContext();
  contexts.add(c);
  void c.resume().catch(() => {});
  return c;
}
let shared: globalThis.AudioContext | null = null;
const sharedContext = () => (shared ??= newContext());

/** Back-to-back playback of decoded chunks (Gemini Live's streamed voice). */
class BufferQueueSource {
  onBufferEnded: ((e: { isLastBufferInQueue: boolean }) => void) | null = null;
  private next = 0;
  private playing = new Set<AudioBufferSourceNode>();
  constructor(private ctx: globalThis.AudioContext) {}
  connect() {}
  start() {}
  enqueueBuffer(buf: globalThis.AudioBuffer) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.ctx.destination);
    this.next = Math.max(this.ctx.currentTime, this.next);
    src.start(this.next);
    this.next += buf.duration;
    this.playing.add(src);
    src.onended = () => {
      if (!this.playing.delete(src)) return; // stopped by stop()
      this.onBufferEnded?.({ isLastBufferInQueue: this.playing.size === 0 });
    };
  }
  stop() {
    const all = [...this.playing];
    this.playing.clear();
    for (const s of all) {
      try {
        s.stop();
      } catch {}
    }
  }
}

export class AudioContext {
  private ctx = newContext();
  get destination() {
    return this.ctx.destination;
  }
  createBuffer(channels: number, length: number, rate: number) {
    return this.ctx.createBuffer(channels, length, rate);
  }
  createBufferSource() {
    return this.ctx.createBufferSource();
  }
  createBufferQueueSource() {
    return new BufferQueueSource(this.ctx);
  }
  async close() {
    contexts.delete(this.ctx);
    await this.ctx.close();
  }
}

export async function decodeAudioData(data: ArrayBuffer) {
  return sharedContext().decodeAudioData(data.slice(0));
}

/** Base64 PCM16 → AudioBuffer (Gemini Live output). */
export async function decodePCMInBase64(b64: string, sampleRate: number, channels = 1) {
  const bin = atob(b64);
  const n = bin.length >> 1;
  const buf = new globalThis.AudioBuffer({ length: Math.max(1, Math.floor(n / channels)), sampleRate, numberOfChannels: channels });
  const out = buf.getChannelData(0);
  for (let i = 0; i < n; i += channels) {
    const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    out[i / channels] = (v >= 0x8000 ? v - 0x10000 : v) / 0x8000;
  }
  return buf;
}

type Chunk = { buffer: { sampleRate: number; getChannelData: (c: number) => Float32Array }; numFrames: number };

/** Mic → fixed-size mono chunks at the requested rate (averaging downsampler). */
export class AudioRecorder {
  private cb: ((c: Chunk) => void) | null = null;
  private opts = { sampleRate: 16000, bufferLength: 1600 };
  private errCb: ((e: unknown) => void) | null = null;
  private stream: MediaStream | null = null;
  private ctx: globalThis.AudioContext | null = null;

  onAudioReady(o: { sampleRate: number; bufferLength: number; channelCount?: number }, cb: (c: Chunk) => void) {
    this.opts = { sampleRate: o.sampleRate, bufferLength: o.bufferLength };
    this.cb = cb;
    return OK;
  }
  clearOnAudioReady() {
    this.cb = null;
  }
  onError(cb: (e: unknown) => void) {
    this.errCb = cb;
  }
  isRecording() {
    return !!this.stream;
  }

  async start() {
    try {
      // Safari: keep voice playback on the loudspeaker while the mic is open.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'play-and-record';
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const ctx = (this.ctx = newContext());
      const src = ctx.createMediaStreamSource(this.stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const mute = ctx.createGain();
      mute.gain.value = 0; // the processor only runs when connected to the output
      src.connect(proc);
      proc.connect(mute);
      mute.connect(ctx.destination);

      const ratio = ctx.sampleRate / this.opts.sampleRate;
      let pending = new Float32Array(this.opts.bufferLength);
      let fill = 0;
      proc.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        // Average each `ratio`-sample window; the <1-sample remainder per callback is dropped (inaudible).
        for (let pos = 0; pos + ratio <= input.length; pos += ratio) {
          let sum = 0;
          let k = 0;
          for (let j = Math.floor(pos); j < Math.floor(pos + ratio); j++, k++) sum += input[j];
          pending[fill++] = k ? sum / k : 0;
          if (fill === pending.length) {
            const chunk = pending;
            this.cb?.({ buffer: { sampleRate: this.opts.sampleRate, getChannelData: () => chunk }, numFrames: chunk.length });
            pending = new Float32Array(this.opts.bufferLength);
            fill = 0;
          }
        }
      };
      return OK;
    } catch (e) {
      this.errCb?.(e);
      return fail(e);
    }
  }

  async stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.ctx) {
      contexts.delete(this.ctx);
      await this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    return OK;
  }
}

export const AudioManager = {
  // The real prompt comes from getUserMedia in AudioRecorder.start().
  requestRecordingPermissions: async () => 'Granted' as const,
  setAudioSessionOptions: () => {},
};

export type AudioBuffer = globalThis.AudioBuffer;
export type AudioBufferSourceNode = globalThis.AudioBufferSourceNode;
export type AudioBufferQueueSourceNode = BufferQueueSource;
