import { describe, expect, it, vi } from 'vitest';
import {
  advanceRandom, createTripRandomState, deriveRandomSnapshot, SeededRng,
  type RandomSnapshot,
} from './seededRng';

describe('versioned seeded RNG', () => {
  it('locks the integer algorithm to a golden uint32 vector', () => {
    const initial: RandomSnapshot = { algorithm: 'mulberry32-v1', state: 0, draws: 0 };
    const rng = new SeededRng(initial);
    const vector = Array.from({ length: 5 }, () => rng.next() * 0x100000000);
    expect(vector).toEqual([1144304738, 1416247, 958946056, 627933444, 2007157716]);
    expect(rng.snapshot().draws).toBe(5);
    expect(initial.state).toBe(0);
    expect(initial.draws).toBe(0);
  });

  it('restores the exact next sequence from a serialized snapshot', () => {
    const rng = new SeededRng(1798750000123, 'encounter');
    for (let i = 0; i < 37; i++) rng.next();
    const saved = JSON.parse(JSON.stringify(rng.snapshot())) as RandomSnapshot;
    const restored = new SeededRng(saved);
    const expected = Array.from({ length: 100 }, () => rng.next());
    expect(Array.from({ length: 100 }, () => restored.next())).toEqual(expected);
    expect(restored.snapshot()).toEqual(rng.snapshot());
    expect(saved.draws).toBe(37);
  });

  it('isolates named streams, including timestamp high bits', () => {
    const seed = 1798750000123;
    const initial = createTripRandomState(seed);
    expect(new Set(Object.values(initial).map(s => s.state)).size).toBe(3);
    expect(deriveRandomSnapshot(seed + 0x100000000, 'generation')).not.toEqual(initial.generation);
    expect(createTripRandomState(seed)).toEqual(initial);
    const dialogue = new SeededRng(initial.dialogue);
    const encounters = new SeededRng(initial.encounter);
    const reference = new SeededRng(initial.encounter);
    for (let i = 0; i < 100; i++) dialogue.next();
    expect(encounters.next()).toBe(reference.next());
  });

  it('never consults Math.random for valid seed generation or selection', () => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('ambient random'); });
    try {
      const rng = new SeededRng(0);
      for (let i = 0; i < 10000; i++) {
        const next = rng.next();
        if (!(next >= 0 && next < 1)) throw new Error('invalid interval');
      }
      expect(rng.snapshot().draws).toBe(10000);
      expect(spy).not.toHaveBeenCalled();
    } finally { spy.mockRestore(); }
  });

  it.each([NaN, Infinity, -Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects invalid seed %s', seed => {
    expect(() => new SeededRng(seed)).toThrow(/safe integer/);
  });

  it.each([
    { algorithm: 'unknown', state: 0, draws: 0 },
    { algorithm: 'mulberry32-v1', state: -1, draws: 0 },
    { algorithm: 'mulberry32-v1', state: 0x100000000, draws: 0 },
    { algorithm: 'mulberry32-v1', state: 0, draws: -1 },
    { algorithm: 'mulberry32-v1', state: 0, draws: 1.5 },
  ])('rejects malformed snapshot %j', value => {
    expect(() => new SeededRng(value as RandomSnapshot)).toThrow(/snapshot/);
    expect(() => advanceRandom(value as RandomSnapshot)).toThrow(/snapshot/);
  });
});
