import {
  AudioBufferQueueSourceNode,
  AudioContext,
  AudioManager,
  AudioRecorder,
  decodePCMInBase64,
} from 'react-native-audio-api';

import { appendFragment, classifyClose, closeLines, floatToPcm16Base64, type Line, utf8Decode } from '@/lib/live-core';
import * as meter from '@/lib/voice-meter';

const WS_URL =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const OUT_RATE = 24000;
// Free-tier Live models, each with its own quota. The user's chosen model goes first.
const FALLBACK_MODELS = ['gemini-3.8-live', 'gemini-3.1-flash-live-preview', 'gemini-2.5-flash-native-audio-preview-12-2025'];
const BACKOFF_MS = [800, 1500, 3000, 6000, 10000];
const SETUP_TIMEOUT_MS = 15000;

export type Status = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';
type Config = { key: string; model: string; voice: string; system: string; fullDuplex: boolean };
type Events = { onLines: (l: Line[]) => void; onStatus: (s: Status, err?: string) => void };

/**
 * One continuous voice conversation with Gemini Live.
 * mic (PCM16) → WebSocket → audio chunks → speaker, plus both-side transcripts.
 * Survives the ~10 min connection limit (session resumption + context compression),
 * retries transient drops with backoff, and falls through to the next free Live model on quota errors.
 */
export class LiveSession {
  /** Only one mic user at a time (Talk vs hold-to-talk practice). */
  static running = false;

  private ws: WebSocket | null = null;
  private recorder = new AudioRecorder();
  private ctx: AudioContext | null = null;
  private queue: AudioBufferQueueSourceNode | null = null;
  private pending = 0; // queued tutor audio buffers not yet played
  private modelTurn = false; // tutor is mid-turn (audio may still be streaming in)
  private handle: string | null = null;
  private active = false;
  private retries = 0;
  private setupTimer: ReturnType<typeof setTimeout> | undefined;
  private models: string[];
  private chain: Promise<void> = Promise.resolve(); // messages are handled strictly in order
  lines: Line[] = [];
  /** Interpret tab's mute: keep transcribing/translating, skip playing the voice. */
  muted = false;

  constructor(
    private cfg: Config,
    private ev: Events,
  ) {
    this.models = [cfg.model, ...FALLBACK_MODELS.filter((m) => m !== cfg.model)];
  }

  async start() {
    const perm = await AudioManager.requestRecordingPermissions();
    if (perm !== 'Granted') return this.fail('Microphone permission needed: phone Settings → Apps → Language OS → Permissions.');
    this.active = true;
    LiveSession.running = true;
    this.ctx = new AudioContext({ sampleRate: OUT_RATE });
    const ready = this.recorder.onAudioReady({ sampleRate: 16000, bufferLength: 1600, channelCount: 1 }, ({ buffer }) => {
      meter.setMic(buffer.getChannelData(0));
      const tutorTalking = this.pending > 0 || this.modelTurn;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || (tutorTalking && !this.cfg.fullDuplex)) return;
      this.send({
        realtimeInput: {
          audio: {
            mimeType: `audio/pcm;rate=${buffer.sampleRate}`,
            data: floatToPcm16Base64(buffer.getChannelData(0)),
          },
        },
      });
    });
    if (ready.status === 'error') return this.fail(`Could not open the microphone: ${ready.message}`);
    this.recorder.onError((e) => void this.fail(`Microphone error: ${JSON.stringify(e)}`));
    this.connect();
  }

  async stop() {
    this.active = false;
    LiveSession.running = false;
    this.ws?.close();
    this.ws = null;
    this.recorder.clearOnAudioReady();
    if (this.recorder.isRecording()) await this.recorder.stop();
    this.flushAudio();
    await this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.lines = closeLines(this.lines);
    this.ev.onLines(this.lines);
    this.ev.onStatus('idle');
  }

  private system() {
    // After switching model the old resumption handle is useless — carry the conversation over as text.
    if (this.handle || this.lines.length === 0) return this.cfg.system;
    const recent = this.lines
      .slice(-12)
      .map((l) => `${l.role === 'tutor' ? 'Tutor' : 'Learner'}: ${l.text}`)
      .join('\n');
    return `${this.cfg.system}\n\nThe conversation so far (continue it naturally, do not restart or greet again):\n${recent}`;
  }

  private connect() {
    this.ev.onStatus('connecting');
    const ws = new WebSocket(`${WS_URL}?key=${encodeURIComponent(this.cfg.key)}`);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    ws.onopen = () =>
      this.send({
        setup: {
          model: `models/${this.models[0]}`,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.cfg.voice } } },
          },
          systemInstruction: { parts: [{ text: this.system() }] },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          contextWindowCompression: { slidingWindow: {} },
          sessionResumption: this.handle ? { handle: this.handle } : {},
        },
      });
    ws.onmessage = (e) => {
      let m: any;
      try {
        m = JSON.parse(typeof e.data === 'string' ? e.data : utf8Decode(new Uint8Array(e.data)));
      } catch {
        return; // ignore a malformed frame rather than killing the session
      }
      this.chain = this.chain.then(() => this.onMessage(m)).catch((err) => console.warn('[live]', err));
    };
    ws.onerror = () => {}; // onclose follows with the useful code/reason
    ws.onclose = (e) => onClose(e.code, e.reason ?? '');
    // A socket that never opens or never answers setup would otherwise sit on "Connecting…" forever.
    clearTimeout(this.setupTimer);
    this.setupTimer = setTimeout(() => {
      if (this.ws !== ws || !this.active) return;
      ws.onclose = null;
      try {
        ws.close();
      } catch {}
      onClose(0, 'setup timeout');
    }, SETUP_TIMEOUT_MS);
    const onClose = (code: number, reason: string) => {
      if (this.ws !== ws || !this.active) return;
      const kind = classifyClose(code, reason);
      console.warn('[live] closed', code, reason, kind);
      if (kind === 'key') {
        void this.fail('Invalid Gemini API key. Go to Settings → paste the key again → tap "Check key".');
        return;
      }
      if (kind === 'quota' || kind === 'model') {
        if (this.models.length > 1) {
          this.models.shift();
          this.handle = null;
          this.retries = 0;
          this.connect();
          return;
        }
        void this.fail(
          kind === 'quota'
            ? 'Free Gemini Live quota is used up on every model. Wait a little (per-minute limit) or until the daily reset.'
            : 'Live model not found. Go to Settings → clear "Live model" to use the default.',
        );
        return;
      }
      if (this.retries < BACKOFF_MS.length) {
        const delay = BACKOFF_MS[this.retries++];
        setTimeout(() => this.active && this.ws === ws && this.connect(), delay);
        return;
      }
      void this.fail(`Could not reach Gemini (${this.models[0]}: ${code} ${reason || 'no reason given'}). Check your connection and tap to try again.`);
    };
  }

  private async onMessage(m: any) {
    if (!this.active) return;
    if (m.setupComplete) {
      clearTimeout(this.setupTimer);
      this.retries = 0;
      if (!this.recorder.isRecording()) {
        const r = await this.recorder.start();
        if (r.status === 'error') return this.fail(`Could not start the microphone: ${r.message}`);
      }
      this.ev.onStatus('listening');
    }
    if (m.sessionResumptionUpdate?.resumable && m.sessionResumptionUpdate.newHandle) {
      this.handle = m.sessionResumptionUpdate.newHandle;
    }
    if (m.goAway) this.ws?.close(); // onclose reconnects with the latest handle

    const sc = m.serverContent;
    if (!sc) return;
    if (sc.inputTranscription?.text) this.push('user', sc.inputTranscription.text);
    if (sc.outputTranscription?.text) this.push('tutor', sc.outputTranscription.text);
    for (const p of sc.modelTurn?.parts ?? []) {
      if (p.inlineData?.data) {
        this.modelTurn = true;
        await this.play(p.inlineData.data);
      }
    }
    if (sc.interrupted) this.flushAudio();
    if (sc.interrupted || sc.turnComplete) {
      this.modelTurn = false;
      if (this.pending === 0 && this.active) this.ev.onStatus('listening');
      this.lines = closeLines(this.lines);
      this.ev.onLines(this.lines);
    }
  }

  private push(role: 'user' | 'tutor', text: string) {
    this.lines = appendFragment(this.lines, role, text);
    this.ev.onLines(this.lines);
  }

  private async play(b64: string) {
    if (!this.ctx || this.muted) return;
    const buf = await decodePCMInBase64(b64, OUT_RATE, 1);
    const ctx = this.ctx;
    if (!ctx || !this.active) return; // session stopped while decoding
    if (!this.queue) {
      const q = ctx.createBufferQueueSource();
      q.connect(ctx.destination);
      q.onBufferEnded = ({ isLastBufferInQueue }) => {
        if (this.queue !== q) return; // a flushed queue must not touch the new one's counter
        this.pending = Math.max(0, this.pending - 1);
        if (isLastBufferInQueue) {
          this.queue = null;
          this.pending = 0;
          if (this.active && !this.modelTurn) this.ev.onStatus('listening');
        }
      };
      q.start(0, 0); // explicit offset: the lib's default (-1) fails its own range check
      this.queue = q;
    }
    this.queue.enqueueBuffer(buf);
    meter.schedule(buf.getChannelData(0), OUT_RATE);
    if (this.pending++ === 0) this.ev.onStatus('speaking');
  }

  private flushAudio() {
    const q = this.queue;
    this.queue = null;
    this.pending = 0;
    meter.clear();
    try {
      q?.stop();
    } catch {}
    if (this.active) this.ev.onStatus('listening');
  }

  private send(obj: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  private async fail(msg: string) {
    await this.stop();
    this.ev.onStatus('error', msg);
  }
}
