import { describe, expect, it, vi } from 'vitest';
import { GameController } from './gameController';
import type { SeatGroup } from '../types/game';

const startTrip = (controller: GameController, atMs = 1_000) =>
  controller.dispatch({
    type: 'START_TRIP',
    tripId: 'trip-test-001',
    chapterId: 'chapter-01',
    routeId: 'balad-12-5',
    seed: 42,
    atMs,
  });

describe('GameController lifecycle', () => {
  it('starts from the route screen with deterministic trip metadata', () => {
    const controller = new GameController();

    const result = startTrip(controller);

    expect(result.accepted).toBe(true);
    expect(result.state.phase).toBe('playing');
    expect(result.state.trip).toEqual({
      tripId: 'trip-test-001',
      chapterId: 'chapter-01',
      routeId: 'balad-12-5',
      seed: 42,
      startedAtMs: 1_000,
    });
    expect(result.events[0]?.event.type).toBe('TRIP_STARTED');
    expect(result.events[0]?.sequence).toBe(1);
  });

  it('rejects a second trip without mutating the active trip', () => {
    const controller = new GameController();
    startTrip(controller);

    const result = controller.dispatch({
      type: 'START_TRIP',
      tripId: 'trip-test-002',
      chapterId: 'chapter-01',
      routeId: 'october-6',
      seed: 99,
      atMs: 2_000,
    });

    expect(result.accepted).toBe(false);
    expect(result.reason).toContain('already active');
    expect(result.state.trip?.tripId).toBe('trip-test-001');
    expect(result.state.eventLog).toHaveLength(1);
    expect(result.state.lastRejectedCommand?.commandType).toBe('START_TRIP');
  });

  it('enforces pause and resume transitions', () => {
    const controller = new GameController();
    startTrip(controller);

    const pause = controller.dispatch({ type: 'PAUSE_GAME', atMs: 2_000 });
    expect(pause.accepted).toBe(true);
    expect(pause.state.phase).toBe('paused');
    expect(pause.events[0]?.event).toEqual({
      type: 'GAME_PAUSED',
      tripId: 'trip-test-001',
    });

    const resume = controller.dispatch({ type: 'RESUME_GAME', atMs: 3_000 });
    expect(resume.accepted).toBe(true);
    expect(resume.state.phase).toBe('playing');
    expect(resume.events[0]?.event).toEqual({
      type: 'GAME_RESUMED',
      tripId: 'trip-test-001',
    });
  });

  it('supports returning to the bus from handoff without losing trip identity', () => {
    const controller = new GameController();
    startTrip(controller);

    const handoff = controller.dispatch({
      type: 'OPEN_HANDOFF',
      atMs: 2_000,
      forced: false,
    });
    expect(handoff.state.phase).toBe('handoff');

    const returnToTrip = controller.dispatch({ type: 'RETURN_TO_TRIP', atMs: 2_500 });
    expect(returnToTrip.accepted).toBe(true);
    expect(returnToTrip.state.phase).toBe('playing');
    expect(returnToTrip.state.trip?.tripId).toBe('trip-test-001');
  });

  it('initializes a transaction and emits its summary', () => {
    const controller = new GameController();
    startTrip(controller);

    const result = controller.dispatch({
      type: 'INITIALIZE_TRANSACTION',
      atMs: 1_500,
      transaction: {
        groups: [],
        wallet: { 1: 2, 2: 1, 10: 0, 20: 0, 40: 0, 100: 0, 200: 0, 400: 0 },
        stagedChange: [2, 1],
        selectedGroupId: null,
        totalTransactions: 1,
        mistakesCount: 0,
        tornBillsAcceptedCount: 0,
      },
    });

    expect(result.accepted).toBe(true);
    expect(result.state.transaction?.totalTransactions).toBe(1);
    expect(result.events[0]?.event).toMatchObject({
      type: 'TRANSACTION_UPDATED',
      walletTotalHalves: 4,
      stagedChangeHalves: 3,
    });
  });

  it('emits events to subscribers and allows unsubscribe', () => {
    const controller = new GameController();
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);

    startTrip(controller);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0].event.type).toBe('TRIP_STARTED');

    unsubscribe();
    controller.dispatch({ type: 'PAUSE_GAME', atMs: 2_000 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('validates fare intents against the latest transaction snapshot', () => {
    const controller = new GameController();
    startTrip(controller);
    const group = { id: 'group-1', state: 'passing', bills: [10], billCollected: false, expectedChangeHalves: 1 } as SeatGroup;
    controller.dispatch({
      type: 'INITIALIZE_TRANSACTION',
      atMs: 1_100,
      transaction: {
        groups: [group],
        wallet: { 1: 1, 2: 1, 10: 0, 20: 0, 40: 0, 100: 0, 200: 0, 400: 0 },
        stagedChange: [],
        selectedGroupId: 'group-1',
        totalTransactions: 0,
        mistakesCount: 0,
        tornBillsAcceptedCount: 0,
      },
    });

    const stage = controller.dispatch({ type: 'STAGE_CHANGE', denom: 1, atMs: 1_200 });
    expect(stage.accepted).toBe(true);
    expect(stage.state.transaction?.stagedChange).toEqual([1]);
    expect(stage.events[0]?.event.type).toBe('CHANGE_STAGED');

    const settle = controller.dispatch({
      type: 'SETTLE_TRANSACTION',
      groupId: 'group-1',
      atMs: 1_300,
    });
    expect(settle.accepted).toBe(true);
    expect(settle.events[0]?.event.type).toBe('FARE_SETTLED');

    expect(settle.state.transaction?.groups[0]?.state).toBe('settled');
    const unavailable = controller.dispatch({ type: 'STAGE_CHANGE', denom: 1, atMs: 1_400 });
    expect(unavailable.accepted).toBe(false);
    expect(unavailable.reason).toContain('unavailable');
  });

  it('clears the session when returning to routes or resetting', () => {
    const controller = new GameController();
    startTrip(controller);

    const returned = controller.dispatch({ type: 'RETURN_TO_ROUTES', atMs: 2_000 });
    expect(returned.state.phase).toBe('routes');
    expect(returned.state.trip).toBeNull();
    expect(returned.events[0]?.event).toEqual({
      type: 'RETURNED_TO_ROUTES',
      tripId: 'trip-test-001',
    });

    const reset = controller.dispatch({ type: 'RESET_SESSION', atMs: 3_000 });
    expect(reset.state.phase).toBe('routes');
    expect(reset.state.trip).toBeNull();
    expect(reset.state.sequence).toBe(3);
    expect(reset.state.eventLog[0]?.event).toEqual({
      type: 'SESSION_RESET',
      previousPhase: 'routes',
    });
  });

  it('keeps patience and goodwill in the controller and clamps meter effects', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP',
      tripId: 'meter-trip',
      chapterId: 'chapter-01',
      routeId: 'balad-12-5',
      seed: 9,
      initialGoodwill: 35,
      atMs: 1_000,
    });

    const drain = controller.dispatch({
      type: 'APPLY_METER_EFFECT',
      tripId: 'meter-trip',
      effect: { type: 'BOTH_DELTA', patience: -120, goodwill: 80 },
      reason: 'speed_bump',
      atMs: 2_000,
    });

    expect(drain.state.meters).toEqual({ patience: 0, goodwill: 100 });
    expect(drain.events[0]?.event).toMatchObject({
      type: 'METERS_UPDATED',
      reason: 'speed_bump',
    });
  });

  it('covers a full lifecycle from meter effect to handoff and route exit', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP',
      tripId: 'full-trip',
      chapterId: 'chapter-01',
      routeId: 'balad-12-5',
      seed: 10,
      initialGoodwill: 25,
      atMs: 1_000,
    });
    controller.dispatch({
      type: 'APPLY_METER_EFFECT',
      tripId: 'full-trip',
      effect: { type: 'PATIENCE_DELTA', amount: -8 },
      reason: 'torn_bill',
      atMs: 2_000,
    });
    const handoff = controller.dispatch({
      type: 'OPEN_HANDOFF',
      atMs: 3_000,
      forced: false,
    });
    expect(handoff.state.phase).toBe('handoff');
    expect(handoff.state.meters.patience).toBe(92);

    const exit = controller.dispatch({ type: 'RETURN_TO_ROUTES', atMs: 4_000 });
    expect(exit.state.phase).toBe('routes');
    expect(exit.state.transaction).toBeNull();
    expect(exit.state.meters).toEqual({ patience: 92, goodwill: 25 });
  });

  it('applies a complete obstacle and reward sequence exactly once', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP',
      tripId: 'effects-trip',
      chapterId: 'chapter-01',
      routeId: 'balad-12-5',
      seed: 11,
      initialGoodwill: 25,
      atMs: 1_000,
    });

    const obstacle = controller.dispatch({
      type: 'APPLY_GAMEPLAY_EFFECT',
      tripId: 'effects-trip',
      effect: {
        meter: { type: 'PATIENCE_DELTA', amount: -6 },
        reason: 'torn_bill',
        presentation: { toastTone: 'danger', soundCue: 'angry_driver' },
      },
      atMs: 2_000,
    });
    const reward = controller.dispatch({
      type: 'APPLY_GAMEPLAY_EFFECT',
      tripId: 'effects-trip',
      effect: {
        meter: { type: 'BOTH_DELTA', patience: 12, goodwill: 15 },
        reason: 'elderly_free_ride_returned',
        presentation: { toastTone: 'goodwill', soundCue: 'success' },
      },
      atMs: 3_000,
    });

    expect(obstacle.state.meters).toEqual({ patience: 94, goodwill: 25 });
    expect(reward.state.meters).toEqual({ patience: 100, goodwill: 40 });
    expect(reward.state.eventLog.filter((entry) => entry.event.type === 'GAMEPLAY_EFFECT_APPLIED')).toHaveLength(2);
    expect(reward.events[0]?.event).toMatchObject({
      type: 'GAMEPLAY_EFFECT_APPLIED',
      effect: { reason: 'elderly_free_ride_returned' },
    });
  });
});

describe('terminal and rejected command state', () => {
  it('notifies state subscribers about rejection without emitting a domain event', () => {
    const controller = new GameController();
    const stateListener = vi.fn(), eventListener = vi.fn();
    const off = controller.subscribeState(stateListener);
    controller.subscribe(eventListener);
    controller.dispatch({ type: 'PAUSE_GAME', atMs: 1 });
    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(eventListener).not.toHaveBeenCalled();
    off();
    startTrip(controller);
    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(eventListener).toHaveBeenCalledTimes(1);
  });

  it('cannot revive a zero-patience trip through a late reward or handback', () => {
    const c = new GameController();
    startTrip(c);
    c.dispatch({ type: 'APPLY_METER_EFFECT', tripId: 'trip-test-001', atMs: 2,
      effect: { type: 'PATIENCE_DELTA', amount: -100 }, reason: 'timeout' });
    const reward = c.dispatch({ type: 'APPLY_GAMEPLAY_EFFECT', tripId: 'trip-test-001', atMs: 3,
      effect: { meter: { type: 'PATIENCE_DELTA', amount: 10 }, reason: 'late' } });
    expect(reward.accepted).toBe(false);
    c.dispatch({ type: 'OPEN_HANDOFF', atMs: 4, forced: true });
    expect(c.dispatch({ type: 'RETURN_TO_TRIP', atMs: 5 }).accepted).toBe(false);
    expect(c.getState().meters.patience).toBe(0);
  });
});
