import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import { INITIAL_STATE, TabPlayer, type TabPlayerState } from './TabPlayer';

const noopSubscribe = () => () => {};
const getInitialState = () => INITIAL_STATE;

/**
 * Creates a TabPlayer bound to the given elements once they are mounted, and
 * returns it with its current state. The player is destroyed on unmount.
 */
export function useTabPlayer(
  renderRef: RefObject<HTMLElement | null>,
  scrollRef: RefObject<HTMLElement | null>,
): { player: TabPlayer | null; state: TabPlayerState } {
  const [player, setPlayer] = useState<TabPlayer | null>(null);

  useEffect(() => {
    const renderEl = renderRef.current;
    const scrollEl = scrollRef.current;
    if (!renderEl || !scrollEl) return;
    const p = new TabPlayer(renderEl, scrollEl);
    // alphaTab needs the DOM element, so the player can only exist after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlayer(p);
    return () => {
      p.destroy();
      setPlayer(null);
    };
  }, [renderRef, scrollRef]);

  const state = useSyncExternalStore(
    player?.subscribe ?? noopSubscribe,
    player?.getState ?? getInitialState,
  );
  return { player, state };
}
