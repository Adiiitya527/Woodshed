import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { micInput } from '../audio/MicInput';
import type { ListenSession } from '../feedback/ListenSession';
import type { TabPlayer } from '../player/TabPlayer';
import { IDLE_DRILL } from './DrillCoach';
import { DrillSession, type DrillSessionState } from './DrillSession';

const IDLE: DrillSessionState = { ...IDLE_DRILL, message: null };
const noopSubscribe = () => () => {};
const getIdle = () => IDLE;

/** The weak-bar drill for a player and its listen session, and its state. */
export function useDrillSession(
  player: TabPlayer | null,
  listen: ListenSession | null,
): { drill: DrillSession | null; drillState: DrillSessionState } {
  // No side effects in the constructor; attach()/detach() subscribe.
  const drill = useMemo(
    () => (player && listen ? new DrillSession(player, listen, micInput) : null),
    [player, listen],
  );

  useEffect(() => {
    if (!drill) return;
    drill.attach();
    return () => drill.detach();
  }, [drill]);

  const drillState = useSyncExternalStore(
    drill?.subscribe ?? noopSubscribe,
    drill?.getState ?? getIdle,
  );
  return { drill, drillState };
}
