import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SoundEngine } from './soundEngine';

describe('cassette interval lifecycle', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it('has only one repeating clock; stops on mute, pause or exit; restarts cleanly', () => {
    const sound = new SoundEngine();
    const beat = vi.spyOn(sound, 'playCassetteBeat').mockImplementation(() => {});
    sound.startCassette();
    sound.startCassette();
    vi.advanceTimersByTime(1150);
    expect(beat).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(1);
    sound.stopCassette();
    vi.advanceTimersByTime(10000);
    expect(beat).toHaveBeenCalledTimes(3);
    sound.startCassette();
    sound.setMuted(true);
    vi.advanceTimersByTime(10000);
    expect(beat).toHaveBeenCalledTimes(4);
    expect(sound.startCassette()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    sound.setMuted(false);
    sound.startCassette();
    vi.advanceTimersByTime(1150);
    expect(beat).toHaveBeenCalledTimes(6);
    sound.stopCassette();
  });
});
