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
import { applyMeterEffect } from './effects/meterEffects';
import { applyGameplayEffect } from './effects/gameplayEffects';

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
      case 'APPLY_METER_EFFECT':
      case 'SET_METERS':
        return command.tripId === this.state.trip?.tripId && this.state.phase !== 'routes'
          ? undefined
          : 'Meters require the active trip identity.';
      case 'APPLY_GAMEPLAY_EFFECT':
        return command.tripId === this.state.trip?.tripId && this.state.phase !== 'routes'
          ? undefined
          : 'Gameplay effects require the active trip identity.';
      case 'EMIT_PRESENTATION_EFFECT':
        return undefined;
      case 'COLLECT_FARE': {
        const group = this.getTransactionGroup(command.groupId);
        return group && ['passing', 'elderly_free', 'self_unpaid'].includes(group.state)
          ? undefined
          : 'The passenger is not ready to collect fare.';
      }
      case 'STAGE_CHANGE': {
        const transaction = this.state.transaction;
        if (!transaction) return 'Transaction state is unavailable.';
        const used = transaction.stagedChange.filter((d) => d === command.denom).length;
        return (transaction.wallet[command.denom] ?? 0) > used
          ? undefined
          : 'The requested denomination is unavailable.';
      }
      case 'CLEAR_STAGED_CHANGE':
        return this.state.transaction ? undefined : 'Transaction state is unavailable.';
      case 'HOLD_FOR_CHANGE': {
        const group = this.getTransactionGroup(command.groupId);
        return group?.state === 'passing'
          ? undefined
          : 'Only a passing passenger can be held for change.';
      }
      case 'SETTLE_TRANSACTION': {
        const group = this.getTransactionGroup(command.groupId);
        return group && ['passing', 'waiting_change'].includes(group.state)
          ? undefined
          : 'The passenger cannot be settled in the current state.';
      }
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
      case 'COLLECT_FARE':
        return { type: 'FARE_COLLECT_REQUESTED', groupId: command.groupId };
      case 'STAGE_CHANGE':
        return {
          type: 'CHANGE_STAGED',
          denom: command.denom,
          stagedChangeHalves: (this.state.transaction?.stagedChange ?? []).reduce(
            (sum, denom) => sum + denom,
            0
          ) + command.denom,
        };
      case 'CLEAR_STAGED_CHANGE':
        return { type: 'CHANGE_CLEARED' };
      case 'HOLD_FOR_CHANGE':
        return {
          type: 'FARE_HELD_FOR_CHANGE',
          groupId: command.groupId,
          expectedChangeHalves: command.expectedChangeHalves,
        };
      case 'SETTLE_TRANSACTION':
        return {
          type: 'FARE_SETTLE_REQUESTED',
          groupId: command.groupId,
          selectedChangeHalves: command.selectedChangeHalves,
          expectedChangeHalves: command.expectedChangeHalves,
        };
      case 'APPLY_METER_EFFECT':
      case 'SET_METERS':
        return {
          type: 'METERS_UPDATED',
          tripId: command.tripId,
          reason: command.reason,
          meters: this.applyMeterCommand(command),
        };
      case 'APPLY_GAMEPLAY_EFFECT':
        return {
          type: 'GAMEPLAY_EFFECT_APPLIED',
          tripId: command.tripId,
          effect: command.effect,
          meters: applyGameplayEffect(this.state.meters, command.effect),
        };
      case 'EMIT_PRESENTATION_EFFECT':
        return { type: 'PRESENTATION_EFFECT_EMITTED', effect: command.effect };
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
          meters: {
            patience: 100,
            goodwill: command.initialGoodwill ?? this.state.meters.goodwill,
          },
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
      case 'APPLY_METER_EFFECT':
      case 'SET_METERS':
        return { ...this.state, meters: this.applyMeterCommand(command) };
      case 'APPLY_GAMEPLAY_EFFECT':
        return {
          ...this.state,
          meters: applyGameplayEffect(this.state.meters, command.effect),
        };
      case 'EMIT_PRESENTATION_EFFECT':
        return this.state;
      case 'STAGE_CHANGE':
        return this.state.transaction
          ? {
              ...this.state,
              transaction: {
                ...this.state.transaction,
                stagedChange: [...this.state.transaction.stagedChange, command.denom],
              },
            }
          : this.state;
      case 'CLEAR_STAGED_CHANGE':
        return this.state.transaction
          ? {
              ...this.state,
              transaction: { ...this.state.transaction, stagedChange: [] },
            }
          : this.state;
      case 'COLLECT_FARE':
      case 'HOLD_FOR_CHANGE':
      case 'SETTLE_TRANSACTION':
        return this.state;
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

  private applyMeterCommand(command: Extract<GameCommand, { type: 'APPLY_METER_EFFECT' | 'SET_METERS' }>) {
    if (command.type === 'SET_METERS') {
      return {
        patience: Math.max(0, Math.min(100, command.patience)),
        goodwill: Math.max(0, Math.min(100, command.goodwill)),
      };
    }
    return applyMeterEffect(this.state.meters, command.effect);
  }

  private getTransactionGroup(groupId: string) {
    return this.state.transaction?.groups.find((group) => group.id === groupId);
  }
}
