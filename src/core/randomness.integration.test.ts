import { describe, expect, it, vi } from 'vitest';
import { GameController } from './gameController';
import { getRouteById } from '../data/routes';
import { generateTrip, createExtraPassengerGroup } from '../engine/tripGenerator';
import { createInitialGameState, type GameState } from './state/gameState';
import { advanceRandom, createTripRandomState, type RandomSource } from '../engine/rng/seededRng';
import { TimerScope } from './timing/timerScope';
import { bindTripTimerLifetime } from './timing/tripTimerLifetime';

const start = (c: GameController, seed = 12345, tripId = 'trip') => c.dispatch({
  type: 'START_TRIP', tripId, chapterId: 'chapter', routeId: 'ramses-9', seed, atMs: 100,
});
const route = getRouteById('ramses-9');

function generate(c: GameController) {
  return c.sampleTripRandomStreams(c.getState().trip, ({ generation, dialogue }) => generateTrip(route, generation, dialogue));
}

describe('controller-owned trip randomness', () => {
  it('same seed produces identical groups and quote/bill/role outputs; stream cursor is committed once', () => {
    const a = new GameController(), b = new GameController();
    start(a); start(b);
    const previous = a.getState();
    const stateListener = vi.fn(), eventListener = vi.fn();
    a.subscribeState(stateListener); a.subscribe(eventListener);
    expect(generate(a)).toEqual(generate(b));
    expect(a.getState().randomness).toEqual(b.getState().randomness);
    expect(a.getState().randomness!.generation.draws).toBeGreaterThan(0);
    expect(a.getState().randomness!.dialogue.draws).toBeGreaterThan(0);
    expect(previous.randomness).toEqual(createTripRandomState(12345));
    expect(a.getState().trip).toBe(previous.trip);
    expect(a.getState().sequence).toBe(previous.sequence);
    expect(a.getState().eventLog).toBe(previous.eventLog);
    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(eventListener).not.toHaveBeenCalled();
  });

  it('restores all streams from serialized core state; unrelated dialogue cannot alter encounters or extra seat', () => {
    const c = new GameController(); start(c); generate(c);
    const first = c.tripRandomSource(c.getState().trip, 'encounter');
    first.next(); first.next();
    const restored = new GameController(JSON.parse(JSON.stringify(c.getState())) as GameState);
    for (let i = 0; i < 60; i++) c.tripRandomSource(c.getState().trip, 'dialogue').next();
    expect(c.tripRandomSource(c.getState().trip, 'encounter').next())
      .toBe(restored.tripRandomSource(restored.getState().trip, 'encounter').next());
    const actual = c.sampleTripRandomStreams(c.getState().trip, ({ generation, dialogue }) => createExtraPassengerGroup(route, generation, dialogue));
    const expected = restored.sampleTripRandomStreams(restored.getState().trip, ({ generation, dialogue }) => createExtraPassengerGroup(route, generation, dialogue));
    // Quote may differ; every domain field must remain identical.
    const fields = (group: typeof actual) => ({ ...group, quote: undefined });
    expect(fields(actual)).toEqual(fields(expected));
    expect(c.getState().randomness!.generation).toEqual(restored.getState().randomness!.generation);
  });

  it('dialogue draws before generation cannot change seat structure, bills, roles or later encounter inputs', () => {
    const a = new GameController(), b = new GameController();
    start(a); start(b);
    for (let i = 0; i < 90; i++) a.tripRandomSource(a.getState().trip, 'dialogue').next();
    const stripQuotes = (groups: ReturnType<typeof generateTrip>) => groups.map(group => ({ ...group, quote: undefined }));
    expect(stripQuotes(generate(a))).toEqual(stripQuotes(generate(b)));
    expect(a.getState().randomness!.generation).toEqual(b.getState().randomness!.generation);
    expect(a.getState().randomness!.dialogue.draws).toBe(b.getState().randomness!.dialogue.draws + 90);
    expect(a.tripRandomSource(a.getState().trip, 'encounter').next()).toBe(b.tripRandomSource(b.getState().trip, 'encounter').next());
  });

  it('keeps cursors across pause/handoff and clears on route/reset; rejects stale source even with repeated trip id', () => {
    const c = new GameController(); start(c);
    const first = c.tripRandomSource(c.getState().trip, 'encounter');
    const initialRoll = first.next();
    const before = c.getState().randomness;
    c.dispatch({ type: 'PAUSE_GAME', atMs: 110 });
    expect(() => first.next()).toThrow(/current playing trip/);
    expect(c.getState().randomness).toBe(before);
    c.dispatch({ type: 'RESUME_GAME', atMs: 120 });
    c.dispatch({ type: 'OPEN_HANDOFF', atMs: 130, forced: false });
    expect(() => first.next()).toThrow(/current playing trip/);
    c.dispatch({ type: 'RETURN_TO_TRIP', atMs: 140 });
    expect(c.getState().randomness).toBe(before);
    expect(first.next()).toBe(advanceRandom(before!.encounter).value);
    c.dispatch({ type: 'RETURN_TO_ROUTES', atMs: 150 });
    expect(c.getState().randomness).toBeNull();
    start(c); // same seed and ID, new immutable trip identity
    expect(() => first.next()).toThrow(/current playing trip/);
    expect(c.tripRandomSource(c.getState().trip, 'encounter').next()).toBe(initialRoll);
    c.dispatch({ type: 'RESET_SESSION', atMs: 160 });
    expect(c.getState().randomness).toBeNull();
  });

  it('disallows side effects during samples, expires escaped sources, and rolls back failed draws', () => {
    const c = new GameController(); start(c);
    const trip = c.getState().trip;
    const prior = c.getState();
    let escaped: RandomSource | undefined;
    expect(() => c.sampleTripRandom(trip, 'generation', rng => {
      escaped = rng; rng.next(); throw new Error('generation failed');
    })).toThrow('generation failed');
    expect(c.getState()).toBe(prior);
    expect(() => escaped!.next()).toThrow(/expired/);
    expect(() => c.sampleTripRandom(trip, 'generation', rng => {
      rng.next(); c.dispatch({ type: 'PAUSE_GAME', atMs: 200 });
    })).toThrow(/cannot dispatch/);
    expect(c.getState()).toBe(prior);
    expect(() => c.sampleTripRandom(trip, 'generation', () => c.tripRandomSource(trip, 'encounter').next())).toThrow(/nested/);
    expect(c.getState()).toBe(prior);
  });

  it('rejects invalid seed and out-of-range injected samples without state mutation', () => {
    const c = new GameController(createInitialGameState(), snapshot => ({ ...advanceRandom(snapshot), value: 1 }));
    expect(start(c, NaN).accepted).toBe(false);
    expect(c.getState().randomness).toBeNull();
    expect(start(c).accepted).toBe(true);
    const before = c.getState();
    expect(() => c.tripRandomSource(before.trip, 'encounter').next()).toThrow(/value in/);
    expect(c.getState()).toBe(before);
  });

  it('draws neither cancel nor restart pending deadlines; pause still cancels them', () => {
    vi.useFakeTimers();
    try {
      const c = new GameController(), timers = new TimerScope();
      const unbind = bindTripTimerLifetime(c, timers);
      start(c);
      const callback = vi.fn();
      timers.after(1000, callback);
      vi.advanceTimersByTime(500);
      generate(c);
      c.tripRandomSource(c.getState().trip, 'encounter').next();
      vi.advanceTimersByTime(500);
      expect(callback).toHaveBeenCalledTimes(1);
      timers.after(1000, callback);
      c.dispatch({ type: 'PAUSE_GAME', atMs: 200 });
      vi.advanceTimersByTime(1000);
      expect(callback).toHaveBeenCalledTimes(1);
      unbind();
    } finally { vi.useRealTimers(); }
  });
});
