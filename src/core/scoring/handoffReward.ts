export interface HandoffRewardInput {
  effectivePatience: number;
  totalTransactions: number;
  diffHalves: number;
  tornBillsAcceptedCount: number;
  mistakesCount: number;
  baseRewardEgp: number;
  fareHalves: number;
}

/** Pure reward policy. Keeping it outside React makes the exploit regression testable. */
export const calculateHandoffReward = ({
  effectivePatience,
  totalTransactions,
  diffHalves,
  tornBillsAcceptedCount,
  mistakesCount,
  baseRewardEgp,
  fareHalves,
}: HandoffRewardInput): number => {
  if (totalTransactions === 0) return 0;
  if (effectivePatience <= 0) return 5;
  if (diffHalves === 0 && tornBillsAcceptedCount === 0) {
    return baseRewardEgp + (mistakesCount === 0 ? 15 : 5);
  }
  if (Math.abs(diffHalves) <= fareHalves) {
    return Math.max(10, Math.floor(baseRewardEgp * 0.5));
  }
  return 8;
};
