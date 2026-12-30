import { createEmptyWallet, DENOMINATIONS, DENOMINATIONS_DESC } from '../data/currency';
import type { DenomHalves, DriverHandoffResult, Wallet } from '../types/game';

/** Format integer half-pounds cleanly for UI (e.g. 25 -> "12.5", 20 -> "10", 1 -> "0.5") */
export function formatEGP(halves: number, options?: { withUnit?: boolean }): string {
  const sign = halves < 0 ? '-' : '';
  const abs = Math.abs(Math.round(halves));
  const whole = Math.floor(abs / 2);
  const hasHalf = abs % 2 === 1;
  const num = hasHalf ? `${whole}.5` : `${whole}`;
  return options?.withUnit ? `${sign}${num} جنيه` : `${sign}${num}`;
}

export function calculateGroupFare(fareHalves: number, peopleCount: number): number {
  return fareHalves * peopleCount;
}

export function calculateExpectedChange(
  billHalves: number,
  fareHalves: number,
  peopleCount: number
): number {
  return Math.max(0, billHalves - fareHalves * peopleCount);
}

export function getWalletTotal(wallet: Wallet): number {
  let sum = 0;
  for (const d of DENOMINATIONS) {
    sum += (wallet[d] ?? 0) * d;
  }
  return sum;
}

export function createStartingWallet(
  fareHalves: number,
  hasChangePack = false
): Wallet {
  const hasHalf = fareHalves % 2 === 1;
  const w: Wallet = createEmptyWallet();
  w[1] = hasHalf ? 6 : 2;   // 0.50 coins
  w[2] = 8;                 // 1 EGP coins
  w[10] = 5;                // 5 EGP bills
  w[20] = 3;                // 10 EGP bills
  w[40] = 2;                // 20 EGP bills

  if (hasChangePack) {
    w[1] += 6;
    w[2] += 8;
    w[10] += 3;
  }
  return w;
}

export function addBillsToWallet(wallet: Wallet, bills: DenomHalves[]): Wallet {
  const next: Wallet = { ...wallet };
  for (const b of bills) {
    next[b] = (next[b] ?? 0) + 1;
  }
  return next;
}

export function removeBillsFromWallet(wallet: Wallet, bills: DenomHalves[]): Wallet {
  const next: Wallet = { ...wallet };
  for (const b of bills) {
    next[b] = Math.max(0, (next[b] ?? 0) - 1);
  }
  return next;
}

/** Decompose an integer half-pound amount into minimal valid Egyptian denominations */
export function decomposeHalvesToBills(amountHalves: number): DenomHalves[] {
  const result: DenomHalves[] = [];
  let rem = Math.max(0, Math.round(amountHalves));
  for (const d of DENOMINATIONS_DESC) {
    while (rem >= d) {
      result.push(d);
      rem -= d;
    }
  }
  return result;
}

/**
 * Exact bounded subset-sum solver: finds the smallest number of bills in `wallet`
 * that sum to `targetHalves` (never tripped up by non-greedy cases!).
 */
export function findBestChangeSubset(
  wallet: Wallet,
  targetHalves: number
): DenomHalves[] | null {
  if (targetHalves <= 0) return [];
  if (getWalletTotal(wallet) < targetHalves) return null;

  let bestCounts: Wallet | null = null;
  let bestLen = Infinity;
  const current: Wallet = createEmptyWallet();

  function dfs(idx: number, remaining: number, used: number) {
    if (remaining === 0) {
      if (used < bestLen) {
        bestLen = used;
        bestCounts = { ...current };
      }
      return;
    }
    if (idx >= DENOMINATIONS_DESC.length || used >= bestLen) return;

    let maxRest = 0;
    for (let j = idx; j < DENOMINATIONS_DESC.length; j++) {
      const d = DENOMINATIONS_DESC[j];
      maxRest += wallet[d] * d;
    }
    if (maxRest < remaining) return;

    const denom = DENOMINATIONS_DESC[idx];
    const maxTake = Math.min(wallet[denom], Math.floor(remaining / denom));
    for (let c = maxTake; c >= 0; c--) {
      current[denom] = c;
      dfs(idx + 1, remaining - c * denom, used + c);
    }
    current[denom] = 0;
  }

  dfs(0, targetHalves, 0);

  if (!bestCounts) return null;
  const flat: DenomHalves[] = [];
  for (const d of DENOMINATIONS_DESC) {
    const count = (bestCounts as Wallet)[d];
    for (let i = 0; i < count; i++) {
      flat.push(d);
    }
  }
  return flat;
}

export function canMakeExactChange(wallet: Wallet, targetHalves: number): boolean {
  return findBestChangeSubset(wallet, targetHalves) !== null;
}

/** Pick the largest breakable denomination currently in wallet (prefers 400..10, falls back to 2 for half-pound needs) */
export function getBreakableDenomination(
  wallet: Wallet,
  needHalfCoin = false
): DenomHalves | null {
  if (needHalfCoin && wallet[1] === 0 && wallet[2] > 0) {
    return 2;
  }
  const order: DenomHalves[] = [400, 200, 100, 40, 20, 10, 2];
  for (const d of order) {
    if ((wallet[d] ?? 0) > 0) return d;
  }
  return null;
}

/** Realistic Egyptian bill breakdown including 0.50 coins when helpful */
export function getBreakdownForDenom(
  denom: DenomHalves,
  includeHalfCoins: boolean
): DenomHalves[] {
  switch (denom) {
    case 400: // 200 EGP
      return [200, 100, 40, 40, 20];
    case 200: // 100 EGP
      return [100, 40, 40, 10, 10];
    case 100: // 50 EGP
      return [40, 40, 10, 10];
    case 40: // 20 EGP
      return includeHalfCoins
        ? [20, 10, 2, 2, 2, 2, 1, 1]
        : [20, 10, 2, 2, 2, 2, 2];
    case 20: // 10 EGP
      return includeHalfCoins
        ? [10, 2, 2, 2, 2, 1, 1]
        : [10, 2, 2, 2, 2, 2];
    case 10: // 5 EGP
      return includeHalfCoins ? [2, 2, 2, 2, 1, 1] : [2, 2, 2, 2, 2];
    case 2: // 1 EGP -> two 0.50 coins
      return [1, 1];
    default:
      return [1];
  }
}

export function breakBillInWallet(
  wallet: Wallet,
  includeHalfCoins: boolean,
  explicitDenom?: DenomHalves
): { wallet: Wallet; brokenDenom: DenomHalves } | null {
  const target =
    explicitDenom && wallet[explicitDenom] > 0
      ? explicitDenom
      : getBreakableDenomination(wallet, includeHalfCoins);
  if (!target || target <= 1 || wallet[target] <= 0) return null;

  const pieces = getBreakdownForDenom(target, includeHalfCoins);
  const next: Wallet = { ...wallet, [target]: wallet[target] - 1 };
  for (const p of pieces) {
    next[p] = (next[p] ?? 0) + 1;
  }
  return { wallet: next, brokenDenom: target };
}

export function calculateDriverHandoff(params: {
  startingWalletTotalHalves: number;
  currentWalletTotalHalves: number;
  totalSeats: number;
  fareHalves: number;
  freeRideSeatsCount: number;
  tornBillsAcceptedCount: number;
  unpaidSeatsCount: number;
  waitingChangeSeatsCount: number;
  unpaidChangeOwedHalves: number;
  selfForgotToPay: boolean;
  droppedCashLostHalves: number;
}): DriverHandoffResult {
  const billableSeats = Math.max(0, params.totalSeats - params.freeRideSeatsCount);
  const expectedTotalHalves = billableSeats * params.fareHalves;
  const collectedPoolHalves =
    params.currentWalletTotalHalves - params.startingWalletTotalHalves;
  const diffHalves = collectedPoolHalves - expectedTotalHalves;

  return {
    totalSeats: params.totalSeats,
    billableSeats,
    freeRideSeatsCount: params.freeRideSeatsCount,
    fareHalves: params.fareHalves,
    expectedTotalHalves,
    collectedPoolHalves,
    diffHalves,
    tornBillsAcceptedCount: params.tornBillsAcceptedCount,
    unpaidSeatsCount: params.unpaidSeatsCount,
    waitingChangeSeatsCount: params.waitingChangeSeatsCount,
    unpaidChangeOwedHalves: params.unpaidChangeOwedHalves,
    selfForgotToPay: params.selfForgotToPay,
    droppedCashLostHalves: params.droppedCashLostHalves,
  };
}
