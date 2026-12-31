import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimerScope } from './timerScope';

describe('timer lifetime', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it('runs a timeout once and cancels an interval without affecting other scopes', () => {
    const trip = new TimerScope();
    const ui = new TimerScope();
    const once = vi.fn(), tick = vi.fn(), toast = vi.fn();
    trip.after(100, once);
    trip.every(50, tick);
    ui.after(150, toast);
    vi.advanceTimersByTime(100);
    expect(once).toHaveBeenCalledTimes(1);
    expect(tick).toHaveBeenCalledTimes(2);
    trip.clear();
    vi.advanceTimersByTime(1000);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancels pending and nested callbacks, then reuses the cleared scope', () => {
      const scope = new TimerScope();
      const arrival = vi.fn(), blast = vi.fn(), bump = vi.fn(), tick = vi.fn();
      scope.after(200, arrival);
      scope.after(50, () => scope.after(300, blast));
      scope.after(1250, bump);
      scope.every(100, tick);
      vi.advanceTimersByTime(100);
      scope.clear();
      vi.advanceTimersByTime(10000);
      expect(arrival).not.toHaveBeenCalled();
      expect(blast).not.toHaveBeenCalled();
      expect(bump).not.toHaveBeenCalled();
      expect(tick).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
      scope.after(100, arrival);
      vi.advanceTimersByTime(100);
      expect(arrival).toHaveBeenCalledTimes(1);
  });

  it('cancels individual timers idempotently, including an already fired timer', () => {
    const scope = new TimerScope();
    const callback = vi.fn();
    const cancel = scope.after(100, callback);
    cancel(); cancel();
    const fired = scope.after(50, callback);
    vi.advanceTimersByTime(100);
    fired();
    expect(callback).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
