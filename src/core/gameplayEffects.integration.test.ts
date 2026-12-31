import { describe, expect, it } from 'vitest';
import { GameController } from './gameController';

describe('full gameplay effect integration', () => {
  it('runs obstacle, recovery reward, torn-bill penalty, and handoff in order', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP', tripId: 'scenario-trip', chapterId: 'chapter-01',
      routeId: 'balad-12-5', seed: 100, initialGoodwill: 25, atMs: 1,
    });

    const apply = (effect: Parameters<GameController['dispatch']>[0] & { type: 'APPLY_GAMEPLAY_EFFECT' }) =>
      controller.dispatch(effect);

    apply({
      type: 'APPLY_GAMEPLAY_EFFECT', tripId: 'scenario-trip', atMs: 2,
      effect: {
        meter: { type: 'PATIENCE_DELTA', amount: -6 }, reason: 'torn_bill',
        presentation: { toastText: 'ورقة مقطوعة', toastTone: 'danger', soundCue: 'angry_driver' },
      },
    });
    apply({
      type: 'APPLY_GAMEPLAY_EFFECT', tripId: 'scenario-trip', atMs: 3,
      effect: {
        meter: { type: 'BOTH_DELTA', patience: 12, goodwill: 15 }, reason: 'elderly_reward',
        presentation: { toastText: 'الجدعنة كسبت', toastTone: 'goodwill', soundCue: 'success' },
      },
    });
    const handoff = controller.dispatch({ type: 'OPEN_HANDOFF', atMs: 4, forced: false });

    expect(handoff.state.meters).toEqual({ patience: 100, goodwill: 40 });
    expect(handoff.state.eventLog.map((entry) => entry.event.type)).toEqual([
      'TRIP_STARTED', 'GAMEPLAY_EFFECT_APPLIED', 'GAMEPLAY_EFFECT_APPLIED', 'HANDOFF_OPENED',
    ]);
    const presentationEvent = handoff.state.eventLog[1]?.event;
    expect(presentationEvent).toMatchObject({
      type: 'GAMEPLAY_EFFECT_APPLIED',
      effect: { reason: 'torn_bill', presentation: { soundCue: 'angry_driver' } },
    });
  });

  it('rejects a stale effect so a previous trip cannot change the current one', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP', tripId: 'current-trip', chapterId: 'chapter-01',
      routeId: 'balad-12-5', seed: 101, initialGoodwill: 25, atMs: 1,
    });
    const stale = controller.dispatch({
      type: 'APPLY_GAMEPLAY_EFFECT', tripId: 'old-trip', atMs: 2,
      effect: { meter: { type: 'PATIENCE_DELTA', amount: -50 }, reason: 'stale' },
    });
    expect(stale.accepted).toBe(false);
    expect(controller.getState().meters.patience).toBe(100);
  });

  it('covers the remaining obstacle presentation contracts', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP', tripId: 'matrix-trip', chapterId: 'chapter-01',
      routeId: 'balad-12-5', seed: 102, initialGoodwill: 25, atMs: 1,
    });
    const scenarios = [
      ['food_gag_resolved', 5, 5, 'success'],
      ['torn_bill_replaced', 6, 4, 'success'],
      ['fare_dispute_resolved', 8, 0, 'success'],
      ['cassette_blast_started', 0, 0, undefined],
      ['speed_bump_dropped_cash', 0, 0, 'speed_bump'],
      ['trip_started', 0, 0, 'horn'],
      ['sleeper_wake_first_tap', 0, 0, 'wake_tap'],
      ['sleeper_woke_up', 0, 0, 'wake_tap'],
      ['waiting_change_shout', 0, 0, undefined],
      ['waiting_change_timeout', 0, 0, 'error'],
      ['extra_passenger_added', 0, 0, 'horn'],
      ['dropped_cash_recovered', 0, 10, 'success'],
      ['self_fare_collected', 0, 0, 'coin'],
      ['change_denomination_selected', 0, 0, 'coin'],
      ['peer_break_unavailable', 0, 0, 'error'],
      ['peer_break_succeeded', 0, 0, 'coin'],
      ['peer_break_failed', 0, 0, 'error'],
      ['driver_break_unavailable', 0, 0, 'error'],
      ['next_passenger_selected', 0, 0, 'bill'],
      ['notebook_change_suggestion_applied', 0, 0, 'coin'],
      ['passenger_arrived', 0, 0, 'bill'],
      ['handoff_complete', 0, 0, 'horn'],
      ['handoff_perfect', 0, 0, 'victory'],
      ['handoff_patience_zero', 0, 0, 'angry_driver'],
      ['kiosk_purchase_unavailable', 0, 0, 'error'],
      ['kiosk_change_pack_bought', 0, 0, 'coin'],
      ['kiosk_tool_bought', 0, 0, 'success'],
    ] as const;

    scenarios.forEach(([reason, patience, goodwill, soundCue], index) => {
      controller.dispatch({
        type: 'APPLY_GAMEPLAY_EFFECT', tripId: 'matrix-trip', atMs: index + 2,
        effect: {
          meter: { type: 'BOTH_DELTA', patience, goodwill }, reason,
          presentation: { toastText: reason, toastTone: 'warning', soundCue },
        },
      });
    });

    const effects = controller.getState().eventLog
      .map((entry) => entry.event)
      .filter((event) => event.type === 'GAMEPLAY_EFFECT_APPLIED');
    expect(effects).toHaveLength(scenarios.length);
    expect(effects.map((event) => event.type === 'GAMEPLAY_EFFECT_APPLIED' && event.effect.reason))
      .toEqual(scenarios.map(([reason]) => reason));
  });

  it('preserves toastDurationMs and detects zero patience on gameplay effects', () => {
    const controller = new GameController();
    controller.dispatch({
      type: 'START_TRIP',
      tripId: 'patience-zero-trip',
      chapterId: 'chapter-01',
      routeId: 'balad-12-5',
      seed: 103,
      initialGoodwill: 25,
      atMs: 1,
    });

    const emitted = controller.dispatch({
      type: 'EMIT_PRESENTATION_EFFECT',
      atMs: 2,
      effect: {
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'handoff_patience_zero',
        presentation: {
          toastText: 'الأسطى نزلنا!',
          toastTone: 'danger',
          toastDurationMs: 6800,
          soundCue: 'angry_driver',
        },
      },
    });
    expect(emitted.accepted).toBe(true);
    expect(emitted.events[0]?.event).toMatchObject({
      type: 'PRESENTATION_EFFECT_EMITTED',
      effect: {
        presentation: {
          toastDurationMs: 6800,
          soundCue: 'angry_driver',
        },
      },
    });

    const drained = controller.dispatch({
      type: 'APPLY_GAMEPLAY_EFFECT',
      tripId: 'patience-zero-trip',
      atMs: 3,
      effect: {
        meter: { type: 'PATIENCE_DELTA', amount: -100 },
        reason: 'torn_bill_accepted',
        presentation: {
          toastText: 'ورقة مقطوعة',
          toastTone: 'danger',
          toastDurationMs: 7000,
          soundCue: 'angry_driver',
        },
      },
    });
    expect(drained.accepted).toBe(true);
    expect(drained.state.meters.patience).toBe(0);
    expect(drained.events[0]?.event).toMatchObject({
      type: 'GAMEPLAY_EFFECT_APPLIED',
      effect: {
        presentation: {
          toastDurationMs: 7000,
          soundCue: 'angry_driver',
        },
      },
    });
  });
});
