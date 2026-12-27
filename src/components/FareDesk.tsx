import React from 'react';
import { DENOMINATIONS } from '../data/currency';
import {
  findBestChangeSubset,
  formatBillsArabic,
  getPoolTotal,
} from '../engine/currencyEngine';
import { BanknoteCard } from './BanknoteCard';
import { CharacterAvatar } from './CharacterAvatar';
import { ARCHETYPES } from '../data/archetypes';
import type { BillPool, Denomination, Passenger, RouteConfig } from '../types/game';

interface FareDeskProps {
  route: RouteConfig;
  farePool: BillPool;
  selectedChange: BillPool;
  selectedPassenger: Passenger | null;
  pendingChangePassengers: Passenger[];
  settledCount: number;
  totalPassengers: number;
  requiredDriverFare: number;
  initialFloatValue: number;
  peerBreaksLeft: number;
  driverBreakCooldown: number;
  hasCasio: boolean;
  hasAbdoHelper: boolean;
  pocketMoney: number;
  onAddBill: (denom: Denomination) => void;
  onRemoveBill: (denom: Denomination) => void;
  onClearSelected: () => void;
  onBreakBill: (denom: Denomination) => void;
  onSendChange: () => void;
  onApplyAbdoSuggestion: (suggested: BillPool) => void;
  onConfrontUnderpay: () => void;
  onCoverUnderpayFromPocket: () => void;
  onSelectPassenger: (p: Passenger) => void;
  onDeliverToDriver: () => void;
}

export const FareDesk: React.FC<FareDeskProps> = ({
  route,
  farePool,
  selectedChange,
  selectedPassenger,
  pendingChangePassengers,
  settledCount,
  totalPassengers,
  requiredDriverFare,
  initialFloatValue,
  peerBreaksLeft,
  driverBreakCooldown,
  hasCasio,
  hasAbdoHelper,
  pocketMoney,
  onAddBill,
  onRemoveBill,
  onClearSelected,
  onBreakBill,
  onSendChange,
  onApplyAbdoSuggestion,
  onConfrontUnderpay,
  onCoverUnderpayFromPocket,
  onSelectPassenger,
  onDeliverToDriver,
}) => {
  const poolTotal = getPoolTotal(farePool);
  const selectedTotal = getPoolTotal(selectedChange);

  // Suggest best change subset for Abdo helper (or check if change is currently possible)
  const suggestedPool =
    selectedPassenger && selectedPassenger.status === 'needs_change'
      ? findBestChangeSubset(farePool, selectedPassenger.changeOwed)
      : null;

  const canBreakNow = peerBreaksLeft > 0 || driverBreakCooldown <= 0;
  const breakModeLabel =
    peerBreaksLeft > 0
      ? `فك مجاني من الركاب (متبقي ${peerBreaksLeft})`
      : driverBreakCooldown > 0
      ? `الأسطى مشغول (${Math.ceil(driverBreakCooldown)}ث)`
      : 'فك من الأسطى (-6 خلق الأسطى)';

  const allSettled = settledCount >= totalPassengers;
  const collectedNet = Math.max(0, poolTotal - initialFloatValue);
  const readyToDeliver = allSettled && poolTotal >= requiredDriverFare;

  return (
    <div className="fare-desk">
      {/* 1. Active Passenger Action Panel */}
      <div className="desk-section active-ticket-panel">
        <div className="desk-section-header">
          <h3>🧾 الحساب النشط على حجرك</h3>
          {pendingChangePassengers.length > 0 && (
            <span className="pending-count-pill">
              {pendingChangePassengers.length} مستنيين باقي
            </span>
          )}
        </div>

        {/* Quick tabs for passengers waiting for change / underpaid */}
        {pendingChangePassengers.length > 0 && (
          <div className="pending-tabs">
            {pendingChangePassengers.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`pending-tab-btn ${
                  selectedPassenger?.id === p.id ? 'active' : ''
                } ${p.isEarlyExit ? 'urgent' : ''} ${
                  p.status === 'underpaid' ? 'underpaid' : ''
                }`}
                onClick={() => onSelectPassenger(p)}
              >
                {p.status === 'underpaid' ? '🤨' : p.isEarlyExit ? '🚨' : '💸'}{' '}
                {p.name.split(' ')[0]}
                {hasCasio && p.status === 'needs_change' && (
                  <span className="tab-casio-num"> ({p.changeOwed}ج)</span>
                )}
              </button>
            ))}
          </div>
        )}

        {!selectedPassenger ? (
          <div className="empty-ticket-hint">
            <div className="hint-emoji">👈</div>
            <div>
              <strong>اضغط على أي راكب في الميكروباص</strong>
              <p>
                استلم الفلوس من اللي رافع إيده 💵، صحّي النايم 💤، أو اختار راكب
                مستني الباقي 💸 عشان تفكّله من الفلوس اللي على حجرك!
              </p>
            </div>
          </div>
        ) : selectedPassenger.status === 'underpaid' ? (
          <div className="underpay-card">
            <div className="ticket-rider-row">
              <CharacterAvatar
                variant={ARCHETYPES[selectedPassenger.archetypeId].avatarVariant}
                mood="urgent"
                size={44}
              />
              <div>
                <strong>{selectedPassenger.name} — دافع ناقص! 🤨</strong>
                <p>
                  المفروض يدفع <b>{selectedPassenger.fareDue} ج</b>، بس بعتلك{' '}
                  <b>{selectedPassenger.amountPaid} ج</b> فقط (ناقص{' '}
                  <span className="text-rose">{selectedPassenger.shortfallAmount} ج</span>)!
                </p>
              </div>
            </div>
            <div className="underpay-actions">
              <button
                type="button"
                className="btn-primary-amber"
                onClick={onConfrontUnderpay}
              >
                🗣️ «الأجرة كاملة يا أستاذ!» (هات الـ {selectedPassenger.shortfallAmount} ج)
              </button>
              <button
                type="button"
                className="btn-ghost-danger"
                disabled={pocketMoney < selectedPassenger.shortfallAmount}
                onClick={onCoverUnderpayFromPocket}
              >
                💸 عدّيها من مصروفك (−{selectedPassenger.shortfallAmount} ج)
              </button>
            </div>
          </div>
        ) : (
          <div className="change-ticket-card">
            <div className="ticket-rider-row">
              <CharacterAvatar
                variant={ARCHETYPES[selectedPassenger.archetypeId].avatarVariant}
                mood={selectedPassenger.isEarlyExit ? 'urgent' : 'normal'}
                size={44}
              />
              <div className="ticket-math-info">
                <div className="ticket-name-line">
                  <strong>{selectedPassenger.name}</strong>
                  {selectedPassenger.isEarlyExit && (
                    <span className="urgent-tag">🚨 نازل دلوقتي!</span>
                  )}
                </div>
                <div className="ticket-formula-row">
                  <span>
                    دفع: <b>{selectedPassenger.amountPaid} ج</b> (
                    {formatBillsArabic(selectedPassenger.offeredBills)})
                  </span>
                  <span className="dot-sep">•</span>
                  <span>
                    الأجرة:{' '}
                    <b>
                      {selectedPassenger.partySize} × {route.farePerSeat} ={' '}
                      {selectedPassenger.fareDue} ج
                    </b>
                  </span>
                </div>
              </div>
            </div>

            {/* Casio Calculator LCD Display vs Mental Math Prompt */}
            <div className={`casio-strip ${hasCasio ? 'unlocked' : 'mental'}`}>
              {hasCasio ? (
                <>
                  <span className="casio-brand">CASIO fx-991EX</span>
                  <span className="casio-lcd">
                    الباقي المطلوب = {selectedPassenger.changeOwed} ج
                  </span>
                </>
              ) : (
                <>
                  <span>🧠 حسابك الذهني:</span>
                  <span className="mental-eq">
                    {selectedPassenger.amountPaid} − {selectedPassenger.fareDue} = ؟
                  </span>
                  <span className="casio-upsell">
                    (آلة Casio في الكشك)
                  </span>
                </>
              )}
            </div>

            {/* Selected Change Tray Summary + Action Buttons */}
            <div className="change-action-bar">
              <div className="selected-sum-box">
                <span>الباقي اللي جهّزته:</span>
                <strong
                  className={
                    hasCasio && selectedTotal === selectedPassenger.changeOwed
                      ? 'exact-match'
                      : ''
                  }
                >
                  {selectedTotal} ج
                </strong>
              </div>

              <div className="change-btn-group">
                {hasAbdoHelper && suggestedPool && (
                  <button
                    type="button"
                    className="btn-abdo-suggest"
                    onClick={() => onApplyAbdoSuggestion(suggestedPool)}
                  >
                    🤝 اقتراح عبده
                  </button>
                )}
                {selectedTotal > 0 && (
                  <button
                    type="button"
                    className="btn-clear-mini"
                    onClick={onClearSelected}
                  >
                    مسح
                  </button>
                )}
                <button
                  type="button"
                  className="btn-send-change"
                  disabled={selectedTotal <= 0}
                  onClick={onSendChange}
                >
                  📤 ابعت الباقي ({selectedTotal} ج)
                </button>
              </div>
            </div>

            {!suggestedPool && (
              <div className="no-change-alert">
                ⚠️ معكش فكة تكفي الباقي ده دلوقتي! استلم من ركاب تانيين أو اضغط{' '}
                <b>«✂️ فك»</b> على ورقة كبيرة تحت!
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Egyptian Currency Pool Tray */}
      <div className="desk-section currency-pool-panel">
        <div className="desk-section-header">
          <div>
            <h3>💵 الفلوس اللي على حجرك (حصالة الفكة)</h3>
            <span className="pool-sub-note">
              إجمالي على حجرك: <b>{poolTotal} ج</b> (منها {initialFloatValue} ج فكّة
              مبدئية راجعالك)
            </span>
          </div>
          <div className="break-status-badges">
            <span
              className={`break-pill ${peerBreaksLeft > 0 ? 'free' : 'empty'}`}
              title="فك ورقة من راكب جنبك بدون ما تزعج الأسطى"
            >
              🔄 فك من الركاب: {peerBreaksLeft}
            </span>
            <span
              className={`break-pill ${driverBreakCooldown <= 0 ? 'driver' : 'cooling'}`}
              title="لو فكة الركاب خلصت، الأسطى يفكلك مقابل -6 خلق"
            >
              🚕 الأسطى:{' '}
              {driverBreakCooldown > 0
                ? `${Math.ceil(driverBreakCooldown)}ث`
                : 'جاهز'}
            </span>
          </div>
        </div>

        <div className="banknotes-grid">
          {DENOMINATIONS.map((denom) => (
            <BanknoteCard
              key={denom}
              denom={denom}
              availableCount={farePool[denom]}
              selectedCount={selectedChange[denom]}
              isSuggested={
                hasAbdoHelper && !!suggestedPool && suggestedPool[denom] > selectedChange[denom]
              }
              canSelect={
                !!selectedPassenger && selectedPassenger.status === 'needs_change'
              }
              canBreak={canBreakNow}
              breakLabel={breakModeLabel}
              onAdd={() => onAddBill(denom)}
              onRemove={() => onRemoveBill(denom)}
              onBreak={() => onBreakBill(denom)}
            />
          ))}
        </div>
      </div>

      {/* 3. Hand Off Total Fare to Driver */}
      <div className={`desk-section deliver-panel ${readyToDeliver ? 'ready' : ''}`}>
        <div className="deliver-stats">
          <div>
            <span className="stat-lbl">الركاب الخالصين</span>
            <strong>
              {settledCount} من {totalPassengers}
            </strong>
          </div>
          <div>
            <span className="stat-lbl">الأجرة المطلوبة للأسطى</span>
            <strong>{requiredDriverFare} ج</strong>
          </div>
          <div>
            <span className="stat-lbl">صافي اللي اتلمّ</span>
            <strong className={collectedNet >= requiredDriverFare ? 'text-emerald' : ''}>
              {collectedNet} ج
            </strong>
          </div>
        </div>

        <button
          type="button"
          className={`btn-deliver-driver ${readyToDeliver ? 'glow-ready' : ''}`}
          disabled={!readyToDeliver}
          onClick={onDeliverToDriver}
        >
          {readyToDeliver
            ? `🤝 سلّم الـ ${requiredDriverFare} ج للأسطى وخلّص المشوار!`
            : `كمّل لم الأجرة وترجيع الباقي للـ ${totalPassengers - settledCount} ركاب المتبقيين`}
        </button>
      </div>
    </div>
  );
};
