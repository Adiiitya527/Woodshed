import { describe, expect, it } from 'vitest';
import { AudioEngine, type AudioContextLike } from './AudioEngine';

class FakeContext implements AudioContextLike {
  state: AudioContextState = 'suspended';
  resumeCalls = 0;
  async resume() {
    this.resumeCalls++;
    this.state = 'running';
  }
  async close() {
    this.state = 'closed';
  }
}

function makeEngine() {
  const created: FakeContext[] = [];
  const engine = new AudioEngine(() => {
    const ctx = new FakeContext();
    created.push(ctx);
    return ctx;
  });
  return { engine, created };
}

describe('AudioEngine', () => {
  it('creates nothing until unlocked', () => {
    const { engine, created } = makeEngine();
    expect(engine.context).toBeNull();
    expect(created).toHaveLength(0);
  });

  it('creates and resumes the context on unlock', async () => {
    const { engine, created } = makeEngine();
    const ctx = await engine.unlock();
    expect(created).toHaveLength(1);
    expect(ctx.state).toBe('running');
    expect(engine.context).toBe(ctx);
  });

  it('reuses one context across unlocks', async () => {
    const { engine, created } = makeEngine();
    await engine.unlock();
    await engine.unlock();
    expect(created).toHaveLength(1);
    expect(created[0]!.resumeCalls).toBe(1);
  });

  it('resumes again if the browser suspended it', async () => {
    const { engine, created } = makeEngine();
    await engine.unlock();
    created[0]!.state = 'suspended';
    await engine.unlock();
    expect(created[0]!.resumeCalls).toBe(2);
  });

  it('creates a fresh context after dispose', async () => {
    const { engine, created } = makeEngine();
    await engine.unlock();
    await engine.dispose();
    expect(engine.context).toBeNull();
    expect(created[0]!.state).toBe('closed');
    await engine.unlock();
    expect(created).toHaveLength(2);
  });
});
