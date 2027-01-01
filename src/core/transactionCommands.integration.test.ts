import { describe, expect, it } from 'vitest';
import { GameController } from './gameController';
import type { GameCommand } from './commands/gameCommands';
import { getWalletTotal } from '../engine/money';
import type { SeatGroup, Wallet } from '../types/game';

const wallet = (): Wallet => ({ 1: 4, 2: 4, 10: 0, 20: 1, 40: 0, 100: 0, 200: 0, 400: 0 });
const group: SeatGroup = {
  id: 'g1', seats: [4], peopleCount: 1, state: 'passing',
  bills: [10], billHalves: 10, groupFareHalves: 5, expectedChangeHalves: 5,
  isTorn: true, tornResolved: false, isSleeper: false, wakeTaps: 0,
  isElderly: false, hasFareDispute: false, disputeResolved: false,
  billCollected: false, waitRemainingMs: 0, waitTotalMs: 0, shoutedWaiting: false, quote: '',
};
const start = () => {
  const controller = new GameController();
  controller.dispatch({ type: 'START_TRIP', tripId: 'test', chapterId: 'c1', routeId: 'r1', seed: 7, atMs: 1 });
  controller.dispatch({ type: 'INITIALIZE_TRANSACTION', atMs: 2, transaction: {
    groups: [group, { ...group, id: 'self', state: 'self_unpaid', isSelfSeat: true, groupFareHalves: 10, bills: [], isTorn: false }],
    wallet: wallet(), stagedChange: [], selectedGroupId: group.id, totalTransactions: 0,
    mistakesCount: 0, tornBillsAcceptedCount: 0,
  }});
  return controller;
};

describe('controller transaction command integration', () => {
  it('commits hold, break, staged denominations and settlement directly with single accounting', () => {
    const c = start();
    const initial = c.getState().transaction!;
    const held = c.dispatch({ type: 'HOLD_FOR_CHANGE', groupId: group.id, waitMs: 55000, atMs: 3 });
    expect(held.accepted).toBe(true);
    expect(held.transactionEffect?.acceptedUnresolvedTorn).toBe(true);
    expect(held.state.transaction?.wallet[10]).toBe(1);
    expect(held.state.transaction?.mistakesCount).toBe(1);
    expect(held.state.transaction?.tornBillsAcceptedCount).toBe(1);
    expect(held.events[0]?.event.type).toBe('FARE_HELD_FOR_CHANGE');
    expect(initial.wallet[10]).toBe(0);
    expect(initial.groups[0].state).toBe('passing');

    const broken = c.dispatch({ type: 'BREAK_BILL', includeHalfCoins: true, atMs: 4 });
    expect(getWalletTotal(broken.state.transaction!.wallet)).toBe(getWalletTotal(held.state.transaction!.wallet));
    c.dispatch({ type: 'PATCH_TRANSACTION', cause: 'passenger_updated', patch: { selectedGroupId: group.id }, atMs: 5 });
    c.dispatch({ type: 'REPLACE_STAGED_CHANGE', denoms: [1, 2, 2], atMs: 6 });
    const settled = c.dispatch({ type: 'SETTLE_TRANSACTION', groupId: group.id, atMs: 7 });
    expect(settled.accepted).toBe(true);
    expect(settled.state.transaction?.groups[0].state).toBe('settled');
    expect(settled.state.transaction?.tornBillsAcceptedCount).toBe(1);
    expect(settled.state.transaction?.mistakesCount).toBe(1);
    expect(settled.state.transaction?.totalTransactions).toBe(1);
    expect(getWalletTotal(settled.state.transaction!.wallet)).toBe(getWalletTotal(initial.wallet) + 5);
    expect(settled.events[0]?.event.type).toBe('FARE_SETTLED');

    c.dispatch({ type: 'PATCH_TRANSACTION', cause: 'passenger_updated', patch: { selectedGroupId: 'self' }, atMs: 8 });
    const paid = c.dispatch({ type: 'COLLECT_FARE', groupId: 'self', atMs: 9 });
    expect(paid.state.transaction?.wallet[20]).toBe(0);
    expect(getWalletTotal(paid.state.transaction!.wallet)).toBe(getWalletTotal(initial.wallet) + 15);
    expect(paid.state.transaction?.totalTransactions).toBe(2);
    expect(c.dispatch({ type: 'COLLECT_FARE', groupId: 'self', atMs: 10 }).accepted).toBe(false);
  });

  it('records inadequate change once without transferring money and refuses invalid denominations', () => {
    const c = start();
    const initial = c.getState().transaction!;
    const partial = c.dispatch({ type: 'STAGE_CHANGE', denom: 1, atMs: 3 });
    const rejected = c.dispatch({ type: 'SETTLE_TRANSACTION', groupId: group.id, atMs: 4 });
    expect(rejected.accepted).toBe(false);
    expect(rejected.transactionEffect?.type).toBe('insufficient_change');
    expect(rejected.state.transaction?.mistakesCount).toBe(1);
    expect(rejected.state.transaction?.wallet).toBe(initial.wallet);
    expect(rejected.state.transaction?.stagedChange).toEqual(partial.state.transaction?.stagedChange);
    expect(rejected.events[0]?.event.type).toBe('FARE_SETTLEMENT_REJECTED');
    expect(c.dispatch({ type: 'REPLACE_STAGED_CHANGE', denoms: [400], atMs: 5 }).accepted).toBe(false);
    expect(c.getState().transaction?.stagedChange).toEqual([1]);
  });

  it.each(['PAUSE_GAME', 'OPEN_HANDOFF', 'RETURN_TO_ROUTES'] as const)(
    'blocks late transaction and meter mutations after %s', (type) => {
      const c = start();
      const transition: GameCommand = type === 'OPEN_HANDOFF' ? { type, forced: false, atMs: 3 } : { type, atMs: 3 };
      c.dispatch(transition);
      const before = c.getState();
      const commands: GameCommand[] = [
        { type: 'HOLD_FOR_CHANGE', groupId: group.id, waitMs: 55000, atMs: 4 },
        { type: 'PATCH_TRANSACTION', patch: { groups: [] }, cause: 'passenger_updated', atMs: 4 },
        { type: 'APPLY_METER_EFFECT', tripId: 'test', reason: 'late', effect: { type: 'PATIENCE_DELTA', amount: -20 }, atMs: 4 },
        { type: 'APPLY_GAMEPLAY_EFFECT', tripId: 'test', effect: { reason: 'late', meter: { type: 'GOODWILL_DELTA', amount: 20 } }, atMs: 4 },
      ];
      for (const command of commands) expect(c.dispatch(command).accepted).toBe(false);
      expect(c.getState().transaction).toBe(before.transaction);
      expect(c.getState().meters).toBe(before.meters);
    }
  );

  it('cannot reinitialize an active trip and clears the previous transaction on replay', () => {
    const c = start();
    const initial = c.getState().transaction!;
    expect(c.dispatch({ type: 'INITIALIZE_TRANSACTION', transaction: initial, atMs: 3 }).accepted).toBe(false);
    c.dispatch({ type: 'OPEN_HANDOFF', forced: false, atMs: 4 });
    c.dispatch({ type: 'START_TRIP', tripId: 'new', chapterId: 'c1', routeId: 'r1', seed: 8, atMs: 5 });
    expect(c.getState().transaction).toBeNull();
    expect(c.getState().trip?.tripId).toBe('new');
  });
});
