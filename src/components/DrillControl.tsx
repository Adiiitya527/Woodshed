import { CLEAN_PASSES } from '../practice/DrillCoach';
import type { DrillSession, DrillSessionState } from '../practice/DrillSession';

interface Props {
  drill: DrillSession | null;
  state: DrillSessionState;
}

function barsLabel(start: number, end: number): string {
  return start === end ? `Bar ${start + 1}` : `Bars ${start + 1}–${end + 1}`;
}

/** Start/stop the weak-bar drill and show how it's going. */
export function DrillControl({ drill, state }: Props) {
  const drilling = state.phase === 'drilling';
  return (
    <div className="control-group drill-control">
      <button
        type="button"
        className={drilling ? 'active' : undefined}
        aria-pressed={drilling}
        onClick={() => (drilling ? drill?.stop() : void drill?.start())}
        disabled={!drill}
        title="Loop your weakest bars, slow at first, faster as you get them clean"
      >
        {drilling ? 'Stop drill' : 'Drill weak bars'}
      </button>
      {drilling && state.span && (
        <span className="drill-status" aria-live="polite">
          {barsLabel(state.span.startBar, state.span.endBar)} · speed {state.speedPercent}%
          {state.lastPass !== null && ` · last pass ${Math.round(state.lastPass * 100)}%`} · clean{' '}
          {state.cleanInRow}/{CLEAN_PASSES}
          {state.doneBars.length > 0 && ` · ${state.doneBars.length} bars done`}
        </span>
      )}
      {!drilling && state.message && (
        <span className="drill-status" role="status">
          {state.message}
        </span>
      )}
    </div>
  );
}
