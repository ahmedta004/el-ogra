// ============================================================================
// Core Domain Types for "الأجرة" (El Ogra)
// Designed to be strictly typed, data-driven, and trivially extensible.
// ============================================================================

export type Denomination = 1 | 5 | 10 | 20 | 50 | 100 | 200;

export type BillPool = Record<Denomination, number>;

export interface CurrencyMeta {
  value: Denomination;
  label: string;
  shortLabel: string;
  isCoin: boolean;
  isPolymer?: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
  landmark: string;
}

export type ArchetypeId =
  | 'friendly_student'
  | 'sleeper'
  | 'big_bill_kabini'
  | 'rushed_employee'
  | 'kind_hajja'
  | 'monakef'
  | 'folding_seat_jumper'
  | 'exact_changer';

export interface PassengerArchetype {
  id: ArchetypeId;
  title: string;
  shortTag: string;
  avatarVariant: ArchetypeId;
  accentColor: string;
  basePatience: number; // seconds
  startsAsleepChance: number;
  underpayChance: number;
  earlyExitChance: number;
  preferredBills: Denomination[];
  payLines: string[];
  waitingLines: string[];
  settledLines: string[];
  wrongChangeLines: string[];
  sleepLines: string[];
  underpayLines: string[];
  earlyExitLines: string[];
}

export type PassengerStatus =
  | 'idle'          // Sitting quietly, hasn't reached for wallet yet
  | 'sleeping'      // Asleep! Must tap to wake up before collecting
  | 'ready_to_pay'  // Holding out money — click to collect!
  | 'underpaid'     // Paid less than fare! Confront or cover from pocket
  | 'needs_change'  // Paid more than fare — waiting for exact change
  | 'settled'       // Done! Paid & received exact change (or exact fare)
  | 'covered';      // Paid for by another passenger in their party (e.g. "اتنين من 50")

export interface SeatPosition {
  seatIndex: number;
  row: number;      // 0 = front cabin, 1 = row behind driver, 2, 3, 4 = back bench
  col: number;      // 0..3
  label: string;
  isPlayerSeat?: boolean;
  isHelperSeat?: boolean;
  isFoldingSeat?: boolean;
  isFrontCabin?: boolean;
}

export interface Passenger {
  id: string;
  seatIndex: number;
  name: string;
  archetypeId: ArchetypeId;
  status: PassengerStatus;
  partySize: number;           // 1 or 2 ("اتنين من خمسين!")
  coveredSeatIndex?: number;   // If partySize === 2, which seat they also cover
  coveredByPassengerId?: string;
  fareDue: number;             // partySize * route.farePerSeat
  offeredBills: Denomination[];
  amountPaid: number;
  shortfallAmount: number;     // If underpaid (e.g. 2 EGP missing)
  changeOwed: number;          // amountPaid - fareDue (when > 0)
  activateAtSec: number;       // When they pull out money (or fall asleep)
  patience: number;            // 0..maxPatience
  maxPatience: number;
  isEarlyExit: boolean;        // Shouting "على جنب يا أسطى!"
  speechText: string;
  speechMood: 'normal' | 'urgent' | 'angry' | 'happy' | 'sleep';
  hasBeenCollected: boolean;
  wrongChangeAttempts: number;
}

export type RoadEventId =
  | 'CASSETTE_BLAST'
  | 'SPEED_BUMP'
  | 'WINDOW_FIGHT'
  | 'EARLY_STOP'
  | 'TRAFFIC_JAM';

export interface RoadEventChoice {
  id: string;
  label: string;
  hint: string;
  tone: 'diplomatic' | 'firm' | 'endure';
}

export interface RoadEventDefinition {
  id: RoadEventId;
  title: string;
  subtitle: string;
  speaker: string;
  quote: string;
  icon: string;
  durationSec: number;
  memeId: MemeId;
  choices: RoadEventChoice[];
}

export interface ActiveRoadEvent {
  definition: RoadEventDefinition;
  remainingSec: number;
  targetPassengerId?: string;
}

export type RouteId = 'day1_statics' | 'day2_drawing' | 'day3_ringroad' | 'endless';

export interface RouteStop {
  name: string;
  progressPct: number;
}

export interface RouteConfig {
  id: RouteId;
  dayNumber: number;
  title: string;
  examContext: string;
  from: string;
  to: string;
  farePerSeat: number;
  passengerCount: number; // Number of OTHER passengers (excluding Karim)
  durationSec: number;
  difficulty: 'سهل' | 'متوسط' | 'صعب' | 'مفتوح';
  introDialogue: string;
  driverName: string;
  driverSticker: string;
  stops: RouteStop[];
  allowedArchetypes: ArchetypeId[];
  bigBillRatio: number;     // 0..1 chance of 50/100/200 bills
  has200Bills?: boolean;
  eventsEnabled: RoadEventId[];
  eventIntervalSec: number;
  completionReward: number;
}

export type UpgradeId =
  | 'casio_calculator'
  | 'abdo_helper'
  | 'kiosk_change_pack'
  | 'driver_tea'
  | 'turkish_coffee'
  | 'peer_break_charm';

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  subtitle: string;
  description: string;
  price: number;
  icon: string;
  repeatable?: boolean; // e.g., consumable/per-ride change pack
  badge: string;
}

export type MemeId =
  | 'cassette_turn_down'
  | 'speed_bump_ouch'
  | 'big_bill_shock'
  | 'exact_change_hero'
  | 'sleeper_wakeup'
  | 'monakef_caught'
  | 'window_fight'
  | 'early_stop_panic'
  | 'driver_no_change'
  | 'trip_win'
  | 'trip_fail'
  | 'traffic_jam';

export interface MemeCue {
  id: MemeId;
  text: string;
  subtext?: string;
  emoji: string;
  sfxType:
    | 'horn'
    | 'cassette'
    | 'bump'
    | 'coin'
    | 'bill'
    | 'angry'
    | 'success'
    | 'fail'
    | 'snore'
    | 'chatter';
  /** Optional future path inside /public/audio/memes/ — auto-played if file exists! */
  audioUrl?: string;
}

export interface MemeToast {
  uid: string;
  cue: MemeCue;
}

export interface TripSummary {
  won: boolean;
  failReason?: string;
  routeTitle: string;
  grade: 'S' | 'A' | 'B' | 'C' | 'F';
  settledCount: number;
  totalPassengers: number;
  driverFareRequired: number;
  driverFarePaid: number;
  shortagePaidFromPocket: number;
  speedBonus: number;
  accuracyBonus: number;
  routeReward: number;
  netPocketDelta: number;
  mistakes: number;
  timeRemainingSec: number;
}

export type ScreenMode = 'title' | 'briefing' | 'playing' | 'summary' | 'kiosk';

export interface PlayerProfile {
  pocketMoney: number;
  unlockedDay: number; // 1..3 (and endless always accessible or after day 1 — let's make Endless always playable too!)
  ownedUpgrades: UpgradeId[];
  hasNextRideChangePack: boolean;
  bestEndlessScore: number;
  completedDays: number[];
  soundEnabled: boolean;
}
