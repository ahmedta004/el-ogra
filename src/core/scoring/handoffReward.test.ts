import { describe, expect, it } from 'vitest';
import { calculateHandoffReward } from './handoffReward';

const baseInput = {
  effectivePatience: 80,
  totalTransactions: 4,
  diffHalves: 0,
  tornBillsAcceptedCount: 0,
  mistakesCount: 0,
  baseRewardEgp: 8,
  fareHalves: 10,
};

describe('calculateHandoffReward', () => {
  it('does not reward an untouched trip', () => {
    expect(
      calculateHandoffReward({ ...baseInput, totalTransactions: 0 })
    ).toBe(0);
  });

  it('keeps the existing patience and accuracy reward bands', () => {
    expect(calculateHandoffReward({ ...baseInput, effectivePatience: 0 })).toBe(5);
    expect(calculateHandoffReward(baseInput)).toBe(23);
    expect(calculateHandoffReward({ ...baseInput, mistakesCount: 1 })).toBe(13);
    expect(calculateHandoffReward({ ...baseInput, diffHalves: 5 })).toBe(10);
    expect(calculateHandoffReward({ ...baseInput, diffHalves: 30 })).toBe(8);
  });
});
