import type { TrackInfo } from '../player/TabPlayer';

interface Props {
  tracks: TrackInfo[];
  onMute: (index: number, mute: boolean) => void;
  onSolo: (index: number, solo: boolean) => void;
  onVolume: (index: number, volume: number) => void;
  onVisible: (index: number, visible: boolean) => void;
}

export function TrackMixer({ tracks, onMute, onSolo, onVolume, onVisible }: Props) {
  if (tracks.length === 0) return null;
  const visibleCount = tracks.filter((t) => t.visible).length;
  return (
    <table className="mixer">
      <thead>
        <tr>
          <th>Track</th>
          <th title="Show in the notation">Show</th>
          <th title="Mute">M</th>
          <th title="Solo">S</th>
          <th>Volume</th>
        </tr>
      </thead>
      <tbody>
        {tracks.map((t) => (
          <tr key={t.index}>
            <td className="track-name">{t.name}</td>
            <td>
              <input
                type="checkbox"
                aria-label={`Show ${t.name}`}
                checked={t.visible}
                // Keep at least one track on screen.
                disabled={t.visible && visibleCount === 1}
                onChange={(e) => onVisible(t.index, e.target.checked)}
              />
            </td>
            <td>
              <button
                type="button"
                className={`small ${t.mute ? 'active' : ''}`}
                aria-pressed={t.mute}
                aria-label={`Mute ${t.name}`}
                onClick={() => onMute(t.index, !t.mute)}
              >
                M
              </button>
            </td>
            <td>
              <button
                type="button"
                className={`small ${t.solo ? 'active' : ''}`}
                aria-pressed={t.solo}
                aria-label={`Solo ${t.name}`}
                onClick={() => onSolo(t.index, !t.solo)}
              >
                S
              </button>
            </td>
            <td>
              <input
                type="range"
                aria-label={`${t.name} volume`}
                min={0}
                max={1}
                step={0.05}
                value={t.volume}
                onChange={(e) => onVolume(t.index, Number(e.target.value))}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
