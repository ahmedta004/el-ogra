import { calculateDriverHandoff, getWalletTotal } from '../../engine/money';
import type { TransactionState } from '../state/gameState';

export function summarizeTripHandoff(
  transaction: TransactionState,
  fareHalves: number,
  startingWalletTotalHalves: number,
  droppedCashLostHalves: number,
) {
  let freeRideSeatsCount = 0;
  let unpaidSeatsCount = 0;
  let waitingChangeSeatsCount = 0;
  let unpaidChangeOwedHalves = 0;
  let selfForgotToPay = false;
  for (const group of transaction.groups) {
    if (group.isSelfSeat && group.state === 'self_unpaid') {
      selfForgotToPay = true;
      unpaidSeatsCount += 1;
    } else if (group.isElderly && group.state === 'settled') {
      freeRideSeatsCount += group.peopleCount;
    } else if (group.state === 'waiting_change') {
      waitingChangeSeatsCount += group.peopleCount;
      unpaidChangeOwedHalves += group.expectedChangeHalves;
    } else if (group.state !== 'settled') {
      unpaidSeatsCount += group.peopleCount;
    }
  }
  return calculateDriverHandoff({
    startingWalletTotalHalves,
    currentWalletTotalHalves: getWalletTotal(transaction.wallet),
    totalSeats: transaction.groups.reduce((sum, group) => sum + group.peopleCount, 0) || 14,
    fareHalves, freeRideSeatsCount, tornBillsAcceptedCount: transaction.tornBillsAcceptedCount,
    unpaidSeatsCount, waitingChangeSeatsCount, unpaidChangeOwedHalves, selfForgotToPay,
    droppedCashLostHalves,
  });
}
