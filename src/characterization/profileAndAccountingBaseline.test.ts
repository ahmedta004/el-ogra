// Phase 2.0 compatibility checks. All inputs use existing public domain APIs.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROFILE, loadProfile, resetProfile, saveProfile } from '../engine/storage';
import { calculateHandoffReward } from '../core/scoring/handoffReward';
import { applyMeterEffect } from '../core/effects/meterEffects';
import { calculateDriverHandoff } from '../engine/money';
import { ROUTES } from '../data/routes';

afterEach(() => vi.unstubAllGlobals());

function installStorage(initial?: string) {
  const values = new Map<string, string>();
  const key = 'el_ogra_profile_v2_0';
  if (initial !== undefined) values.set(key, initial);
  const mock = {
    getItem: vi.fn((name: string) => values.get(name) ?? null),
    setItem: vi.fn((name: string, value: string) => { values.set(name, value); }),
  };
  vi.stubGlobal('localStorage', mock);
  return { key, mock, values };
}

describe('Phase 2.0 legacy profile storage contract', () => {
  it('loads absent and malformed profiles as the existing defaults', () => {
    installStorage();
    expect(loadProfile()).toEqual({
      pocketEgp: 45, goodwill: 25, ownedTools: [], hasNextRideChangePack: false,
      completedRouteIds: [], muted: false, paceMode: 'relaxed',
    });
    installStorage('{broken');
    expect(loadProfile()).toEqual(DEFAULT_PROFILE);
  });

  it('round-trips owned tools, next-ride pack, completed routes and preferences at the version-2 key', () => {
    const { key, mock, values } = installStorage();
    const profile = {
      ...DEFAULT_PROFILE, pocketEgp: 87, goodwill: 49.5, muted: true, paceMode: 'fast' as const,
      hasNextRideChangePack: true, ownedTools: ['money_pouch', 'casio_calculator'] as const,
      completedRouteIds: ['service-7', 'ramses-9'],
    };
    const writable = { ...profile, ownedTools: [...profile.ownedTools] };
    saveProfile(writable);
    expect(mock.setItem).toHaveBeenCalledWith(key, JSON.stringify(writable));
    expect(loadProfile()).toEqual(writable);
    expect(resetProfile()).toEqual(DEFAULT_PROFILE);
    expect(JSON.parse(values.get(key)!)).toEqual(DEFAULT_PROFILE);
  });

  it('fills missing fields and replaces invalid array shapes in partial saves', () => {
    installStorage(JSON.stringify({ pocketEgp: 9, ownedTools: null, completedRouteIds: 'invalid', paceMode: 'fast' }));
    expect(loadProfile()).toEqual({ ...DEFAULT_PROFILE, pocketEgp: 9, paceMode: 'fast' });
  });

  it('records an existing compatibility limitation: numeric and enum values are not validated', () => {
    installStorage(JSON.stringify({ pocketEgp: -2, goodwill: 150, paceMode: 'unexpected' }));
    expect(loadProfile()).toMatchObject({ pocketEgp: -2, goodwill: 150, paceMode: 'unexpected' });
  });
});

describe('Phase 2.0 meter and reward boundaries', () => {
  it('keeps independent meter clamping, the cassette floor, and fractional tick drain', () => {
    expect(applyMeterEffect({ patience: 2, goodwill: 99 }, { type: 'PATIENCE_DELTA', amount: -4, floor: 5 })).toEqual({ patience: 5, goodwill: 99 });
    expect(applyMeterEffect({ patience: 2, goodwill: 99 }, { type: 'GOODWILL_DELTA', amount: 15 })).toEqual({ patience: 2, goodwill: 100 });
    expect(applyMeterEffect({ patience: 99, goodwill: 1 }, { type: 'BOTH_DELTA', patience: 6, goodwill: -3 })).toEqual({ patience: 100, goodwill: 0 });
    expect(applyMeterEffect({ patience: 100, goodwill: 25 }, { type: 'PATIENCE_DELTA', amount: -0.033 }).patience).toBeCloseTo(99.967, 8);
  });

  it('records the current raw cash tally despite unpaid obligations (review required before competitive scoring)', () => {
    // Characterization of the present policy, not a desired correctness rule.
    const tally = calculateDriverHandoff({
      startingWalletTotalHalves: 208, currentWalletTotalHalves: 250,
      totalSeats: 3, fareHalves: 14, freeRideSeatsCount: 0,
      tornBillsAcceptedCount: 0, unpaidSeatsCount: 1, waitingChangeSeatsCount: 1,
      unpaidChangeOwedHalves: 14, selfForgotToPay: false, droppedCashLostHalves: 0,
    });
    expect(tally).toMatchObject({ diffHalves: 0, collectedPoolHalves: 42,
      unpaidSeatsCount: 1, waitingChangeSeatsCount: 1, unpaidChangeOwedHalves: 14 });
    expect(calculateHandoffReward({ effectivePatience: 80, totalTransactions: 2,
      diffHalves: tally.diffHalves, tornBillsAcceptedCount: 0, mistakesCount: 0,
      baseRewardEgp: 25, fareHalves: 14 })).toBe(40);
  });

  it.each([
    ['service-7', 14, 25, 12], ['balad-12-5', 25, 35, 17],
    ['ramses-9', 18, 45, 22], ['aqaleem-15-5', 31, 55, 27], ['vip-22-5', 45, 75, 37],
  ] as const)('freezes %s reward bands, including +/- one fare', (id, fare, reward, near) => {
    expect(ROUTES.find(r => r.id === id)).toMatchObject({ fareHalves: fare, baseRewardEgp: reward });
    const base = { effectivePatience: 80, totalTransactions: 4, diffHalves: 0, tornBillsAcceptedCount: 0,
      mistakesCount: 0, baseRewardEgp: reward, fareHalves: fare };
    expect(calculateHandoffReward(base)).toBe(reward + 15);
    expect(calculateHandoffReward({ ...base, mistakesCount: 1 })).toBe(reward + 5);
    for (const diff of [-fare, fare]) expect(calculateHandoffReward({ ...base, diffHalves: diff })).toBe(near);
    for (const diff of [-fare - 1, fare + 1]) expect(calculateHandoffReward({ ...base, diffHalves: diff })).toBe(8);
    expect(calculateHandoffReward({ ...base, tornBillsAcceptedCount: 1 })).toBe(near);
    expect(calculateHandoffReward({ ...base, effectivePatience: 0 })).toBe(5);
    expect(calculateHandoffReward({ ...base, totalTransactions: 0, effectivePatience: 0 })).toBe(0);
  });
});
