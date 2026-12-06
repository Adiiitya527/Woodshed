import { formatSpeed, MAX_SPEED, MIN_SPEED, SPEED_PRESETS, SPEED_STEP } from '../player/speed';

interface Props {
  speed: number;
  onChange: (speed: number) => void;
}

export function SpeedControl({ speed, onChange }: Props) {
  return (
    <div className="control-group">
      <label htmlFor="speed">Speed</label>
      <input
        id="speed"
        type="range"
        min={MIN_SPEED}
        max={MAX_SPEED}
        step={SPEED_STEP}
        value={speed}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="value">{formatSpeed(speed)}</span>
      {SPEED_PRESETS.map((p) => (
        <button
          key={p}
          type="button"
          className={p === speed ? 'active' : undefined}
          onClick={() => onChange(p)}
        >
          {formatSpeed(p)}
        </button>
      ))}
    </div>
  );
}
