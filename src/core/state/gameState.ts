import type { GameCommandType } from '../commands/gameCommands';
import type { EventEnvelope } from '../events/gameEvents';
import type { DenomHalves, SeatGroup, Wallet } from '../../types/game';
import type { GameMeters } from '../effects/meterEffects';

export const CORE_STATE_VERSION = 1 as const;
export const MAX_EVENT_LOG_LENGTH = 100;

/** Lifecycle phase owned by the new core. UI-specific overlays remain in App. */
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

/** Transaction snapshot mirrored from the legacy UI during the migration. */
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
  transaction: null,
  meters: { patience: 100, goodwill: 25 },
  sequence: 0,
  eventLog: [],
});
