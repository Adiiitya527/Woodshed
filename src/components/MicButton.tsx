import { micInput } from '../audio/MicInput';
import { useMicState } from '../audio/useMic';

/** Turns the shared microphone on or off, and shows why it failed. */
export function MicButton() {
  const { status, error } = useMicState();
  const on = status === 'on';
  return (
    <span className="mic-button">
      <button
        type="button"
        aria-pressed={on}
        className={on ? 'active' : undefined}
        disabled={status === 'starting'}
        onClick={() => (on ? micInput.stop() : void micInput.start())}
      >
        {status === 'starting' ? 'Starting mic…' : on ? 'Mic on' : 'Mic off'}
      </button>
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
