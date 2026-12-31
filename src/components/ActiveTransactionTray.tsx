import React from 'react';
import {
  CheckCircle2,
  Clock,
  HandCoins,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Utensils,
  Wallet as WalletIcon,
} from 'lucide-react';
import { BanknoteVisual } from './BanknoteVisual';
import { formatEGP } from '../engine/money';
import { scrambleMuffledQuote } from '../data/quotes';
import type { RouteConfig, SeatGroup } from '../types/game';

interface ActiveTransactionTrayProps {
  activeGroup: SeatGroup | null;
  route: RouteConfig;
  selectedChangeHalves: number;
  settledCount: number;
  totalSeats: number;
  hasPendingGroups: boolean;
  shouldPulseHold: boolean;
  cassetteBlasting: boolean;
  hasCasio: boolean;
  hasNotebook: boolean;
  canAutoSuggest: boolean;
  onRejectTornBill: () => void;
  onSettleTransaction: () => void;
  onHoldForChange: () => void;
  onReturnElderlyMoney: () => void;
  onPaySelfFare: () => void;
  onResolveFoodGag: () => void;
  onApplyNotebookSuggestion: () => void;
  onAutoPickNext: () => void;
  onOpenHandoff: () => void;
}

export const ActiveTransactionTray: React.FC<ActiveTransactionTrayProps> = ({
  activeGroup,
  route,
  selectedChangeHalves,
  settledCount,
  totalSeats,
  hasPendingGroups,
  shouldPulseHold,
  cassetteBlasting,
  hasCasio,
  hasNotebook,
  canAutoSuggest,
  onRejectTornBill,
  onSettleTransaction,
  onHoldForChange,
  onReturnElderlyMoney,
  onPaySelfFare,
  onResolveFoodGag,
  onApplyNotebookSuggestion,
  onAutoPickNext,
  onOpenHandoff,
}) => {
  if (!activeGroup) {
    const allDone = settledCount >= totalSeats;
    return (
      <section className="tray-card tray-empty">
        {allDone ? (
          <div className="tray-empty-row">
            <div>
              <strong className="text-emerald">
                كل الـ {totalSeats} راكب خالصين! 🎉
              </strong>
              <p>يلا سلّم الأجرة للسواق عشان يعمل الجرد النهائي.</p>
            </div>
            <button
              type="button"
              onClick={onOpenHandoff}
              className="btn-tray-emerald"
            >
              سلّم الأجرة للسواق ✓
            </button>
          </div>
        ) : (
          <div className="tray-empty-row">
            <p>
              دوس على أي كرسي منوّر في الميكروباص عشان تلم أجرته أو تصحّيه
              (ومتنساش كرسيك #3!).
            </p>
            {hasPendingGroups && (
              <button
                type="button"
                onClick={onAutoPickNext}
                className="btn-tray-amber"
              >
                افتح الراكب اللي عليه الدور
              </button>
            )}
          </div>
        )}
      </section>
    );
  }

  const isSelf = activeGroup.state === 'self_unpaid';
  const isElderly = activeGroup.state === 'elderly_free';
  const isFoodGag = activeGroup.state === 'food_gag';
  const isWaitingChange = activeGroup.state === 'waiting_change';
  const isTornUnresolved =
    activeGroup.isTorn && !activeGroup.tornResolved && !activeGroup.billCollected;
  const needsChange = activeGroup.expectedChangeHalves > 0;
  const canSubmit = selectedChangeHalves === activeGroup.expectedChangeHalves;

  const displayedQuote =
    cassetteBlasting && !isSelf
      ? scrambleMuffledQuote(activeGroup.quote)
      : activeGroup.quote;

  return (
    <section
      aria-label="صينية التحصيل الحالية"
      className={`tray-card ${cassetteBlasting ? 'tray-cassette-shake' : ''}`}
    >
      {/* Top Row: Seat Badges + Passenger Quote + Quick Fare Box */}
      <div className="tray-top-row">
        <div className="tray-quote-col">
          <div className="tray-badges">
            <span className={`tray-seat-badge ${isSelf ? 'is-self' : ''}`}>
              {isSelf
                ? 'كرسيك أنت (#3 — سامي)'
                : activeGroup.peopleCount === 1
                  ? `كرسي #${activeGroup.seats[0]}`
                  : `${activeGroup.peopleCount} ركاب (${activeGroup.seats.map((s) => `#${s}`).join('، ')})`}
            </span>

            {isWaitingChange && (
              <span className="tray-tag-orange">
                مستني الباقي ({Math.ceil(activeGroup.waitRemainingMs / 1000)}ث)
              </span>
            )}
            {activeGroup.hasFareDispute && !activeGroup.disputeResolved && (
              <span className="tray-tag-red">مجادل — دوس ملصق 114 فوق!</span>
            )}
            {cassetteBlasting && !isSelf && (
              <span className="tray-tag-red">🔊 مش سامع كويس! وطّي الكاسيت</span>
            )}
          </div>

          <p className={`tray-quote ${cassetteBlasting && !isSelf ? 'muffled' : ''}`}>
            «{displayedQuote}»
          </p>
        </div>

        {!isSelf && !isFoodGag && (
          <div className="tray-math-box">
            <div>
              <span>الأجرة: </span>
              <b dir="ltr">
                {activeGroup.peopleCount} × {formatEGP(route.fareHalves)}
              </b>
            </div>
            <div className="text-amber">
              <span>المدفوع: </span>
              <b dir="ltr">{formatEGP(activeGroup.billHalves)} ج</b>
            </div>
          </div>
        )}
      </div>

      {/* Optional Casio fx-991EX LCD Strip (unlocked via Kiosk) */}
      {hasCasio && !isSelf && !isElderly && !isFoodGag && needsChange && (
        <div className="tray-casio-lcd">
          <span className="casio-code">CASIO fx-991EX</span>
          <strong dir="ltr">
            الباقي المطلوب = {formatEGP(activeGroup.expectedChangeHalves)} ج
          </strong>
        </div>
      )}

      {/* Bottom Row: Visual Banknotes + Contextual 1-Click Actions */}
      <div className="tray-bottom-row">
        <div className="tray-bills-area">
          {!isSelf && !isFoodGag && (
            <div className="tray-bills-list">
              {activeGroup.bills.map((denom, idx) => (
                <BanknoteVisual
                  key={`${activeGroup.id}-b-${idx}`}
                  denom={denom}
                  isTorn={isTornUnresolved && idx === 0}
                  size="md"
                />
              ))}
            </div>
          )}

          {!isSelf && !isElderly && !isFoodGag && (
            <div className="tray-summary-nums">
              <div>
                المطلوب:{' '}
                <strong dir="ltr">{formatEGP(activeGroup.groupFareHalves)} ج</strong>
              </div>
              <div className={canSubmit ? 'text-emerald' : 'text-amber'}>
                الباقي المختار:{' '}
                <strong dir="ltr">{formatEGP(selectedChangeHalves)} ج</strong>
              </div>
            </div>
          )}
        </div>

        <div className="tray-actions-group">
          {isSelf ? (
            <button
              type="button"
              onClick={onPaySelfFare}
              className="btn-tray-cyan"
            >
              <WalletIcon size={15} />
              <span>
                ادفع أجرة نفسك ({formatEGP(route.fareHalves)} ج) في الدرج ✓
              </span>
            </button>
          ) : isElderly ? (
            <button
              type="button"
              onClick={onReturnElderlyMoney}
              className="btn-tray-emerald"
            >
              <Sparkles size={15} />
              <span>رجّع الفلوس للحاج — خالص (+جدعنة 💛)</span>
            </button>
          ) : isFoodGag ? (
            <button
              type="button"
              onClick={onResolveFoodGag}
              className="btn-tray-amber"
            >
              <Utensils size={15} />
              <span>«بالهنا يا طنط! بس فين الأجرة؟ 😅»</span>
            </button>
          ) : (
            <>
              {isTornUnresolved && (
                <button
                  type="button"
                  onClick={onRejectTornBill}
                  className="btn-tray-danger"
                >
                  <RotateCcw size={14} />
                  <span>رجّع الورقة المقطوعة</span>
                </button>
              )}

              {hasNotebook && needsChange && canAutoSuggest && (
                <button
                  type="button"
                  onClick={onApplyNotebookSuggestion}
                  className="btn-tray-teal"
                  title="دفتر التبّاع يختارلك أنسب فئات الفكة تلقائياً"
                >
                  <Lightbulb size={14} />
                  <span>جهّز الفكة</span>
                </button>
              )}

              {activeGroup.state === 'passing' && needsChange && (
                <button
                  type="button"
                  onClick={onHoldForChange}
                  className={`btn-tray-hold ${shouldPulseHold ? 'pulse-hold' : ''}`}
                >
                  <Clock size={14} />
                  <span>ثانية هدّيك الباقي</span>
                </button>
              )}

              <button
                type="button"
                onClick={onSettleTransaction}
                className={canSubmit ? 'btn-tray-emerald' : 'btn-tray-amber'}
              >
                {needsChange ? (
                  <>
                    <HandCoins size={15} />
                    <span>سلّم الباقي ✓</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} />
                    <span>استلم — أجرة مظبوطة ✓</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
