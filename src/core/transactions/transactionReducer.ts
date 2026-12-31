import {
  addBillsToWallet,
  breakBillInWallet,
  removeBillsFromWallet,
} from '../../engine/money';
import type { DenomHalves, SeatGroup, Wallet } from '../../types/game';
import type { TransactionState } from '../state/gameState';

export type TransactionAction =
  | { type: 'STAGE_CHANGE'; denom: DenomHalves }
  | { type: 'CLEAR_STAGED_CHANGE' }
  | { type: 'REPLACE_STAGED_CHANGE'; denoms: DenomHalves[] }
  | { type: 'HOLD_FOR_CHANGE'; groupId: string; waitMs: number }
  | {
      type: 'SETTLE_TRANSACTION';
      groupId: string;
      selectedChangeHalves: number;
    }
  | { type: 'COLLECT_SELF_FARE'; groupId: string; bills: DenomHalves[] }
  | { type: 'RETURN_ELDERLY_MONEY'; groupId: string }
  | { type: 'BREAK_BILL'; includeHalfCoins: boolean };

export interface TransactionEffect {
  type: 'none' | 'staged' | 'held' | 'settled' | 'self_collected' | 'elderly_returned' | 'insufficient_change' | 'wallet_updated';
  acceptedUnresolvedTorn: boolean;
  overpaid: boolean;
  brokenDenom?: DenomHalves;
}

export interface TransactionReducerResult {
  state: TransactionState;
  accepted: boolean;
  reason?: string;
  effect: TransactionEffect;
}

const noEffect = (): TransactionEffect => ({
  type: 'none',
  acceptedUnresolvedTorn: false,
  overpaid: false,
});

const result = (
  state: TransactionState,
  effect: TransactionEffect,
  accepted = true,
  reason?: string
): TransactionReducerResult => ({ state, effect, accepted, reason });

const findGroup = (state: TransactionState, groupId: string): SeatGroup | undefined =>
  state.groups.find((group) => group.id === groupId);

const updateGroup = (
  state: TransactionState,
  groupId: string,
  updater: (group: SeatGroup) => SeatGroup
): SeatGroup[] => state.groups.map((group) => (group.id === groupId ? updater(group) : group));

export const reduceTransaction = (
  state: TransactionState,
  action: TransactionAction
): TransactionReducerResult => {
  switch (action.type) {
    case 'STAGE_CHANGE': {
      const used = state.stagedChange.filter((denom) => denom === action.denom).length;
      if ((state.wallet[action.denom] ?? 0) <= used) {
        return result(state, noEffect(), false, 'The requested denomination is unavailable.');
      }
      return result(
        { ...state, stagedChange: [...state.stagedChange, action.denom] },
        { ...noEffect(), type: 'staged' }
      );
    }
    case 'REPLACE_STAGED_CHANGE': {
      const available = { ...state.wallet };
      for (const denom of action.denoms) {
        if (!(available[denom] > 0)) return result(state, noEffect(), false, 'The requested denomination is unavailable.');
        available[denom] -= 1;
      }
      return result({ ...state, stagedChange: [...action.denoms] }, { ...noEffect(), type: 'staged' });
    }
    case 'CLEAR_STAGED_CHANGE':
      return result({ ...state, stagedChange: [] }, noEffect());
    case 'HOLD_FOR_CHANGE': {
      const group = findGroup(state, action.groupId);
      if (!group || group.state !== 'passing') {
        return result(state, noEffect(), false, 'Only a passing passenger can be held for change.');
      }
      const acceptedUnresolvedTorn = group.isTorn && !group.tornResolved && !group.billCollected;
      const nextWallet = group.billCollected ? state.wallet : addBillsToWallet(state.wallet, group.bills);
      return result(
        {
          ...state,
          wallet: nextWallet,
          stagedChange: [],
          mistakesCount: state.mistakesCount + (acceptedUnresolvedTorn ? 1 : 0),
          tornBillsAcceptedCount:
            state.tornBillsAcceptedCount + (acceptedUnresolvedTorn ? 1 : 0),
          groups: updateGroup(state, action.groupId, (current) => ({
            ...current,
            state: 'waiting_change',
            billCollected: true,
            waitRemainingMs: action.waitMs,
            waitTotalMs: action.waitMs,
            shoutedWaiting: false,
          })),
        },
        { type: 'held', acceptedUnresolvedTorn, overpaid: false }
      );
    }
    case 'SETTLE_TRANSACTION': {
      const group = findGroup(state, action.groupId);
      if (!group || (group.state !== 'passing' && group.state !== 'waiting_change')) {
        return result(state, noEffect(), false, 'The passenger cannot be settled in the current state.');
      }
      const actualChange = state.stagedChange.reduce((sum, denom) => sum + denom, 0);
      const available = { ...state.wallet };
      for (const denom of state.stagedChange) {
        if (!(available[denom] > 0)) return result(state, noEffect(), false, 'The staged change is unavailable.');
        available[denom] -= 1;
      }
      if (action.selectedChangeHalves !== actualChange) {
        return result(state, noEffect(), false, 'The selected change must match the staged denominations.');
      }
      if (action.selectedChangeHalves < group.expectedChangeHalves) {
        return result(
          state,
          { type: 'insufficient_change', acceptedUnresolvedTorn: false, overpaid: false },
          false,
          'The selected change is insufficient.'
        );
      }
      const nextWallet = group.billCollected
        ? removeBillsFromWallet(state.wallet, state.stagedChange)
        : removeBillsFromWallet(addBillsToWallet(state.wallet, group.bills), state.stagedChange);
      const acceptedUnresolvedTorn = group.isTorn && !group.tornResolved && !group.billCollected;
      const overpaid = action.selectedChangeHalves > group.expectedChangeHalves;
      return result(
        {
          ...state,
          wallet: nextWallet,
          stagedChange: [],
          totalTransactions: state.totalTransactions + 1,
          mistakesCount: state.mistakesCount + (acceptedUnresolvedTorn || overpaid ? 1 : 0),
          tornBillsAcceptedCount: state.tornBillsAcceptedCount + (acceptedUnresolvedTorn ? 1 : 0),
          groups: updateGroup(state, action.groupId, (current) => ({
            ...current,
            state: 'settled',
            billCollected: true,
          })),
        },
        { type: 'settled', acceptedUnresolvedTorn, overpaid }
      );
    }
    case 'COLLECT_SELF_FARE': {
      const group = findGroup(state, action.groupId);
      if (!group || !group.isSelfSeat || group.state !== 'self_unpaid') {
        return result(state, noEffect(), false, 'The self seat is not awaiting payment.');
      }
      return result(
        {
          ...state,
          wallet: addBillsToWallet(state.wallet, action.bills),
          stagedChange: [],
          totalTransactions: state.totalTransactions + 1,
          groups: updateGroup(state, action.groupId, (current) => ({
            ...current,
            state: 'settled',
            billCollected: true,
          })),
        },
        { ...noEffect(), type: 'self_collected' }
      );
    }
    case 'RETURN_ELDERLY_MONEY': {
      const group = findGroup(state, action.groupId);
      if (!group || !group.isElderly || group.state !== 'elderly_free') {
        return result(state, noEffect(), false, 'The elderly passenger is not awaiting a return.');
      }
      return result(
        {
          ...state,
          stagedChange: [],
          totalTransactions: state.totalTransactions + 1,
          groups: updateGroup(state, action.groupId, (current) => ({
            ...current,
            state: 'settled',
            billCollected: false,
          })),
        },
        { ...noEffect(), type: 'elderly_returned' }
      );
    }
    case 'BREAK_BILL': {
      const broken = breakBillInWallet(state.wallet, action.includeHalfCoins);
      if (!broken) {
        return result(state, noEffect(), false, 'No breakable bill is available.');
      }
      return result(
        { ...state, wallet: broken.wallet, stagedChange: [] },
        { ...noEffect(), type: 'wallet_updated', brokenDenom: broken.brokenDenom }
      );
    }
  }
};

export const transactionWalletTotal = (wallet: Wallet): number =>
  Object.entries(wallet).reduce((sum, [denom, count]) => sum + Number(denom) * Number(count), 0);
