import { MEME_CUES } from '../data/memes';
import type { MemeCue, MemeId } from '../types/game';

/**
 * Modular Web Audio Engine + Custom Meme Audio Loader.
 * Works immediately with zero external MP3s using procedural synth effects,
 * and seamlessly plays real `.mp3` clips whenever added to `MEME_CUES[id].audioUrl`!
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private cassetteInterval: number | null = null;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopCassetteLoop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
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

  public playMeme(id: MemeId) {
    if (!this.enabled) return;
    const cue = MEME_CUES[id];
    if (!cue) return;

    if (cue.audioUrl) {
      const audio = new Audio(cue.audioUrl);
      audio.volume = 0.75;
      audio.play().catch(() => {
        this.playSfx(cue.sfxType);
      });
      return;
    }

    this.playSfx(cue.sfxType);
  }

  public playSfx(type: MemeCue['sfxType']) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (type) {
      case 'coin': {
        // Metallic Egyptian pound coin clink
        this.tone(ctx, 1480, now, 0.08, 'sine', 0.14);
        this.tone(ctx, 2220, now + 0.04, 0.14, 'triangle', 0.12);
        break;
      }
      case 'bill': {
        // Crisp banknote rustle (filtered white noise)
        this.noiseBurst(ctx, now, 0.09, 2600, 0.16);
        this.tone(ctx, 520, now + 0.02, 0.05, 'triangle', 0.06);
        break;
      }
      case 'horn': {
        // Classic Egyptian microbus double-beep horn!
        this.hornPulse(ctx, now, 0.16);
        this.hornPulse(ctx, now + 0.22, 0.24);
        break;
      }
      case 'bump': {
        // Heavy speed bump thud
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.26);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
        this.noiseBurst(ctx, now + 0.04, 0.14, 420, 0.14);
        break;
      }
      case 'cassette': {
        // Quick Mahraganat synth stab!
        const notes = [293.66, 311.13, 369.99, 392.0, 369.99, 311.13, 293.66];
        notes.forEach((freq, i) => {
          this.tone(ctx, freq * 1.5, now + i * 0.08, 0.07, 'sawtooth', 0.08);
          if (i % 2 === 0) {
            this.tone(ctx, 82, now + i * 0.08, 0.09, 'sine', 0.18);
          }
        });
        break;
      }
      case 'angry': {
        // Comical grumpy buzz
        this.tone(ctx, 210, now, 0.14, 'sawtooth', 0.12);
        this.tone(ctx, 165, now + 0.13, 0.18, 'sawtooth', 0.12);
        break;
      }
      case 'success': {
        // Joyful Hijaz victory chime
        const melody = [523.25, 587.33, 698.46, 783.99, 1046.5];
        melody.forEach((f, i) => {
          this.tone(ctx, f, now + i * 0.09, 0.18, 'triangle', 0.14);
        });
        break;
      }
      case 'fail': {
        // Sad wah-wah
        const notes = [392, 369.99, 349.23, 293.66];
        notes.forEach((f, i) => {
          this.tone(ctx, f, now + i * 0.16, 0.22, 'sawtooth', 0.1);
        });
        break;
      }
      case 'snore':
      case 'chatter': {
        this.tone(ctx, 420, now, 0.07, 'sine', 0.09);
        this.tone(ctx, 640, now + 0.07, 0.09, 'sine', 0.09);
        break;
      }
    }
  }

  public startCassetteLoop() {
    if (!this.enabled) return;
    this.stopCassetteLoop();
    this.playSfx('cassette');
    this.cassetteInterval = window.setInterval(() => {
      if (this.enabled) {
        this.playSfx('cassette');
      }
    }, 1150);
  }

  public stopCassetteLoop() {
    if (this.cassetteInterval !== null) {
      window.clearInterval(this.cassetteInterval);
      this.cassetteInterval = null;
    }
  }

  private hornPulse(ctx: AudioContext, start: number, dur: number) {
    this.tone(ctx, 415, start, dur, 'sawtooth', 0.09);
    this.tone(ctx, 523, start, dur, 'sawtooth', 0.08);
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
