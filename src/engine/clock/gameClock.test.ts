import { describe, expect, it, vi } from 'vitest';
import { systemGameClock, type GameClock } from './gameClock';
import { TimerScope } from '../../core/timing/timerScope';

describe('clock adapter', () => {
  it('observes injected system time and preserves timeout/interval delays and cancellation', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(125000);
      const ticks: number[] = [];
      const single = systemGameClock.after(250, () => ticks.push(systemGameClock.now()));
      const cancel = systemGameClock.every(100, () => ticks.push(systemGameClock.now()));
      vi.advanceTimersByTime(250);
      expect(ticks).toEqual([125100, 125200, 125250]);
      single(); cancel();
      vi.advanceTimersByTime(1000);
      expect(ticks).toHaveLength(3);
    } finally { vi.useRealTimers(); }
  });

  it('TimerScope uses only its injected adapter and ignores callbacks already queued by the host', () => {
    const pending: (() => void)[] = [];
    const cancelHost = vi.fn();
    const clock: GameClock = {
      now: () => 42,
      after: vi.fn((_delay, callback) => { pending.push(callback); return cancelHost; }),
      every: vi.fn((_delay, callback) => { pending.push(callback); return cancelHost; }),
    };
    const scope = new TimerScope(clock);
    const fn = vi.fn();
    const cancel = scope.after(1250, fn);
    scope.every(250, fn);
    expect(clock.after).toHaveBeenCalledWith(1250, expect.any(Function));
    expect(clock.every).toHaveBeenCalledWith(250, expect.any(Function));
    cancel(); cancel(); scope.clear();
    for (const callback of pending) callback();
    expect(fn).not.toHaveBeenCalled();
    expect(cancelHost).toHaveBeenCalledTimes(2);
  });
});
