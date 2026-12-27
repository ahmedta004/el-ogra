import React from 'react';
import { CharacterAvatar } from './CharacterAvatar';
import type { TripSummary } from '../types/game';

interface SummaryScreenProps {
  summary: TripSummary;
  pocketMoneyAfter: number;
  hasNextCampaignDay: boolean;
  onNextDay: () => void;
  onRetry: () => void;
  onOpenKiosk: () => void;
  onBackHome: () => void;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  summary,
  pocketMoneyAfter,
  hasNextCampaignDay,
  onNextDay,
  onRetry,
  onOpenKiosk,
  onBackHome,
}) => {
  return (
    <div className="modal-page-screen">
      <div className={`summary-card ${summary.won ? 'won' : 'lost'}`}>
        <div className="summary-top">
          <CharacterAvatar
            variant="karim"
            mood={summary.won ? 'happy' : 'angry'}
            size={68}
          />
          <div>
            <span className="summary-tag">
              {summary.won ? '🏆 وصلت بالسلامة!' : '💀 المشوار باظ!'}
            </span>
            <h2>{summary.routeTitle}</h2>
            {summary.failReason && (
              <p className="fail-reason-text">{summary.failReason}</p>
            )}
          </div>
          <div className={`grade-stamp grade-${summary.grade}`}>
            {summary.grade}
          </div>
        </div>

        <div className="summary-receipt">
          <div className="receipt-row">
            <span>الركاب الخالصين</span>
            <strong>
              {summary.settledCount} من {summary.totalPassengers}
            </strong>
          </div>
          <div className="receipt-row">
            <span>الأجرة المطلوبة للأسطى</span>
            <strong>{summary.driverFareRequired} ج</strong>
          </div>
          <div className="receipt-row">
            <span>أخطاء في الحساب</span>
            <strong className={summary.mistakes === 0 ? 'text-emerald' : 'text-rose'}>
              {summary.mistakes}
            </strong>
          </div>
          <hr />
          <div className="receipt-row">
            <span>مكافأة المشوار وبقشيش الشهامة</span>
            <strong className="text-emerald">+{summary.routeReward} ج</strong>
          </div>
          <div className="receipt-row">
            <span>مكافأة السرعة ({summary.timeRemainingSec}ث متبقية)</span>
            <strong className="text-emerald">+{summary.speedBonus} ج</strong>
          </div>
          <div className="receipt-row">
            <span>مكافأة الدقة (بدون غلطات)</span>
            <strong className="text-emerald">+{summary.accuracyBonus} ج</strong>
          </div>
          {summary.shortagePaidFromPocket > 0 && (
            <div className="receipt-row">
              <span>عجز اندفع من جيبك</span>
              <strong className="text-rose">
                −{summary.shortagePaidFromPocket} ج
              </strong>
            </div>
          )}
          <hr />
          <div className="receipt-row total-row">
            <span>صافي التغيير في مصروفك</span>
            <strong
              className={summary.netPocketDelta >= 0 ? 'text-emerald' : 'text-rose'}
            >
              {summary.netPocketDelta >= 0
                ? `+${summary.netPocketDelta} ج`
                : `${summary.netPocketDelta} ج`}
            </strong>
          </div>
          <div className="receipt-row">
            <span>👛 مصروفك دلوقتي</span>
            <strong>{pocketMoneyAfter} جنيه</strong>
          </div>
          {pocketMoneyAfter === 15 && summary.netPocketDelta < 0 && (
            <div className="receipt-row" style={{ fontSize: '0.78rem', color: '#fde68a' }}>
              <span>🎁 مصروف طوارئ من البيت (حد أدنى ١٥ ج عشان تعرف تركب بكرة!)</span>
            </div>
          )}
        </div>

        <div className="summary-actions">
          {summary.won && hasNextCampaignDay && (
            <button type="button" className="btn-start-route big" onClick={onNextDay}>
              ⏭️ اليوم اللي بعده
            </button>
          )}
          <button type="button" className="btn-kiosk-open" onClick={onOpenKiosk}>
            🏪 كشك عم صابر ({pocketMoneyAfter} ج)
          </button>
          <button type="button" className="btn-primary-amber" onClick={onRetry}>
            🔁 عيد المشوار
          </button>
          <button type="button" className="btn-ghost-neutral" onClick={onBackHome}>
            🏠 القائمة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
};
