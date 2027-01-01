import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ROUTES, getRouteById } from './data/routes';
import {
  BREAK_BILL_DRIVER_QUOTES,
  CASSETTE_BLAST_QUOTES,
  CASSETTE_OFF_QUOTES,
  CASSETTE_ON_QUOTES,
  EXTRA_SEAT_QUOTES,
  PEER_BREAK_AWKWARD_QUOTES,
  PEER_BREAK_SUCCESS_QUOTES,
  SLEEPER_WAKE_FIRST_TAP,
  SLEEPER_WAKE_SECOND_TAP,
  SPEED_BUMP_QUOTES,
  TORN_BILL_ACCEPTED_MIRROR_RANTS,
  TORN_BILL_REJECT_QUOTES,
  WAITING_SHOUT_TEMPLATES,
  buildFareDisputeResolvedQuote,
  buildPassengerPaymentQuote,
  pickRandom,
} from './data/quotes';
import {
  addBillsToWallet,
  calculateExpectedChange,
  canMakeExactChange,
  createStartingWallet,
  findBestChangeSubset,
  formatEGP,
  getWalletTotal,
  getBreakableDenomination,
  removeBillsFromWallet,
} from './engine/money';
import {
  createExtraPassengerGroup,
  generateTrip,
  getCleanReplacementBill,
} from './engine/tripGenerator';
import { soundEngine } from './engine/soundEngine';
import { loadProfile, resetProfile, saveProfile } from './engine/storage';
import { StartScreen } from './components/StartScreen';
import { KioskShop } from './components/KioskShop';
import { WindshieldHud } from './components/WindshieldHud';
import { MicrobusMap } from './components/MicrobusMap';
import { ActiveTransactionTray } from './components/ActiveTransactionTray';
import { WalletDrawer } from './components/WalletDrawer';
import { DriverHandoff } from './components/DriverHandoff';
import { ToastBanner } from './components/ToastBanner';
import { GameController } from './core/gameController';
import { calculateHandoffReward } from './core/scoring/handoffReward';
import { summarizeTripHandoff } from './core/scoring/tripHandoff';
import type { TransactionPatch, TransactionUpdateCause } from './core/commands/gameCommands';
import type { TransactionState } from './core/state/gameState';
import { systemGameClock, type GameClock } from './engine/clock/gameClock';
import type { RandomStep } from './engine/rng/seededRng';
import { TimerScope } from './core/timing/timerScope';
import { bindTripTimerLifetime } from './core/timing/tripTimerLifetime';
import type {
  GameplayEffect,
  PresentationEffect,
} from './core/effects/gameplayEffects';
import type {
  DenomHalves,
  DroppedCashState,
  PaceMode,
  PlayerProfile,
  RouteConfig,
  SeatGroup,
  ToastMessage,
  ToolUpgrade,
} from './types/game';

export interface AppServices {
  clock: GameClock;
  randomStep?: RandomStep;
}

const defaultServices: AppServices = { clock: systemGameClock };

export const App: React.FC<{ services?: AppServices }> = ({ services = defaultServices }) => {
  // Dependencies are fixed for the mounted session, not replaced by React renders.
  const [{ clock, randomStep }] = useState(() => services);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [kioskOpen, setKioskOpen] = useState(false);
  const [shiftMode, setShiftMode] = useState(false);
  const [shiftIndex, setShiftIndex] = useState(0);

  const [startingWalletTotalHalves, setStartingWalletTotalHalves] = useState(212);

  const [speedBumpActive, setSpeedBumpActive] = useState(false);
  const [speedBumpsTriggered, setSpeedBumpsTriggered] = useState(0);
  const [droppedCash, setDroppedCash] = useState<DroppedCashState | null>(null);
  const [cassetteBlasting, setCassetteBlasting] = useState(false);
  const [cassetteBlastDone, setCassetteBlastDone] = useState(false);
  const [extraSeatAdded, setExtraSeatAdded] = useState(false);
  const [peerCallCooldownSec, setPeerCallCooldownSec] = useState(0);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [rewardClaimedThisTrip, setRewardClaimedThisTrip] = useState(0);

  const [cassettePlaying, setCassettePlaying] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [jokeHistory, setJokeHistory] = useState<string[]>([]);

  const toastRemainingRef = useRef<Map<number, number>>(new Map());
  const toastHoveredRef = useRef(false);
  const toastSeqRef = useRef(1);
  const readingGraceMsRef = useRef(3000);
  const lastEventAtMsRef = useRef(0);
  const [tripTimers] = useState(() => new TimerScope(clock));
  const [toastTimers] = useState(() => new TimerScope(clock));
  const tripStartedAtRef = useRef<number>(clock.now());
  const openHandoffRef = useRef<(forcedPatience?: number) => void>(() => {});

  const [controller] = useState(() => new GameController(undefined, randomStep));
  const subscribe = useCallback((notify: () => void) => controller.subscribeState(notify), [controller]);
  const readState = useCallback(() => controller.getState(), [controller]);
  const coreState = useSyncExternalStore(subscribe, readState);
  const tripIdentity = coreState.trip;
  // Never consume randomness from render or memo initialization.
  const random = useMemo(() => ({
    encounter: controller.tripRandomSource(tripIdentity, 'encounter'),
    dialogue: controller.tripRandomSource(tripIdentity, 'dialogue'),
  }), [controller, tripIdentity]);
  const screen = kioskOpen ? 'kiosk' : coreState.phase === 'routes' ? 'start'
    : coreState.phase === 'handoff' ? 'handoff' : 'playing';
  const isPaused = coreState.phase === 'paused';
  const route = getRouteById(coreState.trip?.routeId ?? 'balad-12-5');
  const transaction = coreState.transaction;
  const meters = coreState.meters;
  const patience = meters.patience;
  const isPlaying = coreState.phase === 'playing' && patience > 0;
  const goodwill = meters.goodwill;
  const groups = transaction?.groups ?? [];
  const selectedGroupId = transaction?.selectedGroupId ?? null;
  const wallet = transaction?.wallet ?? createStartingWallet(25);
  const stagedChange = transaction?.stagedChange ?? [];
  const tornBillsAcceptedCount = transaction?.tornBillsAcceptedCount ?? 0;
  const mistakesCount = transaction?.mistakesCount ?? 0;
  const totalTransactions = transaction?.totalTransactions ?? 0;
  // Invalidate callbacks synchronously with the core lifecycle, before React commits.
  useEffect(() => bindTripTimerLifetime(controller, tripTimers, (phase) => {
    setSpeedBumpActive(false);
    if (phase !== 'playing') soundEngine.stopCassette();
  }), [controller, tripTimers]);

  /** Read the latest transaction when handling an input or timer callback. */
  const getCurrentTransaction = useCallback(
    (): TransactionState | null => controller.getState().transaction,
    [controller]
  );

  /** Commit passenger or obstacle updates without replacing fare counters. */
  const commitTransactionPatch = useCallback(
    (
      patch: TransactionPatch,
      cause: TransactionUpdateCause = 'passenger_updated'
    ) => {
      const current = controller.getState().transaction;
      if (!current) return;
      controller.dispatch({
        type: 'PATCH_TRANSACTION',
        patch,
        cause,
        atMs: clock.now(),
      });
    },
    [controller, clock]
  );

  const isRelaxed = profile.paceMode !== 'fast';
  const hasCasio = profile.ownedTools.includes('casio_calculator');
  const hasNotebook = profile.ownedTools.includes('conductor_notebook');
  const hasMoneyPouch = profile.ownedTools.includes('money_pouch');

  useEffect(() => {
    soundEngine.setMuted(profile.muted);
    saveProfile(profile);
  }, [profile]);

  // Stacked, hover-pausable toast manager (comedy/event toasts stay readable for ~6s!)
  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'info',
      category: ToastMessage['category'] = 'meme',
      customDurationMs?: number
    ) => {
      const id = ++toastSeqRef.current;
      const defaultDuration =
        category === 'meme'
          ? isRelaxed
            ? 6200
            : 4600
          : isRelaxed
            ? 3000
            : 2200;
      const durationMs = customDurationMs ?? defaultDuration;

      toastRemainingRef.current.set(id, durationMs);
      setToasts((prev) => {
        const next = [...prev, { id, text, tone, durationMs, category }];
        if (next.length <= 3) return next;
        const dropActionIdx = next.findIndex((t) => t.category === 'action');
        if (dropActionIdx !== -1 && dropActionIdx < next.length - 1) {
          const dropped = next[dropActionIdx];
          toastRemainingRef.current.delete(dropped.id);
          return next.filter((_, i) => i !== dropActionIdx);
        }
        const oldest = next[0];
        toastRemainingRef.current.delete(oldest.id);
        return next.slice(1);
      });

      if (category === 'meme') {
        setJokeHistory((prev) => [text, ...prev].slice(0, 8));
      }
    },
    [isRelaxed]
  );

  const dismissToast = useCallback((id: number) => {
    toastRemainingRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /** Unified presentation adapter — handles ALL sound cues (including angry_driver) & custom toast durations. */
  const playPresentation = useCallback(
    (presentation?: PresentationEffect) => {
      if (!presentation) return;
      if (presentation.toastText) {
        showToast(
          presentation.toastText,
          presentation.toastTone ?? 'info',
          presentation.toastCategory ?? 'meme',
          presentation.toastDurationMs
        );
      }
      switch (presentation.soundCue) {
        case 'success':
          soundEngine.playSuccess();
          break;
        case 'error':
          soundEngine.playError();
          break;
        case 'angry_driver':
          soundEngine.playAngryDriver();
          break;
        case 'horn':
          soundEngine.playHorn();
          break;
        case 'coin':
          soundEngine.playCoin();
          break;
        case 'bill':
          soundEngine.playBill();
          break;
        case 'speed_bump':
          soundEngine.playSpeedBump();
          soundEngine.playHorn();
          break;
        case 'wake_tap':
          soundEngine.playWakeTap();
          break;
        case 'victory':
          soundEngine.playVictory();
          break;
      }
    },
    [showToast]
  );

  const dispatchGameplayEffect = useCallback(
    (effect: GameplayEffect) => {
      const current = controller.getState();
      const tripId = current.trip?.tripId;
      if (!tripId) return false;
      const result = controller.dispatch({
        type: 'APPLY_GAMEPLAY_EFFECT',
        tripId,
        effect,
        atMs: clock.now(),
      });
      if (!result.accepted) return false;

      playPresentation(effect.presentation);

      return true;
    },
    [controller, playPresentation, clock]
  );

  const dispatchPresentationEffect = useCallback(
    (effect: GameplayEffect) => {
      const result = controller.dispatch({
        type: 'EMIT_PRESENTATION_EFFECT',
        effect,
        atMs: clock.now(),
      });
      if (!result.accepted) return false;
      playPresentation(effect.presentation);
      return true;
    },
    [controller, playPresentation, clock]
  );

  // Tick toast lifetimes (pauses automatically while user hovers a toast OR pauses game!)
  useEffect(() => {
    if (screen !== 'playing' || isPaused) {
      toastHoveredRef.current = false;
      return;
    }
    return toastTimers.every(200, () => {
      if (toastHoveredRef.current) return;
      const expired: number[] = [];
      toastRemainingRef.current.forEach((rem, id) => {
        const nextRem = rem - 200;
        if (nextRem <= 0) {
          expired.push(id);
        } else {
          toastRemainingRef.current.set(id, nextRem);
        }
      });
      if (expired.length > 0) {
        for (const id of expired) toastRemainingRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => !expired.includes(t.id)));
      }
    });
  }, [isPaused, screen, toastTimers]);

  useEffect(() => {
    if (toasts.length === 0) toastHoveredRef.current = false;
  }, [toasts.length]);

  // Unlock Web Audio on first user gesture
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      soundEngine.stopCassette();

    };
  }, []);

  const startTrip = useCallback(
    (targetRoute: RouteConfig, isShift = false, nextShiftIndex = 0) => {
      soundEngine.unlock();
      const startedAtMs = clock.now();
      const lifecycleResult = controller.dispatch({
        type: 'START_TRIP',
        tripId: `${targetRoute.id}-${startedAtMs}`,
        chapterId: 'chapter-01-exam-week',
        routeId: targetRoute.id,
        seed: startedAtMs,
        initialGoodwill: profile.goodwill,
        atMs: startedAtMs,
      });
      if (!lifecycleResult.accepted) return;

      const usePack = profile.hasNextRideChangePack;
      const initialWallet = createStartingWallet(targetRoute.fareHalves, usePack);
      const initialTotal = getWalletTotal(initialWallet);
      const tripGroups = controller.sampleTripRandomStreams(lifecycleResult.state.trip,
        ({ generation, dialogue }) => generateTrip(targetRoute, generation, dialogue));
      const firstActive = tripGroups.find(
        (g) => g.state === 'passing' || g.state === 'elderly_free'
      );

      // Single atomic initialization of controller transaction snapshot
      controller.dispatch({
        type: 'INITIALIZE_TRANSACTION',
        transaction: {
          groups: tripGroups,
          wallet: initialWallet,
          stagedChange: [],
          selectedGroupId: firstActive?.id ?? null,
          totalTransactions: 0,
          mistakesCount: 0,
          tornBillsAcceptedCount: 0,
        },
        atMs: startedAtMs,
      });

      if (usePack) {
        setProfile((prev) => ({ ...prev, hasNextRideChangePack: false }));
      }

      toastRemainingRef.current.clear();
      toastHoveredRef.current = false;
      setToasts([]);
      setJokeHistory([]);
      setShiftMode(isShift);
      setShiftIndex(nextShiftIndex);
      setStartingWalletTotalHalves(initialTotal);
      setSpeedBumpActive(false);
      setSpeedBumpsTriggered(0);
      setDroppedCash(null);
      setCassetteBlasting(false);
      setCassetteBlastDone(false);
      setExtraSeatAdded(false);
      setPeerCallCooldownSec(0);
      setElapsedSec(0);
      setRewardClaimedThisTrip(0);
      readingGraceMsRef.current = 4000;
      lastEventAtMsRef.current = startedAtMs;
      tripStartedAtRef.current = startedAtMs;
      setKioskOpen(false);
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'trip_started',
        presentation: {
          toastText: `🚐 طلعنا على ${targetRoute.name} — الأجرة ${formatEGP(targetRoute.fareHalves)} جنيه!${usePack ? ' (كيس الفكة جاهز 🪙)' : ''}`,
          toastTone: 'info',
          toastDurationMs: 4800,
          soundCue: 'horn',
        },
      });
    },
    [controller, dispatchPresentationEffect, profile.goodwill, profile.hasNextRideChangePack, clock]
  );

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? null,
    [groups, selectedGroupId]
  );

  const totalSeats = useMemo(
    () => groups.reduce((sum, g) => sum + g.peopleCount, 0),
    [groups]
  );

  const settledCount = useMemo(
    () =>
      groups.reduce(
        (sum, g) => sum + (g.state === 'settled' ? g.peopleCount : 0),
        0
      ),
    [groups]
  );

  const collectedOtherCount = useMemo(
    () => groups.filter((g) => !g.isSelfSeat && g.state === 'settled').length,
    [groups]
  );

  const selectedChangeHalves = useMemo(
    () => stagedChange.reduce((sum, d) => sum + d, 0),
    [stagedChange]
  );

  const hasActiveDispute = useMemo(
    () =>
      groups.some(
        (g) =>
          g.hasFareDispute &&
          !g.disputeResolved &&
          (g.state === 'passing' || g.state === 'waiting_change')
      ),
    [groups]
  );

  const hasPendingGroups = useMemo(
    () =>
      groups.some(
        (g) =>
          g.state === 'passing' ||
          g.state === 'waiting_change' ||
          g.state === 'elderly_free' ||
          g.state === 'sleeping' ||
          g.state === 'food_gag' ||
          g.state === 'self_unpaid'
      ),
    [groups]
  );

  const walletTotalHalves = useMemo(() => getWalletTotal(wallet), [wallet]);

  const shouldPulseHold = Boolean(
    activeGroup &&
      activeGroup.state === 'passing' &&
      activeGroup.expectedChangeHalves > 0 &&
      walletTotalHalves < activeGroup.expectedChangeHalves
  );

  const shouldPulseBreak = Boolean(
    activeGroup &&
      (activeGroup.state === 'passing' || activeGroup.state === 'waiting_change') &&
      activeGroup.expectedChangeHalves > 0 &&
      walletTotalHalves >= activeGroup.expectedChangeHalves &&
      !canMakeExactChange(wallet, activeGroup.expectedChangeHalves)
  );

  // Suggest only denominations actually available in the player's drawer right now
  // so clicking "💡 جهّز الفكة" ALWAYS succeeds against controller validation.
  const notebookSuggestedBills = useMemo(() => {
    if (
      !hasNotebook ||
      !activeGroup ||
      (activeGroup.state !== 'passing' && activeGroup.state !== 'waiting_change') ||
      activeGroup.expectedChangeHalves <= 0
    ) {
      return null;
    }
    return findBestChangeSubset(wallet, activeGroup.expectedChangeHalves);
  }, [activeGroup, hasNotebook, wallet]);

  const handoff = useMemo(() => transaction ? summarizeTripHandoff(
    transaction, route.fareHalves, startingWalletTotalHalves, droppedCash?.amountHalves ?? 0
  ) : null, [transaction, route.fareHalves, startingWalletTotalHalves, droppedCash]);

  const openHandoffScreen = useCallback(
    (forcedPatience?: number) => {
      const current = controller.getState();
      if (!current.transaction) return;
      const liveHandoff = summarizeTripHandoff(current.transaction, route.fareHalves,
        startingWalletTotalHalves, droppedCash?.amountHalves ?? 0);
      const lifecycleResult = controller.dispatch({
        type: 'OPEN_HANDOFF',
        atMs: clock.now(),
        forced: forcedPatience !== undefined,
      });
      if (!lifecycleResult.accepted) return;

      soundEngine.stopCassette();
      setCassettePlaying(false);
      setCassetteBlasting(false);
      setElapsedSec(
        Math.max(1, Math.round((clock.now() - tripStartedAtRef.current) / 1000))
      );

      const effectivePatience = forcedPatience ?? current.meters.patience;
      const earned = calculateHandoffReward({
        effectivePatience,
        totalTransactions: current.transaction.totalTransactions,
        diffHalves: liveHandoff.diffHalves,
        tornBillsAcceptedCount: liveHandoff.tornBillsAcceptedCount,
        mistakesCount: current.transaction.mistakesCount,
        baseRewardEgp: route.baseRewardEgp,
        fareHalves: route.fareHalves,
      });
      const deltaToCredit = Math.max(0, earned - rewardClaimedThisTrip);
      const isPerfectWin =
        effectivePatience > 0 &&
        current.transaction.totalTransactions > 0 &&
        liveHandoff.diffHalves === 0 &&
        liveHandoff.tornBillsAcceptedCount === 0;

      if (deltaToCredit > 0 || isPerfectWin) {
        setRewardClaimedThisTrip((prev) => Math.max(prev, earned));
        setProfile((prev) => ({
          ...prev,
          pocketEgp: prev.pocketEgp + deltaToCredit,
          goodwill: Math.min(100, Math.round(current.meters.goodwill)),
          completedRouteIds:
            isPerfectWin && !prev.completedRouteIds.includes(route.id)
              ? [...prev.completedRouteIds, route.id]
              : prev.completedRouteIds,
        }));
      } else {
        setProfile((prev) => ({
          ...prev,
          goodwill: Math.min(100, Math.round(current.meters.goodwill)),
        }));
      }

      if (effectivePatience <= 0) {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'handoff_patience_zero',
          presentation: { soundCue: 'angry_driver' },
        });
      } else if (isPerfectWin) {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'handoff_perfect',
          presentation: { soundCue: 'victory' },
        });
      } else {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'handoff_complete',
          presentation: { soundCue: 'horn' },
        });
      }

    },
    [
      controller, dispatchPresentationEffect, droppedCash?.amountHalves,
      rewardClaimedThisTrip, route.id, route.fareHalves, route.baseRewardEgp,
      startingWalletTotalHalves, clock,
    ]
  );

  openHandoffRef.current = openHandoffScreen;

  // One guarded game-over deadline regardless of the source of patience loss.
  // It is recreated on resume if the meter reached zero just before pausing.
  useEffect(() => {
    if (coreState.phase !== 'playing' || patience > 0) return;
    return tripTimers.after(60, () => {
      const current = controller.getState();
      if (current.phase === 'playing' && current.meters.patience <= 0) {
        openHandoffRef.current(0);
      }
    });
  }, [controller, coreState.phase, coreState.trip, patience, tripTimers]);

  // Arrival scheduler: smoothly feeds new riders WITHOUT piling up the whole bus while reading!
  const activeArrivalCount = groups.filter(
    (g) => ['passing', 'elderly_free', 'food_gag'].includes(g.state)
  ).length;
  const nextIdleId = groups.find((g) => g.state === 'idle')?.id;
  useEffect(() => {
    if (!isPlaying || !nextIdleId) return;
    const maxConcurrent = isRelaxed ? 3 : 6;
    if (activeArrivalCount >= maxConcurrent) return;
    const delayMs = activeArrivalCount < 2
      ? (isRelaxed ? 2000 : 1200)
      : Math.round(route.arrivalIntervalMs * (isRelaxed ? 1.45 : 1));
    return tripTimers.after(delayMs, () => {
      const currentTx = getCurrentTransaction();
      const nextIdle = currentTx?.groups.find((g) => g.id === nextIdleId && g.state === 'idle');
      if (!currentTx || !nextIdle) return;
      const count = currentTx.groups.filter(
        (g) => ['passing', 'elderly_free', 'food_gag'].includes(g.state)
      ).length;
      if (count >= maxConcurrent) return;
      const nextState: SeatGroup['state'] = nextIdle.isElderly ? 'elderly_free'
        : nextIdle.hasFoodGag && !nextIdle.foodGagResolved ? 'food_gag' : 'passing';
      commitTransactionPatch({
        groups: currentTx.groups.map((g) => g.id === nextIdleId ? { ...g, state: nextState } : g),
        selectedGroupId: currentTx.selectedGroupId ?? nextIdleId,
      });
      if (!currentTx.selectedGroupId) readingGraceMsRef.current = 2400;
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'passenger_arrived',
        presentation: { soundCue: 'bill' },
      });
    });
  }, [activeArrivalCount, nextIdleId, commitTransactionPatch, dispatchPresentationEffect,
    getCurrentTransaction, isPlaying, isRelaxed, route.arrivalIntervalMs, coreState.trip, tripTimers]);

  // 250ms simulation tick: breathable patience drain + reading grace period
  useEffect(() => {
    if (!isPlaying) return undefined;

    return tripTimers.every(250, () => {
      const currentGroups = getCurrentTransaction()?.groups;
      if (!currentGroups) return;
      const hasActiveWaiters = currentGroups.some(
        (g) => g.state === 'passing' || g.state === 'waiting_change'
      );

      let shoutMessage: string | null = null;
      let timeoutPenalty = 0;

      const nextGroups = currentGroups.map((g) => {
        if (g.state !== 'waiting_change') return g;
        const nextRemaining = g.waitRemainingMs - 250;

        if (nextRemaining <= g.waitTotalMs * 0.5 && !g.shoutedWaiting) {
          const changeStr = formatEGP(g.expectedChangeHalves, { withUnit: true });
          const billStr = formatEGP(g.billHalves);
          shoutMessage = pickRandom(WAITING_SHOUT_TEMPLATES, random.dialogue)(changeStr, billStr);
          return { ...g, waitRemainingMs: nextRemaining, shoutedWaiting: true };
        }

        if (nextRemaining <= 0) {
          const changeStr = formatEGP(g.expectedChangeHalves, { withUnit: true });
          const billStr = formatEGP(g.billHalves);
          shoutMessage = pickRandom(WAITING_SHOUT_TEMPLATES, random.dialogue)(changeStr, billStr);
          timeoutPenalty += isRelaxed ? 5 : 8;
          return {
            ...g,
            waitRemainingMs: isRelaxed ? 35000 : 25000,
            shoutedWaiting: true,
          };
        }

        return { ...g, waitRemainingMs: nextRemaining };
      });

      if (nextGroups.some((g, i) => g !== currentGroups[i])) {
        commitTransactionPatch({ groups: nextGroups });
      }

      if (shoutMessage) {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: timeoutPenalty > 0 ? 'waiting_change_timeout' : 'waiting_change_shout',
          presentation: {
            toastText: shoutMessage,
            toastTone: timeoutPenalty > 0 ? 'danger' : 'warning',
            soundCue: timeoutPenalty > 0 ? 'error' : undefined,
          },
        });
      }

      setPeerCallCooldownSec((c) => Math.max(0, c - 0.25));

      if (readingGraceMsRef.current > 0) {
        readingGraceMsRef.current = Math.max(0, readingGraceMsRef.current - 250);
      }

      if ((hasActiveWaiters && readingGraceMsRef.current <= 0) || timeoutPenalty > 0) {
        const paceFactor = isRelaxed ? 0.55 : 1.0;
        const drain = hasActiveWaiters && readingGraceMsRef.current <= 0
          ? route.patienceDrainPerSec * paceFactor * 0.25 : 0;
        const current = controller.getState();
        if (current.trip) controller.dispatch({
          type: 'APPLY_METER_EFFECT',
          tripId: current.trip.tripId,
          effect: { type: 'PATIENCE_DELTA', amount: -drain - timeoutPenalty },
          reason: 'meter_tick_update',
          atMs: clock.now(),
        });
      }
    });
  }, [controller, dispatchPresentationEffect, getCurrentTransaction, isPlaying,
    isRelaxed, route.patienceDrainPerSec, commitTransactionPatch, coreState.trip, tripTimers, random, clock]);

  // Speed bump + Dropped Cash Combo scheduler (spaced comfortably so events never pile up!)
  useEffect(() => {
    if (!isPlaying) return undefined;
    if (speedBumpsTriggered >= route.speedBumpCount) return undefined;

    const baseDelay = isRelaxed ? 23000 : 17000;
    const delayMs = baseDelay + Math.floor(random.encounter.next() * 8000);
    const cancel = tripTimers.after(delayMs, () => {
      lastEventAtMsRef.current = clock.now();
      setSpeedBumpActive(true);
      setSpeedBumpsTriggered((c) => c + 1);

      if (
        route.droppedCoinEnabled &&
        !droppedCash &&
        (getCurrentTransaction()?.wallet[10] ?? 0) > 0
      ) {
        if (hasMoneyPouch) {
          dispatchPresentationEffect({
            meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
            reason: 'speed_bump_money_pouch',
            presentation: {
              toastText: '💥 مطب عنيف! بس حافظة الفلوس مسكت الفكة كلها 💼✨',
              toastTone: 'success',
              soundCue: 'speed_bump',
            },
          });
        } else {
          const currentTx = getCurrentTransaction();
          if (currentTx) {
            commitTransactionPatch(
              {
                wallet: removeBillsFromWallet(currentTx.wallet, [10]),
                stagedChange: [],
              },
              'wallet_updated'
            );
          }
          setDroppedCash({
            amountHalves: 10,
            denoms: [10],
            seatHint: 'تحت الكرسي القلاب',
          });
          dispatchPresentationEffect({
            meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
            reason: 'speed_bump_dropped_cash',
            presentation: {
              toastText:
                '💥 مطب عنيف! وقعت ٥ جنيه تحت الكرسي القلاب — دوس «🔦 فلاش الموبايل» تحت الكروكي وهاتها!',
              toastTone: 'warning',
              toastDurationMs: 7000,
              soundCue: 'speed_bump',
            },
          });
        }
      } else {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'speed_bump',
          presentation: {
            toastText: pickRandom(SPEED_BUMP_QUOTES, random.dialogue),
            toastTone: 'warning',
            soundCue: 'speed_bump',
          },
        });
      }

      tripTimers.after(1250, () => setSpeedBumpActive(false));
    });

    return cancel;
  }, [
    commitTransactionPatch,
    dispatchPresentationEffect,
    droppedCash,
    getCurrentTransaction,
    hasMoneyPouch,
    isPlaying,
    isRelaxed,
    route.droppedCoinEnabled,
    route.speedBumpCount,
    speedBumpsTriggered, coreState.trip, tripTimers, random, clock,
  ]);

  // Cassette Mahraganat Blast Combo scheduler (well spaced after first bump!)
  useEffect(() => {
    if (
      !isPlaying ||
      !route.cassetteComboEnabled ||
      cassetteBlastDone
    ) {
      return undefined;
    }
    let cancelInner: (() => void) | undefined;
    const cancel = tripTimers.after(isRelaxed ? 36000 : 24000, () => {
      const msSinceLast = clock.now() - lastEventAtMsRef.current;
      const extraWait = msSinceLast < 12000 ? 12000 - msSinceLast : 0;
      cancelInner = tripTimers.after(extraWait, () => {
        if (controller.getState().phase !== 'playing') return;
        lastEventAtMsRef.current = clock.now();
        setCassetteBlastDone(true);
        setCassetteBlasting(true);
        const started = soundEngine.startCassette();
        setCassettePlaying(started);
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'cassette_blast_started',
          presentation: {
            toastText: pickRandom(CASSETTE_BLAST_QUOTES, random.dialogue),
            toastTone: 'warning',
            toastDurationMs: 6800,
          },
        });
      });
    });

    return () => {
      cancel();
      cancelInner?.();
    };
  }, [
    cassetteBlastDone,
    dispatchPresentationEffect,
    isPlaying,
    isRelaxed,
    route.cassetteComboEnabled, controller, coreState.trip, tripTimers, random, clock,
  ]);

  // "خدو بس!" Extra Passenger #15 scheduler (OGRA-031)
  const extraSeatEligible = settledCount >= 5;
  useEffect(() => {
    if (
      !isPlaying ||
      !route.extraPassengerEnabled ||
      extraSeatAdded ||
      !extraSeatEligible
    ) {
      return undefined;
    }

    return tripTimers.after(5000, () => {
      lastEventAtMsRef.current = clock.now();
      setExtraSeatAdded(true);
      const extra = controller.sampleTripRandomStreams(tripIdentity,
        ({ generation, dialogue }) => createExtraPassengerGroup(route, generation, dialogue));
      const current = getCurrentTransaction();
      if (current && !current.groups.some((group) => group.id === extra.id)) {
        commitTransactionPatch({ groups: [...current.groups, extra] });
      }
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'extra_passenger_added',
        presentation: {
          toastText: pickRandom(EXTRA_SEAT_QUOTES, random.dialogue),
          toastTone: 'warning',
          toastDurationMs: 6800,
          soundCue: 'horn',
        },
      });
    });
  }, [
    dispatchPresentationEffect,
    extraSeatAdded,
    isPlaying,
    route,
    commitTransactionPatch, getCurrentTransaction,
    extraSeatEligible, coreState.trip, tripTimers, random, clock, controller, tripIdentity,
  ]);

  const grantNextReadingGrace = useCallback(() => {
    if (controller.getState().transaction?.selectedGroupId) {
      readingGraceMsRef.current = isRelaxed ? 2600 : 1000;
    }
  }, [controller, isRelaxed]);

  const handleSelectSeatGroup = useCallback(
    (groupId: string) => {
      if (isPaused) return;
      const currentTx = getCurrentTransaction();
      if (!currentTx) return;
      const target = currentTx.groups.find((g) => g.id === groupId);
      if (!target) return;

      if (target.state === 'sleeping') {
        const nextTaps = target.wakeTaps + 1;
        if (nextTaps < 2) {
          commitTransactionPatch({
            groups: currentTx.groups.map((g) =>
              g.id === groupId ? { ...g, wakeTaps: nextTaps } : g
            ),
          });
          dispatchPresentationEffect({
            meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
            reason: 'sleeper_wake_first_tap',
            presentation: {
              toastText: pickRandom(SLEEPER_WAKE_FIRST_TAP, random.dialogue),
              toastTone: 'info',
              soundCue: 'wake_tap',
            },
          });
        } else {
          commitTransactionPatch({
            groups: currentTx.groups.map((g) =>
              g.id === groupId
                ? { ...g, wakeTaps: nextTaps, state: 'passing' }
                : g
            ),
            selectedGroupId: groupId,
            stagedChange: [],
          });
          readingGraceMsRef.current = isRelaxed ? 2600 : 1000;
          dispatchPresentationEffect({
            meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
            reason: 'sleeper_woke_up',
            presentation: {
              toastText: pickRandom(SLEEPER_WAKE_SECOND_TAP, random.dialogue),
              toastTone: 'success',
              soundCue: 'wake_tap',
            },
          });
        }
        return;
      }

      if (target.state === 'idle') {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'idle_seat_selected',
          presentation: {
            toastText: 'الراكب ده لسه مطلعش الأجرة.. ركز مع اللي باعتين فلوس!',
            toastTone: 'info',
            toastCategory: 'action',
          },
        });
        return;
      }

      if (target.state === 'settled') {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'settled_seat_selected',
          presentation: {
            toastText: 'الكرسي ده خالص ✅',
            toastTone: 'success',
            toastCategory: 'action',
            toastDurationMs: 1800,
          },
        });
        return;
      }

      commitTransactionPatch({ selectedGroupId: groupId, stagedChange: [] });
      readingGraceMsRef.current = isRelaxed ? 2600 : 1000;
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'passenger_selected',
        presentation: { soundCue: 'bill' },
      });
    },
    [
      commitTransactionPatch,
      dispatchPresentationEffect,
      getCurrentTransaction,
      isPaused,
      isRelaxed, random,
    ]
  );

  // Pay Sami's own seat #3 (OGRA-001!) — reads fresh transaction state directly from controller
  const handlePaySelfFare = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx || !currentTx.selectedGroupId) return;
    const target = currentTx.groups.find((g) => g.id === currentTx.selectedGroupId);
    if (!target || !target.isSelfSeat) return;

    const reduced = controller.dispatch({
      type: 'COLLECT_FARE', groupId: target.id, atMs: clock.now(),
    });
    if (!reduced.accepted) return;
    grantNextReadingGrace();
    dispatchPresentationEffect({
      meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
      reason: 'self_fare_collected',
      presentation: {
        toastText: `تمام! دفعت أجرة نفسك (${formatEGP(route.fareHalves)} ج) عشان السواق ميقفشكش 😅`,
        toastTone: 'success',
        soundCue: 'coin',
      },
    });
  }, [
    controller,
    dispatchPresentationEffect,
    getCurrentTransaction,
    grantNextReadingGrace,
    route.fareHalves, clock,
  ]);

  // Recover dropped cash with passenger phone flashlight (OGRA-018 + 027 + 035)
  const handleRecoverDroppedCash = useCallback(() => {
    if (!droppedCash) return;
    const current = getCurrentTransaction();
    if (!current || controller.getState().phase !== 'playing' || controller.getState().meters.patience <= 0) return;
    commitTransactionPatch({ wallet: addBillsToWallet(current.wallet, droppedCash.denoms) }, 'wallet_updated');
    setDroppedCash(null);
    dispatchGameplayEffect({
      meter: { type: 'GOODWILL_DELTA', amount: 10 },
      reason: 'dropped_cash_recovered',
      presentation: {
        toastText:
          '🔦 راكب شغّل فلاش موبايله وجابهالك من تحت الكرسي! الجدعنة لسه بخير (+10 جدعنة 💛)',
        toastTone: 'goodwill',
        soundCue: 'success',
      },
    });
  }, [commitTransactionPatch, controller, dispatchGameplayEffect, droppedCash, getCurrentTransaction]);

  // Resolve "اتفضل!" food vs. fare gag (OGRA-026 / 039)
  const handleResolveFoodGag = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx || !currentTx.selectedGroupId) return;
    const target = currentTx.groups.find((g) => g.id === currentTx.selectedGroupId);
    if (!target || target.state !== 'food_gag') return;

    const realQuote = buildPassengerPaymentQuote(
      target.peopleCount,
      target.bills,
      target.expectedChangeHalves,
      random.dialogue
    );
    commitTransactionPatch({
      groups: currentTx.groups.map((g) =>
        g.id === target.id
          ? {
              ...g,
              state: 'passing',
              foodGagResolved: true,
              quote: `ههه لا يا ابني الفطير ليك والأجرة أهي! ${realQuote}`,
            }
          : g
      ),
    });
    readingGraceMsRef.current = isRelaxed ? 2600 : 1000;
    dispatchGameplayEffect({
      meter: { type: 'BOTH_DELTA', patience: 5, goodwill: 5 },
      reason: 'food_gag_resolved',
      presentation: {
        toastText: '🥟 ضحكوا كلهم في العربية! (+5% خُلُق • +5 جدعنة)',
        toastTone: 'goodwill',
        soundCue: 'success',
      },
    });
  }, [
    commitTransactionPatch,
    dispatchGameplayEffect,
    getCurrentTransaction,
    isRelaxed, random,
  ]);

  const handleRejectTornBill = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx || !currentTx.selectedGroupId) return;
    const target = currentTx.groups.find((g) => g.id === currentTx.selectedGroupId);
    if (!target || !target.isTorn || target.tornResolved || target.billCollected) return;

    const newBills = getCleanReplacementBill(
      target.groupFareHalves,
      target.bills
    );
    const newBillHalves = newBills.reduce((a, b) => a + b, 0);
    const newExpectedChange = calculateExpectedChange(
      newBillHalves,
      route.fareHalves,
      target.peopleCount
    );
    const newQuote = buildPassengerPaymentQuote(
      target.peopleCount,
      newBills,
      newExpectedChange,
      random.dialogue
    );

    commitTransactionPatch({
      groups: currentTx.groups.map((g) =>
        g.id === target.id
          ? {
              ...g,
              bills: newBills,
              billHalves: newBillHalves,
              expectedChangeHalves: newExpectedChange,
              isTorn: false,
              tornResolved: true,
              quote: newQuote,
            }
          : g
      ),
      stagedChange: [],
    });
    dispatchGameplayEffect({
      meter: { type: 'BOTH_DELTA', patience: 6, goodwill: 4 },
      reason: 'torn_bill_replaced',
      presentation: {
        toastText: `${pickRandom(TORN_BILL_REJECT_QUOTES, random.dialogue)} (+6% خُلُق • +4 جدعنة)`,
        toastTone: 'success',
        toastDurationMs: 6500,
        soundCue: 'success',
      },
    });
  }, [
    commitTransactionPatch,
    dispatchGameplayEffect,
    getCurrentTransaction,
    route.fareHalves, random,
  ]);

  const handleHoldForChange = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx || !currentTx.selectedGroupId) return;
    const target = currentTx.groups.find((g) => g.id === currentTx.selectedGroupId);
    if (!target || target.state !== 'passing') return;

    const reduced = controller.dispatch({
      type: 'HOLD_FOR_CHANGE', groupId: target.id,
      waitMs: isRelaxed ? 55000 : 36000, atMs: clock.now(),
    });
    if (!reduced.accepted) return;
    grantNextReadingGrace();

    if (reduced.transactionEffect?.acceptedUnresolvedTorn) {
      dispatchGameplayEffect({
        meter: { type: 'PATIENCE_DELTA', amount: -6 },
        reason: 'torn_bill_accepted',
        presentation: {
          toastText: `${pickRandom(TORN_BILL_ACCEPTED_MIRROR_RANTS, random.dialogue)} (-6% خُلُق)`,
          toastTone: 'danger',
          toastDurationMs: 6800,
          soundCue: 'angry_driver',
        },
      });
    } else {
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'fare_held_for_change',
        presentation: {
          toastText: `حطّينا الفلوس في الدرج! متنساش ترجّعلهم ${formatEGP(target.expectedChangeHalves, { withUnit: true })}`,
          toastTone: 'info',
          toastCategory: 'action',
          soundCue: 'bill',
        },
      });
    }
  }, [
    controller,
    dispatchGameplayEffect,
    dispatchPresentationEffect,
    getCurrentTransaction,
    isRelaxed,
    grantNextReadingGrace, random, clock,
  ]);

  const handleSettleTransaction = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx || !currentTx.selectedGroupId) return;
    const target = currentTx.groups.find((g) => g.id === currentTx.selectedGroupId);
    if (!target || (target.state !== 'passing' && target.state !== 'waiting_change')) {
      return;
    }

    const currentSelectedHalves = currentTx.stagedChange.reduce(
      (sum, denom) => sum + denom,
      0
    );

    const reduced = controller.dispatch({
      type: 'SETTLE_TRANSACTION', groupId: target.id, atMs: clock.now(),
    });
    if (!reduced.accepted) {
      if (reduced.transactionEffect?.type !== 'insufficient_change') return;
      dispatchGameplayEffect({
        meter: { type: 'PATIENCE_DELTA', amount: isRelaxed ? -3 : -5 },
        reason: 'insufficient_change',
        presentation: {
          toastText: `الباقي ناقص! المختار ${formatEGP(currentSelectedHalves)} ج — اختار الفكة من الدرج تحت (أو دوس «ثانية هدّيك الباقي»).`,
          toastTone: 'danger',
          toastCategory: 'action',
          toastDurationMs: 4200,
          soundCue: 'error',
        },
      });
      return;
    }

    grantNextReadingGrace();

    if (reduced.transactionEffect?.acceptedUnresolvedTorn) {
      dispatchGameplayEffect({
        meter: { type: 'PATIENCE_DELTA', amount: -6 },
        reason: 'torn_bill_settled_unresolved',
        presentation: {
          toastText: `${pickRandom(TORN_BILL_ACCEPTED_MIRROR_RANTS, random.dialogue)} (-6% خُلُق)`,
          toastTone: 'danger',
          toastDurationMs: 7000,
          soundCue: 'angry_driver',
        },
      });
    } else if (reduced.transactionEffect?.overpaid) {
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'overpaid_change',
        presentation: {
          toastText:
            'خلي بالك! ادّيت باقي زيادة عن المطلوب — كده الدرج هيعجز في الجرد!',
          toastTone: 'warning',
          toastDurationMs: 5000,
          soundCue: 'error',
        },
      });
    } else {
      dispatchGameplayEffect({
        meter: { type: 'BOTH_DELTA', patience: 2, goodwill: 2 },
        reason: 'fare_settled_exactly',
        presentation: {
          toastText: 'تمام يا هندسة! أجرة مظبوطة ✅',
          toastTone: 'success',
          toastCategory: 'action',
          toastDurationMs: 2200,
          soundCue: 'success',
        },
      });
    }
  }, [
    controller,
    dispatchGameplayEffect,
    dispatchPresentationEffect,
    getCurrentTransaction,
    isRelaxed,
    grantNextReadingGrace, random, clock,
  ]);

  const handleReturnElderlyMoney = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx || !currentTx.selectedGroupId) return;
    const target = currentTx.groups.find((g) => g.id === currentTx.selectedGroupId);
    if (!target || target.state !== 'elderly_free') return;

    const reduced = controller.dispatch({
      type: 'COLLECT_FARE', groupId: target.id, atMs: clock.now(),
    });
    if (!reduced.accepted) return;
    grantNextReadingGrace();
    dispatchGameplayEffect({
      meter: { type: 'BOTH_DELTA', patience: 12, goodwill: 15 },
      reason: 'elderly_free_ride_returned',
      presentation: {
        toastText: '💛 الله يكرمك يا ابني! الحاج بيدعيلك (+12% خُلُق • +15 جدعنة)',
        toastTone: 'goodwill',
        soundCue: 'success',
      },
    });
  }, [
    controller,
    dispatchGameplayEffect,
    getCurrentTransaction,
    grantNextReadingGrace, clock,
  ]);

  const handleAddChangeDenom = useCallback(
    (denom: DenomHalves) => {
      if (isPaused) return;
      soundEngine.unlock();
      const currentTx = getCurrentTransaction();
      if (!currentTx) return;

      const intent = controller.dispatch({
        type: 'STAGE_CHANGE',
        denom,
        atMs: clock.now(),
      });
      if (!intent.accepted) return;

      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'change_denomination_selected',
        presentation: { soundCue: denom <= 2 ? 'coin' : 'bill' },
      });
    },
    [controller, dispatchPresentationEffect, getCurrentTransaction, isPaused, clock]
  );

  const replaceStagedChange = useCallback((nextStagedChange: DenomHalves[]) => {
    controller.dispatch(nextStagedChange.length === 0
      ? { type: 'CLEAR_STAGED_CHANGE', atMs: clock.now() }
      : { type: 'REPLACE_STAGED_CHANGE', denoms: nextStagedChange, atMs: clock.now() });
  }, [controller, clock]);

  // OGRA-032: Free Peer Change Call ("حد معاه فكة؟") powered by Goodwill!
  const handlePeerChangeCall = useCallback(() => {
    if (peerCallCooldownSec > 0 || isPaused) return;
    const currentTx = getCurrentTransaction();
    if (!currentTx) return;

    if (!getBreakableDenomination(currentTx.wallet, route.hasHalfPound)) {
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'peer_break_unavailable',
        presentation: {
          toastText: 'مفيش ورق كبير يتفك في الدرج دلوقتي!',
          toastTone: 'warning',
          toastCategory: 'action',
          soundCue: 'error',
        },
      });
      return;
    }

    const currentGoodwill = controller.getState().meters.goodwill;
    const successChance =
      currentGoodwill >= 40 ? 1.0 : Math.min(0.95, 0.55 + currentGoodwill * 0.01);

    if (random.encounter.next() <= successChance) {
      const reduced = controller.dispatch({ type: 'BREAK_BILL',
        includeHalfCoins: route.hasHalfPound, atMs: clock.now() });
      if (!reduced.accepted) return;
      setPeerCallCooldownSec(18);
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'peer_break_succeeded',
        presentation: {
          toastText: pickRandom(PEER_BREAK_SUCCESS_QUOTES, random.dialogue),
          toastTone: 'goodwill',
          soundCue: 'coin',
        },
      });
    } else {
      setPeerCallCooldownSec(10);
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'peer_break_failed',
        presentation: {
          toastText: pickRandom(PEER_BREAK_AWKWARD_QUOTES, random.dialogue),
          toastTone: 'warning',
          soundCue: 'error',
        },
      });
    }
  }, [
    controller,
    dispatchPresentationEffect,
    getCurrentTransaction,
    isPaused,
    peerCallCooldownSec,
    route.hasHalfPound, random, clock,
  ]);

  // Driver / Neighboring Microbus Break (-8% patience)
  const handleDriverBreakBill = useCallback(() => {
    if (isPaused) return;
    const currentTx = getCurrentTransaction();
    if (!currentTx) return;

    const reduced = controller.dispatch({
      type: 'BREAK_BILL',
      includeHalfCoins: route.hasHalfPound, atMs: clock.now(),
    });
    if (!reduced.accepted) {
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'driver_break_unavailable',
        presentation: {
          toastText: 'مفيش ورق يتفك في الدرج دلوقتي!',
          toastTone: 'warning',
          toastCategory: 'action',
          soundCue: 'error',
        },
      });
      return;
    }

    dispatchGameplayEffect({
      meter: { type: 'PATIENCE_DELTA', amount: -8 },
      reason: 'driver_break_bill',
      presentation: {
        toastText: `${pickRandom(BREAK_BILL_DRIVER_QUOTES, random.dialogue)} (-8% خُلُق)`,
        toastTone: 'info',
        soundCue: 'horn',
      },
    });
  }, [
    controller,
    dispatchGameplayEffect,
    dispatchPresentationEffect,
    getCurrentTransaction,
    isPaused,
    route.hasHalfPound, random, clock,
  ]);

  const handleResolveDispute = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx) return;

    const disputed = currentTx.groups.find(
      (g) =>
        g.hasFareDispute &&
        !g.disputeResolved &&
        (g.state === 'passing' || g.state === 'waiting_change')
    );

    if (!disputed) {
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'fare_dispute_not_found',
        presentation: {
          toastText: `التعريفة الرسمية: ${formatEGP(route.fareHalves)} جنيه — الخط الساخن 114`,
          toastTone: 'info',
          toastCategory: 'action',
        },
      });
      return;
    }

    const updatedQuote = buildPassengerPaymentQuote(
      disputed.peopleCount,
      disputed.bills,
      disputed.expectedChangeHalves,
      random.dialogue
    );

    commitTransactionPatch({
      groups: currentTx.groups.map((g) =>
        g.id === disputed.id
          ? { ...g, disputeResolved: true, quote: updatedQuote }
          : g
      ),
      selectedGroupId: disputed.id,
      stagedChange: [],
    });
    readingGraceMsRef.current = isRelaxed ? 2600 : 1000;
    dispatchGameplayEffect({
      meter: { type: 'PATIENCE_DELTA', amount: 8 },
      reason: 'fare_dispute_resolved',
      presentation: {
        toastText: `${buildFareDisputeResolvedQuote(route.fareHalves)} (+8% خُلُق)`,
        toastTone: 'success',
        soundCue: 'success',
      },
    });
  }, [
    commitTransactionPatch,
    dispatchGameplayEffect,
    dispatchPresentationEffect,
    getCurrentTransaction,
    isRelaxed,
    route.fareHalves, random,
  ]);

  const handleToggleCassette = useCallback(() => {
    if (cassetteBlasting) {
      setCassetteBlasting(false);
      soundEngine.stopCassette();
      setCassettePlaying(false);
      dispatchGameplayEffect({
        meter: { type: 'PATIENCE_DELTA', amount: -4, floor: 5 },
        reason: 'cassette_stopped_after_blast',
        presentation: {
          toastText: `${pickRandom(CASSETTE_OFF_QUOTES, random.dialogue)} (-4% خُلُق)`,
          toastTone: 'success',
        },
      });
      return;
    }

    if (profile.muted) {
      setProfile((prev) => ({ ...prev, muted: false }));
      soundEngine.setMuted(false);
    }
    const nextPlaying = soundEngine.toggleCassette();
    setCassettePlaying(nextPlaying);
    dispatchPresentationEffect({
      meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
      reason: nextPlaying ? 'cassette_started' : 'cassette_stopped',
      presentation: {
        toastText: pickRandom(nextPlaying ? CASSETTE_ON_QUOTES : CASSETTE_OFF_QUOTES, random.dialogue),
        toastTone: 'info',
      },
    });
  }, [
    cassetteBlasting,
    dispatchGameplayEffect,
    dispatchPresentationEffect,
    profile.muted, random,
  ]);

  const handleToggleMute = useCallback(() => {
    setProfile((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (nextMuted) setCassettePlaying(false);
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    const next = controller.getState().phase !== 'paused';
    const lifecycleResult = controller.dispatch({
      type: next ? 'PAUSE_GAME' : 'RESUME_GAME',
      atMs: clock.now(),
    });
    if (!lifecycleResult.accepted) return;

    if (next) {
      soundEngine.stopCassette();
    } else if (cassettePlaying && !profile.muted) {
      soundEngine.startCassette();
    }
  }, [controller, cassettePlaying, profile.muted, clock]);

  const handleChangePaceMode = useCallback((mode: PaceMode) => {
    setProfile((prev) => ({ ...prev, paceMode: mode }));
  }, []);

  const handleAutoPickNext = useCallback(() => {
    const currentTx = getCurrentTransaction();
    if (!currentTx) return;
    const next =
      currentTx.groups.find(
        (g) =>
          g.state === 'passing' ||
          g.state === 'elderly_free' ||
          g.state === 'food_gag'
      ) ??
      currentTx.groups.find((g) => g.state === 'waiting_change') ??
      currentTx.groups.find((g) => g.state === 'sleeping') ??
      currentTx.groups.find((g) => g.state === 'self_unpaid');

    if (!next) return;
    if (next.state === 'sleeping') {
      handleSelectSeatGroup(next.id);
    } else {
      commitTransactionPatch({ selectedGroupId: next.id, stagedChange: [] });
      readingGraceMsRef.current = isRelaxed ? 2600 : 1000;
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: 'next_passenger_selected',
        presentation: { soundCue: 'bill' },
      });
    }
  }, [
    commitTransactionPatch,
    dispatchPresentationEffect,
    getCurrentTransaction,
    handleSelectSeatGroup,
    isRelaxed,
  ]);

  const handleBuyTool = useCallback(
    (tool: ToolUpgrade) => {
      if (profile.pocketEgp < tool.priceEgp) {
        dispatchPresentationEffect({
          meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
          reason: 'kiosk_purchase_unavailable',
          presentation: {
            toastText: 'المصروف مش مكفّي للأداة دي.',
            toastTone: 'warning',
            toastCategory: 'action',
            soundCue: 'error',
          },
        });
        return;
      }
      if (tool.repeatable && profile.hasNextRideChangePack) return;
      if (!tool.repeatable && profile.ownedTools.includes(tool.id)) return;
      setProfile((prev) =>
        tool.repeatable
          ? {
              ...prev,
              pocketEgp: prev.pocketEgp - tool.priceEgp,
              hasNextRideChangePack: true,
            }
          : {
              ...prev,
              pocketEgp: prev.pocketEgp - tool.priceEgp,
              ownedTools: [...prev.ownedTools, tool.id],
            }
      );
      dispatchPresentationEffect({
        meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
        reason: tool.repeatable ? 'kiosk_change_pack_bought' : 'kiosk_tool_bought',
        presentation: { soundCue: tool.repeatable ? 'coin' : 'success' },
      });
    },
    [dispatchPresentationEffect, profile]
  );

  const openKiosk = () => setKioskOpen(true);

  if (screen === 'start') {
    return (
      <StartScreen
        profile={profile}
        onSelectRoute={(id) => startTrip(getRouteById(id), false, 0)}
        onStartShift={() => startTrip(ROUTES[0], true, 0)}
        onOpenKiosk={openKiosk}
        onChangePaceMode={handleChangePaceMode}
        onResetProfile={() => {
          const fresh = resetProfile();
          setProfile(fresh);
          controller.dispatch({
            type: 'RESET_SESSION',
            atMs: clock.now(),
          });
        }}
      />
    );
  }

  if (screen === 'kiosk') {
    return (
      <KioskShop
        profile={profile}
        onBuyTool={handleBuyTool}
        onBack={() => setKioskOpen(false)}
      />
    );
  }

  if (screen === 'handoff' && handoff) {
    return (
      <DriverHandoff
        route={route}
        clock={clock}
        tripSeed={coreState.trip!.seed}
        handoff={handoff}
        patience={patience}
        goodwill={goodwill}
        elapsedSec={elapsedSec}
        mistakesCount={mistakesCount}
        totalTransactions={totalTransactions}
        earnedRewardEgp={rewardClaimedThisTrip}
        pocketEgpAfter={profile.pocketEgp}
        hasNextShiftRoute={shiftMode && shiftIndex + 1 < ROUTES.length}
        onJumpBackToBus={() => {
          const lifecycleResult = controller.dispatch({
            type: 'RETURN_TO_TRIP',
            atMs: clock.now(),
          });
          if (!lifecycleResult.accepted) return;

          const currentTx = getCurrentTransaction();
          const next =
            currentTx?.groups.find((g) => g.state === 'self_unpaid') ??
            currentTx?.groups.find((g) => g.state === 'waiting_change') ??
            currentTx?.groups.find((g) => g.state === 'sleeping') ??
            currentTx?.groups.find((g) => g.state === 'passing' || g.state === 'idle');
          if (
            next &&
            (next.state === 'passing' ||
              next.state === 'waiting_change' ||
              next.state === 'self_unpaid')
          ) {
            commitTransactionPatch({ selectedGroupId: next.id, stagedChange: [] });
          }
        }}
        onReplayRoute={() => startTrip(route, shiftMode, shiftIndex)}
        onNextShiftRoute={() => {
          const nextIdx = shiftIndex + 1;
          if (nextIdx < ROUTES.length) {
            startTrip(ROUTES[nextIdx], true, nextIdx);
          }
        }}
        onOpenKiosk={openKiosk}
        onBackToRoutes={() => {
          controller.dispatch({
            type: 'RETURN_TO_ROUTES',
            atMs: clock.now(),
          });
          soundEngine.stopCassette();
          setCassettePlaying(false);
        }}
      />
    );
  }

  const shiftLabel = shiftMode
    ? `أسبوع الامتحانات ${shiftIndex + 1} من ${ROUTES.length}`
    : null;

  return (
    <div className={`play-shell ${speedBumpActive ? 'anim-speed-bump' : ''}`}>
      <ToastBanner
        toasts={toasts}
        onDismiss={dismissToast}
        onHoverChange={(h) => {
          toastHoveredRef.current = h;
        }}
      />
      <div className="hazard-stripe" />

      <div className="play-container" inert={isPaused}>
        <WindshieldHud
          route={route}
          shiftLabel={shiftLabel}
          patience={patience}
          goodwill={goodwill}
          settledCount={settledCount}
          totalSeats={totalSeats}
          speedBumpActive={speedBumpActive}
          hasActiveDispute={hasActiveDispute}
          cassetteBlasting={cassetteBlasting}
          cassettePlaying={cassettePlaying}
          muted={profile.muted}
          isPaused={isPaused}
          jokeHistory={jokeHistory}
          onResolveDispute={handleResolveDispute}
          onToggleCassette={handleToggleCassette}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onOpenHandoff={() => openHandoffScreen()}
          onBackToStart={() => {
            controller.dispatch({
              type: 'RETURN_TO_ROUTES',
              atMs: clock.now(),
            });
            soundEngine.stopCassette();
            setCassettePlaying(false);
          }}
        />

        {/* Single-Screen Cockpit */}
        <div className="cockpit-grid">
          <MicrobusMap
            route={route}
            groups={groups}
            selectedGroupId={selectedGroupId}
            droppedCash={droppedCash}
            hasNotebook={hasNotebook}
            collectedOtherCount={collectedOtherCount}
            onSelectSeatGroup={handleSelectSeatGroup}
            onRecoverDroppedCash={handleRecoverDroppedCash}
          />

          <div className="cockpit-right-stack">
            <ActiveTransactionTray
              activeGroup={activeGroup}
              route={route}
              selectedChangeHalves={selectedChangeHalves}
              settledCount={settledCount}
              totalSeats={totalSeats}
              hasPendingGroups={hasPendingGroups}
              shouldPulseHold={shouldPulseHold}
              cassetteBlasting={cassetteBlasting}
              hasCasio={hasCasio}
              hasNotebook={hasNotebook}
              canAutoSuggest={Boolean(notebookSuggestedBills)}
              onRejectTornBill={handleRejectTornBill}
              onSettleTransaction={handleSettleTransaction}
              onHoldForChange={handleHoldForChange}
              onReturnElderlyMoney={handleReturnElderlyMoney}
              onPaySelfFare={handlePaySelfFare}
              onResolveFoodGag={handleResolveFoodGag}
              onApplyNotebookSuggestion={() => {
                if (!notebookSuggestedBills) return;
                dispatchPresentationEffect({
                  meter: { type: 'BOTH_DELTA', patience: 0, goodwill: 0 },
                  reason: 'notebook_change_suggestion_applied',
                  presentation: { soundCue: 'coin' },
                });
                replaceStagedChange(notebookSuggestedBills);
              }}
              onAutoPickNext={handleAutoPickNext}
              onOpenHandoff={() => openHandoffScreen()}
            />

            <WalletDrawer
              wallet={wallet}
              stagedChange={stagedChange}
              selectedChangeHalves={selectedChangeHalves}
              shouldPulseBreak={shouldPulseBreak}
              speedBumpActive={speedBumpActive}
              hasHalfPoundRoute={route.hasHalfPound}
              peerCallCooldownSec={peerCallCooldownSec}
              goodwill={goodwill}
              tornBillsAcceptedCount={tornBillsAcceptedCount}
              onAddChangeDenom={handleAddChangeDenom}
              onRemoveStagedIndex={(idx) =>
                replaceStagedChange(stagedChange.filter((_, i) => i !== idx))
              }
              onClearStaged={() => replaceStagedChange([])}
              onPeerChangeCall={handlePeerChangeCall}
              onDriverBreakBill={handleDriverBreakBill}
            />
          </div>
        </div>
      </div>

      {/* Cozy Pause Overlay */}
      {isPaused && (
        <div className="pause-backdrop">
          <div className="pause-modal" role="dialog" aria-modal="true" aria-labelledby="pause-title">
            <h2 id="pause-title">⏸️ واقفين في إشارة المرور</h2>
            <p>خُد نفسك، اقرا الإفيهات براحتك، ولما تجهز كمّل لمّ الأجرة!</p>
            <div className="pause-btns">
              <button
                type="button"
                className="btn-tray-amber big"
                onClick={handleTogglePause}
              >
                ▶️ كمّل المشوار
              </button>
              <button
                type="button"
                className="btn-copy-result"
                onClick={() => {
                  controller.dispatch({
                    type: 'RETURN_TO_ROUTES',
                    atMs: clock.now(),
                  });
                  soundEngine.stopCassette();
                  setCassettePlaying(false);
                }}
              >
                رجوع للخطوط
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
