import { useEffect, useRef } from 'react';
import './App.css';
import { useTabPlayer } from './player/useTabPlayer';

const SAMPLE_URL = `${import.meta.env.BASE_URL}samples/woodshed-etude.atex`;

export default function App() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const renderRef = useRef<HTMLDivElement>(null);
  const { player, state } = useTabPlayer(renderRef, scrollRef);

  useEffect(() => {
    void player?.loadUrl(SAMPLE_URL, 'woodshed-etude.atex');
  }, [player]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Woodshed</h1>
        <span className="score-title">
          {state.title}
          {state.artist && <span className="muted"> · {state.artist}</span>}
        </span>
      </header>
      {state.error && (
        <div className="error-banner" role="alert">
          {state.error}
        </div>
      )}
      <div className="score-scroll" ref={scrollRef}>
        <div ref={renderRef} />
      </div>
    </div>
  );
}
