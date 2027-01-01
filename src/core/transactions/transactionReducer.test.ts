import { describe, expect, it } from 'vitest';
import type { SeatGroup, Wallet } from '../../types/game';
import { reduceTransaction } from './transactionReducer';
import type { TransactionState } from '../state/gameState';

const wallet = (overrides: Partial<Wallet> = {}): Wallet => ({
  1: 4,
  2: 4,
  10: 0,
  20: 0,
  40: 0,
  100: 0,
  200: 0,
  400: 0,
  ...overrides,
});

const group = (overrides: Partial<SeatGroup> = {}): SeatGroup => ({
  id: 'g1',
  seats: [4],
  peopleCount: 1,
  state: 'passing',
  bills: [10],
  billHalves: 10,
  groupFareHalves: 5,
  expectedChangeHalves: 5,
  isTorn: false,
  tornResolved: false,
  isSleeper: false,
  wakeTaps: 0,
  isElderly: false,
  hasFareDispute: false,
  disputeResolved: false,
  billCollected: false,
  waitRemainingMs: 0,
  waitTotalMs: 0,
  shoutedWaiting: false,
  quote: '',
  ...overrides,
});

const state = (overrides: Partial<TransactionState> = {}): TransactionState => ({
  groups: [group()],
  wallet: wallet(),
  stagedChange: [],
  selectedGroupId: 'g1',
  totalTransactions: 0,
  mistakesCount: 0,
  tornBillsAcceptedCount: 0,
  ...overrides,
});

describe('transactionReducer characterization', () => {
  it('stages only denominations that remain in the wallet', () => {
    const staged = reduceTransaction(state(), { type: 'STAGE_CHANGE', denom: 1 });
    expect(staged.accepted).toBe(true);
    expect(staged.state.stagedChange).toEqual([1]);

    const unavailable = reduceTransaction(
      state({ wallet: wallet({ 1: 0 }) }),
      { type: 'STAGE_CHANGE', denom: 1 }
    );
    expect(unavailable.accepted).toBe(false);
    expect(unavailable.state).toEqual(state({ wallet: wallet({ 1: 0 }) }));
  });

  it('matches the existing hold-for-change wallet and group behavior', () => {
    const reduced = reduceTransaction(state(), {
      type: 'HOLD_FOR_CHANGE',
      groupId: 'g1',
      waitMs: 55_000,
    });

    expect(reduced.accepted).toBe(true);
    expect(reduced.state.wallet[10]).toBe(1);
    expect(reduced.state.stagedChange).toEqual([]);
    expect(reduced.state.groups[0]).toMatchObject({
      state: 'waiting_change',
      billCollected: true,
      waitRemainingMs: 55_000,
      waitTotalMs: 55_000,
    });
  });

  it('rejects insufficient change without mutating gameplay state', () => {
    const current = state({ stagedChange: [1, 2] });
    const reduced = reduceTransaction(current, {
      type: 'SETTLE_TRANSACTION',
      groupId: 'g1',
      selectedChangeHalves: 3,
    });
    expect(reduced.accepted).toBe(false);
    expect(reduced.effect.type).toBe('insufficient_change');
    expect(reduced.state).toEqual(current);
  });

  it('matches exact settlement totals and clears staged change', () => {
    const current = state({ stagedChange: [1, 2, 2] });
    const reduced = reduceTransaction(current, {
      type: 'SETTLE_TRANSACTION',
      groupId: 'g1',
      selectedChangeHalves: 5,
    });

    expect(reduced.accepted).toBe(true);
    expect(reduced.state.wallet[10]).toBe(1);
    expect(reduced.state.wallet[1]).toBe(3);
    expect(reduced.state.wallet[2]).toBe(2);
    expect(reduced.state.stagedChange).toEqual([]);
    expect(reduced.state.totalTransactions).toBe(1);
    expect(reduced.state.groups[0]).toMatchObject({ state: 'settled', billCollected: true });
  });

  it('preserves torn-bill and overpayment accounting flags', () => {
    const torn = reduceTransaction(
      state({ groups: [group({ isTorn: true })], stagedChange: [1, 2, 2] }),
      { type: 'SETTLE_TRANSACTION', groupId: 'g1', selectedChangeHalves: 5 }
    );
    expect(torn.effect.acceptedUnresolvedTorn).toBe(true);
    expect(torn.state.tornBillsAcceptedCount).toBe(1);
    expect(torn.state.mistakesCount).toBe(1);

    const overpaid = reduceTransaction(
      state({ stagedChange: [1, 2, 2, 1] }),
      { type: 'SETTLE_TRANSACTION', groupId: 'g1', selectedChangeHalves: 6 }
    );
    expect(overpaid.effect.overpaid).toBe(true);
    expect(overpaid.state.mistakesCount).toBe(1);
  });

  it('keeps self fare and elderly free-ride rules separate', () => {
    const self = reduceTransaction(
      state({ groups: [group({ isSelfSeat: true, state: 'self_unpaid', bills: [] })] }),
      { type: 'COLLECT_SELF_FARE', groupId: 'g1', bills: [10] }
    );
    expect(self.accepted).toBe(true);
    expect(self.state.wallet[10]).toBe(1);
    expect(self.state.totalTransactions).toBe(1);
    expect(self.state.groups[0]).toMatchObject({ state: 'settled', billCollected: true });

    const elderly = reduceTransaction(
      state({ groups: [group({ isElderly: true, state: 'elderly_free' })] }),
      { type: 'RETURN_ELDERLY_MONEY', groupId: 'g1' }
    );
    expect(elderly.accepted).toBe(true);
    expect(elderly.state.wallet).toEqual(wallet());
    expect(elderly.state.groups[0]).toMatchObject({ state: 'settled', billCollected: false });
  });

  it('uses the existing bill-break rules without changing wallet totals', () => {
    const reduced = reduceTransaction(
      state({ wallet: wallet({ 20: 1 }) }),
      { type: 'BREAK_BILL', includeHalfCoins: true }
    );
    expect(reduced.accepted).toBe(true);
    expect(reduced.effect.brokenDenom).toBe(20);
    expect(reduced.state.wallet[20]).toBe(0);
    expect(reduced.state.wallet[10]).toBe(1);
    expect(reduced.state.wallet[2]).toBe(8);
    expect(reduced.state.wallet[1]).toBe(6);
  });

  it('records torn bills and mistakes on HOLD_FOR_CHANGE without double-counting on settle', () => {
    const initial = state({
      groups: [group({ isTorn: true, tornResolved: false, billCollected: false })],
    });

    const held = reduceTransaction(initial, {
      type: 'HOLD_FOR_CHANGE',
      groupId: 'g1',
      waitMs: 55_000,
    });

    expect(held.accepted).toBe(true);
    expect(held.effect.acceptedUnresolvedTorn).toBe(true);
    expect(held.state.tornBillsAcceptedCount).toBe(1);
    expect(held.state.mistakesCount).toBe(1);
    expect(held.state.groups[0]).toMatchObject({
      state: 'waiting_change',
      billCollected: true,
    });

    const settled = reduceTransaction(
      { ...held.state, stagedChange: [1, 2, 2] },
      { type: 'SETTLE_TRANSACTION', groupId: 'g1', selectedChangeHalves: 5 }
    );

    expect(settled.accepted).toBe(true);
    expect(settled.effect.acceptedUnresolvedTorn).toBe(false);
    expect(settled.state.tornBillsAcceptedCount).toBe(1);
    expect(settled.state.mistakesCount).toBe(1);
    expect(settled.state.groups[0]).toMatchObject({ state: 'settled', billCollected: true });
  });

  it('preserves broken wallet denominations across sequential BREAK_BILL and COLLECT_SELF_FARE', () => {
    const initial = state({
      wallet: wallet({ 20: 1 }),
      groups: [group({ id: 'self', isSelfSeat: true, state: 'self_unpaid', bills: [] })],
      selectedGroupId: 'self',
    });

    const broken = reduceTransaction(initial, {
      type: 'BREAK_BILL',
      includeHalfCoins: true,
    });
    expect(broken.accepted).toBe(true);
    expect(broken.state.wallet[20]).toBe(0);
    expect(broken.state.wallet[10]).toBe(1);

    const selfPaid = reduceTransaction(broken.state, {
      type: 'COLLECT_SELF_FARE',
      groupId: 'self',
      bills: [10],
    });
    expect(selfPaid.accepted).toBe(true);
    expect(selfPaid.state.wallet[20]).toBe(0);
    expect(selfPaid.state.wallet[10]).toBe(2);
    expect(selfPaid.state.wallet[2]).toBe(8);
    expect(selfPaid.state.wallet[1]).toBe(6);
  });
  it('does not allow a forged total or unavailable staged denomination to settle a fare', () => {
    const mismatch = state({ stagedChange: [1] });
    const forged = reduceTransaction(mismatch, {
      type: 'SETTLE_TRANSACTION', groupId: 'g1', selectedChangeHalves: 5,
    });
    expect(forged.accepted).toBe(false);
    expect(forged.state).toBe(mismatch);
    const unavailable = state({ stagedChange: [10] });
    const invalid = reduceTransaction(unavailable, {
      type: 'SETTLE_TRANSACTION', groupId: 'g1', selectedChangeHalves: 10,
    });
    expect(invalid.accepted).toBe(false);
    expect(invalid.state).toBe(unavailable);
  });
});
