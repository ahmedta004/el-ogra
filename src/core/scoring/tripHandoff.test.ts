import { expect, it } from 'vitest';
import { summarizeTripHandoff } from './tripHandoff';
import { createEmptyWallet } from '../../data/currency';
import type { TransactionState } from '../state/gameState';
import type { SeatGroup } from '../../types/game';

const group = (overrides: Partial<SeatGroup>): SeatGroup => ({
  id: 'a', seats: [1], peopleCount: 1, state: 'settled', bills: [20],
  billHalves: 20, expectedChangeHalves: 6, groupFareHalves: 14,
  isTorn: false, tornResolved: false, isSleeper: false, wakeTaps: 0,
  isElderly: false, hasFareDispute: false, disputeResolved: false, billCollected: true,
  waitRemainingMs: 0, waitTotalMs: 0, shoutedWaiting: false, quote: '', ...overrides,
});
it('uses the live fare pool, excludes free rides, and identifies pending change and self fare', () => {
  const transaction: TransactionState = {
    groups: [
      group({}),
      group({ id: 'elder', seats: [2], isElderly: true, billCollected: false }),
      group({ id: 'self', seats: [3], isSelfSeat: true, state: 'self_unpaid', billCollected: false }),
      group({ id: 'held', seats: [4], state: 'waiting_change' }),
    ],
    wallet: { ...createEmptyWallet(), 2: 17 }, stagedChange: [], selectedGroupId: 'held',
    totalTransactions: 2, mistakesCount: 1, tornBillsAcceptedCount: 1,
  };
  const tally = summarizeTripHandoff(transaction, 14, 0, 0);
  expect(tally).toMatchObject({
    billableSeats: 3, expectedTotalHalves: 42, collectedPoolHalves: 34, diffHalves: -8,
    freeRideSeatsCount: 1, waitingChangeSeatsCount: 1, unpaidChangeOwedHalves: 6,
    selfForgotToPay: true, tornBillsAcceptedCount: 1,
  });
  const after = summarizeTripHandoff({ ...transaction, wallet: { ...transaction.wallet, 2: 21 } }, 14, 0, 0);
  expect(after.diffHalves).toBe(0);
  expect(tally.diffHalves).toBe(-8);
});
