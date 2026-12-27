import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ARCHETYPES } from '../data/archetypes';
import { createEmptyPool } from '../data/currency';
import { ROAD_EVENTS } from '../data/events';
import { MEME_CUES } from '../data/memes';
import {
  addBillsToPool,
  breakBillInPool,
  decomposeAmountToBills,
  getPoolTotal,
  subtractPool,
} from '../engine/currencyEngine';
import { formatDialogue, generateTrip } from '../engine/routeGenerator';
import { soundEngine } from '../engine/soundEngine';
import { EventBanner } from './EventBanner';
import { FareDesk } from './FareDesk';
import { MicrobusCabin } from './MicrobusCabin';
import type {
  ActiveRoadEvent,
  BillPool,
  Denomination,
  MemeId,
  MemeToast,
  Passenger,
  PlayerProfile,
  RouteConfig,
  TripSummary,
} from '../types/game';

interface GameBoardProps {
  route: RouteConfig;
  profile: PlayerProfile;
  onFinishTrip: (summary: TripSummary) => void;
  onExitToMenu: () => void;
  onToggleSound: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  route,
  profile,
  onFinishTrip,
  onExitToMenu,
  onToggleSound,
}) => {
  const hasCasio = profile.ownedUpgrades.includes('casio_calculator');
  const hasAbdoHelper = profile.ownedUpgrades.includes('abdo_helper');
  const hasDriverTea = profile.ownedUpgrades.includes('driver_tea');
  const hasTurkishCoffee = profile.ownedUpgrades.includes('turkish_coffee');
  const hasPeerCharm = profile.ownedUpgrades.includes('peer_break_charm');

  const maxFocus = hasTurkishCoffee ? 125 : 100;
  const maxDriverPatience = hasDriverTea ? 125 : 100;

  // Generate balanced trip once on mount
  const initialTrip = useMemo(
    () => generateTrip(route, hasAbdoHelper, profile.hasNextRideChangePack),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [route]
  );

  const [passengers, setPassengers] = useState<Passenger[]>(initialTrip.passengers);
  const [farePool, setFarePool] = useState<BillPool>(initialTrip.initialFloatPool);
  const [selectedChange, setSelectedChange] = useState<BillPool>(createEmptyPool);
  const [selectedPassengerId, setSelectedPassengerId] = useState<string | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [routeDurationSec, setRouteDurationSec] = useState(route.durationSec);
  const [focus, setFocus] = useState(maxFocus);
  const [driverPatience, setDriverPatience] = useState(maxDriverPatience);
  const [pocketSpentInTrip, setPocketSpentInTrip] = useState(0);
  const [earlyExitTips, setEarlyExitTips] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const [peerBreaksLeft, setPeerBreaksLeft] = useState(hasPeerCharm ? 5 : 2);
  const [driverBreakCooldown, setDriverBreakCooldown] = useState(0);

  const [activeEvent, setActiveEvent] = useState<ActiveRoadEvent | null>(null);
  const [cassetteLoudSec, setCassetteLoudSec] = useState(0);
  const [isBumping, setIsBumping] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [toasts, setToasts] = useState<MemeToast[]>([]);
  const [showDay1Hint, setShowDay1Hint] = useState(route.dayNumber === 1);

  const nextEventAtRef = useRef(18);
  const finishedRef = useRef(false);
  const passengersRef = useRef(passengers);
  passengersRef.current = passengers;
  const farePoolRef = useRef(farePool);
  farePoolRef.current = farePool;

  const pushMeme = useCallback((id: MemeId, customText?: string) => {
    const baseCue = MEME_CUES[id];
    const cue = customText ? { ...baseCue, text: customText } : baseCue;
    soundEngine.playMeme(id);
    const uid = `${id}_${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { uid, cue }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.uid !== uid));
    }, 3400);
  }, []);

  // Cleanup cassette loop on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopCassetteLoop();
    };
  }, []);

  // Stop cassette loop when cassetteLoudSec reaches 0
  useEffect(() => {
    if (cassetteLoudSec <= 0) {
      soundEngine.stopCassetteLoop();
    }
  }, [cassetteLoudSec]);

  const finishGame = useCallback(
    (won: boolean, failReason?: string) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      soundEngine.stopCassetteLoop();

      const currentPassengers = passengersRef.current;
      const settledCount = currentPassengers.filter(
        (p) => p.status === 'settled' || p.status === 'covered'
      ).length;
      const totalPassengers = currentPassengers.length;

      // Compute any remaining shortage if route ended before everyone settled
      let endShortage = 0;
      for (const p of currentPassengers) {
        if (p.status === 'sleeping' || p.status === 'idle' || p.status === 'ready_to_pay') {
          endShortage += p.fareDue;
        } else if (p.status === 'underpaid') {
          endShortage += p.shortfallAmount;
        } else if (p.status === 'needs_change') {
          endShortage += Math.min(20, p.changeOwed);
        }
      }

      const totalPocketLoss = pocketSpentInTrip + endShortage;
      const timeRemainingSec = Math.max(0, Math.round(routeDurationSec - elapsedSec));
      const speedBonus = won ? Math.min(25, Math.floor(timeRemainingSec / 4)) : 0;
      const accuracyBonus = won && mistakes === 0 ? 15 : won && mistakes <= 2 ? 6 : 0;
      const routeReward = won ? route.completionReward + earlyExitTips : 0;
      const netPocketDelta = routeReward + speedBonus + accuracyBonus - totalPocketLoss;

      let grade: TripSummary['grade'] = 'F';
      if (won) {
        if (mistakes === 0 && totalPocketLoss === 0 && timeRemainingSec >= 20) {
          grade = 'S';
        } else if (mistakes <= 2 && totalPocketLoss <= 5) {
          grade = 'A';
        } else if (totalPocketLoss <= 15) {
          grade = 'B';
        } else {
          grade = 'C';
        }
      }

      if (won) {
        soundEngine.playMeme('trip_win');
      } else {
        soundEngine.playMeme('trip_fail');
      }

      onFinishTrip({
        won,
        failReason,
        routeTitle: route.title,
        grade,
        settledCount,
        totalPassengers,
        driverFareRequired: initialTrip.requiredDriverFare,
        driverFarePaid: won
          ? initialTrip.requiredDriverFare
          : Math.max(0, initialTrip.requiredDriverFare - endShortage),
        shortagePaidFromPocket: totalPocketLoss,
        speedBonus,
        accuracyBonus,
        routeReward,
        netPocketDelta,
        mistakes,
        timeRemainingSec,
      });
    },
    [
      earlyExitTips,
      elapsedSec,
      initialTrip.requiredDriverFare,
      mistakes,
      onFinishTrip,
      pocketSpentInTrip,
      route.completionReward,
      route.title,
      routeDurationSec,
    ]
  );

  // Trigger a contextual road event
  const triggerRoadEvent = useCallback(() => {
    if (route.eventsEnabled.length === 0) return;

    const currentPassengers = passengersRef.current;
    const waitingForChange = currentPassengers.filter(
      (p) => p.status === 'needs_change' && !p.isEarlyExit
    );

    const eligible = route.eventsEnabled.filter((ev) => {
      if (ev === 'EARLY_STOP' && waitingForChange.length === 0) return false;
      return true;
    });

    if (eligible.length === 0) return;
    const pickedId = eligible[Math.floor(Math.random() * eligible.length)];
    const def = ROAD_EVENTS[pickedId];

    let targetPassengerId: string | undefined;

    if (pickedId === 'CASSETTE_BLAST') {
      setCassetteLoudSec(def.durationSec);
      soundEngine.startCassetteLoop();
    } else if (pickedId === 'SPEED_BUMP') {
      setIsBumping(true);
      setSelectedChange(createEmptyPool());
      window.setTimeout(() => setIsBumping(false), 750);
      // Wake up all sleepers from the bump!
      setPassengers((prev) =>
        prev.map((p) =>
          p.status === 'sleeping'
            ? {
                ...p,
                status: 'ready_to_pay',
                speechText: formatDialogue(
                  ARCHETYPES[p.archetypeId].payLines[0],
                  p.partySize,
                  p.amountPaid
                ),
                speechMood: 'urgent',
              }
            : p
        )
      );
    } else if (pickedId === 'EARLY_STOP' && waitingForChange.length > 0) {
      const target =
        waitingForChange[Math.floor(Math.random() * waitingForChange.length)];
      targetPassengerId = target.id;
      setPassengers((prev) =>
        prev.map((p) =>
          p.id === target.id
            ? {
                ...p,
                isEarlyExit: true,
                speechText: formatDialogue(
                  ARCHETYPES[p.archetypeId].earlyExitLines[0] ||
                    'على جنب يا أسطى!! هات الباقي بسرعة!!',
                  p.partySize,
                  p.amountPaid
                ),
                speechMood: 'urgent',
              }
            : p
        )
      );
      setSelectedPassengerId(target.id);
    }

    pushMeme(def.memeId);
    setActiveEvent({
      definition: def,
      remainingSec: def.durationSec,
      targetPassengerId,
    });
  }, [pushMeme, route.eventsEnabled]);

  // Main 250ms simulation tick
  useEffect(() => {
    if (isPaused || finishedRef.current) return;

    const timer = window.setInterval(() => {
      const dt = 0.25;

      setElapsedSec((prevElapsed) => {
        const nextElapsed = prevElapsed + dt;

        // Spawn passengers whose activation wave has arrived
        setPassengers((prev) => {
          let changed = false;
          let bigBillJustAppeared = false;
          let patiencePenaltyFocus = 0;
          let patiencePenaltyDriver = 0;

          const updated = prev.map((p) => {
            // 1. Activate idle passengers (skip those covered by someone else)
            if (
              p.status === 'idle' &&
              !p.coveredByPassengerId &&
              nextElapsed >= p.activateAtSec
            ) {
              changed = true;
              const arch = ARCHETYPES[p.archetypeId];
              if (p.archetypeId === 'sleeper') {
                return {
                  ...p,
                  status: 'sleeping' as const,
                  speechText: arch.sleepLines[0] ?? 'خـرررر... 💤',
                  speechMood: 'sleep' as const,
                };
              }
              if (p.amountPaid >= 100) {
                bigBillJustAppeared = true;
              }
              return {
                ...p,
                status: 'ready_to_pay' as const,
                speechMood: p.amountPaid >= 100 ? ('urgent' as const) : ('normal' as const),
              };
            }

            // 2. Drain patience on active waiting passengers
            if (
              p.status === 'ready_to_pay' ||
              p.status === 'needs_change' ||
              p.status === 'underpaid'
            ) {
              changed = true;
              const rate = p.isEarlyExit ? 1.8 : 1.0;
              const nextPatience = p.patience - dt * rate;
              if (nextPatience <= 0) {
                patiencePenaltyFocus += hasTurkishCoffee ? 5 : 8;
                patiencePenaltyDriver += hasDriverTea ? 5 : 8;
                return {
                  ...p,
                  patience: p.maxPatience * 0.45,
                  speechMood: 'angry' as const,
                  speechText:
                    p.status === 'needs_change'
                      ? `يا هندسة فين باقي الـ ${p.amountPaid} ج بقى؟!! 😠`
                      : 'ما تاخد الأجرة يا أستاذ إيدى وجعتني! 😠',
                };
              }
              return { ...p, patience: nextPatience };
            }

            return p;
          });

          if (bigBillJustAppeared) {
            pushMeme('big_bill_shock');
          }
          if (patiencePenaltyFocus > 0) {
            soundEngine.playSfx('angry');
            setFocus((f) => Math.max(0, f - patiencePenaltyFocus));
            setDriverPatience((d) => Math.max(0, d - patiencePenaltyDriver));
          }

          return changed ? updated : prev;
        });

        // Road event scheduler
        if (nextElapsed >= nextEventAtRef.current) {
          nextEventAtRef.current = nextElapsed + route.eventIntervalSec;
          setActiveEvent((curr) => {
            if (!curr) {
              window.setTimeout(() => triggerRoadEvent(), 0);
            }
            return curr;
          });
        }

        // End of line reached!
        if (nextElapsed >= routeDurationSec) {
          const all = passengersRef.current;
          const settled = all.filter(
            (p) => p.status === 'settled' || p.status === 'covered'
          ).length;
          const ratio = settled / Math.max(1, all.length);
          window.setTimeout(() => {
            if (ratio >= 0.7) {
              finishGame(true);
            } else {
              finishGame(
                false,
                'وصلنا آخر الخط والميكروباص نزل ولسه في ركاب كتير مدفعوش أو مخدوش باقيهم!'
              );
            }
          }, 0);
        }

        return nextElapsed;
      });

      setDriverBreakCooldown((c) => Math.max(0, c - dt));
      setCassetteLoudSec((c) => Math.max(0, c - dt));

      // Tick active event countdown
      setActiveEvent((curr) => {
        if (!curr) return null;
        const nextRem = curr.remainingSec - dt;
        if (nextRem <= 0) {
          if (curr.definition.id === 'CASSETTE_BLAST') {
            setFocus((f) => Math.max(0, f - (hasTurkishCoffee ? 4 : 7)));
          } else if (curr.definition.id === 'WINDOW_FIGHT') {
            setFocus((f) => Math.max(0, f - (hasTurkishCoffee ? 5 : 9)));
          }
          return null;
        }
        return { ...curr, remainingSec: nextRem };
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [
    finishGame,
    hasDriverTea,
    hasTurkishCoffee,
    isPaused,
    pushMeme,
    route.eventIntervalSec,
    routeDurationSec,
    triggerRoadEvent,
  ]);

  // Watch fail meters
  useEffect(() => {
    if (finishedRef.current) return;
    if (focus <= 0) {
      finishGame(false, 'أغمى عليك من صداع امتحان الاستاتيكا ودوشة الميكروباص! 😵');
    } else if (driverPatience <= 0) {
      finishGame(false, 'الأسطى خلقه ضاق ووقف العربية ونزّلك على الدائري! 😤🚐');
    }
  }, [driverPatience, finishGame, focus]);

  // Seat interaction handler
  const handleSeatClick = useCallback(
    (passenger: Passenger) => {
      if (isPaused) return;

      // 1. Wake sleeping passenger
      if (passenger.status === 'sleeping') {
        pushMeme('sleeper_wakeup');
        const arch = ARCHETYPES[passenger.archetypeId];
        setPassengers((prev) =>
          prev.map((p) =>
            p.id === passenger.id
              ? {
                  ...p,
                  status: 'ready_to_pay',
                  speechText: formatDialogue(
                    arch.payLines[0],
                    p.partySize,
                    p.amountPaid
                  ),
                  speechMood: 'normal',
                }
              : p
          )
        );
        return;
      }

      // 2. Collect money from passenger holding out bills
      if (passenger.status === 'ready_to_pay') {
        setFarePool((prev) => addBillsToPool(prev, passenger.offeredBills));

        // Play crisp money sound
        if (passenger.offeredBills.every((b) => b === 1)) {
          soundEngine.playSfx('coin');
        } else {
          soundEngine.playSfx('bill');
        }

        const arch = ARCHETYPES[passenger.archetypeId];
        let nextStatus: Passenger['status'] = 'settled';
        let nextSpeech = arch.settledLines[0] ?? 'تسلم يا هندسة!';
        let nextMood: Passenger['speechMood'] = 'happy';

        if (passenger.shortfallAmount > 0) {
          nextStatus = 'underpaid';
          nextSpeech =
            arch.underpayLines[0] ?? 'كفاية دول يا عم أنا نازل قريب!';
          nextMood = 'urgent';
          pushMeme('monakef_caught');
        } else if (passenger.changeOwed > 0) {
          nextStatus = 'needs_change';
          nextSpeech = formatDialogue(
            arch.waitingLines[0] ?? 'مستني الباقي يا هندسة!',
            passenger.partySize,
            passenger.amountPaid
          );
          nextMood = 'normal';
        } else {
          // Exact fare! Instant dopamine!
          soundEngine.playSfx('coin');
          setFocus((f) => Math.min(maxFocus, f + 3));
          setShowDay1Hint(false);
        }

        setPassengers((prev) =>
          prev.map((p) => {
            if (p.id === passenger.id) {
              return {
                ...p,
                status: nextStatus,
                hasBeenCollected: true,
                speechText: nextSpeech,
                speechMood: nextMood,
              };
            }
            if (
              passenger.coveredSeatIndex !== undefined &&
              p.seatIndex === passenger.coveredSeatIndex
            ) {
              return {
                ...p,
                status: 'covered',
                speechText: `دفعلي ${passenger.name.split(' ')[0]} ✅`,
                speechMood: 'happy',
              };
            }
            return p;
          })
        );

        if (nextStatus === 'needs_change' || nextStatus === 'underpaid') {
          setSelectedPassengerId(passenger.id);
          setSelectedChange(createEmptyPool());
        }
        return;
      }

      // 3. Select passenger waiting for change or underpaid
      if (passenger.status === 'needs_change' || passenger.status === 'underpaid') {
        if (selectedPassengerId !== passenger.id) {
          setSelectedPassengerId(passenger.id);
          setSelectedChange(createEmptyPool());
        }
      }
    },
    [isPaused, maxFocus, pushMeme, selectedPassengerId]
  );

  const selectedPassenger = useMemo(
    () => passengers.find((p) => p.id === selectedPassengerId) ?? null,
    [passengers, selectedPassengerId]
  );

  const pendingChangePassengers = useMemo(
    () =>
      passengers.filter(
        (p) => p.status === 'needs_change' || p.status === 'underpaid'
      ),
    [passengers]
  );

  // Add/Remove bills from outgoing change tray
  const handleAddBill = (denom: Denomination) => {
    if (!selectedPassenger || selectedPassenger.status !== 'needs_change') return;
    if (selectedChange[denom] >= farePool[denom]) return;
    soundEngine.playSfx(denom === 1 ? 'coin' : 'bill');
    setSelectedChange((prev) => ({ ...prev, [denom]: prev[denom] + 1 }));
  };

  const handleRemoveBill = (denom: Denomination) => {
    if (selectedChange[denom] <= 0) return;
    setSelectedChange((prev) => ({ ...prev, [denom]: prev[denom] - 1 }));
  };

  // Break a large bill via free Peer-Change first, or Driver Break
  const handleBreakBill = (denom: Denomination) => {
    const broken = breakBillInPool(farePool, denom);
    if (!broken) return;

    if (peerBreaksLeft > 0) {
      setPeerBreaksLeft((n) => n - 1);
      setFarePool(broken);
      setSelectedChange(createEmptyPool());
      pushMeme('exact_change_hero', `«فكّيت الـ ${denom} ج من راكب جدع جنبك! 🔄»`);
      return;
    }

    if (driverBreakCooldown <= 0) {
      setFarePool(broken);
      setSelectedChange(createEmptyPool());
      setDriverBreakCooldown(3.5);
      const angerCost = hasDriverTea ? 4 : 7;
      setDriverPatience((d) => Math.max(0, d - angerCost));
      pushMeme('driver_no_change');
    }
  };

  // Send selected change to active passenger
  const handleSendChange = () => {
    if (!selectedPassenger || selectedPassenger.status !== 'needs_change') return;
    const offeredTotal = getPoolTotal(selectedChange);

    if (offeredTotal === selectedPassenger.changeOwed) {
      // EXACT CHANGE!
      setFarePool((prev) => subtractPool(prev, selectedChange));
      setSelectedChange(createEmptyPool());
      setShowDay1Hint(false);

      const arch = ARCHETYPES[selectedPassenger.archetypeId];
      const wasEarly = selectedPassenger.isEarlyExit;

      if (wasEarly) {
        setEarlyExitTips((t) => t + 10);
        pushMeme('exact_change_hero', '«لحقت النازل بدري بالباقي المظبوط! +١٠ ج بقشيش شهامة 🪙»');
      } else {
        soundEngine.playSfx('coin');
      }

      setFocus((f) => Math.min(maxFocus, f + 4));
      setDriverPatience((d) => Math.min(maxDriverPatience, d + 3));

      const nextPassengers = passengers.map((p) =>
        p.id === selectedPassenger.id
          ? {
              ...p,
              status: 'settled' as const,
              isEarlyExit: false,
              speechText: arch.settledLines[0] ?? 'تمام يا هندسة!',
              speechMood: 'happy' as const,
            }
          : p
      );
      setPassengers(nextPassengers);

      // Auto-select next waiting passenger for smooth flow
      const nextPending = nextPassengers.find(
        (p) => p.status === 'needs_change' || p.status === 'underpaid'
      );
      setSelectedPassengerId(nextPending?.id ?? null);
    } else {
      // WRONG CHANGE!
      setMistakes((m) => m + 1);
      soundEngine.playSfx('angry');
      setSelectedChange(createEmptyPool());
      setFocus((f) => Math.max(0, f - (hasTurkishCoffee ? 4 : 6)));

      const feedback =
        offeredTotal < selectedPassenger.changeOwed
          ? `لأ يا هندسة دول ${offeredTotal} ج بس، ناقصين!! 😠`
          : `دول ${offeredTotal} ج زيادة يا ابني! راجع الحساب تاني! 😅`;

      setPassengers((prev) =>
        prev.map((p) =>
          p.id === selectedPassenger.id
            ? {
                ...p,
                patience: Math.max(5, p.patience - 6),
                wrongChangeAttempts: p.wrongChangeAttempts + 1,
                speechText: feedback,
                speechMood: 'angry',
              }
            : p
        )
      );
    }
  };

  // Confront underpayer ("المناكف")
  const handleConfrontUnderpay = () => {
    if (!selectedPassenger || selectedPassenger.status !== 'underpaid') return;
    const missingBills = decomposeAmountToBills(selectedPassenger.shortfallAmount);
    setFarePool((prev) => addBillsToPool(prev, missingBills));
    setFocus((f) => Math.max(0, f - (hasTurkishCoffee ? 3 : 5)));
    soundEngine.playSfx('coin');

    const nextPassengers = passengers.map((p) =>
      p.id === selectedPassenger.id
        ? {
            ...p,
            status: 'settled' as const,
            amountPaid: p.fareDue,
            shortfallAmount: 0,
            speechText: 'ماشي يا عم خد الباقي أهو، مش هنتخانق على ٢ جنيه! 😒',
            speechMood: 'normal' as const,
          }
        : p
    );
    setPassengers(nextPassengers);
    const nextPending = nextPassengers.find(
      (p) => p.status === 'needs_change' || p.status === 'underpaid'
    );
    setSelectedPassengerId(nextPending?.id ?? null);
  };

  // Cover underpayer from personal pocket money
  const handleCoverUnderpayFromPocket = () => {
    if (!selectedPassenger || selectedPassenger.status !== 'underpaid') return;
    const diff = selectedPassenger.shortfallAmount;
    const missingBills = decomposeAmountToBills(diff);
    setFarePool((prev) => addBillsToPool(prev, missingBills));
    setPocketSpentInTrip((s) => s + diff);
    soundEngine.playSfx('bill');

    const nextPassengers = passengers.map((p) =>
      p.id === selectedPassenger.id
        ? {
            ...p,
            status: 'settled' as const,
            shortfallAmount: 0,
            speechText: 'ربنا يخليك يا هندسة، أهو ده الذوق! 😏',
            speechMood: 'happy' as const,
          }
        : p
    );
    setPassengers(nextPassengers);
    const nextPending = nextPassengers.find(
      (p) => p.status === 'needs_change' || p.status === 'underpaid'
    );
    setSelectedPassengerId(nextPending?.id ?? null);
  };

  // Handle Road Event Choice
  const handleEventChoice = (choiceId: string) => {
    if (!activeEvent) return;
    const evId = activeEvent.definition.id;

    if (evId === 'CASSETTE_BLAST') {
      if (choiceId === 'ask_lower') {
        setCassetteLoudSec(0);
        soundEngine.stopCassetteLoop();
        setDriverPatience((d) => Math.max(0, d - (hasDriverTea ? 3 : 5)));
      } else {
        setCassetteLoudSec(7);
        setDriverPatience((d) => Math.min(maxDriverPatience, d + 6));
        setFocus((f) => Math.max(0, f - (hasTurkishCoffee ? 5 : 8)));
      }
    } else if (evId === 'WINDOW_FIGHT') {
      if (choiceId === 'half_open') {
        setFocus((f) => Math.min(maxFocus, f + 4));
        setPassengers((prev) =>
          prev.map((p) => ({
            ...p,
            patience: Math.min(p.maxPatience, p.patience + 4),
          }))
        );
      } else {
        setFocus((f) => Math.max(0, f - (hasTurkishCoffee ? 5 : 9)));
      }
    } else if (evId === 'EARLY_STOP') {
      if (activeEvent.targetPassengerId) {
        setPassengers((prev) =>
          prev.map((p) =>
            p.id === activeEvent.targetPassengerId
              ? { ...p, patience: Math.min(p.maxPatience, p.patience + 6) }
              : p
          )
        );
        setSelectedPassengerId(activeEvent.targetPassengerId);
      }
    } else if (evId === 'TRAFFIC_JAM') {
      if (choiceId === 'use_extra_time') {
        setRouteDurationSec((d) => d + 12);
        setDriverPatience((d) => Math.max(0, d - (hasDriverTea ? 4 : 6)));
      } else {
        setRouteDurationSec((d) => d + 5);
        setDriverPatience((d) => Math.min(maxDriverPatience, d + 10));
      }
    }

    setActiveEvent(null);
  };

  const settledCount = passengers.filter(
    (p) => p.status === 'settled' || p.status === 'covered'
  ).length;
  const routePct = Math.min(100, Math.round((elapsedSec / routeDurationSec) * 100));
  const timeRemaining = Math.max(0, Math.ceil(routeDurationSec - elapsedSec));
  const focusPct = Math.round((focus / maxFocus) * 100);
  const driverPct = Math.round((driverPatience / maxDriverPatience) * 100);
  const livePocket = Math.max(0, profile.pocketMoney - pocketSpentInTrip + earlyExitTips);

  return (
    <div className="game-screen">
      {/* Top HUD Bar */}
      <header className="top-hud">
        <div className="hud-brand-group">
          <button
            type="button"
            className="hud-icon-btn"
            onClick={onExitToMenu}
            title="الرجوع للقائمة الرئيسية"
          >
            🏠
          </button>
          <div className="hud-route-title">
            <strong>{route.title}</strong>
            <span>
              الأجرة: <b className="text-amber">{route.farePerSeat} جنيه</b> للنفر •{' '}
              {route.from} ⬅ {route.to}
            </span>
          </div>
        </div>

        {/* Route Progress Strip */}
        <div className="hud-route-progress">
          <div className="route-stops-row">
            {route.stops.map((s) => (
              <span
                key={s.name}
                className={`stop-label ${routePct >= s.progressPct ? 'passed' : ''}`}
              >
                {s.name}
              </span>
            ))}
          </div>
          <div className="route-track">
            <div className="route-fill" style={{ width: `${routePct}%` }} />
            <span className="route-bus-pin" style={{ right: `${routePct}%` }}>
              🚐
            </span>
          </div>
        </div>

        {/* Vital Meters */}
        <div className="hud-meters">
          <div className="meter-chip">
            <span className="meter-label">⏱️ باقي</span>
            <strong className={timeRemaining <= 20 ? 'text-rose' : ''}>
              {timeRemaining}ث
            </strong>
          </div>

          <div className="meter-bar-chip">
            <div className="meter-bar-top">
              <span>🧠 تركيزك</span>
              <b>{focusPct}%</b>
            </div>
            <div className="mini-track">
              <div
                className={`mini-fill ${
                  focusPct < 30 ? 'danger' : focusPct < 60 ? 'warn' : 'focus'
                }`}
                style={{ width: `${focusPct}%` }}
              />
            </div>
          </div>

          <div className="meter-bar-chip">
            <div className="meter-bar-top">
              <span>🚕 خلق الأسطى</span>
              <b>{driverPct}%</b>
            </div>
            <div className="mini-track">
              <div
                className={`mini-fill ${
                  driverPct < 30 ? 'danger' : driverPct < 60 ? 'warn' : 'driver'
                }`}
                style={{ width: `${driverPct}%` }}
              />
            </div>
          </div>

          <div className="meter-chip pocket-chip">
            <span className="meter-label">👛 مصروفك</span>
            <strong>{livePocket} ج</strong>
          </div>

          <div className="hud-controls">
            <button
              type="button"
              className="hud-icon-btn"
              onClick={onToggleSound}
              title={profile.soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
            >
              {profile.soundEnabled ? '🔊' : '🔇'}
            </button>
            <button
              type="button"
              className="hud-icon-btn"
              onClick={() => setIsPaused((p) => !p)}
              title={isPaused ? 'استكمال' : 'إيقاف مؤقت'}
            >
              {isPaused ? '▶️' : '⏸️'}
            </button>
          </div>
        </div>
      </header>

      {/* Day 1 Onboarding Helper Strip */}
      {showDay1Hint && (
        <div className="tutorial-ribbon">
          <span>
            💡 <b>تلميح سريع:</b> اضغط على الراكب اللي رافع فلوس 💵 عشان تستلمها،
            صحّي النايم 💤، ولما راكب يبعتلك ورقة كبيرة اختار الباقي من{' '}
            <b>حصالة الفكة</b> واضغط <b>ابعت الباقي</b>!
          </span>
          <button type="button" onClick={() => setShowDay1Hint(false)}>
            فهمت ✕
          </button>
        </div>
      )}

      {/* Main Split Workspace: Cabin (Right in RTL) + Fare Desk (Left in RTL) */}
      <main className="gameplay-grid">
        <section className="cabin-column">
          <MicrobusCabin
            route={route}
            passengers={passengers}
            selectedPassengerId={selectedPassengerId}
            driverPatience={driverPatience}
            maxDriverPatience={maxDriverPatience}
            isCassetteLoud={cassetteLoudSec > 0}
            isBumping={isBumping}
            hasAbdoHelper={hasAbdoHelper}
            onSeatClick={handleSeatClick}
          />
        </section>

        <section className="desk-column">
          <FareDesk
            route={route}
            farePool={farePool}
            selectedChange={selectedChange}
            selectedPassenger={selectedPassenger}
            pendingChangePassengers={pendingChangePassengers}
            settledCount={settledCount}
            totalPassengers={passengers.length}
            requiredDriverFare={initialTrip.requiredDriverFare}
            initialFloatValue={initialTrip.initialFloatValue}
            peerBreaksLeft={peerBreaksLeft}
            driverBreakCooldown={driverBreakCooldown}
            hasCasio={hasCasio}
            hasAbdoHelper={hasAbdoHelper}
            pocketMoney={livePocket}
            onAddBill={handleAddBill}
            onRemoveBill={handleRemoveBill}
            onClearSelected={() => setSelectedChange(createEmptyPool())}
            onBreakBill={handleBreakBill}
            onSendChange={handleSendChange}
            onApplyAbdoSuggestion={(suggested) => {
              soundEngine.playSfx('coin');
              setSelectedChange(suggested);
            }}
            onConfrontUnderpay={handleConfrontUnderpay}
            onCoverUnderpayFromPocket={handleCoverUnderpayFromPocket}
            onSelectPassenger={(p) => {
              setSelectedPassengerId(p.id);
              setSelectedChange(createEmptyPool());
            }}
            onDeliverToDriver={() => finishGame(true)}
          />
        </section>
      </main>

      {/* Road Chaos Event Overlay */}
      {activeEvent && !isPaused && (
        <EventBanner activeEvent={activeEvent} onChoice={handleEventChoice} />
      )}

      {/* Floating Meme Toasts */}
      <div className="meme-toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.uid} className="meme-toast-card">
            <span className="meme-emoji">{t.cue.emoji}</span>
            <div>
              <strong>{t.cue.text}</strong>
              {t.cue.subtext && <small>{t.cue.subtext}</small>}
            </div>
          </div>
        ))}
      </div>

      {/* Pause Overlay */}
      {isPaused && (
        <div className="pause-overlay">
          <div className="pause-card">
            <h2>⏸️ استراحة سريعة</h2>
            <p>الميكروباص واقف في إشارة المرور لحد ما ترجع!</p>
            <div className="pause-actions">
              <button
                type="button"
                className="btn-primary-amber"
                onClick={() => setIsPaused(false)}
              >
                ▶️ كمّل لم الأجرة
              </button>
              <button
                type="button"
                className="btn-ghost-neutral"
                onClick={onExitToMenu}
              >
                🏠 القائمة الرئيسية
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
