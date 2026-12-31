import type { GameMeters, MeterEffect } from './meterEffects';
import { applyMeterEffect } from './meterEffects';

export type SoundCue =
  | 'success'
  | 'error'
  | 'angry_driver'
  | 'horn'
  | 'coin'
  | 'bill'
  | 'speed_bump'
  | 'wake_tap'
  | 'victory';

export interface PresentationEffect {
  toastText?: string;
  toastTone?: 'info' | 'success' | 'warning' | 'danger' | 'goodwill';
  toastCategory?: 'meme' | 'action';
  toastDurationMs?: number;
  soundCue?: SoundCue;
}

export interface GameplayEffect {
  meter: MeterEffect;
  reason: string;
  presentation?: PresentationEffect;
}

export const applyGameplayEffect = (
  meters: GameMeters,
  effect: GameplayEffect
): GameMeters => applyMeterEffect(meters, effect.meter);
