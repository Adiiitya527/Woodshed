// Microphone input with continuous pitch detection. No React here.
//
// The mic goes into AudioEngine's context through an AnalyserNode, which is
// read every FRAME_MS. Nothing is recorded or sent anywhere.

import { audioEngine } from './AudioEngine';
import { detectPitch, downsample2, rms, type Pitch } from '../pitch/yin';

export interface PitchFrame {
  /** performance.now() when the frame was read (end of the analysed window). */
  time: number;
  /** Signal level, 0–1. */
  level: number;
  /** Detected pitch, or null when quiet or unclear. */
  pitch: Pitch | null;
}

export type MicStatus = 'off' | 'starting' | 'on' | 'error';

export interface MicState {
  status: MicStatus;
  error: string | null;
}

const FRAME_MS = 15;
/** 4096 samples ≈ 85 ms at 48 kHz: two periods of a bass's low E. */
const WINDOW = 4096;
/** Below this level the frame counts as silence (about −46 dBFS). */
export const SILENCE_LEVEL = 0.005;
/** Pitches less periodic than this are ignored. */
const MIN_CLARITY = 0.85;

export class MicInput {
  private state: MicState = { status: 'off', error: null };
  private readonly stateListeners = new Set<() => void>();
  private readonly frameListeners = new Set<(f: PitchFrame) => void>();
  private stream: MediaStream | null = null;
  private nodes: AudioNode[] = [];
  private timer: number | null = null;

  getState = (): MicState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  };

  onFrame(listener: (f: PitchFrame) => void): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }

  /** Asks for mic permission and starts listening. Call from a click handler. */
  async start(): Promise<void> {
    if (this.state.status === 'on' || this.state.status === 'starting') return;
    this.setState({ status: 'starting', error: null });
    try {
      const ctx = await audioEngine.unlock();
      // The browser's voice filters wreck instrument pitch, so turn them off.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      // TypeScript can't see that stop() may have run during the await.
      if ((this.state as MicState).status !== 'starting') {
        // stop() was called while waiting for permission.
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = WINDOW;
      // A silent path to the output keeps the graph running in every browser.
      const mute = ctx.createGain();
      mute.gain.value = 0;
      source.connect(analyser).connect(mute).connect(ctx.destination);
      this.stream = stream;
      this.nodes = [source, analyser, mute];

      const buffer = new Float32Array(WINDOW);
      const halfRate = ctx.sampleRate / 2;
      this.timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        const level = rms(buffer);
        let pitch: Pitch | null = null;
        if (level >= SILENCE_LEVEL) {
          const p = detectPitch(downsample2(buffer), halfRate);
          if (p && p.clarity >= MIN_CLARITY) pitch = p;
        }
        const frame: PitchFrame = { time: performance.now(), level, pitch };
        this.frameListeners.forEach((l) => l(frame));
      }, FRAME_MS);
      this.setState({ status: 'on', error: null });
    } catch (err) {
      this.release();
      this.setState({ status: 'error', error: micErrorMessage(err) });
    }
  }

  stop(): void {
    this.release();
    this.setState({ status: 'off', error: null });
  }

  private release(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.nodes.forEach((n) => n.disconnect());
    this.nodes = [];
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  private setState(state: MicState): void {
    this.state = state;
    this.stateListeners.forEach((l) => l());
  }
}

function micErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError') {
    return 'Microphone access was blocked. Allow it in the address bar, then try again.';
  }
  if (name === 'NotFoundError') return 'No microphone found.';
  if (name === 'NotReadableError') return 'The microphone is in use by another app.';
  if (!navigator.mediaDevices) return 'This page needs https (or localhost) to use the microphone.';
  return `Couldn't start the microphone: ${err instanceof Error ? err.message : String(err)}`;
}

/** App-wide instance. */
export const micInput = new MicInput();
