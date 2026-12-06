import { useRef } from 'react';
import { SUPPORTED_EXTENSIONS } from '../player/fileLoad';

interface Props {
  onFile: (file: File) => void;
  onLoadSample: () => void;
  loading: boolean;
}

export function FileControls({ onFile, onLoadSample, loading }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="control-group">
      <button type="button" onClick={() => inputRef.current?.click()} disabled={loading}>
        Open file…
      </button>
      <button type="button" onClick={onLoadSample} disabled={loading}>
        Sample
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={SUPPORTED_EXTENSIONS.join(',')}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = ''; // allow re-opening the same file
        }}
      />
      {loading && <span className="muted">Loading…</span>}
    </div>
  );
}
