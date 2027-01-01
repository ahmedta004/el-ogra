import type { GameCommandType } from '../commands/gameCommands';
import type { EventEnvelope } from '../events/gameEvents';
import type { DenomHalves, SeatGroup, Wallet } from '../../types/game';
import type { TripRandomState } from '../../engine/rng/seededRng';
import type { GameMeters } from '../effects/meterEffects';

export const CORE_STATE_VERSION = 3 as const;
export const MAX_EVENT_LOG_LENGTH = 100;

/** Authoritative lifecycle phase. Kiosk and other presentation overlays remain in the UI. */
export type GamePhase = 'routes' | 'playing' | 'paused' | 'handoff';

export interface CoreTripState {
  tripId: string;
  chapterId: string;
  routeId: string;
  seed: number;
  startedAtMs: number;
}

export interface RejectedCommand {
  commandType: GameCommandType;
  reason: string;
  atMs: number;
}

/** Authoritative fare, passenger, wallet and transaction accounting state. */
export interface TransactionState {
  groups: SeatGroup[];
  wallet: Wallet;
  stagedChange: DenomHalves[];
  selectedGroupId: string | null;
  totalTransactions: number;
  mistakesCount: number;
  tornBillsAcceptedCount: number;
}

export interface GameState {
  version: typeof CORE_STATE_VERSION;
  phase: GamePhase;
  trip: CoreTripState | null;
  /** Separate from immutable trip identity: RNG draws must not restart timers. */
  randomness: TripRandomState | null;
  transaction: TransactionState | null;
  meters: GameMeters;
  sequence: number;
  eventLog: EventEnvelope[];
  lastRejectedCommand?: RejectedCommand;
}

export const createInitialGameState = (): GameState => ({
  version: CORE_STATE_VERSION,
  phase: 'routes',
  trip: null,
  randomness: null,
  transaction: null,
  meters: { patience: 100, goodwill: 25 },
  sequence: 0,
  eventLog: [],
});
