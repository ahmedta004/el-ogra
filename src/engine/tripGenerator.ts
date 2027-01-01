import type { RandomSource } from './rng/seededRng';
import {
  buildFareDisputeQuote,
  buildPassengerPaymentQuote,
  buildTornBillSuspiciousQuote,
  ELDERLY_GENEROSITY_QUOTES,
  FOOD_GAG_QUOTES,
  pickRandom,
} from '../data/quotes';
import {
  calculateExpectedChange,
  calculateGroupFare,
} from './money';
import type { DenomHalves, RouteConfig, SeatGroup } from '../types/game';

/**
 * 14-seat authentic Egyptian Toyota HiAce layout (+ optional seat #15 when "خدو بس!" triggers!):
 * - Front beside driver: [1, 2]
 * - Row 1 behind driver: [3 (YOU - سامي!), 4, 5, 6 (قلاب)]
 * - Row 2 middle:        [7, 8, 9, 10 (قلاب)]
 * - Back bench:          [11, 12, 13, 14] (+ 15 dynamically on "خدو بس!")
 */
export const MICROBUS_ROWS = [
  { id: 'front', label: 'الكابينة الأمامية', seats: [1, 2], foldoutSeat: null as number | null },
  { id: 'row1', label: 'صف ١ (ورا السواق)', seats: [3, 4, 5, 6], foldoutSeat: 6 },
  { id: 'row2', label: 'صف ٢', seats: [7, 8, 9, 10], foldoutSeat: 10 },
  { id: 'back', label: 'الكنبة الأخيرة', seats: [11, 12, 13, 14], foldoutSeat: null as number | null },
];

export const PLAYER_SEAT_ID = 3;

const CLEAN_REPLACEMENT_CANDIDATES: DenomHalves[] = [10, 20, 40, 100, 200, 400];

function partitionSeats(seats: number[], maxGroupSize: number, random: RandomSource): number[][] {
  const groups: number[][] = [];
  let idx = 0;
  while (idx < seats.length) {
    // Keep Sami's own seat (#3) always as its own single seat!
    if (seats[idx] === PLAYER_SEAT_ID) {
      groups.push([PLAYER_SEAT_ID]);
      idx += 1;
      continue;
    }

    const remaining = seats.length - idx;
    // Don't merge across PLAYER_SEAT_ID
    let span = 0;
    while (span < remaining && seats[idx + span] !== PLAYER_SEAT_ID) {
      span += 1;
    }

    const maxAllowed = Math.min(span, maxGroupSize);
    let size = 1;
    if (maxAllowed >= 2) {
      const roll = random.next();
      if (maxAllowed >= 4 && roll < 0.16) size = 4;
      else if (maxAllowed >= 3 && roll < 0.34) size = 3;
      else if (roll < 0.66) size = 2;
      else size = 1;
    }
    groups.push(seats.slice(idx, idx + size));
    idx += size;
  }
  return groups;
}

function buildSeatPartitions(route: RouteConfig, random: RandomSource): number[][] {
  const maxGroupSize = route.order >= 3 ? 4 : 3;
  let groups: number[][] = [];
  for (const row of MICROBUS_ROWS) {
    groups = groups.concat(partitionSeats(row.seats, maxGroupSize, random));
  }

  const neededSingles =
    route.sleeperCount +
    (route.generosityEnabled ? 1 : 0) +
    (route.foodGagEnabled ? 1 : 0);

  let nonPlayerSingles = groups.filter(
    (g) => g.length === 1 && g[0] !== PLAYER_SEAT_ID
  ).length;

  while (nonPlayerSingles < neededSingles) {
    const splitIdx = groups.findIndex((g) => g.length >= 2);
    if (splitIdx === -1) break;
    const target = groups[splitIdx];
    groups.splice(splitIdx, 1, [target[0]], target.slice(1));
    nonPlayerSingles = groups.filter(
      (g) => g.length === 1 && g[0] !== PLAYER_SEAT_ID
    ).length;
  }

  return groups;
}

function chooseBillsForFare(
  fareHalves: number,
  peopleCount: number,
  route: RouteConfig,
  random: RandomSource,
  forceHalfChange = false
): DenomHalves[] {
  const groupFare = calculateGroupFare(fareHalves, peopleCount);

  const candidateCombos: DenomHalves[][] = [
    [10],
    [20],
    [40],
    [20, 10],
    [40, 10],
    [100],
    [100, 20],
    [200],
    [400],
  ];

  // For the iconic 9 EGP route, favor 10/20 bills so players feel the 1 EGP coin crunch!
  if (fareHalves === 18 && peopleCount === 1) {
    candidateCombos.unshift([20], [20], [40]);
  }

  const validCombos = candidateCombos.filter((combo) => {
    const sum = combo.reduce((a, b) => a + b, 0);
    if (sum < groupFare) return false;
    if (combo.length > 1 && sum - groupFare >= 40) return false;
    return true;
  });

  if (forceHalfChange) {
    const halfCombos = validCombos.filter((combo) => {
      const sum = combo.reduce((a, b) => a + b, 0);
      return (sum - groupFare) % 2 === 1;
    });
    if (halfCombos.length > 0) {
      return pickRandom(halfCombos, random);
    }
  }

  const singles = validCombos.filter((c) => c.length === 1);
  if (singles.length > 0) {
    const bigSingles = singles.filter((c) => c[0] >= 100);
    const smallSingles = singles.filter((c) => c[0] < 100);
    if (bigSingles.length > 0 && random.next() < route.bigBillWeight) {
      return pickRandom(bigSingles, random);
    }
    if (smallSingles.length > 0) {
      return pickRandom(smallSingles, random);
    }
    return pickRandom(singles, random);
  }

  return validCombos[0] ?? [400];
}

export function getCleanReplacementBill(
  groupFareHalves: number,
  currentBills: DenomHalves[]
): DenomHalves[] {
  const currentTotal = currentBills.reduce((a, b) => a + b, 0);
  const exactSame = CLEAN_REPLACEMENT_CANDIDATES.find((b) => b === currentTotal);
  if (exactSame && exactSame >= groupFareHalves) {
    return [exactSame];
  }
  const smallestValid = CLEAN_REPLACEMENT_CANDIDATES.find(
    (b) => b >= groupFareHalves
  );
  return [smallestValid ?? 400];
}

/** Generate a single extra passenger squeezed onto the back bench ("خدو بس!" — OGRA-031) */
export function createExtraPassengerGroup(route: RouteConfig, random: RandomSource, dialogueRandom: RandomSource): SeatGroup {
  const bills = chooseBillsForFare(route.fareHalves, 1, route, random, route.hasHalfPound);
  const billHalves = bills.reduce((a, b) => a + b, 0);
  const groupFareHalves = route.fareHalves;
  const expectedChangeHalves = calculateExpectedChange(
    billHalves,
    route.fareHalves,
    1
  );

  return {
    id: 'grp-extra-15',
    seats: [15],
    peopleCount: 1,
    state: 'passing',
    bills,
    billHalves,
    groupFareHalves,
    expectedChangeHalves,
    isTorn: false,
    tornResolved: false,
    isSleeper: false,
    wakeTaps: 0,
    isElderly: false,
    isExtraSeat: true,
    hasFareDispute: false,
    disputeResolved: false,
    billCollected: false,
    waitRemainingMs: 0,
    waitTotalMs: 35000,
    shoutedWaiting: false,
    quote: `معلش اتحشرت معاكم على الكنبة! ${buildPassengerPaymentQuote(1, bills, expectedChangeHalves, dialogueRandom)}`,
  };
}

/** Generate a complete, balanced 14-seat microbus trip */
export function generateTrip(route: RouteConfig, random: RandomSource, dialogueRandom: RandomSource): SeatGroup[] {
  const seatPartitions = buildSeatPartitions(route, random);

  const playerGroupIdx = seatPartitions.findIndex(
    (g) => g.length === 1 && g[0] === PLAYER_SEAT_ID
  );

  const otherIndices = seatPartitions
    .map((_, i) => i)
    .filter((i) => i !== playerGroupIdx);

  // Shuffle non-player indices for fair random role assignment
  const shuffled = [...otherIndices];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random.next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const singleIndices = shuffled.filter((i) => seatPartitions[i].length === 1);

  const sleeperSet = new Set(singleIndices.slice(0, route.sleeperCount));

  let elderlyIdx: number | null = null;
  if (route.generosityEnabled) {
    const rem = singleIndices.filter((i) => !sleeperSet.has(i));
    if (rem.length > 0) elderlyIdx = rem[0];
  }

  let foodGagIdx: number | null = null;
  if (route.foodGagEnabled) {
    const rem = singleIndices.filter(
      (i) => !sleeperSet.has(i) && i !== elderlyIdx
    );
    if (rem.length > 0) foodGagIdx = rem[0];
  }

  const activeCandidates = shuffled.filter(
    (i) => !sleeperSet.has(i) && i !== elderlyIdx && i !== foodGagIdx
  );

  const halfChangeTarget = route.hasHalfPound
    ? activeCandidates.find((i) => seatPartitions[i].length % 2 === 1) ??
      activeCandidates[0] ??
      null
    : null;

  const guaranteedTornIdx =
    route.order >= 2 && activeCandidates.length > 0
      ? activeCandidates.find((i) => i !== halfChangeTarget) ??
        activeCandidates[0]
      : null;

  const fareDisputeIdx =
    route.fareDisputeEnabled && activeCandidates.length > 0
      ? activeCandidates.find(
          (i) => i !== guaranteedTornIdx && i !== halfChangeTarget
        ) ?? activeCandidates[0]
      : null;

  const immediatePassingSet = new Set(activeCandidates.slice(0, 3));

  return seatPartitions.map((seats, index): SeatGroup => {
    // Sami's own seat (#3 — OGRA-001!)
    if (index === playerGroupIdx) {
      return {
        id: 'grp-self',
        seats: [PLAYER_SEAT_ID],
        peopleCount: 1,
        state: 'self_unpaid',
        bills: [],
        billHalves: route.fareHalves,
        groupFareHalves: route.fareHalves,
        expectedChangeHalves: 0,
        isTorn: false,
        tornResolved: false,
        isSleeper: false,
        wakeTaps: 0,
        isElderly: false,
        isSelfSeat: true,
        hasFareDispute: false,
        disputeResolved: false,
        billCollected: false,
        waitRemainingMs: 0,
        waitTotalMs: 35000,
        shoutedWaiting: false,
        quote: `كرسيك أنت (#٣ — سامي)! متنساش تدفع أجرة نفسك (${route.fareHalves / 2} ج) قبل جرد السواق!`,
      };
    }

    const peopleCount = seats.length;
    const isSleeper = sleeperSet.has(index);
    const isElderly = index === elderlyIdx;
    const hasFoodGag = index === foodGagIdx;
    const forceHalf = index === halfChangeTarget;

    let bills = chooseBillsForFare(route.fareHalves, peopleCount, route, random, forceHalf);
    let billHalves = bills.reduce((a, b) => a + b, 0);
    const groupFareHalves = calculateGroupFare(route.fareHalves, peopleCount);

    if (isElderly) {
      const cleanBill =
        CLEAN_REPLACEMENT_CANDIDATES.find((b) => b >= groupFareHalves) ?? 100;
      bills = [cleanBill];
      billHalves = cleanBill;
    }

    const expectedChangeHalves = calculateExpectedChange(
      billHalves,
      route.fareHalves,
      peopleCount
    );

    const isTorn =
      !isSleeper &&
      !isElderly &&
      !hasFoodGag &&
      bills.length === 1 &&
      (index === guaranteedTornIdx || random.next() < route.tornChance);

    const hasFareDispute = index === fareDisputeIdx;

    let state: SeatGroup['state'] = 'idle';
    if (isSleeper) {
      state = 'sleeping';
    } else if (immediatePassingSet.has(index)) {
      state = 'passing';
    }

    const quote = isElderly
      ? pickRandom(ELDERLY_GENEROSITY_QUOTES, dialogueRandom)
      : hasFoodGag
        ? pickRandom(FOOD_GAG_QUOTES, dialogueRandom)
        : hasFareDispute
          ? buildFareDisputeQuote(route.fareHalves)
          : isTorn
            ? buildTornBillSuspiciousQuote(peopleCount, bills, expectedChangeHalves, dialogueRandom)
            : buildPassengerPaymentQuote(peopleCount, bills, expectedChangeHalves, dialogueRandom);

    return {
      id: `grp-${index + 1}`,
      seats,
      peopleCount,
      state,
      bills,
      billHalves,
      groupFareHalves,
      expectedChangeHalves,
      isTorn,
      tornResolved: false,
      isSleeper,
      wakeTaps: 0,
      isElderly,
      hasFareDispute,
      disputeResolved: false,
      hasFoodGag,
      foodGagResolved: false,
      billCollected: false,
      waitRemainingMs: 0,
      waitTotalMs: 35000,
      shoutedWaiting: false,
      quote,
    };
  });
}
