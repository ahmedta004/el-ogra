// ============================================================================
// Core Domain Types for "الأجرة v2.0" (El Ogra — Unified Edition)
// All money values are stored strictly as integer HALF-POUNDS (1 unit = 0.50 EGP)
// to eliminate JavaScript floating-point bugs completely.
// ============================================================================

/** Denomination value in integer half-pounds: 1=0.5 ج, 2=1 ج, 10=5 ج, 20=10 ج, 40=20 ج, 100=50 ج, 200=100 ج, 400=200 ج */
export type DenomHalves = 1 | 2 | 10 | 20 | 40 | 100 | 200 | 400;

export type Wallet = Record<DenomHalves, number>;

export interface DenomMeta {
  halves: DenomHalves;
  label: string;
  arabicName: string;
  landmark: string;
  isCoin: boolean;
  isPolymer?: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
}

export type SeatGroupState =
  | 'idle'           // Waiting to pass money
  | 'passing'        // Actively offering money right now
  | 'waiting_change' // Bill stashed in drawer ("ثانية هدّيك الباقي"), countdown active
  | 'sleeping'       // Asleep with headphones — needs 2 taps to wake up!
  | 'elderly_free'   // OGRA-030: Driver generosity — return elderly passenger's money for free!
  | 'self_unpaid'    // OGRA-001: Sami's own seat (#3)! Forget to pay yourself -> busted at tally!
  | 'food_gag'       // OGRA-026/039: "اتفضل!" — is it food or fare? 1-click comic beat!
  | 'settled';       // Done ✅

export interface SeatGroup {
  id: string;
  seats: number[];            // Seat numbers e.g. [4, 5]
  peopleCount: number;
  state: SeatGroupState;
  bills: DenomHalves[];
  billHalves: number;         // Sum of bills
  groupFareHalves: number;    // peopleCount * route.fareHalves
  expectedChangeHalves: number;
  isTorn: boolean;            // Visibly ripped/taped banknote
  tornResolved: boolean;
  isSleeper: boolean;
  wakeTaps: number;           // Needs 2 taps to wake
  isElderly: boolean;
  isSelfSeat?: boolean;       // Sami (#3 behind driver)
  isExtraSeat?: boolean;      // OGRA-031: #15 squeezed in ("خدو بس!")
  hasFareDispute: boolean;    // Argues about tariff -> tap windshield 114 sticker!
  disputeResolved: boolean;
  hasFoodGag?: boolean;       // OGRA-026/039: "اتفضل!"
  foodGagResolved?: boolean;
  billCollected: boolean;     // True once bills entered wallet
  waitRemainingMs: number;
  waitTotalMs: number;
  shoutedWaiting: boolean;
  quote: string;
}

export interface RouteConfig {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  examStory: string;
  fareHalves: number;         // Integer half-pounds (e.g. 25 = 12.5 EGP)
  difficultyLabel: string;
  difficultyTone: 'easy' | 'medium' | 'hard' | 'very_hard' | 'nightmare';
  description: string;
  driverName: string;
  driverSticker: string;
  hasHalfPound: boolean;
  tornChance: number;
  sleeperCount: number;
  speedBumpCount: number;
  generosityEnabled: boolean; // OGRA-030 الحاج الشهم
  fareDisputeEnabled: boolean; // ملصق 114
  cassetteComboEnabled: boolean; // OGRA-022 المهرجانات بتشوّش الكلام
  droppedCoinEnabled: boolean; // OGRA-018/027/035 المطب + فلاش الموبايل
  extraPassengerEnabled: boolean; // OGRA-031 خدو بس (نفر 15!)
  foodGagEnabled: boolean;    // OGRA-026/039 إفيه اتفضل
  patienceDrainPerSec: number;
  bigBillWeight: number;
  arrivalIntervalMs: number;
  baseRewardEgp: number;
}

export type ToolUpgradeId =
  | 'casio_calculator'
  | 'kiosk_change_pack'
  | 'money_pouch'
  | 'conductor_notebook';

export interface ToolUpgrade {
  id: ToolUpgradeId;
  name: string;
  subtitle: string;
  description: string;
  priceEgp: number;
  icon: string;
  repeatable?: boolean;
  badge: string;
}

export interface DroppedCashState {
  amountHalves: number;
  denoms: DenomHalves[];
  seatHint: string;
}

export interface DriverHandoffResult {
  totalSeats: number;
  billableSeats: number;
  freeRideSeatsCount: number;
  fareHalves: number;
  expectedTotalHalves: number;
  collectedPoolHalves: number;
  diffHalves: number;
  tornBillsAcceptedCount: number;
  unpaidSeatsCount: number;
  waitingChangeSeatsCount: number;
  unpaidChangeOwedHalves: number;
  selfForgotToPay: boolean;
  droppedCashLostHalves: number;
}

export type PaceMode = 'relaxed' | 'fast';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger' | 'goodwill';
  durationMs: number;
  category: 'meme' | 'action';
}

export interface PlayerProfile {
  pocketEgp: number;
  goodwill: number;           // "سمعة الجدعنة — أهل الخط" (0..100, persists across trips!)
  ownedTools: ToolUpgradeId[];
  hasNextRideChangePack: boolean;
  completedRouteIds: string[];
  muted: boolean;
  paceMode: PaceMode;
}

export type ScreenState = 'start' | 'playing' | 'handoff' | 'kiosk';
