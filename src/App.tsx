import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  TORN_BILL_REJECT_QUOTES,
  WAITING_SHOUT_TEMPLATES,
  buildFareDisputeResolvedQuote,
  buildPassengerPaymentQuote,
  pickRandom,
} from './data/quotes';
import {
  addBillsToWallet,
  breakBillInWallet,
  calculateDriverHandoff,
  calculateExpectedChange,
  canMakeExactChange,
  createStartingWallet,
  decomposeHalvesToBills,
  findBestChangeSubset,
  formatEGP,
  getWalletTotal,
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
import type {
  DenomHalves,
  DroppedCashState,
  PlayerProfile,
  RouteConfig,
  ScreenState,
  SeatGroup,
  ToastMessage,
  ToolUpgrade,
  Wallet,
} from './types/game';

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [screen, setScreen] = useState<ScreenState>('start');
  const [kioskReturnScreen, setKioskReturnScreen] =
    useState<ScreenState>('start');

  const [route, setRoute] = useState<RouteConfig>(() => getRouteById('balad-12-5'));
  const [shiftMode, setShiftMode] = useState(false);
  const [shiftIndex, setShiftIndex] = useState(0);

  const [groups, setGroups] = useState<SeatGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [wallet, setWallet] = useState<Wallet>(() => createStartingWallet(25));
  const [startingWalletTotalHalves, setStartingWalletTotalHalves] = useState(212);
  const [stagedChange, setStagedChange] = useState<DenomHalves[]>([]);

  const [patience, setPatience] = useState(100);
  const [goodwill, setGoodwill] = useState(profile.goodwill);
  const [speedBumpActive, setSpeedBumpActive] = useState(false);
  const [speedBumpsTriggered, setSpeedBumpsTriggered] = useState(0);
  const [droppedCash, setDroppedCash] = useState<DroppedCashState | null>(null);
  const [cassetteBlasting, setCassetteBlasting] = useState(false);
  const [cassetteBlastDone, setCassetteBlastDone] = useState(false);
  const [extraSeatAdded, setExtraSeatAdded] = useState(false);
  const [peerCallCooldownSec, setPeerCallCooldownSec] = useState(0);

  const [tornBillsAcceptedCount, setTornBillsAcceptedCount] = useState(0);
  const [mistakesCount, setMistakesCount] = useState(0);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [rewardClaimedThisTrip, setRewardClaimedThisTrip] = useState(0);

  const [cassettePlaying, setCassettePlaying] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const speedBumpClearRef = useRef<number | null>(null);
  const tripStartedAtRef = useRef<number>(Date.now());
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const walletRef = useRef(wallet);
  walletRef.current = wallet;

  const hasCasio = profile.ownedTools.includes('casio_calculator');
  const hasNotebook = profile.ownedTools.includes('conductor_notebook');
  const hasMoneyPouch = profile.ownedTools.includes('money_pouch');

  useEffect(() => {
    soundEngine.setMuted(profile.muted);
    saveProfile(profile);
  }, [profile]);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'info',
      durationMs = 3000
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, durationMs);
    },
    []
  );

  // Unlock Web Audio on first user gesture
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      soundEngine.stopCassette();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (speedBumpClearRef.current) window.clearTimeout(speedBumpClearRef.current);
    };
  }, []);

  const startTrip = useCallback(
    (targetRoute: RouteConfig, isShift = false, nextShiftIndex = 0) => {
      soundEngine.unlock();
      const usePack = profile.hasNextRideChangePack;
      const initialWallet = createStartingWallet(targetRoute.fareHalves, usePack);
      const initialTotal = getWalletTotal(initialWallet);
      const tripGroups = generateTrip(targetRoute);
      const firstActive = tripGroups.find(
        (g) => g.state === 'passing' || g.state === 'elderly_free'
      );

      if (usePack) {
        setProfile((prev) => ({ ...prev, hasNextRideChangePack: false }));
      }

      setRoute(targetRoute);
      setShiftMode(isShift);
      setShiftIndex(nextShiftIndex);
      setGroups(tripGroups);
      setSelectedGroupId(firstActive?.id ?? null);
      setWallet(initialWallet);
      setStartingWalletTotalHalves(initialTotal);
      setStagedChange([]);
      setPatience(100);
      setGoodwill(profile.goodwill);
      setSpeedBumpActive(false);
      setSpeedBumpsTriggered(0);
      setDroppedCash(null);
      setCassetteBlasting(false);
      setCassetteBlastDone(false);
      setExtraSeatAdded(false);
      setPeerCallCooldownSec(0);
      setTornBillsAcceptedCount(0);
      setMistakesCount(0);
      setTotalTransactions(0);
      setElapsedSec(0);
      setRewardClaimedThisTrip(0);
      tripStartedAtRef.current = Date.now();
      setScreen('playing');
      soundEngine.playHorn();
      showToast(
        `طلعنا على ${targetRoute.name} — الأجرة ${formatEGP(targetRoute.fareHalves)} جنيه!${usePack ? ' (كيس الفكة جاهز 🪙)' : ''}`,
        'info',
        3000
      );
    },
    [profile.goodwill, profile.hasNextRideChangePack, showToast]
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
    () =>
      groups.filter((g) => !g.isSelfSeat && g.state === 'settled').length,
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

  const notebookSuggestedBills = useMemo(() => {
    if (
      !hasNotebook ||
      !activeGroup ||
      (activeGroup.state !== 'passing' && activeGroup.state !== 'waiting_change') ||
      activeGroup.expectedChangeHalves <= 0
    ) {
      return null;
    }
    const effectiveWallet = activeGroup.billCollected
      ? wallet
      : addBillsToWallet(wallet, activeGroup.bills);
    return findBestChangeSubset(effectiveWallet, activeGroup.expectedChangeHalves);
  }, [activeGroup, hasNotebook, wallet]);

  const handoff = useMemo(() => {
    const currentWalletTotalHalves = getWalletTotal(wallet);
    let freeRideSeatsCount = 0;
    let unpaidSeatsCount = 0;
    let waitingChangeSeatsCount = 0;
    let unpaidChangeOwedHalves = 0;
    let selfForgotToPay = false;

    for (const g of groups) {
      if (g.isSelfSeat && g.state === 'self_unpaid') {
        selfForgotToPay = true;
        unpaidSeatsCount += 1;
      } else if (g.isElderly && g.state === 'settled') {
        freeRideSeatsCount += g.peopleCount;
      } else if (g.state === 'waiting_change') {
        waitingChangeSeatsCount += g.peopleCount;
        unpaidChangeOwedHalves += g.expectedChangeHalves;
      } else if (g.state !== 'settled') {
        unpaidSeatsCount += g.peopleCount;
      }
    }

    return calculateDriverHandoff({
      startingWalletTotalHalves,
      currentWalletTotalHalves,
      totalSeats: totalSeats || 14,
      fareHalves: route.fareHalves,
      freeRideSeatsCount,
      tornBillsAcceptedCount,
      unpaidSeatsCount,
      waitingChangeSeatsCount,
      unpaidChangeOwedHalves,
      selfForgotToPay,
      droppedCashLostHalves: droppedCash?.amountHalves ?? 0,
    });
  }, [
    droppedCash?.amountHalves,
    groups,
    route.fareHalves,
    startingWalletTotalHalves,
    tornBillsAcceptedCount,
    totalSeats,
    wallet,
  ]);

  const computeRewardForHandoff = useCallback(
    (effectivePatience: number) => {
      if (effectivePatience <= 0) return 5;
      if (handoff.diffHalves === 0 && handoff.tornBillsAcceptedCount === 0) {
        return route.baseRewardEgp + (mistakesCount === 0 ? 15 : 5);
      }
      if (Math.abs(handoff.diffHalves) <= route.fareHalves) {
        return Math.max(10, Math.floor(route.baseRewardEgp * 0.5));
      }
      return 8;
    },
    [handoff.diffHalves, handoff.tornBillsAcceptedCount, mistakesCount, route.baseRewardEgp, route.fareHalves]
  );

  const openHandoffScreen = useCallback(
    (forcedPatience?: number) => {
      soundEngine.stopCassette();
      setCassettePlaying(false);
      setCassetteBlasting(false);
      setElapsedSec(
        Math.max(1, Math.round((Date.now() - tripStartedAtRef.current) / 1000))
      );

      const effectivePatience = forcedPatience ?? patience;
      const earned = computeRewardForHandoff(effectivePatience);
      const deltaToCredit = Math.max(0, earned - rewardClaimedThisTrip);
      const isPerfectWin =
        effectivePatience > 0 &&
        handoff.diffHalves === 0 &&
        handoff.tornBillsAcceptedCount === 0;

      if (deltaToCredit > 0 || isPerfectWin) {
        setRewardClaimedThisTrip((prev) => Math.max(prev, earned));
        setProfile((prev) => ({
          ...prev,
          pocketEgp: prev.pocketEgp + deltaToCredit,
          goodwill: Math.min(100, Math.round(goodwill)),
          completedRouteIds:
            isPerfectWin && !prev.completedRouteIds.includes(route.id)
              ? [...prev.completedRouteIds, route.id]
              : prev.completedRouteIds,
        }));
      } else {
        setProfile((prev) => ({
          ...prev,
          goodwill: Math.min(100, Math.round(goodwill)),
        }));
      }

      if (effectivePatience <= 0) {
        soundEngine.playAngryDriver();
      } else if (isPerfectWin) {
        soundEngine.playVictory();
      } else {
        soundEngine.playHorn();
      }

      setScreen('handoff');
    },
    [
      computeRewardForHandoff,
      goodwill,
      handoff.diffHalves,
      handoff.tornBillsAcceptedCount,
      patience,
      rewardClaimedThisTrip,
      route.id,
    ]
  );

  // Arrival scheduler: bring idle passengers into active states smoothly
  useEffect(() => {
    if (screen !== 'playing') return undefined;

    const activeCount = groups.filter(
      (g) =>
        g.state === 'passing' ||
        g.state === 'elderly_free' ||
        g.state === 'food_gag'
    ).length;
    const nextIdle = groups.find((g) => g.state === 'idle');
    if (!nextIdle) return undefined;

    const delayMs = activeCount < 2 ? 1150 : route.arrivalIntervalMs;

    const timer = window.setTimeout(() => {
      const nextState: SeatGroup['state'] = nextIdle.isElderly
        ? 'elderly_free'
        : nextIdle.hasFoodGag && !nextIdle.foodGagResolved
          ? 'food_gag'
          : 'passing';

      setGroups((prev) =>
        prev.map((g) => (g.id === nextIdle.id ? { ...g, state: nextState } : g))
      );
      soundEngine.playBill();
      if (!selectedGroupId) {
        setSelectedGroupId(nextIdle.id);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [groups, route.arrivalIntervalMs, screen, selectedGroupId]);

  // 250ms simulation tick: gentle patience drain, waiting_change countdown, peer call cooldown
  useEffect(() => {
    if (screen !== 'playing') return undefined;

    const interval = window.setInterval(() => {
      const currentGroups = groupsRef.current;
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
          shoutMessage = pickRandom(WAITING_SHOUT_TEMPLATES)(changeStr, billStr);
          return { ...g, waitRemainingMs: nextRemaining, shoutedWaiting: true };
        }

        if (nextRemaining <= 0) {
          const changeStr = formatEGP(g.expectedChangeHalves, { withUnit: true });
          const billStr = formatEGP(g.billHalves);
          shoutMessage = pickRandom(WAITING_SHOUT_TEMPLATES)(changeStr, billStr);
          timeoutPenalty += 8;
          return { ...g, waitRemainingMs: 25000, shoutedWaiting: true };
        }

        return { ...g, waitRemainingMs: nextRemaining };
      });

      if (nextGroups.some((g, i) => g !== currentGroups[i])) {
        setGroups(nextGroups);
      }

      if (shoutMessage) {
        showToast(shoutMessage, timeoutPenalty > 0 ? 'danger' : 'warning', 3200);
        if (timeoutPenalty > 0) soundEngine.playError();
      }

      setPeerCallCooldownSec((c) => Math.max(0, c - 0.25));

      if (hasActiveWaiters || timeoutPenalty > 0) {
        setPatience((prev) => {
          const drain = hasActiveWaiters ? route.patienceDrainPerSec * 0.25 : 0;
          const nextP = Math.max(0, prev - drain - timeoutPenalty);
          if (nextP <= 0 && prev > 0) {
            window.setTimeout(() => openHandoffScreen(0), 60);
          }
          return nextP;
        });
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [openHandoffScreen, route.patienceDrainPerSec, screen, showToast]);

  // Speed bump + Dropped Cash Combo scheduler (OGRA-018 + 027 + 035)
  useEffect(() => {
    if (screen !== 'playing') return undefined;
    if (speedBumpsTriggered >= route.speedBumpCount) return undefined;

    const delayMs = 17000 + Math.floor(Math.random() * 8000);
    const timer = window.setTimeout(() => {
      setSpeedBumpActive(true);
      setSpeedBumpsTriggered((c) => c + 1);
      soundEngine.playSpeedBump();
      soundEngine.playHorn();

      // Trigger dropped 5 EGP coin/bill under folding seat if route enables it & no pouch
      if (
        route.droppedCoinEnabled &&
        !droppedCash &&
        walletRef.current[10] > 0
      ) {
        if (hasMoneyPouch) {
          showToast(
            'مطب عنيف! بس حافظة الفلوس مسكت الفكة كلها 💼✨',
            'success',
            2800
          );
        } else {
          setWallet((w) => removeBillsFromWallet(w, [10]));
          setStagedChange([]);
          setDroppedCash({
            amountHalves: 10,
            denoms: [10],
            seatHint: 'تحت الكرسي القلاب',
          });
          showToast(
            '💥 مطب عنيف! وقعت ٥ جنيه تحت الكرسي القلاب — دوس 🔦 فلاش الموبايل وهاتها!',
            'warning',
            3600
          );
        }
      } else {
        showToast(pickRandom(SPEED_BUMP_QUOTES), 'warning', 2600);
      }

      speedBumpClearRef.current = window.setTimeout(() => {
        setSpeedBumpActive(false);
      }, 1250);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    droppedCash,
    hasMoneyPouch,
    route.droppedCoinEnabled,
    route.speedBumpCount,
    screen,
    showToast,
    speedBumpsTriggered,
  ]);

  // Cassette Mahraganat Blast Combo scheduler (OGRA-022)
  useEffect(() => {
    if (screen !== 'playing' || !route.cassetteComboEnabled || cassetteBlastDone) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setCassetteBlastDone(true);
      setCassetteBlasting(true);
      const started = soundEngine.startCassette();
      setCassettePlaying(started);
      showToast(pickRandom(CASSETTE_BLAST_QUOTES), 'warning', 3800);
    }, 23000);

    return () => window.clearTimeout(timer);
  }, [cassetteBlastDone, route.cassetteComboEnabled, screen, showToast]);

  // "خدو بس!" Extra Passenger #15 scheduler (OGRA-031)
  useEffect(() => {
    if (
      screen !== 'playing' ||
      !route.extraPassengerEnabled ||
      extraSeatAdded ||
      settledCount < 4
    ) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setExtraSeatAdded(true);
      const extra = createExtraPassengerGroup(route);
      setGroups((prev) => [...prev, extra]);
      soundEngine.playHorn();
      showToast(pickRandom(EXTRA_SEAT_QUOTES), 'warning', 3800);
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [extraSeatAdded, route, screen, settledCount, showToast]);

  const pickNextGroupAfter = useCallback(
    (updatedGroups: SeatGroup[], handledGroupId: string) => {
      const next = updatedGroups.find(
        (g) =>
          g.id !== handledGroupId &&
          (g.state === 'passing' ||
            g.state === 'elderly_free' ||
            g.state === 'food_gag' ||
            g.state === 'waiting_change')
      );
      return next?.id ?? null;
    },
    []
  );

  const handleSelectSeatGroup = useCallback(
    (groupId: string) => {
      const target = groups.find((g) => g.id === groupId);
      if (!target) return;

      if (target.state === 'sleeping') {
        soundEngine.playWakeTap();
        const nextTaps = target.wakeTaps + 1;
        if (nextTaps < 2) {
          setGroups((prev) =>
            prev.map((g) =>
              g.id === groupId ? { ...g, wakeTaps: nextTaps } : g
            )
          );
          showToast(pickRandom(SLEEPER_WAKE_FIRST_TAP), 'info', 2200);
        } else {
          setGroups((prev) =>
            prev.map((g) =>
              g.id === groupId
                ? { ...g, wakeTaps: nextTaps, state: 'passing' }
                : g
            )
          );
          setSelectedGroupId(groupId);
          setStagedChange([]);
          showToast(pickRandom(SLEEPER_WAKE_SECOND_TAP), 'success', 2600);
        }
        return;
      }

      if (target.state === 'idle') {
        showToast(
          'الراكب ده لسه مطلعش الأجرة.. ركز مع اللي باعتين فلوس!',
          'info',
          2000
        );
        return;
      }

      if (target.state === 'settled') {
        showToast('الكرسي ده خالص ✅', 'success', 1500);
        return;
      }

      setSelectedGroupId(groupId);
      setStagedChange([]);
      soundEngine.playBill();
    },
    [groups, showToast]
  );

  // Pay Sami's own seat #3 (OGRA-001!)
  const handlePaySelfFare = useCallback(() => {
    if (!activeGroup || !activeGroup.isSelfSeat) return;
    const selfBills = decomposeHalvesToBills(route.fareHalves);
    setWallet((w) => addBillsToWallet(w, selfBills));
    const updated = groups.map((g) =>
      g.id === activeGroup.id
        ? { ...g, state: 'settled' as const, billCollected: true }
        : g
    );
    setGroups(updated);
    setTotalTransactions((t) => t + 1);
    setStagedChange([]);
    setSelectedGroupId(pickNextGroupAfter(updated, activeGroup.id));
    soundEngine.playCoin();
    showToast(
      `تمام! دفعت أجرة نفسك (${formatEGP(route.fareHalves)} ج) عشان السواق ميقفشكش 😅`,
      'success',
      2800
    );
  }, [activeGroup, groups, pickNextGroupAfter, route.fareHalves, showToast]);

  // Recover dropped cash with passenger phone flashlight (OGRA-018 + 027 + 035)
  const handleRecoverDroppedCash = useCallback(() => {
    if (!droppedCash) return;
    setWallet((w) => addBillsToWallet(w, droppedCash.denoms));
    setDroppedCash(null);
    setGoodwill((g) => Math.min(100, g + 10));
    soundEngine.playSuccess();
    showToast(
      '🔦 راكب شغّل فلاش موبايله وجابهالك من تحت الكرسي! (+10 جدعنة 💛)',
      'goodwill',
      3200
    );
  }, [droppedCash, showToast]);

  // Resolve "اتفضل!" food vs. fare gag (OGRA-026 / 039)
  const handleResolveFoodGag = useCallback(() => {
    if (!activeGroup || activeGroup.state !== 'food_gag') return;
    const realQuote = buildPassengerPaymentQuote(
      activeGroup.peopleCount,
      activeGroup.bills,
      activeGroup.expectedChangeHalves
    );
    setGroups((prev) =>
      prev.map((g) =>
        g.id === activeGroup.id
          ? {
              ...g,
              state: 'passing',
              foodGagResolved: true,
              quote: `ههه لا يا ابني الفطير ليك والأجرة أهي! ${realQuote}`,
            }
          : g
      )
    );
    setPatience((p) => Math.min(100, p + 5));
    setGoodwill((gw) => Math.min(100, gw + 5));
    soundEngine.playSuccess();
    showToast('ضحكوا كلهم في العربية! (+5% خُلُق • +5 جدعنة 🥟)', 'goodwill', 2800);
  }, [activeGroup, showToast]);

  const handleRejectTornBill = useCallback(() => {
    if (!activeGroup || !activeGroup.isTorn || activeGroup.tornResolved) return;

    const newBills = getCleanReplacementBill(
      activeGroup.groupFareHalves,
      activeGroup.bills
    );
    const newBillHalves = newBills.reduce((a, b) => a + b, 0);
    const newExpectedChange = calculateExpectedChange(
      newBillHalves,
      route.fareHalves,
      activeGroup.peopleCount
    );
    const newQuote = buildPassengerPaymentQuote(
      activeGroup.peopleCount,
      newBills,
      newExpectedChange
    );

    setGroups((prev) =>
      prev.map((g) =>
        g.id === activeGroup.id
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
      )
    );
    setStagedChange([]);
    setPatience((p) => Math.min(100, p + 5));
    soundEngine.playSuccess();
    showToast(`${pickRandom(TORN_BILL_REJECT_QUOTES)} (+5% خُلُق)`, 'success', 3000);
  }, [activeGroup, route.fareHalves, showToast]);

  const handleHoldForChange = useCallback(() => {
    if (!activeGroup || activeGroup.state !== 'passing') return;

    const nextWallet = activeGroup.billCollected
      ? wallet
      : addBillsToWallet(wallet, activeGroup.bills);

    if (activeGroup.isTorn && !activeGroup.tornResolved) {
      setTornBillsAcceptedCount((c) => c + 1);
    }

    const updatedGroups = groups.map((g) =>
      g.id === activeGroup.id
        ? {
            ...g,
            state: 'waiting_change' as const,
            billCollected: true,
            waitRemainingMs: 36000,
            waitTotalMs: 36000,
            shoutedWaiting: false,
          }
        : g
    );

    setWallet(nextWallet);
    setGroups(updatedGroups);
    setStagedChange([]);
    setSelectedGroupId(pickNextGroupAfter(updatedGroups, activeGroup.id));
    soundEngine.playBill();
    showToast(
      `حطّينا الفلوس في الدرج! متنساش ترجّعلهم ${formatEGP(activeGroup.expectedChangeHalves, { withUnit: true })}`,
      'info',
      2800
    );
  }, [activeGroup, groups, pickNextGroupAfter, showToast, wallet]);

  const handleSettleTransaction = useCallback(() => {
    if (!activeGroup) return;
    if (activeGroup.state !== 'passing' && activeGroup.state !== 'waiting_change') {
      return;
    }

    const expected = activeGroup.expectedChangeHalves;

    if (selectedChangeHalves < expected) {
      setMistakesCount((m) => m + 1);
      setPatience((p) => {
        const nextP = Math.max(0, p - 5);
        if (nextP <= 0) window.setTimeout(() => openHandoffScreen(0), 60);
        return nextP;
      });
      soundEngine.playError();
      showToast('الباقي ناقص! راجع الحساب يا هندسة.', 'danger', 2400);
      return;
    }

    let nextWallet = activeGroup.billCollected
      ? wallet
      : addBillsToWallet(wallet, activeGroup.bills);

    if (stagedChange.length > 0) {
      nextWallet = removeBillsFromWallet(nextWallet, stagedChange);
    }

    if (activeGroup.isTorn && !activeGroup.tornResolved && !activeGroup.billCollected) {
      setTornBillsAcceptedCount((c) => c + 1);
    }

    const overpaid = selectedChangeHalves > expected;
    if (overpaid) {
      setMistakesCount((m) => m + 1);
      soundEngine.playError();
      showToast('خلي بالك! ادّيت باقي زيادة عن المطلوب!', 'warning', 2800);
    } else {
      setPatience((p) => Math.min(100, p + 2));
      setGoodwill((gw) => Math.min(100, gw + 2));
      soundEngine.playSuccess();
      showToast('تمام يا هندسة! أجرة مظبوطة ✅', 'success', 1700);
    }

    const updatedGroups = groups.map((g) =>
      g.id === activeGroup.id
        ? { ...g, state: 'settled' as const, billCollected: true }
        : g
    );

    setWallet(nextWallet);
    setGroups(updatedGroups);
    setTotalTransactions((t) => t + 1);
    setStagedChange([]);
    setSelectedGroupId(pickNextGroupAfter(updatedGroups, activeGroup.id));
  }, [
    activeGroup,
    groups,
    openHandoffScreen,
    pickNextGroupAfter,
    selectedChangeHalves,
    showToast,
    stagedChange,
    wallet,
  ]);

  const handleReturnElderlyMoney = useCallback(() => {
    if (!activeGroup || activeGroup.state !== 'elderly_free') return;

    const updatedGroups = groups.map((g) =>
      g.id === activeGroup.id
        ? { ...g, state: 'settled' as const, billCollected: false }
        : g
    );

    setGroups(updatedGroups);
    setTotalTransactions((t) => t + 1);
    setStagedChange([]);
    setPatience((p) => Math.min(100, p + 12));
    setGoodwill((gw) => Math.min(100, gw + 15));
    setSelectedGroupId(pickNextGroupAfter(updatedGroups, activeGroup.id));
    soundEngine.playSuccess();
    showToast(
      'الله يكرمك يا ابني! الحاج بيدعيلك (+12% خُلُق • +15 جدعنة 💛)',
      'goodwill',
      3200
    );
  }, [activeGroup, groups, pickNextGroupAfter, showToast]);

  const handleAddChangeDenom = useCallback(
    (denom: DenomHalves) => {
      soundEngine.unlock();
      const usedCount = stagedChange.filter((d) => d === denom).length;
      if ((wallet[denom] ?? 0) - usedCount <= 0) return;

      if (denom <= 2) soundEngine.playCoin();
      else soundEngine.playBill();

      setStagedChange((prev) => [...prev, denom]);
    },
    [stagedChange, wallet]
  );

  // OGRA-032: Free Peer Change Call ("حد معاه فكة؟") powered by Goodwill!
  const handlePeerChangeCall = useCallback(() => {
    if (peerCallCooldownSec > 0) return;
    const result = breakBillInWallet(wallet, route.hasHalfPound);
    if (!result) {
      soundEngine.playError();
      showToast('مفيش ورق كبير يتفك في الدرج دلوقتي!', 'warning', 2200);
      return;
    }

    const successChance =
      goodwill >= 40 ? 1.0 : Math.min(0.95, 0.55 + goodwill * 0.01);

    if (Math.random() <= successChance) {
      setWallet(result.wallet);
      setStagedChange([]);
      setPeerCallCooldownSec(18);
      soundEngine.playCoin();
      showToast(pickRandom(PEER_BREAK_SUCCESS_QUOTES), 'goodwill', 3200);
    } else {
      setPeerCallCooldownSec(10);
      soundEngine.playError();
      showToast(pickRandom(PEER_BREAK_AWKWARD_QUOTES), 'warning', 3000);
    }
  }, [goodwill, peerCallCooldownSec, route.hasHalfPound, showToast, wallet]);

  // Driver / Neighboring Microbus Break (-8% patience)
  const handleDriverBreakBill = useCallback(() => {
    const result = breakBillInWallet(wallet, route.hasHalfPound);
    if (!result) {
      soundEngine.playError();
      showToast('مفيش ورق يتفك في الدرج دلوقتي!', 'warning', 2200);
      return;
    }

    setWallet(result.wallet);
    setStagedChange([]);
    setPatience((p) => {
      const nextP = Math.max(0, p - 8);
      if (nextP <= 0) window.setTimeout(() => openHandoffScreen(0), 60);
      return nextP;
    });
    soundEngine.playCoin();
    soundEngine.playHorn();
    showToast(`${pickRandom(BREAK_BILL_DRIVER_QUOTES)} (-8% خُلُق)`, 'info', 2800);
  }, [openHandoffScreen, route.hasHalfPound, showToast, wallet]);

  const handleResolveDispute = useCallback(() => {
    const disputed = groups.find(
      (g) =>
        g.hasFareDispute &&
        !g.disputeResolved &&
        (g.state === 'passing' || g.state === 'waiting_change')
    );

    if (!disputed) {
      showToast(
        `التعريفة الرسمية: ${formatEGP(route.fareHalves)} جنيه — الخط الساخن 114`,
        'info',
        2200
      );
      return;
    }

    const updatedQuote = buildPassengerPaymentQuote(
      disputed.peopleCount,
      disputed.bills,
      disputed.expectedChangeHalves
    );

    setGroups((prev) =>
      prev.map((g) =>
        g.id === disputed.id
          ? { ...g, disputeResolved: true, quote: updatedQuote }
          : g
      )
    );
    setSelectedGroupId(disputed.id);
    setPatience((p) => Math.min(100, p + 8));
    soundEngine.playSuccess();
    showToast(buildFareDisputeResolvedQuote(route.fareHalves), 'success', 3200);
  }, [groups, route.fareHalves, showToast]);

  const handleToggleCassette = useCallback(() => {
    if (cassetteBlasting) {
      setCassetteBlasting(false);
      soundEngine.stopCassette();
      setCassettePlaying(false);
      setPatience((p) => Math.max(5, p - 4));
      showToast(`${pickRandom(CASSETTE_OFF_QUOTES)} (-4% خُلُق)`, 'success', 2600);
      return;
    }

    if (profile.muted) {
      setProfile((prev) => ({ ...prev, muted: false }));
      soundEngine.setMuted(false);
    }
    const nextPlaying = soundEngine.toggleCassette();
    setCassettePlaying(nextPlaying);
    showToast(
      pickRandom(nextPlaying ? CASSETTE_ON_QUOTES : CASSETTE_OFF_QUOTES),
      'info',
      2200
    );
  }, [cassetteBlasting, profile.muted, showToast]);

  const handleToggleMute = useCallback(() => {
    setProfile((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (nextMuted) setCassettePlaying(false);
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleAutoPickNext = useCallback(() => {
    const next =
      groups.find(
        (g) =>
          g.state === 'passing' ||
          g.state === 'elderly_free' ||
          g.state === 'food_gag'
      ) ??
      groups.find((g) => g.state === 'waiting_change') ??
      groups.find((g) => g.state === 'sleeping') ??
      groups.find((g) => g.state === 'self_unpaid');

    if (!next) return;
    if (next.state === 'sleeping') {
      handleSelectSeatGroup(next.id);
    } else {
      setSelectedGroupId(next.id);
      setStagedChange([]);
      soundEngine.playBill();
    }
  }, [groups, handleSelectSeatGroup]);

  const handleBuyTool = useCallback((tool: ToolUpgrade) => {
    setProfile((prev) => {
      if (prev.pocketEgp < tool.priceEgp) return prev;
      if (tool.repeatable) {
        if (prev.hasNextRideChangePack) return prev;
        soundEngine.playCoin();
        return {
          ...prev,
          pocketEgp: prev.pocketEgp - tool.priceEgp,
          hasNextRideChangePack: true,
        };
      }
      if (prev.ownedTools.includes(tool.id)) return prev;
      soundEngine.playSuccess();
      return {
        ...prev,
        pocketEgp: prev.pocketEgp - tool.priceEgp,
        ownedTools: [...prev.ownedTools, tool.id],
      };
    });
  }, []);

  const openKioskFrom = (from: ScreenState) => {
    setKioskReturnScreen(from);
    setScreen('kiosk');
  };

  if (screen === 'start') {
    return (
      <StartScreen
        profile={profile}
        onSelectRoute={(id) => startTrip(getRouteById(id), false, 0)}
        onStartShift={() => startTrip(ROUTES[0], true, 0)}
        onOpenKiosk={() => openKioskFrom('start')}
        onResetProfile={() => {
          const fresh = resetProfile();
          setProfile(fresh);
          setGoodwill(fresh.goodwill);
        }}
      />
    );
  }

  if (screen === 'kiosk') {
    return (
      <KioskShop
        profile={profile}
        onBuyTool={handleBuyTool}
        onBack={() => setScreen(kioskReturnScreen)}
      />
    );
  }

  if (screen === 'handoff') {
    return (
      <DriverHandoff
        route={route}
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
          const next =
            groups.find((g) => g.state === 'self_unpaid') ??
            groups.find((g) => g.state === 'waiting_change') ??
            groups.find((g) => g.state === 'sleeping') ??
            groups.find((g) => g.state === 'passing' || g.state === 'idle');
          if (
            next &&
            (next.state === 'passing' ||
              next.state === 'waiting_change' ||
              next.state === 'self_unpaid')
          ) {
            setSelectedGroupId(next.id);
          }
          setScreen('playing');
        }}
        onReplayRoute={() => startTrip(route, shiftMode, shiftIndex)}
        onNextShiftRoute={() => {
          const nextIdx = shiftIndex + 1;
          if (nextIdx < ROUTES.length) {
            startTrip(ROUTES[nextIdx], true, nextIdx);
          }
        }}
        onOpenKiosk={() => openKioskFrom('handoff')}
        onBackToRoutes={() => {
          soundEngine.stopCassette();
          setCassettePlaying(false);
          setScreen('start');
        }}
      />
    );
  }

  const shiftLabel = shiftMode
    ? `أسبوع الامتحانات ${shiftIndex + 1} من ${ROUTES.length}`
    : null;

  return (
    <div className={`play-shell ${speedBumpActive ? 'anim-speed-bump' : ''}`}>
      <ToastBanner toast={toast} />
      <div className="hazard-stripe" />

      <div className="play-container">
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
          onResolveDispute={handleResolveDispute}
          onToggleCassette={handleToggleCassette}
          onToggleMute={handleToggleMute}
          onOpenHandoff={() => openHandoffScreen()}
          onBackToStart={() => {
            soundEngine.stopCassette();
            setCassettePlaying(false);
            setScreen('start');
          }}
        />

        {/* Single-Screen Cockpit: Microbus Map (Right in RTL) + Tray & Wallet (Left in RTL) */}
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
                soundEngine.playCoin();
                setStagedChange(notebookSuggestedBills);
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
              onAddChangeDenom={handleAddChangeDenom}
              onRemoveStagedIndex={(idx) =>
                setStagedChange((prev) => prev.filter((_, i) => i !== idx))
              }
              onClearStaged={() => setStagedChange([])}
              onPeerChangeCall={handlePeerChangeCall}
              onDriverBreakBill={handleDriverBreakBill}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
