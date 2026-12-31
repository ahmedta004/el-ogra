/**
 * Commands are the only write-intent entering the game lifecycle core.
 *
 * They deliberately carry the timestamp used by the caller. This keeps the
 * core deterministic and makes replay/unit tests independent from wall clock
 * time.
 */
import type { TransactionState } from '../state/gameState';
import type { DenomHalves } from '../../types/game';

export type TransactionPatch = Partial<Pick<TransactionState, 'groups' | 'wallet' | 'selectedGroupId' | 'stagedChange'>>;

export type TransactionCommand =
  | { type: 'COLLECT_FARE'; groupId: string; atMs: number }
  | { type: 'STAGE_CHANGE'; denom: DenomHalves; atMs: number }
  | { type: 'CLEAR_STAGED_CHANGE'; atMs: number }
  | { type: 'REPLACE_STAGED_CHANGE'; denoms: DenomHalves[]; atMs: number }
  | { type: 'HOLD_FOR_CHANGE'; groupId: string; waitMs: number; atMs: number }
  | { type: 'SETTLE_TRANSACTION'; groupId: string; atMs: number }
  | { type: 'BREAK_BILL'; includeHalfCoins: boolean; atMs: number };

export type GameCommand =
  | TransactionCommand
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
      type: 'INITIALIZE_TRANSACTION';
      transaction: TransactionState;
      atMs: number;
    }
  | {
      type: 'PATCH_TRANSACTION';
      patch: TransactionPatch;
      cause: TransactionUpdateCause;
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

export type TransactionUpdateCause =
  | 'trip_initialized'
  | 'passenger_updated'
  | 'wallet_updated';

export type GameCommandType = GameCommand['type'];
