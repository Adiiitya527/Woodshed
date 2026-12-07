import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { model } from '@coderline/alphatab';
import { notesForTrack, upcomingNotesForTrack, type ActiveNote } from '../instruments/activeNotes';
import type { TabPlayer } from './TabPlayer';

export interface ActiveNotes {
  /** Notes sounding now on the track. */
  active: ActiveNote[];
  /** Notes of the next beat on the track (preview). */
  upcoming: ActiveNote[];
}

const NO_BEATS: readonly model.Beat[] = [];
const noopSubscribe = () => () => {};

/** The notes sounding now (and next) on one track, updated as playback moves. */
export function useActiveNotes(player: TabPlayer | null, trackIndex: number | null): ActiveNotes {
  const subscribe = useCallback(
    (onChange: () => void) => player?.onActiveBeats(onChange) ?? noopSubscribe(),
    [player],
  );
  // getActiveBeats() returns the same array until alphaTab reports new beats,
  // so React only re-renders when the beats actually change.
  const beats = useSyncExternalStore(subscribe, () => player?.getActiveBeats() ?? NO_BEATS);

  return useMemo(() => {
    if (trackIndex === null) return { active: [], upcoming: [] };
    return {
      active: notesForTrack(beats, trackIndex),
      upcoming: upcomingNotesForTrack(beats, trackIndex),
    };
  }, [beats, trackIndex]);
}
