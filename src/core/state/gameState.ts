import type { GameCommandType } from '../commands/gameCommands';
import type { EventEnvelope } from '../events/gameEvents';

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

export interface GameState {
  version: typeof CORE_STATE_VERSION;
  phase: GamePhase;
  trip: CoreTripState | null;
  sequence: number;
  eventLog: EventEnvelope[];
  lastRejectedCommand?: RejectedCommand;
}

export const createInitialGameState = (): GameState => ({
  version: CORE_STATE_VERSION,
  phase: 'routes',
  trip: null,
  sequence: 0,
  eventLog: [],
});
