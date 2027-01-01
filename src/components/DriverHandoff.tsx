import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  MapPin,
  RotateCcw,
  Store,
} from 'lucide-react';
import type { GameClock } from '../engine/clock/gameClock';
import { SeededRng } from '../engine/rng/seededRng';
import { TimerScope } from '../core/timing/timerScope';
import { formatEGP } from '../engine/money';
import {
  getFinalRank,
  pickRandom,
  TORN_BILL_HANDOFF_RANTS,
} from '../data/quotes';
import type { DriverHandoffResult, RouteConfig } from '../types/game';

interface DriverHandoffProps {
  route: RouteConfig;
  clock: GameClock;
  tripSeed: number;
  handoff: DriverHandoffResult;
  patience: number;
  goodwill: number;
  elapsedSec: number;
  mistakesCount: number;
  totalTransactions: number;
  earnedRewardEgp: number;
  pocketEgpAfter: number;
  hasNextShiftRoute: boolean;
  onJumpBackToBus: () => void;
  onReplayRoute: () => void;
  onNextShiftRoute: () => void;
  onOpenKiosk: () => void;
  onBackToRoutes: () => void;
}

export const DriverHandoff: React.FC<DriverHandoffProps> = ({
  route,
  clock,
  tripSeed,
  handoff,
  patience,
  goodwill,
  elapsedSec,
  mistakesCount,
  totalTransactions,
  earnedRewardEgp,
  pocketEgpAfter,
  hasNextShiftRoute,
  onJumpBackToBus,
  onReplayRoute,
  onNextShiftRoute,
  onOpenKiosk,
  onBackToRoutes,
}) => {
  const [copied, setCopied] = useState(false);
  const [copyTimers] = useState(() => new TimerScope(clock));
  const copyRequest = useRef(0);
  useEffect(() => () => {
    copyRequest.current += 1;
    copyTimers.clear();
  }, [copyTimers]);

  const accuracyPct =
    totalTransactions > 0
      ? Math.max(
          0,
          Math.round(((totalTransactions - mistakesCount) / totalTransactions) * 100)
        )
      : 100;

  const rank = getFinalRank({
    diffHalves: handoff.diffHalves,
    accuracyPct,
    tornAccepted: handoff.tornBillsAcceptedCount,
    patience,
    selfForgotToPay: handoff.selfForgotToPay,
  });

  const canJumpBack =
    patience > 0 &&
    (handoff.unpaidSeatsCount > 0 ||
      handoff.waitingChangeSeatsCount > 0 ||
      handoff.selfForgotToPay ||
      handoff.droppedCashLostHalves > 0);

  const tornRant = useMemo(
    () =>
      handoff.tornBillsAcceptedCount > 0
        ? pickRandom(TORN_BILL_HANDOFF_RANTS, new SeededRng(tripSeed, `handoff-torn-${handoff.tornBillsAcceptedCount}`))
        : null,
    [tripSeed, handoff.tornBillsAcceptedCount]
  );

  const shareText = [
    `🚐 لعبة لمّ الأجرة v2.0 — ${route.name}`,
    `💵 التعريفة: ${formatEGP(route.fareHalves)} جنيه`,
    `🧮 الجرد: ${handoff.billableSeats} × ${formatEGP(route.fareHalves)} = ${formatEGP(handoff.expectedTotalHalves)} جنيه`,
    `💰 اللي اتلمّ: ${formatEGP(handoff.collectedPoolHalves)} جنيه (الفرق: ${formatEGP(handoff.diffHalves)} ج)`,
    `⏱️ الوقت: ${elapsedSec}ث | 🎯 الدقة: ${accuracyPct}% | 🤝 الجدعنة: ${Math.round(goodwill)}`,
    `🏆 اللقب: ${rank.title}`,
  ].join('\n');

  async function handleCopy() {
    const request = ++copyRequest.current;
    let success = false;
    try {
      await navigator.clipboard.writeText(shareText);
      success = true;
    } catch {
      if (request !== copyRequest.current) return;
      const ta = document.createElement('textarea');
      ta.value = shareText;
      document.body.appendChild(ta);
      ta.select();
      try { success = document.execCommand('copy'); } finally { ta.remove(); }
    }
    if (!success || request !== copyRequest.current) return;
    copyTimers.clear();
    setCopied(true);
    copyTimers.after(2200, () => setCopied(false));
  }

  let verdictTitle = 'الله ينور يا أمين صندوق الموقف! 🎉';
  let verdictSub = 'الأجرة بالتمام والكمال من غير ولا مليم ناقص، والركاب بيدعولك.';
  let verdictTone: 'emerald' | 'red' | 'orange' | 'amber' = 'emerald';

  if (patience <= 0) {
    verdictTitle = 'السواق وقّف العربية ونزّلك على الدائري! 😤';
    verdictSub = 'خُلُق السواق خلص في السكة قبل ما نكمل الجرد.';
    verdictTone = 'red';
  } else if (handoff.selfForgotToPay && handoff.diffHalves < 0) {
    verdictTitle =
      '«الأجرة ناقصة نفر يا جدعان، مين مدفعش؟! … طلع إنت يا هندسة!!» 😂';
    verdictSub =
      'انشغلت تلم للركاب كلهم ونسيت تدوس على كرسيك #3 وتدفع أجرة نفسك!';
    verdictTone = 'orange';
  } else if (handoff.tornBillsAcceptedCount > 0) {
    verdictTitle = tornRant ?? 'في ورقة مقطوعة في الجرد!';
    verdictSub = `قبلت ${handoff.tornBillsAcceptedCount} ورقة مقطوعة ببلاستر في الطريق!`;
    verdictTone = 'red';
  } else if (handoff.droppedCashLostHalves > 0 && handoff.diffHalves < 0) {
    verdictTitle = `الأجرة ناقصة ${formatEGP(Math.abs(handoff.diffHalves))} ج — في فلوس لسه تحت الكرسي! 🔦`;
    verdictSub = 'ارجع شغّل فلاش الموبايل ولمّ العملة اللي وقعت في المطب!';
    verdictTone = 'orange';
  } else if (handoff.diffHalves < 0) {
    verdictTitle = `الأجرة ناقصة ${formatEGP(Math.abs(handoff.diffHalves))} جنيه يا جدعان، مين لسه مدفعش؟!`;
    verdictSub =
      handoff.unpaidSeatsCount > 0
        ? `في ${handoff.unpaidSeatsCount} كرسي لسه مدفعش أو نايم بالسماعة!`
        : 'شكلك رجّعت باقي زيادة لحد من الركاب.';
    verdictTone = 'orange';
  } else if (handoff.diffHalves > 0) {
    verdictTitle = `الدرج فيه زيادة ${formatEGP(handoff.diffHalves)} جنيه!`;
    verdictSub =
      handoff.waitingChangeSeatsCount > 0
        ? `في ${handoff.waitingChangeSeatsCount} كرسي لسه مستني باقيه قبل ما ينزل!`
        : 'الركاب اشتكوا إن الباقي ناقص!';
    verdictTone = 'amber';
  }

  return (
    <div className="modal-shell">
      <div className="hazard-stripe" />

      <main className="handoff-box">
        <div className="handoff-head">
          <div>
            <span className="handoff-eyebrow">جرد نهاية المشوار</span>
            <h1>{route.name}</h1>
          </div>
          <span className={`rank-pill tone-${rank.toneClass}`}>
            {rank.title}
          </span>
        </div>

        {/* Live Driver Tally */}
        <div className="tally-receipt">
          <div className="tally-row">
            <span>المطلوب من الركاب:</span>
            <strong className="text-amber">
              <span dir="ltr">
                {handoff.billableSeats} × {formatEGP(handoff.fareHalves)} ={' '}
                {formatEGP(handoff.expectedTotalHalves)}
              </span>{' '}
              جنيه
            </strong>
          </div>

          {handoff.totalSeats > 14 && (
            <div className="tally-row mini-note">
              <span>🚐 شمل نفر زيادة «خدو بس!» (كرسي #15)</span>
              <strong>15 راكب</strong>
            </div>
          )}

          {handoff.freeRideSeatsCount > 0 && (
            <div className="tally-row mini-emerald">
              <span>💛 إعفاء موقف شهم (الحاج):</span>
              <strong>{handoff.freeRideSeatsCount} راكب</strong>
            </div>
          )}

          <div className="tally-row">
            <span>صافي الأجرة اللي لمّيتها:</span>
            <strong>
              <span dir="ltr">{formatEGP(handoff.collectedPoolHalves)}</span> جنيه
            </strong>
          </div>

          <div className="tally-row tally-diff">
            <span>الفرق في الجرد:</span>
            <strong
              className={
                handoff.diffHalves === 0
                  ? 'text-emerald'
                  : handoff.diffHalves < 0
                    ? 'text-rose'
                    : 'text-amber'
              }
            >
              <span dir="ltr">
                {handoff.diffHalves > 0
                  ? `+${formatEGP(handoff.diffHalves)}`
                  : formatEGP(handoff.diffHalves)}
              </span>{' '}
              جنيه
            </strong>
          </div>
        </div>

        {/* Driver Verdict */}
        <div className={`verdict-box tone-${verdictTone}`}>
          <strong>{verdictTitle}</strong>
          <p>{verdictSub}</p>
        </div>

        {/* Stats Strip */}
        <div className="handoff-stats">
          <div>
            <span>الوقت</span>
            <strong dir="ltr">{elapsedSec}s</strong>
          </div>
          <div>
            <span>الدقة</span>
            <strong dir="ltr" className="text-emerald">
              {accuracyPct}%
            </strong>
          </div>
          <div>
            <span>مكافأة المشوار</span>
            <strong className="text-amber">+{earnedRewardEgp} ج</strong>
          </div>
          <div>
            <span>👛 مصروفك</span>
            <strong>{pocketEgpAfter} ج</strong>
          </div>
        </div>

        {/* Jump Back CTA if missed self-seat, sleeper, dropped coin, or waiting change */}
        {canJumpBack && (
          <button
            type="button"
            onClick={onJumpBackToBus}
            className="btn-jump-back"
          >
            <AlertTriangle size={16} />
            <span>
              {handoff.selfForgotToPay
                ? '😅 أوبس! ارجع ادفع أجرة نفسي (#3) وكمّل الجرد'
                : handoff.droppedCashLostHalves > 0
                  ? '🔦 ارجع هات الفلوس اللي تحت الكرسي!'
                  : 'ارجع للميكروباص كمّل لمّ الأجرة'}
            </span>
          </button>
        )}

        {/* Action Grid */}
        <div className="handoff-actions-grid">
          <button type="button" onClick={handleCopy} className="btn-copy-result">
            {copied ? <Check size={16} className="text-emerald" /> : <Copy size={16} />}
            <span>{copied ? 'اتنسخت!' : 'نسخ النتيجة'}</span>
          </button>

          {hasNextShiftRoute ? (
            <button
              type="button"
              onClick={onNextShiftRoute}
              className="btn-tray-amber big"
            >
              <span>المشوار اللي بعده</span>
              <ArrowLeft size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplayRoute}
              className="btn-tray-amber big"
            >
              <RotateCcw size={16} />
              <span>العب الخط تاني</span>
            </button>
          )}
        </div>

        <div className="handoff-footer-links">
          <button type="button" onClick={onOpenKiosk} className="link-btn teal">
            <Store size={14} />
            <span>كشك عم صابر ({pocketEgpAfter} ج)</span>
          </button>
          {hasNextShiftRoute && (
            <button type="button" onClick={onReplayRoute} className="link-btn">
              إعادة نفس المشوار
            </button>
          )}
          <button
            type="button"
            onClick={onBackToRoutes}
            className="link-btn amber"
          >
            <MapPin size={14} />
            <span>اختيار خط تاني</span>
          </button>
        </div>
      </main>
    </div>
  );
};
