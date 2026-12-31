import type { GameController } from '../gameController';
import type { GamePhase } from '../state/gameState';
import type { TimerScope } from './timerScope';

/**
 * Cancel the current playing visit synchronously on any lifecycle transition.
 * Resume and handback establish a new visit even when the trip ID is unchanged.
 * Component effects schedule new deadlines using the existing pacing policy.
 */
export function bindTripTimerLifetime(
  controller: GameController,
  timers: TimerScope,
  onTransition: (phase: GamePhase) => void = () => {},
): () => void {
  let { phase, trip } = controller.getState();
  let terminal = controller.getState().meters.patience <= 0;
  const unsubscribe = controller.subscribe(() => {
    const next = controller.getState();
    const nextTerminal = next.meters.patience <= 0;
    if (phase === next.phase && trip === next.trip && terminal === nextTerminal) return;
    timers.clear();
    phase = next.phase;
    trip = next.trip;
    terminal = nextTerminal;
    onTransition(phase);
  });
  return () => {
    unsubscribe();
    timers.clear();
  };
}
