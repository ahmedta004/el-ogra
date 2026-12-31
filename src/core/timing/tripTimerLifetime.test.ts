import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameController } from '../gameController';
import { TimerScope } from './timerScope';
import { bindTripTimerLifetime } from './tripTimerLifetime';

describe('trip timer integration with authoritative lifecycle', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it.each(['pause', 'handoff', 'routes', 'reset', 'unmount'] as const)(
    'invalidates pending and nested work at %s, even before React cleanup', (transition) => {
      const c = new GameController();
      const timers = new TimerScope();
      const callback = vi.fn();
      const start = (tripId: string) => c.dispatch({
        type: 'START_TRIP', atMs: 1, tripId, chapterId: 'c', routeId: 'r', seed: 1,
      });
      const unbind = bindTripTimerLifetime(c, timers);
      start('first');
      timers.after(100, () => timers.after(200, callback)); // outer cassette fired
      timers.after(5000, callback); // extra seat
      timers.after(2000, callback); // arrival
      timers.after(1250, callback); // bump cleanup
      timers.every(250, callback); // simulation
      vi.advanceTimersByTime(110);
      if (transition === 'pause') c.dispatch({ type: 'PAUSE_GAME', atMs: 2 });
      else if (transition === 'handoff') c.dispatch({ type: 'OPEN_HANDOFF', forced: false, atMs: 2 });
      else if (transition === 'routes') c.dispatch({ type: 'RETURN_TO_ROUTES', atMs: 2 });
      else if (transition === 'reset') c.dispatch({ type: 'RESET_SESSION', atMs: 2 });
      else unbind();
      vi.advanceTimersByTime(100000);
      expect(callback).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
      // New playing visit can schedule normally; previous work stays cancelled.
      if (transition === 'pause') c.dispatch({ type: 'RESUME_GAME', atMs: 3 });
      else if (transition === 'handoff') c.dispatch({ type: 'RETURN_TO_TRIP', atMs: 3 });
      else if (transition !== 'unmount') start('second');
      timers.after(10, callback);
      vi.advanceTimersByTime(10);
      expect(callback).toHaveBeenCalledTimes(1);
      unbind();
    }
  );

  it('leaves deadlines intact during meter updates and presentation events', () => {
    const c = new GameController(), timers = new TimerScope(), callback = vi.fn();
    const unbind = bindTripTimerLifetime(c, timers);
    c.dispatch({ type: 'START_TRIP', atMs: 1, tripId: 'trip', chapterId: 'c', routeId: 'r', seed: 1 });
    timers.after(2000, callback);
    vi.advanceTimersByTime(1000);
    c.dispatch({ type: 'APPLY_METER_EFFECT', atMs: 2, tripId: 'trip',
      effect: { type: 'PATIENCE_DELTA', amount: -1 }, reason: 'tick' });
    vi.advanceTimersByTime(1000);
    expect(callback).toHaveBeenCalledTimes(1);
    unbind();
  });
});

it('cancels obstacle work at zero patience before the handoff UI opens', () => {
  vi.useFakeTimers();
  try {
    const c = new GameController(), timers = new TimerScope(), callback = vi.fn();
    const unbind = bindTripTimerLifetime(c, timers);
    c.dispatch({ type: 'START_TRIP', atMs: 1, tripId: 'trip', chapterId: 'c', routeId: 'r', seed: 1 });
    timers.after(20, callback);
    c.dispatch({ type: 'APPLY_METER_EFFECT', atMs: 2, tripId: 'trip',
      effect: { type: 'PATIENCE_DELTA', amount: -100 }, reason: 'terminal' });
    vi.advanceTimersByTime(100);
    expect(callback).not.toHaveBeenCalled();
    unbind();
  } finally { vi.useRealTimers(); }
});
