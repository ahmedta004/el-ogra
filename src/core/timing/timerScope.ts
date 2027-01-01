import { systemGameClock, type GameClock } from '../../engine/clock/gameClock';

/**
 * Owns cancellable callbacks for one lifetime. Cancelled callbacks are inert
 * even if the host has already queued them. A scope may be reused after clear.
 */
export class TimerScope {
  private readonly cancellations = new Set<() => void>();

  constructor(private readonly clock: GameClock = systemGameClock) {}

  after(delayMs: number, callback: () => void): () => void {
    let active = true;
    const cancel = () => {
      if (!active) return;
      active = false;
      cancelHost();
      this.cancellations.delete(cancel);
    };
    const cancelHost = this.clock.after(delayMs, () => {
      if (!active) return;
      cancel();
      callback();
    });
    this.cancellations.add(cancel);
    return cancel;
  }

  every(intervalMs: number, callback: () => void): () => void {
    let active = true;
    const cancelHost = this.clock.every(intervalMs, () => {
      if (active) callback();
    });
    const cancel = () => {
      if (!active) return;
      active = false;
      cancelHost();
      this.cancellations.delete(cancel);
    };
    this.cancellations.add(cancel);
    return cancel;
  }

  clear(): void {
    for (const cancel of this.cancellations) cancel();
  }
}
