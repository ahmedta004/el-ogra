export interface GameMeters {
  patience: number;
  goodwill: number;
}

export type MeterEffect =
  | { type: 'PATIENCE_DELTA'; amount: number; floor?: number }
  | { type: 'GOODWILL_DELTA'; amount: number }
  | { type: 'BOTH_DELTA'; patience: number; goodwill: number };

export const clampMeter = (value: number): number => Math.max(0, Math.min(100, value));

export const applyMeterEffect = (
  meters: GameMeters,
  effect: MeterEffect
): GameMeters => {
  switch (effect.type) {
    case 'PATIENCE_DELTA':
      return {
        ...meters,
        patience: Math.max(effect.floor ?? 0, clampMeter(meters.patience + effect.amount)),
      };
    case 'GOODWILL_DELTA':
      return { ...meters, goodwill: clampMeter(meters.goodwill + effect.amount) };
    case 'BOTH_DELTA':
      return {
        patience: clampMeter(meters.patience + effect.patience),
        goodwill: clampMeter(meters.goodwill + effect.goodwill),
      };
  }
};
