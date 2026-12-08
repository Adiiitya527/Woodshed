import type { ListenSession, ListenState } from '../feedback/ListenSession';
import type { DrillSessionState } from '../practice/DrillSession';
import { barScores } from '../practice/weakBars';

interface Props {
  barCount: number;
  session: ListenSession | null;
  /** Re-render when results change. */
  listen: ListenState;
  drill: DrillSessionState;
  onPickBar: (bar: number) => void;
}

function grade(accuracy: number | undefined): string {
  if (accuracy === undefined) return 'none';
  if (accuracy >= 0.9) return 'good';
  if (accuracy >= 0.7) return 'ok';
  return 'weak';
}

/** One cell per bar, coloured by recent accuracy. Click a bar to loop it. */
export function BarStrip({ barCount, session, drill, onPickBar }: Props) {
  if (!session || barCount === 0) return null;
  // Show every bar with any complete pass; the drill itself needs a few more notes.
  const scores = new Map(
    barScores(session.getRecentPasses(), 1).map((s) => [s.barIndex, s] as const),
  );
  if (scores.size === 0) return null;
  const span = drill.phase === 'drilling' ? drill.span : null;
  const done = new Set(drill.doneBars);

  return (
    <div className="bar-strip" role="group" aria-label="Accuracy per bar">
      {Array.from({ length: barCount }, (_, i) => {
        const s = scores.get(i);
        const inDrill = span !== null && i >= span.startBar && i <= span.endBar;
        const classes = [
          'bar-cell',
          grade(s?.accuracy),
          inDrill && 'drilling',
          done.has(i) && 'done',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={i}
            type="button"
            className={classes}
            onClick={() => onPickBar(i + 1)}
            title={
              s
                ? `Bar ${i + 1}: ${Math.round(s.accuracy * 100)}% of ${s.attempts} notes (last passes). Click to loop it.`
                : `Bar ${i + 1}: not scored yet. Click to loop it.`
            }
          >
            {i + 1}
          </button>
        );
      })}
    </div>
  );
}
