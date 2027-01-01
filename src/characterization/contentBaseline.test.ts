// Phase 2.0: observed contracts of main @ 9939244.
// These fixtures describe the existing implementation. Update an expectation
// only with a reviewed behavior change or a documented RNG migration decision.
import { describe, expect, it } from 'vitest';
import { SeededRng, type RandomSource } from '../engine/rng/seededRng';
import { ROUTES, getRouteById } from '../data/routes';
import { KIOSK_TOOLS } from '../data/upgrades';
import {
  buildFareDisputeQuote, buildFareDisputeResolvedQuote, buildPassengerPaymentQuote,
  buildTornBillSuspiciousQuote, pickRandom, scrambleMuffledQuote,
} from '../data/quotes';
import * as dialogue from '../data/quotes';
import { DENOMINATIONS } from '../data/currency';
import { createExtraPassengerGroup, generateTrip, getCleanReplacementBill, MICROBUS_ROWS, PLAYER_SEAT_ID } from '../engine/tripGenerator';
import { breakBillInWallet, createStartingWallet, getBreakdownForDenom, getWalletTotal } from '../engine/money';
import type { DenomHalves, RouteConfig, SeatGroup } from '../types/game';

const routeIds = ['service-7', 'balad-12-5', 'ramses-9', 'aqaleem-15-5', 'vip-22-5'];
const rolls = [
  { name: 'low', values: [0.01] },
  { name: 'middle', values: [0.5] },
  { name: 'high', values: [0.99] },
  { name: 'mixed', values: [0.15, 0.16, 0.33, 0.34, 0.65, 0.66, 0.92, 0.02, 0.51, 0.99, 0.04] },
] as const;

function withRandomTape<T>(values: readonly number[], execute: (random: RandomSource) => T) {
  let reads = 0;
  const value = execute({ next: () => values[reads++ % values.length] });
  return { value, reads };
}

// Each fixture row has the complete relevant generation state in an easily
// diffable one-line representation, including the actual Egyptian quote.
function describeGroup(group: SeatGroup) {
  return JSON.stringify(group);
}

function assertTripInvariants(groups: SeatGroup[], route: RouteConfig) {
  expect(groups.flatMap(g => g.seats).sort((a, b) => a - b)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
  expect(new Set(groups.map(g => g.id)).size).toBe(groups.length);
  expect(groups.filter(g => g.isSelfSeat).map(g => [g.id, g.seats, g.state, g.bills])).toEqual([['grp-self', [3], 'self_unpaid', []]]);
  expect(groups.filter(g => g.isSleeper)).toHaveLength(route.sleeperCount);
  expect(groups.filter(g => g.isElderly)).toHaveLength(route.generosityEnabled ? 1 : 0);
  expect(groups.filter(g => g.hasFoodGag)).toHaveLength(route.foodGagEnabled ? 1 : 0);
  expect(groups.filter(g => g.hasFareDispute)).toHaveLength(route.fareDisputeEnabled ? 1 : 0);
  expect(groups.filter(g => g.state === 'passing').length).toBe(3);
  for (const g of groups) {
    expect(g.peopleCount).toBe(g.seats.length);
    expect(MICROBUS_ROWS.some(row => g.seats.every(seat => row.seats.includes(seat)))).toBe(true);
    expect(g.groupFareHalves).toBe(route.fareHalves * g.peopleCount);
    expect(g.billCollected).toBe(false);
    expect([g.waitTotalMs, g.waitRemainingMs, g.shoutedWaiting]).toEqual([35000, 0, false]);
    expect([g.tornResolved, g.disputeResolved, g.wakeTaps]).toEqual([false, false, 0]);
    expect(g.isExtraSeat).toBeFalsy();
    expect(g.quote.length).toBeGreaterThan(0);
    if (!g.isSelfSeat) {
      expect(g.bills.every(denom => DENOMINATIONS.includes(denom))).toBe(true);
      expect(g.billHalves).toBe(g.bills.reduce((sum, d) => sum + d, 0));
      expect(g.billHalves).toBeGreaterThanOrEqual(g.groupFareHalves);
      expect(g.expectedChangeHalves).toBe(g.billHalves - g.groupFareHalves);
    } else {
      expect(g.billHalves).toBe(g.groupFareHalves);
      expect(g.expectedChangeHalves).toBe(0);
    }
    if (g.isSleeper || g.isElderly || g.hasFoodGag) {
      expect(g.peopleCount).toBe(1);
      expect([g.isSleeper, g.isElderly, Boolean(g.hasFoodGag)].filter(Boolean)).toHaveLength(1);
      expect(g.isTorn).toBe(false);
      expect(g.hasFareDispute).toBe(false);
    }
    if (g.isTorn) expect(g.bills).toHaveLength(1);
  }
}

describe('Phase 2.0 route and generation contracts', () => {
  it('freezes all five route definitions, their order and unknown-ID fallback', () => {
    expect(ROUTES.map(r => r.id)).toEqual(routeIds);
    expect(ROUTES).toMatchSnapshot('route definitions including copy, flags, chance, pace and reward');
    for (const route of ROUTES) expect(getRouteById(route.id)).toEqual(route);
    expect(getRouteById('missing-route')).toEqual(ROUTES[1]);
    expect(PLAYER_SEAT_ID).toBe(3);
    expect(MICROBUS_ROWS.map(row => [row.id, row.seats, row.foldoutSeat])).toEqual([
      ['front', [1, 2], null], ['row1', [3, 4, 5, 6], 6],
      ['row2', [7, 8, 9, 10], 10], ['back', [11, 12, 13, 14], null],
    ]);
  });

  describe.each(routeIds)('%s generation', routeId => {
    it.each(rolls)('records $name random tape, call count, roles, bills and dialogue', ({ name, values }) => {
      const route = getRouteById(routeId);
      const { value, reads } = withRandomTape(values, (random) => generateTrip(route, random, random));
      assertTripInvariants(value, route);
      expect({ reads, groups: value.map(describeGroup) }).toMatchSnapshot(name);
    });

    it('keeps seat, denomination and fare invariants across varied test-only random streams', () => {
      const route = getRouteById(routeId);
      for (let initial = 1; initial <= 32; initial++) {
        let state = initial;
        const random: RandomSource = { next: () => {
          // Test fixture PRNG only. This does not claim seeded runtime support.
          state = Math.imul(1664525, state) + 1013904223 | 0;
          return (state >>> 0) / 4294967296;
        } };
        assertTripInvariants(generateTrip(route, random, random), route);
      }
    });

    it('replays production seeds exactly and preserves all frozen trip invariants', () => {
      const route = getRouteById(routeId);
      const outputs = new Set<string>();
      for (let seed = 1; seed <= 128; seed++) {
        const a = new SeededRng(seed), b = new SeededRng(seed);
        const dialogueA = new SeededRng(seed, 'dialogue'), dialogueB = new SeededRng(seed, 'dialogue');
        const trip = generateTrip(route, a, dialogueA);
        assertTripInvariants(trip, route);
        expect(generateTrip(route, b, dialogueB)).toEqual(trip);
        expect(dialogueA.snapshot()).toEqual(dialogueB.snapshot());
        expect(a.snapshot()).toEqual(b.snapshot());
        outputs.add(JSON.stringify(trip));
      }
      expect(outputs.size).toBeGreaterThan(120);
    });

    it.each([0.01, 0.5, 0.99])('records the extra passenger factory at roll %s independently of route enablement', roll => {
      const route = getRouteById(routeId);
      const { value: g, reads } = withRandomTape([roll], (random) => createExtraPassengerGroup(route, random, random));
      expect(g).toMatchObject({ id: 'grp-extra-15', seats: [15], peopleCount: 1, state: 'passing', isExtraSeat: true,
        groupFareHalves: route.fareHalves, billCollected: false, waitTotalMs: 35000 });
      expect(g.billHalves).toBe(g.bills.reduce((sum, d) => sum + d, 0));
      expect(g.expectedChangeHalves).toBe(g.billHalves - route.fareHalves);
      expect({ reads, group: describeGroup(g) }).toMatchSnapshot();
    });
  });

  it('records current clean replacement policy, including changed face value for multi-bill input', () => {
    expect(getCleanReplacementBill(14, [40])).toEqual([40]);
    expect(getCleanReplacementBill(25, [20, 10])).toEqual([40]);
    expect(getCleanReplacementBill(45, [100])).toEqual([100]);
  });
});

describe('Phase 2.0 dialogue and tool definition contracts', () => {
  it('preserves quote selection boundaries, including payment and torn-note branches', () => {
    expect(withRandomTape([0], (random) => pickRandom(['a', 'b', 'c'], random))).toEqual({ value: 'a', reads: 1 });
    expect(withRandomTape([1 / 3], (random) => pickRandom(['a', 'b', 'c'], random))).toEqual({ value: 'b', reads: 1 });
    expect(withRandomTape([0.999999], (random) => pickRandom(['a', 'b', 'c'], random))).toEqual({ value: 'c', reads: 1 });
    for (const roll of [0, 0.25, 0.5, 0.75, 0.999999]) {
      const result = withRandomTape([roll], (random) => [
        buildPassengerPaymentQuote(1, [20], 0, random),
        buildPassengerPaymentQuote(2, [100], 50, random),
        buildPassengerPaymentQuote(3, [40, 10], 0, random),
        buildPassengerPaymentQuote(4, [100, 20], 12, random),
        buildTornBillSuspiciousQuote(1, [40], 15, random),
        buildFareDisputeQuote(25), buildFareDisputeResolvedQuote(25),
      ]);
      expect(result).toMatchSnapshot('quote branches at ' + roll);
    }
    expect(scrambleMuffledQuote('اتنين من المية والباقي هنا يا هندسة'))
      .toBe('اتنين من المية وا..🔊 هنا يا هندسة');
  });

  it('freezes every exported encounter dialogue pool and both waiting templates', () => {
    const pools = {
      driverBreak: dialogue.BREAK_BILL_DRIVER_QUOTES,
      peerSuccess: dialogue.PEER_BREAK_SUCCESS_QUOTES,
      peerFailure: dialogue.PEER_BREAK_AWKWARD_QUOTES,
      tornReject: dialogue.TORN_BILL_REJECT_QUOTES,
      tornAccept: dialogue.TORN_BILL_ACCEPTED_MIRROR_RANTS,
      tornHandoff: dialogue.TORN_BILL_HANDOFF_RANTS,
      bump: dialogue.SPEED_BUMP_QUOTES,
      cassetteBlast: dialogue.CASSETTE_BLAST_QUOTES,
      cassetteOff: dialogue.CASSETTE_OFF_QUOTES,
      cassetteOn: dialogue.CASSETTE_ON_QUOTES,
      wakeFirst: dialogue.SLEEPER_WAKE_FIRST_TAP,
      wakeSecond: dialogue.SLEEPER_WAKE_SECOND_TAP,
      elderly: dialogue.ELDERLY_GENEROSITY_QUOTES,
      extraSeat: dialogue.EXTRA_SEAT_QUOTES,
      food: dialogue.FOOD_GAG_QUOTES,
      waiting: dialogue.WAITING_SHOUT_TEMPLATES.map(template => template('1.5 ج', '20')),
    };
    expect(pools).toMatchSnapshot();
    for (const pool of Object.values(pools)) {
      for (let i = 0; i < pool.length; i++) {
        expect(withRandomTape([(i + 0.5) / pool.length], (random) => pickRandom(pool, random)))
          .toEqual({ value: pool[i], reads: 1 });
      }
    }
  });

  it('freezes kiosk inventory metadata and price/ownership categories', () => {
    expect(KIOSK_TOOLS.map(tool => [tool.id, tool.priceEgp, Boolean(tool.repeatable)])).toEqual([
      ['casio_calculator', 30, false], ['conductor_notebook', 25, false],
      ['money_pouch', 35, false], ['kiosk_change_pack', 15, true],
    ]);
    expect(KIOSK_TOOLS).toMatchSnapshot();
  });

  it.each(routeIds)('keeps %s starting wallet and one-ride change pack value', routeId => {
    const route = getRouteById(routeId);
    const base = createStartingWallet(route.fareHalves);
    expect(base).toEqual({ 1: route.hasHalfPound ? 6 : 2, 2: 8, 10: 5, 20: 3, 40: 2, 100: 0, 200: 0, 400: 0 });
    expect(getWalletTotal(base)).toBe(route.hasHalfPound ? 212 : 208);
    const pack = createStartingWallet(route.fareHalves, true);
    expect(pack).toEqual({ ...base, 1: base[1] + 6, 2: base[2] + 8, 10: base[10] + 3 });
    expect(getWalletTotal(pack) - getWalletTotal(base)).toBe(52);
  });

  it.each([2, 10, 20, 40, 100, 200, 400] as DenomHalves[])('freezes denomination %s breakdown with and without half coins', denom => {
    for (const halves of [false, true]) {
      const pieces = getBreakdownForDenom(denom, halves);
      expect(pieces.reduce((sum, d) => sum + d, 0)).toBe(denom);
      expect(pieces.every(d => d < denom && DENOMINATIONS.includes(d))).toBe(true);
      expect(pieces).toMatchSnapshot('half coins ' + halves);
      const initial = createStartingWallet(14);
      const wallet = { ...initial, [denom]: initial[denom] + 1 };
      const broken = breakBillInWallet(wallet, halves, denom)!;
      expect(broken.brokenDenom).toBe(denom);
      expect(getWalletTotal(broken.wallet)).toBe(getWalletTotal(wallet));
    }
  });
});
