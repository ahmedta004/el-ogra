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
