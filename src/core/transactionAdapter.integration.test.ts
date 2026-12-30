import { describe, expect, it } from 'vitest';
import { GameController } from './gameController';
import { reduceTransaction } from './transactions/transactionReducer';
import type { SeatGroup, Wallet } from '../types/game';

const wallet = (): Wallet => ({
  1: 4,
  2: 4,
  10: 0,
  20: 0,
  40: 0,
  100: 0,
  200: 0,
  400: 0,
});

const group = { id: 'integration-group', state: 'passing', expectedChangeHalves: 5 } as SeatGroup;

describe('transaction controller adapter integration', () => {
  it('keeps the controller transaction snapshot as the single read/write source', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP',
      tripId: 'integration-trip',
      chapterId: 'chapter-01',
      routeId: 'balad-12-5',
      seed: 7,
      atMs: 100,
    });
    const initial = {
      groups: [group],
      wallet: wallet(),
      stagedChange: [],
      selectedGroupId: group.id,
      totalTransactions: 0,
      mistakesCount: 0,
      tornBillsAcceptedCount: 0,
    };
    controller.dispatch({
      type: 'SYNC_TRANSACTION_STATE',
      transaction: initial,
      cause: 'trip_initialized',
      atMs: 101,
    });

    const next = reduceTransaction(initial, { type: 'STAGE_CHANGE', denom: 1 });
    expect(next.accepted).toBe(true);
    controller.dispatch({
      type: 'SYNC_TRANSACTION_STATE',
      transaction: next.state,
      cause: 'change_staged',
      atMs: 102,
    });

    expect(controller.getState().transaction?.stagedChange).toEqual([1]);
    expect(controller.getState().transaction?.groups).toBe(initial.groups);
    expect(controller.getState().transaction?.wallet).toBe(initial.wallet);
  });

  it('publishes a new immutable snapshot without mutating the previous one', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP',
      tripId: 'immutable-trip',
      chapterId: 'chapter-01',
      routeId: 'balad-12-5',
      seed: 8,
      atMs: 100,
    });
    const first = {
      groups: [group],
      wallet: wallet(),
      stagedChange: [],
      selectedGroupId: group.id,
      totalTransactions: 0,
      mistakesCount: 0,
      tornBillsAcceptedCount: 0,
    };
    controller.dispatch({ type: 'SYNC_TRANSACTION_STATE', transaction: first, cause: 'trip_initialized', atMs: 101 });
    const second = { ...first, stagedChange: [1 as const] };
    controller.dispatch({ type: 'SYNC_TRANSACTION_STATE', transaction: second, cause: 'change_staged', atMs: 102 });
    expect(first.stagedChange).toEqual([]);
    expect(controller.getState().transaction?.stagedChange).toEqual([1]);
    expect(controller.getState().eventLog.at(-1)?.event.type).toBe('TRANSACTION_STATE_SYNCED');
  });
});
