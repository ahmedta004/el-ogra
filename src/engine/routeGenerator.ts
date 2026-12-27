import { ARCHETYPES, CABIN_SEATS, EGYPTIAN_NAMES } from '../data/archetypes';
import { createEmptyPool } from '../data/currency';
import { decomposeAmountToBills } from './currencyEngine';
import type {
  ArchetypeId,
  BillPool,
  Denomination,
  Passenger,
  RouteConfig,
} from '../types/game';

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function formatDialogue(
  template: string,
  partySize: number,
  paid: number
): string {
  const partyText = partySize === 2 ? 'اتنين' : 'واحد';
  return template
    .replaceAll('{party}', partyText)
    .replaceAll('{paid}', String(paid));
}

function chooseOfferedBills(
  archetypeId: ArchetypeId,
  fareDue: number,
  route: RouteConfig,
  forceExact = false,
  forceUnderpay = false
): { bills: Denomination[]; paid: number; shortfall: number } {
  if (forceExact) {
    return {
      bills: decomposeAmountToBills(fareDue),
      paid: fareDue,
      shortfall: 0,
    };
  }

  if (forceUnderpay && fareDue >= 5) {
    const shortfall = fareDue >= 12 ? 3 : 2;
    const paid = fareDue - shortfall;
    return {
      bills: decomposeAmountToBills(paid),
      paid,
      shortfall,
    };
  }

  // Big-bill kabini always drops a big note (50, 100, or 200 on Day 3+)
  if (archetypeId === 'big_bill_kabini') {
    const options: Denomination[] = route.has200Bills
      ? [100, 100, 200, 50]
      : [50, 100, 100];
    const valid = options.filter((b) => b >= fareDue);
    const chosen = valid.length > 0 ? pickRandom(valid) : 100;
    return { bills: [chosen], paid: chosen, shortfall: 0 };
  }

  if (archetypeId === 'exact_changer') {
    // Either exact fare or slight overpayment with small bills
    if (Math.random() < 0.72) {
      return {
        bills: decomposeAmountToBills(fareDue),
        paid: fareDue,
        shortfall: 0,
      };
    }
    const nextTen = Math.ceil(fareDue / 10) * 10;
    const paid = nextTen === fareDue ? fareDue + 5 : nextTen;
    return {
      bills: decomposeAmountToBills(paid),
      paid,
      shortfall: 0,
    };
  }

  // General passenger bill selection
  const roll = Math.random();
  if (roll < 0.24) {
    // Exact change!
    return {
      bills: decomposeAmountToBills(fareDue),
      paid: fareDue,
      shortfall: 0,
    };
  }

  if (roll < 0.24 + route.bigBillRatio) {
    const bigChoices: Denomination[] = route.has200Bills
      ? [50, 50, 100]
      : [50, 50, 100];
    const valid = bigChoices.filter((b) => b > fareDue);
    const bill = valid.length > 0 ? pickRandom(valid) : 50;
    return { bills: [bill], paid: bill, shortfall: 0 };
  }

  // Realistic small overpayment: e.g., paying 10 for 9, 20 for 13, 20 for 10, 50 for 26
  const candidates: Denomination[] = [10, 20, 50].filter((d) => d > fareDue) as Denomination[];
  if (candidates.length > 0) {
    const bill = candidates[0];
    return { bills: [bill], paid: bill, shortfall: 0 };
  }

  return { bills: [50], paid: 50, shortfall: 0 };
}

export interface GeneratedTrip {
  passengers: Passenger[];
  initialFloatPool: BillPool;
  initialFloatValue: number;
  requiredDriverFare: number;
}

/**
 * Generates a balanced, solvable, culturally hilarious passenger roster
 * for the selected route.
 */
export function generateTrip(
  route: RouteConfig,
  hasAbdoHelper: boolean,
  hasKioskChangePack: boolean
): GeneratedTrip {
  // Starter float (Karim's small change cushion so you aren't soft-locked on minute 1)
  const initialFloatPool: BillPool = createEmptyPool();
  initialFloatPool[1] = route.farePerSeat % 5 !== 0 ? 7 : 5;
  initialFloatPool[5] = 2;
  initialFloatPool[10] = 1;

  if (hasKioskChangePack) {
    initialFloatPool[1] += 10;
    initialFloatPool[5] += 4;
    initialFloatPool[10] += 2;
  }

  const initialFloatValue =
    initialFloatPool[1] * 1 +
    initialFloatPool[5] * 5 +
    initialFloatPool[10] * 10;

  // Select seats (excluding seat 2 which is Karim!)
  const availableSeats = CABIN_SEATS.filter((s) => !s.isPlayerSeat).map(
    (s) => s.seatIndex
  );

  // Prioritize iconic seats so microbus feels authentically filled
  const priorityOrder = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 0, 1];
  const chosenSeats = priorityOrder
    .filter((idx) => availableSeats.includes(idx))
    .slice(0, route.passengerCount);

  // Plan archetype guarantees so every route showcases its signature comedy
  const plannedArchetypes = new Map<number, ArchetypeId>();

  if (hasAbdoHelper && chosenSeats.includes(3)) {
    plannedArchetypes.set(3, 'exact_changer'); // Abdo sits beside you and pays exact!
  }
  if (
    route.allowedArchetypes.includes('folding_seat_jumper') &&
    chosenSeats.includes(4)
  ) {
    plannedArchetypes.set(4, 'folding_seat_jumper');
  }

  // Guarantee at least one sleeper on back bench, one big bill kabini, one exact changer, and one monakef (if allowed)
  const unassigned = chosenSeats.filter((s) => !plannedArchetypes.has(s));
  const shuffle = [...unassigned].sort(() => Math.random() - 0.5);

  const guaranteed: ArchetypeId[] = ['exact_changer', 'sleeper', 'big_bill_kabini'];
  if (route.allowedArchetypes.includes('monakef')) {
    guaranteed.push('monakef');
  }
  if (route.has200Bills) {
    guaranteed.push('big_bill_kabini');
  }

  for (const arch of guaranteed) {
    const seat = shuffle.pop();
    if (seat !== undefined) {
      plannedArchetypes.set(seat, arch);
    }
  }

  // Fill remaining seats
  for (const seat of shuffle) {
    plannedArchetypes.set(seat, pickRandom(route.allowedArchetypes));
  }

  // Create 1-2 paired passengers ("اتنين من خمسين!") on adjacent row seats
  const pairCandidates: [number, number][] = [
    [5, 6],
    [8, 9],
    [11, 12],
  ].filter(
    ([a, b]) =>
      chosenSeats.includes(a) &&
      chosenSeats.includes(b) &&
      plannedArchetypes.get(a) !== 'sleeper' &&
      plannedArchetypes.get(b) !== 'sleeper' &&
      plannedArchetypes.get(a) !== 'monakef' &&
      plannedArchetypes.get(b) !== 'monakef'
  ) as [number, number][];

  const partyPairs = new Map<number, number>(); // payerSeat -> coveredSeat
  const coveredSeats = new Set<number>();

  const targetPairs = route.dayNumber >= 2 ? 2 : 1;
  for (let i = 0; i < Math.min(targetPairs, pairCandidates.length); i++) {
    const [payer, partner] = pairCandidates[i];
    partyPairs.set(payer, partner);
    coveredSeats.add(partner);
  }

  // Build passengers with staggered activation waves so pace ramps naturally
  const usedNames = new Set<string>();
  const passengers: Passenger[] = [];

  // Wave timings: early exact/small payers arrive first (2s..10s), then mid wave (12s..38s), then late wave (40s..62s)
  let waveSlot = 0;

  for (const seatIndex of chosenSeats) {
    const isAbdo = hasAbdoHelper && seatIndex === 3;
    const archetypeId = plannedArchetypes.get(seatIndex) ?? 'friendly_student';
    const arch = ARCHETYPES[archetypeId];

    // Pick unique Egyptian name
    let name = isAbdo ? 'عبده (صاحبك 🤝)' : pickRandom(EGYPTIAN_NAMES[archetypeId]);
    if (!isAbdo && usedNames.has(name)) {
      const alt = EGYPTIAN_NAMES[archetypeId].find((n) => !usedNames.has(n));
      name = alt ?? `${name} ${seatIndex + 1}`;
    }
    usedNames.add(name);

    const isCovered = coveredSeats.has(seatIndex);
    const coveredSeatIndex = partyPairs.get(seatIndex);
    const partySize = coveredSeatIndex !== undefined ? 2 : 1;
    const fareDue = isCovered ? 0 : partySize * route.farePerSeat;

    // Early wave for Abdo and exact changers, middle for normal, slightly later for big bills
    let activateAtSec = 3 + waveSlot * 4.5 + Math.random() * 2;
    if (isAbdo) {
      activateAtSec = 1;
    } else if (archetypeId === 'exact_changer') {
      activateAtSec = 2 + Math.random() * 5;
    } else if (archetypeId === 'sleeper') {
      activateAtSec = 6 + Math.random() * 8;
    } else if (archetypeId === 'big_bill_kabini') {
      activateAtSec = 18 + Math.random() * 22;
    } else {
      waveSlot += 1;
    }

    const shouldUnderpay =
      !isCovered &&
      !isAbdo &&
      archetypeId === 'monakef' &&
      Math.random() < arch.underpayChance;

    const offer = isCovered
      ? { bills: [] as Denomination[], paid: 0, shortfall: 0 }
      : chooseOfferedBills(
          archetypeId,
          fareDue,
          route,
          isAbdo,
          shouldUnderpay
        );

    const changeOwed = Math.max(0, offer.paid - fareDue);

    const initialLine = isAbdo
      ? `أنا دافع مظبوط (${fareDue}ج) يا كريم وهساعدك في الفكة!`
      : isCovered
      ? 'اللي جنبي هيدفعلي معاه 👍'
      : formatDialogue(pickRandom(arch.payLines), partySize, offer.paid);

    passengers.push({
      id: `p_${seatIndex}`,
      seatIndex,
      name,
      archetypeId,
      status: 'idle',
      partySize,
      coveredSeatIndex,
      fareDue,
      offeredBills: offer.bills,
      amountPaid: offer.paid,
      shortfallAmount: offer.shortfall,
      changeOwed,
      activateAtSec: Math.round(activateAtSec),
      patience: arch.basePatience,
      maxPatience: arch.basePatience,
      isEarlyExit: false,
      speechText: initialLine,
      speechMood: 'normal',
      hasBeenCollected: false,
      wrongChangeAttempts: 0,
    });
  }

  // Link coveredByPassengerId
  for (const p of passengers) {
    if (p.coveredSeatIndex !== undefined) {
      const partner = passengers.find((x) => x.seatIndex === p.coveredSeatIndex);
      if (partner) {
        partner.coveredByPassengerId = p.id;
      }
    }
  }

  const requiredDriverFare = passengers.reduce((acc, p) => acc + p.fareDue, 0);

  return {
    passengers,
    initialFloatPool,
    initialFloatValue,
    requiredDriverFare,
  };
}
