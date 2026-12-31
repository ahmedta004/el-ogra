import type { GamePhase } from '../state/gameState';
import type { TransactionUpdateCause } from '../commands/gameCommands';
import type { GameMeters } from '../effects/meterEffects';
import type { GameplayEffect } from '../effects/gameplayEffects';

/** Domain events emitted after an accepted lifecycle command. */
export type GameEvent =
  | {
      type: 'TRIP_STARTED';
      tripId: string;
      chapterId: string;
      routeId: string;
      seed: number;
    }
  | { type: 'GAME_PAUSED'; tripId: string }
  | { type: 'GAME_RESUMED'; tripId: string }
  | { type: 'TRIP_RESUMED_FROM_HANDOFF'; tripId: string }
  | { type: 'HANDOFF_OPENED'; tripId: string; forced: boolean }
  | { type: 'RETURNED_TO_ROUTES'; tripId: string | null }
  | {
      type: 'TRANSACTION_UPDATED';
      cause: TransactionUpdateCause;
      groupCount: number;
      walletTotalHalves: number;
      stagedChangeHalves: number;
      totalTransactions: number;
    }
  | { type: 'FARE_COLLECTED'; groupId: string }
  | { type: 'BILL_BROKEN'; denom: number }
  | { type: 'CHANGE_REPLACED'; stagedChangeHalves: number }
  | { type: 'FARE_SETTLEMENT_REJECTED'; groupId: string; reason: string }
  | { type: 'CHANGE_STAGED'; denom: number; stagedChangeHalves: number }
  | { type: 'CHANGE_CLEARED' }
  | { type: 'FARE_HELD_FOR_CHANGE'; groupId: string; expectedChangeHalves: number }
  | {
      type: 'FARE_SETTLED';
      groupId: string;
      selectedChangeHalves: number;
      expectedChangeHalves: number;
    }
  | {
      type: 'METERS_UPDATED';
      tripId: string;
      reason: string;
      meters: GameMeters;
    }
  | {
      type: 'GAMEPLAY_EFFECT_APPLIED';
      tripId: string;
      effect: GameplayEffect;
      meters: GameMeters;
    }
  | { type: 'PRESENTATION_EFFECT_EMITTED'; effect: GameplayEffect }
  | { type: 'SESSION_RESET'; previousPhase: GamePhase };

export interface EventEnvelope {
  sequence: number;
  atMs: number;
  event: GameEvent;
}

export type GameEventListener = (event: EventEnvelope) => void;
