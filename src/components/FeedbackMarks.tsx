import { useEffect, useState } from 'react';
import type { ListenSession, ListenState } from '../feedback/ListenSession';
import { midiToName } from '../instruments/theory';
import type { TabPlayer } from '../player/TabPlayer';

interface Props {
  player: TabPlayer | null;
  session: ListenSession | null;
  /** Re-render when verdicts change. */
  listen: ListenState;
}

const PAD = 3;

/**
 * Rings around the scored notes, drawn over the notation: green hit, red wrong
 * note (with the note heard above it), grey missed. Positioned from alphaTab's
 * bounds lookup; the tab itself isn't re-rendered.
 */
export function FeedbackMarks({ player, session }: Props) {
  // Note positions change whenever alphaTab re-renders (resize, tracks, notation).
  const [, setRenders] = useState(0);
  useEffect(() => player?.onRendered(() => setRenders((n) => n + 1)), [player]);

  if (!player || !session) return null;
  const marks = [];
  for (const [noteId, verdict] of session.getVerdicts()) {
    const note = session.getNote(noteId);
    const rect = note && player.noteRect(note);
    if (!rect) continue;
    marks.push(
      <div
        key={noteId}
        className={`feedback-mark ${verdict.result}`}
        style={{
          left: rect.x - PAD,
          top: rect.y - PAD,
          width: rect.w + 2 * PAD,
          height: rect.h + 2 * PAD,
        }}
      >
        {verdict.result === 'wrong' && verdict.heard !== null && (
          <span className="feedback-heard">{midiToName(verdict.heard)}</span>
        )}
      </div>,
    );
  }
  return (
    <div className="feedback-marks" aria-hidden="true">
      {marks}
    </div>
  );
}
