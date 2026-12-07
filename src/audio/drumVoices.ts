// Synthesised drum sounds built from Web Audio nodes: no sample files, so no
// licences to track. They sound electronic (drum-machine style), not like an
// acoustic kit.

export type DrumVoice =
  'kick' | 'snare' | 'hatClosed' | 'hatOpen' | 'clap' | 'tomHigh' | 'tomLow' | 'crash';

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise, created once per context. */
function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** Gain node with an instant attack and exponential decay to silence. */
function decay(ctx: BaseAudioContext, t: number, peak: number, seconds: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  return g;
}

function noiseBurst(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  filter: { type: BiquadFilterType; frequency: number; Q?: number },
  peak: number,
  seconds: number,
): void {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = filter.type;
  f.frequency.value = filter.frequency;
  if (filter.Q !== undefined) f.Q.value = filter.Q;
  const g = decay(ctx, t, peak, seconds);
  src.connect(f).connect(g).connect(out);
  src.start(t);
  src.stop(t + seconds + 0.05);
}

function pitchedDrop(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  from: number,
  to: number,
  dropSeconds: number,
  peak: number,
  seconds: number,
  type: OscillatorType = 'sine',
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dropSeconds);
  const g = decay(ctx, t, peak, seconds);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

/** Schedules one drum hit at context time `t` into `out`. */
export function playDrumVoice(
  ctx: BaseAudioContext,
  out: AudioNode,
  voice: DrumVoice,
  t: number,
): void {
  switch (voice) {
    case 'kick':
      pitchedDrop(ctx, out, t, 150, 45, 0.12, 1, 0.45);
      break;
    case 'snare':
      noiseBurst(ctx, out, t, { type: 'highpass', frequency: 1000 }, 0.7, 0.2);
      pitchedDrop(ctx, out, t, 220, 180, 0.05, 0.4, 0.12, 'triangle');
      break;
    case 'hatClosed':
      noiseBurst(ctx, out, t, { type: 'highpass', frequency: 7000 }, 0.35, 0.05);
      break;
    case 'hatOpen':
      noiseBurst(ctx, out, t, { type: 'highpass', frequency: 7000 }, 0.3, 0.35);
      break;
    case 'clap':
      // A few quick bursts then a short tail: the "many hands" smear.
      for (const offset of [0, 0.012, 0.024]) {
        noiseBurst(ctx, out, t + offset, { type: 'bandpass', frequency: 1500, Q: 1 }, 0.6, 0.03);
      }
      noiseBurst(ctx, out, t + 0.03, { type: 'bandpass', frequency: 1500, Q: 1 }, 0.5, 0.15);
      break;
    case 'tomHigh':
      pitchedDrop(ctx, out, t, 220, 160, 0.15, 0.8, 0.3);
      break;
    case 'tomLow':
      pitchedDrop(ctx, out, t, 130, 90, 0.2, 0.9, 0.4);
      break;
    case 'crash':
      noiseBurst(ctx, out, t, { type: 'highpass', frequency: 5000 }, 0.35, 1.2);
      break;
  }
}
