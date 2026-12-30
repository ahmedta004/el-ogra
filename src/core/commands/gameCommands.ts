/**
 * Commands are the only write-intent entering the game lifecycle core.
 *
 * They deliberately carry the timestamp used by the caller. This keeps the
 * core deterministic and makes replay/unit tests independent from wall clock
 * time.
 */
export type GameCommand =
  | {
      type: 'START_TRIP';
      tripId: string;
      chapterId: string;
      routeId: string;
      seed: number;
      initialGoodwill?: number;
      atMs: number;
    }
  | { type: 'PAUSE_GAME'; atMs: number }
  | { type: 'RESUME_GAME'; atMs: number }
  | { type: 'RETURN_TO_TRIP'; atMs: number }
  | { type: 'OPEN_HANDOFF'; atMs: number; forced: boolean }
  | { type: 'RETURN_TO_ROUTES'; atMs: number }
  | {
      type: 'SYNC_TRANSACTION_STATE';
      transaction: import('../state/gameState').TransactionState;
      cause: TransactionSyncCause;
      atMs: number;
    }
  | { type: 'COLLECT_FARE'; groupId: string; atMs: number }
  | { type: 'STAGE_CHANGE'; denom: import('../../types/game').DenomHalves; atMs: number }
  | { type: 'CLEAR_STAGED_CHANGE'; atMs: number }
  | {
      type: 'HOLD_FOR_CHANGE';
      groupId: string;
      expectedChangeHalves: number;
      atMs: number;
    }
  | {
      type: 'SETTLE_TRANSACTION';
      groupId: string;
      selectedChangeHalves: number;
      expectedChangeHalves: number;
      atMs: number;
    }
  | {
      type: 'APPLY_METER_EFFECT';
      tripId: string;
      effect: import('../effects/meterEffects').MeterEffect;
      reason: string;
      atMs: number;
    }
  | {
      type: 'SET_METERS';
      tripId: string;
      patience: number;
      goodwill: number;
      reason: string;
      atMs: number;
    }
  | {
      type: 'APPLY_GAMEPLAY_EFFECT';
      tripId: string;
      effect: import('../effects/gameplayEffects').GameplayEffect;
      atMs: number;
    }
  | {
      type: 'EMIT_PRESENTATION_EFFECT';
      effect: import('../effects/gameplayEffects').GameplayEffect;
      atMs: number;
    }
  | { type: 'RESET_SESSION'; atMs: number };

export type TransactionSyncCause =
  | 'trip_initialized'
  | 'passenger_updated'
  | 'fare_collected'
  | 'fare_held'
  | 'change_staged'
  | 'change_cleared'
  | 'wallet_updated';

export type GameCommandType = GameCommand['type'];
