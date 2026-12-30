/**
 * Modular Web Audio synthesizer for "الأجرة v2.0".
 * Supports instant synthesized Egyptian microbus SFX + optional custom MP3 meme overrides.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private cassetteInterval: number | null = null;
  private cassettePlaying = false;

  public unlock() {
    this.getContext();
  }

  public setMuted(nextMuted: boolean): boolean {
    this.muted = nextMuted;
    if (nextMuted) {
      this.stopCassette();
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isCassettePlaying(): boolean {
    return this.cassettePlaying;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playCoin() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 1520, now, 0.08, 'sine', 0.13);
    this.tone(ctx, 2280, now + 0.035, 0.14, 'triangle', 0.11);
  }

  public playBill() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.noiseBurst(ctx, now, 0.085, 2500, 0.14);
    this.tone(ctx, 500, now + 0.02, 0.05, 'triangle', 0.05);
  }

  public playWakeTap() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 320, now, 0.06, 'sine', 0.13);
    this.tone(ctx, 480, now + 0.05, 0.07, 'sine', 0.1);
  }

  public playHorn() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.hornPulse(ctx, now, 0.15);
    this.hornPulse(ctx, now + 0.21, 0.23);
  }

  public playSpeedBump() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.27);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
    this.noiseBurst(ctx, now + 0.03, 0.14, 420, 0.15);
  }

  public playSuccess() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 587.33, now, 0.09, 'triangle', 0.12);
    this.tone(ctx, 880, now + 0.08, 0.15, 'triangle', 0.13);
  }

  public playError() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 210, now, 0.13, 'sawtooth', 0.11);
    this.tone(ctx, 160, now + 0.12, 0.18, 'sawtooth', 0.11);
  }

  public playVictory() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody = [523.25, 587.33, 698.46, 783.99, 1046.5];
    melody.forEach((f, i) => {
      this.tone(ctx, f, now + i * 0.085, 0.18, 'triangle', 0.14);
    });
  }

  public playAngryDriver() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [360, 310, 260, 190];
    notes.forEach((f, i) => {
      this.tone(ctx, f, now + i * 0.13, 0.19, 'sawtooth', 0.11);
    });
  }

  public playCassetteBeat() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [293.66, 311.13, 369.99, 392.0, 369.99, 311.13, 293.66];
    notes.forEach((freq, i) => {
      this.tone(ctx, freq * 1.45, now + i * 0.085, 0.075, 'sawtooth', 0.065);
      if (i % 2 === 0) {
        this.tone(ctx, 80, now + i * 0.085, 0.09, 'sine', 0.16);
      }
    });
  }

  public startCassette(): boolean {
    if (this.muted) return false;
    this.stopCassette();
    this.cassettePlaying = true;
    this.playCassetteBeat();
    this.cassetteInterval = window.setInterval(() => {
      if (!this.muted && this.cassettePlaying) {
        this.playCassetteBeat();
      }
    }, 1150);
    return true;
  }

  public stopCassette(): boolean {
    this.cassettePlaying = false;
    if (this.cassetteInterval !== null) {
      window.clearInterval(this.cassetteInterval);
      this.cassetteInterval = null;
    }
    return false;
  }

  public toggleCassette(): boolean {
    return this.cassettePlaying ? this.stopCassette() : this.startCassette();
  }

  private hornPulse(ctx: AudioContext, start: number, dur: number) {
    this.tone(ctx, 415, start, dur, 'sawtooth', 0.085);
    this.tone(ctx, 523, start, dur, 'sawtooth', 0.075);
  }

  private tone(
    ctx: AudioContext,
    freq: number,
    start: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    start: number,
    duration: number,
    filterFreq: number,
    volume: number
  ) {
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(start);
  }
}

export const soundEngine = new SoundEngine();
