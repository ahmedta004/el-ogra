import { advanceRandom, createTripRandomState, type RandomSource, type RandomStep, type RandomStream } from '../engine/rng/seededRng';
import type { GameCommand, TransactionCommand } from './commands/gameCommands';
import type {
  EventEnvelope,
  GameEvent,
  GameEventListener,
} from './events/gameEvents';
import {
  createInitialGameState,
  MAX_EVENT_LOG_LENGTH,
  type GamePhase,
  type CoreTripState,
  type GameState,
} from './state/gameState';
import { getWalletTotal, decomposeHalvesToBills } from '../engine/money';
import { applyMeterEffect } from './effects/meterEffects';
import { reduceTransaction, type TransactionAction, type TransactionEffect } from './transactions/transactionReducer';
import { applyGameplayEffect } from './effects/gameplayEffects';

export interface DispatchResult {
  accepted: boolean;
  state: GameState;
  events: EventEnvelope[];
  reason?: string;
  transactionEffect?: TransactionEffect;
}

/**
 * Authoritative lifecycle, transaction and meter state. UI and platform adapters
 * read snapshots and dispatch commands; money operations commit atomically.
 */
export class GameController {
  private state: GameState;
  private samplingRandom = false;
  private readonly listeners = new Set<GameEventListener>();
  private readonly stateListeners = new Set<() => void>();

  public constructor(
    initialState: GameState = createInitialGameState(),
    private readonly randomStep: RandomStep = advanceRandom,
  ) {
    this.state = initialState;
  }

  public getState(): GameState {
    return this.state;
  }

  /**
   * Consume a scoped internal random input, not a player command. A successful
   * synchronous sample commits its cursor once, without inventing gameplay
   * events or changing immutable trip identity. On failure no cursor is committed.
   */
  public sampleTripRandom<T>(
    trip: CoreTripState | null,
    stream: RandomStream,
    sample: (random: RandomSource) => T,
  ): T {
    return this.sampleTripRandomStreams(trip, (sources) => sample(sources[stream]));
  }

  /** Group logically related generation and dialogue draws into one immutable state commit. */
  public sampleTripRandomStreams<T>(
    trip: CoreTripState | null,
    sample: (sources: Readonly<Record<RandomStream, RandomSource>>) => T,
  ): T {
    if (this.samplingRandom) throw new Error('Random sampling cannot be nested.');
    const before = this.state;
    if (!trip || before.trip !== trip || before.phase !== 'playing' || !before.randomness) {
      throw new Error('Randomness requires the current playing trip.');
    }
    const cursors = { ...before.randomness };
    let active = true;
    let changed = false;
    const source = (stream: RandomStream): RandomSource => ({
      next: () => {
        if (!active) throw new Error('Random sample source expired.');
        const result = this.randomStep(cursors[stream]);
        if (!Number.isFinite(result.value) || result.value < 0 || result.value >= 1) {
          throw new Error('Random source must return a value in [0, 1).');
        }
        cursors[stream] = result.snapshot;
        changed = true;
        return result.value;
      },
    });
    let value: T;
    this.samplingRandom = true;
    try {
      value = sample({
        generation: source('generation'),
        encounter: source('encounter'),
        dialogue: source('dialogue'),
      });
      if (value && typeof (value as { then?: unknown }).then === 'function') {
        throw new Error('Random sampling must be synchronous.');
      }
    } finally {
      active = false;
      this.samplingRandom = false;
    }
    if (this.state !== before) throw new Error('Random sampling must not mutate controller state.');
    if (changed) {
      this.state = { ...before, randomness: cursors };
      for (const listener of this.stateListeners) listener();
    }
    return value;
  }

  /** Stable facade for a single visit's handlers; a stale trip cannot draw. */
  public tripRandomSource(trip: CoreTripState | null, stream: RandomStream): RandomSource {
    return { next: () => this.sampleTripRandom(trip, stream, (random) => random.next()) };
  }

  public subscribe(listener: GameEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public subscribeState(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  public dispatch(command: GameCommand): DispatchResult {
    if (this.samplingRandom) throw new Error('Random sampling cannot dispatch commands.');
    switch (command.type) {
      case 'COLLECT_FARE':
      case 'STAGE_CHANGE':
      case 'CLEAR_STAGED_CHANGE':
      case 'REPLACE_STAGED_CHANGE':
      case 'HOLD_FOR_CHANGE':
      case 'SETTLE_TRANSACTION':
      case 'BREAK_BILL':
        return this.dispatchTransaction(command);
    }
    const rejectionReason = this.getRejectionReason(command);
    if (rejectionReason) return this.reject(command, rejectionReason);
    return this.publish(command, this.createEvent(command), this.applyCommand(command));
  }

  private reject(command: GameCommand, reason: string): DispatchResult {
    this.state = {
      ...this.state,
      lastRejectedCommand: { commandType: command.type, reason, atMs: command.atMs },
    };
    for (const listener of this.stateListeners) listener();
    return { accepted: false, state: this.state, events: [], reason };
  }

  private publish(command: GameCommand, event: GameEvent, nextState: GameState, rejectionReason?: string): DispatchResult {
    const envelope: EventEnvelope = { sequence: this.state.sequence + 1, atMs: command.atMs, event };
    this.state = {
      ...nextState, sequence: envelope.sequence,
      eventLog: [...nextState.eventLog, envelope].slice(-MAX_EVENT_LOG_LENGTH),
      lastRejectedCommand: rejectionReason
        ? { commandType: command.type, reason: rejectionReason, atMs: command.atMs } : undefined,
    };
    for (const listener of this.listeners) listener(envelope);
    for (const listener of this.stateListeners) listener();
    return { accepted: rejectionReason === undefined, state: this.state, events: [envelope], reason: rejectionReason };
  }

  private dispatchTransaction(command: TransactionCommand): DispatchResult {
    const transaction = this.state.transaction;
    if (!transaction || this.state.phase !== 'playing' || this.state.meters.patience <= 0) {
      return this.reject(command, 'Transaction commands require a playing trip.');
    }
    const group = 'groupId' in command
      ? transaction.groups.find((candidate) => candidate.id === command.groupId) : undefined;
    if ('groupId' in command && (!group || group.id !== transaction.selectedGroupId)) {
      return this.reject(command, 'The passenger must be selected.');
    }
    const staged = transaction.stagedChange.reduce((sum, denom) => sum + denom, 0);
    let action: TransactionAction;
    switch (command.type) {
      case 'COLLECT_FARE':
        if (group?.state === 'self_unpaid') {
          action = { type: 'COLLECT_SELF_FARE', groupId: group.id,
            bills: decomposeHalvesToBills(group.groupFareHalves) };
        } else if (group?.state === 'elderly_free') {
          action = { type: 'RETURN_ELDERLY_MONEY', groupId: group.id };
        } else {
          return this.reject(command, 'The passenger is not ready to collect fare.');
        }
        break;
      case 'SETTLE_TRANSACTION':
        action = { ...command, selectedChangeHalves: staged };
        break;
      default:
        action = command;
    }

    const reduced = reduceTransaction(transaction, action);
    if (!reduced.accepted) {
      const reason = reduced.reason ?? 'Transaction rejected.';
      if (command.type === 'SETTLE_TRANSACTION' && reduced.effect.type === 'insufficient_change') {
        const rejected = this.publish(command, { type: 'FARE_SETTLEMENT_REJECTED', groupId: command.groupId, reason },
          { ...this.state, transaction: { ...transaction, mistakesCount: transaction.mistakesCount + 1 } }, reason);
        return { ...rejected, transactionEffect: reduced.effect };
      }
      return { ...this.reject(command, reason), transactionEffect: reduced.effect };
    }
    let next = reduced.state;
    if ('groupId' in command) {
      const nextGroup = next.groups.find((g) => g.id !== command.groupId &&
        ['passing', 'elderly_free', 'food_gag', 'waiting_change'].includes(g.state));
      next = { ...next, selectedGroupId: nextGroup?.id ?? null };
    }
    let event: GameEvent;
    switch (command.type) {
      case 'COLLECT_FARE': event = { type: 'FARE_COLLECTED', groupId: command.groupId }; break;
      case 'HOLD_FOR_CHANGE': event = { type: 'FARE_HELD_FOR_CHANGE', groupId: command.groupId,
        expectedChangeHalves: group!.expectedChangeHalves }; break;
      case 'SETTLE_TRANSACTION': event = { type: 'FARE_SETTLED', groupId: command.groupId,
        selectedChangeHalves: staged, expectedChangeHalves: group!.expectedChangeHalves }; break;
      case 'STAGE_CHANGE': event = { type: 'CHANGE_STAGED', denom: command.denom,
        stagedChangeHalves: staged + command.denom }; break;
      case 'CLEAR_STAGED_CHANGE': event = { type: 'CHANGE_CLEARED' }; break;
      case 'REPLACE_STAGED_CHANGE': event = { type: 'CHANGE_REPLACED',
        stagedChangeHalves: next.stagedChange.reduce((sum, d) => sum + d, 0) }; break;
      case 'BREAK_BILL': event = { type: 'BILL_BROKEN', denom: reduced.effect.brokenDenom! }; break;
    }
    return { ...this.publish(command, event, { ...this.state, transaction: next }), transactionEffect: reduced.effect };
  }

  private getRejectionReason(command: Exclude<GameCommand, TransactionCommand>): string | undefined {
    const phase = this.state.phase;

    switch (command.type) {
      case 'START_TRIP':
        if (phase === 'playing' || phase === 'paused') {
          return 'A trip is already active.';
        }
        if (!Number.isSafeInteger(command.seed)) return 'A trip requires a safe integer seed.';
        if (!command.tripId.trim() || !command.chapterId.trim() || !command.routeId.trim()) {
          return 'A trip requires trip, chapter, and route identifiers.';
        }
        return undefined;
      case 'PAUSE_GAME':
        return phase === 'playing' ? undefined : 'Only an active trip can be paused.';
      case 'RESUME_GAME':
        return phase === 'paused' ? undefined : 'Only a paused trip can be resumed.';
      case 'RETURN_TO_TRIP':
        return phase === 'handoff' && this.state.trip && this.state.meters.patience > 0
          ? undefined
          : 'Only a handoff with an active trip can return to the bus.';
      case 'OPEN_HANDOFF':
        return (phase === 'playing' || phase === 'paused') && this.state.trip
          ? undefined
          : 'Only an active trip can open the handoff screen.';
      case 'RETURN_TO_ROUTES':
        return undefined;
      case 'INITIALIZE_TRANSACTION':
        return phase === 'playing' && !this.state.transaction ? undefined : 'Transaction already initialized or trip inactive.';
      case 'PATCH_TRANSACTION':
        return phase === 'playing' && this.state.transaction && this.state.meters.patience > 0 ? undefined : 'Transaction update requires a playing trip.';
      case 'APPLY_METER_EFFECT':
      case 'SET_METERS':
        return command.tripId === this.state.trip?.tripId && this.state.phase === 'playing' && this.state.meters.patience > 0
          ? undefined
          : 'Meters require the active trip identity.';
      case 'APPLY_GAMEPLAY_EFFECT':
        return command.tripId === this.state.trip?.tripId && this.state.phase === 'playing' && this.state.meters.patience > 0
          ? undefined
          : 'Gameplay effects require the active trip identity.';
      case 'EMIT_PRESENTATION_EFFECT':
        return undefined;
      case 'RESET_SESSION':
        return undefined;
    }
  }

  private createEvent(command: Exclude<GameCommand, TransactionCommand>): GameEvent {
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
      case 'INITIALIZE_TRANSACTION':
      case 'PATCH_TRANSACTION': {
        const transaction = command.type === 'INITIALIZE_TRANSACTION' ? command.transaction
          : { ...this.state.transaction!, ...command.patch };
        return {
          type: 'TRANSACTION_UPDATED',
          cause: command.type === 'INITIALIZE_TRANSACTION' ? 'trip_initialized' : command.cause,
          groupCount: transaction.groups.length,
          walletTotalHalves: getWalletTotal(transaction.wallet),
          stagedChangeHalves: transaction.stagedChange.reduce((sum, denom) => sum + denom, 0),
          totalTransactions: transaction.totalTransactions,
        };
      }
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

  private applyCommand(command: Exclude<GameCommand, TransactionCommand>): GameState {
    switch (command.type) {
      case 'START_TRIP':
        return {
          ...this.state,
          phase: 'playing',
          randomness: createTripRandomState(command.seed),
          transaction: null,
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
          randomness: null,
          transaction: null,
        };
      case 'INITIALIZE_TRANSACTION':
        return {
          ...this.state,
          transaction: command.transaction,
        };
      case 'PATCH_TRANSACTION':
        return { ...this.state, transaction: { ...this.state.transaction!, ...command.patch } };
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

}
