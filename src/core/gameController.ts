import type { GameCommand } from './commands/gameCommands';
import type {
  EventEnvelope,
  GameEvent,
  GameEventListener,
} from './events/gameEvents';
import {
  createInitialGameState,
  MAX_EVENT_LOG_LENGTH,
  type GamePhase,
  type GameState,
} from './state/gameState';
import { getWalletTotal } from '../engine/money';

export interface DispatchResult {
  accepted: boolean;
  state: GameState;
  events: EventEnvelope[];
  reason?: string;
}

/**
 * Deterministic lifecycle coordinator used as a compatibility seam by App.
 * Gameplay systems can be migrated behind this seam one at a time.
 */
export class GameController {
  private state: GameState;
  private readonly listeners = new Set<GameEventListener>();

  public constructor(initialState: GameState = createInitialGameState()) {
    this.state = initialState;
  }

  public getState(): GameState {
    return this.state;
  }

  public subscribe(listener: GameEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public dispatch(command: GameCommand): DispatchResult {
    const rejectionReason = this.getRejectionReason(command);
    if (rejectionReason) {
      const rejectedState: GameState = {
        ...this.state,
        lastRejectedCommand: {
          commandType: command.type,
          reason: rejectionReason,
          atMs: command.atMs,
        },
      };
      this.state = rejectedState;
      return {
        accepted: false,
        state: rejectedState,
        events: [],
        reason: rejectionReason,
      };
    }

    const event = this.createEvent(command);
    const envelope: EventEnvelope = {
      sequence: this.state.sequence + 1,
      atMs: command.atMs,
      event,
    };
    const nextState = this.applyCommand(command);
    this.state = {
      ...nextState,
      sequence: envelope.sequence,
      eventLog: [...nextState.eventLog, envelope].slice(-MAX_EVENT_LOG_LENGTH),
      lastRejectedCommand: undefined,
    };

    for (const listener of this.listeners) listener(envelope);

    return { accepted: true, state: this.state, events: [envelope] };
  }

  private getRejectionReason(command: GameCommand): string | undefined {
    const phase = this.state.phase;

    switch (command.type) {
      case 'START_TRIP':
        if (phase === 'playing' || phase === 'paused') {
          return 'A trip is already active.';
        }
        if (!command.tripId.trim() || !command.chapterId.trim() || !command.routeId.trim()) {
          return 'A trip requires trip, chapter, and route identifiers.';
        }
        return undefined;
      case 'PAUSE_GAME':
        return phase === 'playing' ? undefined : 'Only an active trip can be paused.';
      case 'RESUME_GAME':
        return phase === 'paused' ? undefined : 'Only a paused trip can be resumed.';
      case 'RETURN_TO_TRIP':
        return phase === 'handoff' && this.state.trip
          ? undefined
          : 'Only a handoff with an active trip can return to the bus.';
      case 'OPEN_HANDOFF':
        return (phase === 'playing' || phase === 'paused') && this.state.trip
          ? undefined
          : 'Only an active trip can open the handoff screen.';
      case 'RETURN_TO_ROUTES':
        return undefined;
      case 'SYNC_TRANSACTION_STATE':
        return this.state.phase === 'playing' ||
          this.state.phase === 'paused' ||
          this.state.phase === 'handoff'
          ? undefined
          : 'Transaction state requires an active lifecycle.';
      case 'RESET_SESSION':
        return undefined;
    }
  }

  private createEvent(command: GameCommand): GameEvent {
    switch (command.type) {
      case 'START_TRIP':
        return {
          type: 'TRIP_STARTED',
          tripId: command.tripId,
          chapterId: command.chapterId,
          routeId: command.routeId,
          seed: command.seed,
        };
      case 'PAUSE_GAME':
        return { type: 'GAME_PAUSED', tripId: this.requireTripId() };
      case 'RESUME_GAME':
        return { type: 'GAME_RESUMED', tripId: this.requireTripId() };
      case 'RETURN_TO_TRIP':
        return { type: 'TRIP_RESUMED_FROM_HANDOFF', tripId: this.requireTripId() };
      case 'OPEN_HANDOFF':
        return {
          type: 'HANDOFF_OPENED',
          tripId: this.requireTripId(),
          forced: command.forced,
        };
      case 'RETURN_TO_ROUTES':
        return { type: 'RETURNED_TO_ROUTES', tripId: this.state.trip?.tripId ?? null };
      case 'SYNC_TRANSACTION_STATE':
        return {
          type: 'TRANSACTION_STATE_SYNCED',
          cause: command.cause,
          groupCount: command.transaction.groups.length,
          walletTotalHalves: getWalletTotal(command.transaction.wallet),
          stagedChangeHalves: command.transaction.stagedChange.reduce(
            (sum, denom) => sum + denom,
            0
          ),
          totalTransactions: command.transaction.totalTransactions,
        };
      case 'RESET_SESSION':
        return { type: 'SESSION_RESET', previousPhase: this.state.phase };
    }
  }

  private applyCommand(command: GameCommand): GameState {
    switch (command.type) {
      case 'START_TRIP':
        return {
          ...this.state,
          phase: 'playing',
          trip: {
            tripId: command.tripId,
            chapterId: command.chapterId,
            routeId: command.routeId,
            seed: command.seed,
            startedAtMs: command.atMs,
          },
        };
      case 'PAUSE_GAME':
        return this.withPhase('paused');
      case 'RESUME_GAME':
      case 'RETURN_TO_TRIP':
        return this.withPhase('playing');
      case 'OPEN_HANDOFF':
        return this.withPhase('handoff');
      case 'RETURN_TO_ROUTES':
        return {
          ...this.state,
          phase: 'routes',
          trip: null,
          transaction: null,
        };
      case 'SYNC_TRANSACTION_STATE':
        return {
          ...this.state,
          transaction: command.transaction,
        };
      case 'RESET_SESSION':
        return createInitialGameState();
    }
  }

  private withPhase(phase: GamePhase): GameState {
    return { ...this.state, phase };
  }

  private requireTripId(): string {
    if (!this.state.trip) throw new Error('Lifecycle command requires an active trip.');
    return this.state.trip.tripId;
  }
}
