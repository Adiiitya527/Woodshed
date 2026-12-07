import { GROOVES, type GrooveId } from '../backing/grooves';

interface Props {
  groove: GrooveId | null;
  disabled: boolean;
  onChange: (groove: GrooveId | null) => void;
}

export function BackingDrumsControl({ groove, disabled, onChange }: Props) {
  return (
    <div className="control-group">
      <label className="toggle" title="Adds a generated drum track that follows the song">
        Backing drums
        <select
          value={groove ?? ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value === '' ? null : (e.target.value as GrooveId))}
        >
          <option value="">Off</option>
          {GROOVES.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
