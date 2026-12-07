import { useSyncExternalStore } from 'react';
import { micInput, type MicState } from './MicInput';

/** The shared mic's on/off/error state. */
export function useMicState(): MicState {
  return useSyncExternalStore(micInput.subscribe, micInput.getState);
}
