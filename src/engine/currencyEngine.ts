import { createEmptyPool, DENOMINATIONS_DESC } from '../data/currency';
import type { BillPool, Denomination } from '../types/game';

export function getPoolTotal(pool: BillPool): number {
  return (
    pool[1] * 1 +
    pool[5] * 5 +
    pool[10] * 10 +
    pool[20] * 20 +
    pool[50] * 50 +
    pool[100] * 100 +
    pool[200] * 200
  );
}

export function addBillsToPool(pool: BillPool, bills: Denomination[]): BillPool {
  const next: BillPool = { ...pool };
  for (const bill of bills) {
    next[bill] = (next[bill] ?? 0) + 1;
  }
  return next;
}

export function mergePools(a: BillPool, b: BillPool): BillPool {
  return {
    1: a[1] + b[1],
    5: a[5] + b[5],
    10: a[10] + b[10],
    20: a[20] + b[20],
    50: a[50] + b[50],
    100: a[100] + b[100],
    200: a[200] + b[200],
  };
}

export function subtractPool(pool: BillPool, toSubtract: BillPool): BillPool {
  return {
    1: Math.max(0, pool[1] - toSubtract[1]),
    5: Math.max(0, pool[5] - toSubtract[5]),
    10: Math.max(0, pool[10] - toSubtract[10]),
    20: Math.max(0, pool[20] - toSubtract[20]),
    50: Math.max(0, pool[50] - toSubtract[50]),
    100: Math.max(0, pool[100] - toSubtract[100]),
    200: Math.max(0, pool[200] - toSubtract[200]),
  };
}

export function canBreakDenomination(denom: Denomination): boolean {
  return denom > 1;
}

/**
 * Realistic Egyptian microbus bill breakdown when breaking change
 * with the driver ("فك من السواق") or a helpful passenger ("فكّوا من بعض").
 */
export function getBreakResult(denom: Denomination): Denomination[] {
  switch (denom) {
    case 200:
      return [100, 50, 20, 20, 10];
    case 100:
      return [50, 20, 20, 5, 5];
    case 50:
      return [20, 20, 5, 5];
    case 20:
      return [10, 5, 1, 1, 1, 1, 1];
    case 10:
      return [5, 1, 1, 1, 1, 1];
    case 5:
      return [1, 1, 1, 1, 1];
    default:
      return [1];
  }
}

export function breakBillInPool(pool: BillPool, denom: Denomination): BillPool | null {
  if (!canBreakDenomination(denom) || pool[denom] <= 0) return null;
  const next: BillPool = { ...pool, [denom]: pool[denom] - 1 };
  const broken = getBreakResult(denom);
  for (const b of broken) {
    next[b] += 1;
  }
  return next;
}

/**
 * Exact bounded subset-sum solver to find the cleanest combination of bills
 * currently available in `pool` that sums to `targetAmount`.
 * Handles non-greedy cases like target=60 with {50:1, 20:3} -> picks 3x20!
 */
export function findBestChangeSubset(
  pool: BillPool,
  targetAmount: number
): BillPool | null {
  if (targetAmount <= 0) return createEmptyPool();
  if (getPoolTotal(pool) < targetAmount) return null;

  let bestSolution: BillPool | null = null;
  let bestCount = Infinity;

  const current: BillPool = createEmptyPool();

  function dfs(idx: number, remaining: number, billCount: number) {
    if (remaining === 0) {
      if (billCount < bestCount) {
        bestCount = billCount;
        bestSolution = { ...current };
      }
      return;
    }
    if (idx >= DENOMINATIONS_DESC.length || billCount >= bestCount) {
      return;
    }

    const denom = DENOMINATIONS_DESC[idx];
    const maxUsable = Math.min(pool[denom], Math.floor(remaining / denom));

    // Prune: even taking all remaining smaller bills can't reach remaining
    let maxPossibleRest = 0;
    for (let j = idx; j < DENOMINATIONS_DESC.length; j++) {
      const d = DENOMINATIONS_DESC[j];
      maxPossibleRest += pool[d] * d;
    }
    if (maxPossibleRest < remaining) return;

    // Try higher counts of larger bills first so we find minimal bill counts quickly
    for (let count = maxUsable; count >= 0; count--) {
      current[denom] = count;
      dfs(idx + 1, remaining - count * denom, billCount + count);
    }
    current[denom] = 0;
  }

  dfs(0, targetAmount, 0);
  return bestSolution;
}

/**
 * Formats an exact bill list like [10, 5, 1] into readable Arabic text.
 */
export function formatBillsArabic(bills: Denomination[]): string {
  const counts = new Map<Denomination, number>();
  for (const b of bills) {
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  const parts: string[] = [];
  for (const d of DENOMINATIONS_DESC) {
    const c = counts.get(d);
    if (c) {
      parts.push(c > 1 ? `${c}×${d}ج` : `${d}ج`);
    }
  }
  return parts.join(' + ');
}

/**
 * Converts a positive integer into clean Egyptian currency bills (smallest count).
 */
export function decomposeAmountToBills(amount: number): Denomination[] {
  const result: Denomination[] = [];
  let rem = Math.max(0, Math.round(amount));
  for (const d of DENOMINATIONS_DESC) {
    while (rem >= d) {
      result.push(d);
      rem -= d;
    }
  }
  return result;
}
