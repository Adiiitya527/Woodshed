import { useState } from 'react';
import type { BarRange } from '../player/loop';

interface Props {
  barCount: number;
  currentBar: number;
  loop: BarRange | null;
  loopEnabled: boolean;
  picking: boolean;
  pendingStart: number | null;
  /** Returns an error message, or null on success. */
  onSetLoop: (startBar: number, endBar: number) => string | null;
  onToggleEnabled: (enabled: boolean) => void;
  onTogglePicking: (picking: boolean) => void;
  onClear: () => void;
}

export function LoopControl(props: Props) {
  // Re-mount the fields whenever the loop changes elsewhere (e.g. click-to-set),
  // so they show the current loop without syncing state in an effect.
  const key = props.loop ? `${props.loop.startBar}-${props.loop.endBar}` : 'none';
  return <LoopFields key={key} {...props} />;
}

function LoopFields(props: Props) {
  const { loop, barCount } = props;
  const [from, setFrom] = useState(String(loop?.startBar ?? ''));
  const [to, setTo] = useState(String(loop?.endBar ?? ''));
  const [error, setError] = useState<string | null>(null);
  const disabled = barCount === 0;

  const apply = () => {
    const fromBar = from.trim() === '' ? props.currentBar : Number(from);
    const toBar = to.trim() === '' ? fromBar : Number(to);
    setError(props.onSetLoop(fromBar, toBar));
  };

  let pickHint = 'Click a bar for the loop start';
  if (props.pendingStart !== null) pickHint = `From bar ${props.pendingStart}: click the end bar`;

  return (
    <form
      className="control-group"
      // Validation is done by validateBarRange so the message is consistent.
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <span className="label">Loop bars</span>
      <input
        type="number"
        className="bar-input"
        aria-label="Loop from bar"
        min={1}
        max={barCount}
        placeholder="from"
        value={from}
        disabled={disabled}
        onChange={(e) => setFrom(e.target.value)}
      />
      <span>to</span>
      <input
        type="number"
        className="bar-input"
        aria-label="Loop to bar"
        min={1}
        max={barCount}
        placeholder="to"
        value={to}
        disabled={disabled}
        onChange={(e) => setTo(e.target.value)}
      />
      <button type="submit" disabled={disabled}>
        Set loop
      </button>
      <button
        type="button"
        className={props.picking ? 'active' : undefined}
        disabled={disabled}
        onClick={() => props.onTogglePicking(!props.picking)}
        title="Click two bars in the tab to loop between them"
      >
        {props.picking ? 'Cancel picking' : 'Pick bars'}
      </button>
      <label className="toggle">
        <input
          type="checkbox"
          checked={props.loopEnabled}
          disabled={!loop}
          onChange={(e) => props.onToggleEnabled(e.target.checked)}
        />
        Loop on
      </label>
      <button type="button" disabled={!loop} onClick={props.onClear}>
        Clear
      </button>
      {props.picking && <span className="hint">{pickHint}</span>}
      {error && <span className="field-error">{error}</span>}
    </form>
  );
}
