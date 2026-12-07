import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { micInput } from '../audio/MicInput';
import type { TabPlayer } from '../player/TabPlayer';
import { DEFAULT_LATENCY_MS, ListenSession, type ListenState } from './ListenSession';

const IDLE: ListenState = {
  trackIndex: null,
  latencyMs: DEFAULT_LATENCY_MS,
  scored: 0,
  hits: 0,
  suggestedLatencyMs: null,
  noteCount: 0,
  skippedChords: 0,
  version: 0,
};
const noopSubscribe = () => () => {};
const getIdle = () => IDLE;

/** The mic feedback session for a player, and its state. */
export function useListenSession(player: TabPlayer | null): {
  session: ListenSession | null;
  listen: ListenState;
} {
  // The constructor has no side effects; start()/stop() subscribe and unsubscribe.
  const session = useMemo(() => (player ? new ListenSession(player, micInput) : null), [player]);

  useEffect(() => {
    if (!session) return;
    session.start();
    return () => session.stop();
  }, [session]);

  const listen = useSyncExternalStore(
    session?.subscribe ?? noopSubscribe,
    session?.getState ?? getIdle,
  );
  return { session, listen };
}
