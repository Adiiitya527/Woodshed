import { formatTime } from '../player/format';

interface Props {
  ready: boolean;
  soundFontProgress: number;
  isPlaying: boolean;
  currentTime: number;
  endTime: number;
  currentBar: number;
  barCount: number;
  onPlayPause: () => void;
  onStop: () => void;
  onSeek: (ms: number) => void;
}

export function TransportBar(props: Props) {
  const { ready, isPlaying, currentTime, endTime } = props;
  return (
    <div className="control-group transport">
      <button
        type="button"
        className="primary"
        onClick={props.onPlayPause}
        disabled={!ready}
        title="Play / pause (Space)"
      >
        {isPlaying ? 'Pause' : 'Play'}
      </button>
      <button type="button" onClick={props.onStop} disabled={!ready}>
        Stop
      </button>
      <input
        type="range"
        className="seek"
        aria-label="Seek"
        min={0}
        max={Math.max(endTime, 1)}
        step={100}
        value={Math.min(currentTime, endTime)}
        disabled={!ready}
        onChange={(e) => props.onSeek(Number(e.target.value))}
      />
      <span className="time">
        {formatTime(currentTime)} / {formatTime(endTime)}
      </span>
      <span className="time">
        Bar {props.currentBar} / {props.barCount}
      </span>
      {!ready && props.barCount > 0 && (
        <span className="muted">Loading sounds… {Math.round(props.soundFontProgress * 100)}%</span>
      )}
    </div>
  );
}
