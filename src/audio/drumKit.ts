// Plays the synthesised drum pads through the app's own AudioContext
// (`audioEngine`), separate from alphaTab's. Call from a user-gesture handler:
// the first hit creates the context.

import { audioEngine } from './AudioEngine';
import { playDrumVoice, type DrumVoice } from './drumVoices';

export async function hitDrum(voice: DrumVoice): Promise<void> {
  const current = audioEngine.context;
  // Skip the await when the context is already running, to keep the hit immediate.
  const ctx = current?.state === 'running' ? current : await audioEngine.unlock();
  playDrumVoice(ctx, ctx.destination, voice, ctx.currentTime);
}

/**
 * Delay between scheduling a sound and hearing it, as the browser reports it
 * (base + output latency), in ms. Null before the first hit. Bluetooth and
 * some drivers add delay the browser can't see.
 */
export function drumLatencyMs(): number | null {
  const ctx = audioEngine.context;
  if (!ctx) return null;
  const seconds = (ctx.baseLatency || 0) + (ctx.outputLatency || 0);
  return Math.round(seconds * 1000);
}
