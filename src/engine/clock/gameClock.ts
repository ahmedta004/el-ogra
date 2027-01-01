export type CancelTimer = () => void;

/** Wall-clock timestamp and asynchronous scheduling share one injectable platform adapter. */
export interface GameClock {
  now(): number;
  after(delayMs: number, callback: () => void): CancelTimer;
  every(intervalMs: number, callback: () => void): CancelTimer;
}

/** Delegate at call time: browser and Vitest virtual clocks remain fully supported. */
export const systemGameClock: GameClock = {
  now: () => Date.now(),
  after: (delayMs, callback) => {
    const handle = setTimeout(callback, delayMs);
    return () => clearTimeout(handle);
  },
  every: (intervalMs, callback) => {
    const handle = setInterval(callback, intervalMs);
    return () => clearInterval(handle);
  },
};
