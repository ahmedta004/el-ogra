import React from 'react';
import {
  Check,
  Clock,
  Coins,
  Flashlight,
  Moon,
  Sparkles,
  User,
  Utensils,
  Wallet as WalletIcon,
} from 'lucide-react';
import { MICROBUS_ROWS, PLAYER_SEAT_ID } from '../engine/tripGenerator';
import { formatEGP } from '../engine/money';
import type { DroppedCashState, RouteConfig, SeatGroup } from '../types/game';

interface MicrobusMapProps {
  route: RouteConfig;
  groups: SeatGroup[];
  selectedGroupId: string | null;
  droppedCash: DroppedCashState | null;
  hasNotebook: boolean;
  collectedOtherCount: number;
  onSelectSeatGroup: (groupId: string) => void;
  onRecoverDroppedCash: () => void;
}

function getSeatStyle(group: SeatGroup, isSelected: boolean, remindSelf: boolean) {
  switch (group.state) {
    case 'self_unpaid':
      return {
        cls: `seat-self-unpaid ${remindSelf ? 'seat-pulse-self' : ''} ${
          isSelected ? 'seat-selected' : ''
        }`,
        label: remindSelf ? 'أنت! ادفع لنفسك!' : 'أنت (مدفعتش)',
        Icon: WalletIcon,
      };
    case 'passing':
      return {
        cls: `seat-passing ${isSelected ? 'seat-selected' : ''}`,
        label: group.isExtraSeat
          ? 'خدو بس! 🚐'
          : group.peopleCount > 1
            ? `باعت ×${group.peopleCount}`
            : 'باعت فلوس',
        Icon: Coins,
      };
    case 'waiting_change':
      return {
        cls: `seat-waiting ${isSelected ? 'seat-selected' : ''}`,
        label: `باقي ${formatEGP(group.expectedChangeHalves)}`,
        Icon: Clock,
      };
    case 'sleeping':
      return {
        cls: `seat-sleeping ${isSelected ? 'seat-selected' : ''}`,
        label: group.wakeTaps === 1 ? 'هزّه تاني!' : 'نايم 😴',
        Icon: Moon,
      };
    case 'elderly_free':
      return {
        cls: `seat-elderly ${isSelected ? 'seat-selected' : ''}`,
        label: 'الحاج 💛',
        Icon: Sparkles,
      };
    case 'food_gag':
      return {
        cls: `seat-food ${isSelected ? 'seat-selected' : ''}`,
        label: 'اتفضل! 🥟',
        Icon: Utensils,
      };
    case 'settled':
      return {
        cls: `seat-settled ${group.isSelfSeat ? 'seat-self-done' : ''} ${
          isSelected ? 'seat-selected' : ''
        }`,
        label: group.isSelfSeat ? 'أنت خالص ✅' : 'خالص ✅',
        Icon: Check,
      };
    case 'idle':
    default:
      return {
        cls: `seat-idle ${isSelected ? 'seat-selected' : ''}`,
        label: 'مدفعش',
        Icon: User,
      };
  }
}

export const MicrobusMap: React.FC<MicrobusMapProps> = ({
  route,
  groups,
  selectedGroupId,
  droppedCash,
  hasNotebook,
  collectedOtherCount,
  onSelectSeatGroup,
  onRecoverDroppedCash,
}) => {
  const groupBySeat = new Map<number, SeatGroup>();
  for (const grp of groups) {
    for (const s of grp.seats) {
      groupBySeat.set(s, grp);
    }
  }

  const hasExtraSeat15 = groupBySeat.has(15);
  const totalSeats = hasExtraSeat15 ? 15 : 14;
  const remindSelf = hasNotebook && collectedOtherCount >= 3;

  const renderSeatButton = (seatId: number, isFoldout = false) => {
    const group = groupBySeat.get(seatId);
    if (!group) return null;
    const isSelected = group.id === selectedGroupId;
    const { cls, label, Icon } = getSeatStyle(
      group,
      isSelected,
      group.isSelfSeat ? remindSelf : false
    );
    const waitSec =
      group.state === 'waiting_change'
        ? Math.ceil(group.waitRemainingMs / 1000)
        : null;

    return (
      <button
        key={seatId}
        data-testid={`seat-${seatId}`}
        data-group-id={group.id}
        type="button"
        onClick={() => onSelectSeatGroup(group.id)}
        className={`seat-tile ${cls} ${isFoldout ? 'seat-foldout' : ''}`}
      >
        <div className="seat-tile-top">
          <Icon size={13} className="shrink-0" />
          <span dir="ltr" className="seat-num">
            #{seatId}
          </span>
          {seatId === PLAYER_SEAT_ID && (
            <span className="seat-mini-tag self-tag">أنت</span>
          )}
          {isFoldout && <span className="seat-mini-tag">قلاب</span>}
          {seatId === 15 && <span className="seat-mini-tag extra-tag">زيادة</span>}
        </div>
        <span className="seat-tile-label">{label}</span>

        {waitSec !== null && (
          <span dir="ltr" className="seat-timer-badge">
            {waitSec}s
          </span>
        )}
      </button>
    );
  };

  return (
    <section aria-label="كروكي الميكروباص" className="bus-map-card">
      {/* Header + Compact Color Legend */}
      <div className="bus-map-header">
        <div className="bus-map-title">
          <strong>🚐 كروكي الميكروباص ({totalSeats} راكب)</strong>
          <span className="bus-sticker-mini">✨ {route.driverSticker} ✨</span>
        </div>
        <div className="bus-legend">
          <span className="leg-dot amber">باعت فلوس</span>
          <span className="leg-dot orange">مستني باقي</span>
          <span className="leg-dot sky">نايم</span>
          <span className="leg-dot cyan">كرسيك #3</span>
          <span className="leg-dot emerald">خالص</span>
        </div>
      </div>

      {/* Microbus Chassis */}
      <div className="bus-chassis">
        {/* Front Row: Seats #1, #2 + Driver Cabin */}
        <div className="bus-grid-4">
          {renderSeatButton(1)}
          {renderSeatButton(2)}
          <div className="driver-cabin-slot">
            <span className="driver-wheel-emoji" aria-hidden="true">
              🚕
            </span>
            <div className="driver-cabin-text">
              <strong>{route.driverName}</strong>
              <span>أنت قاعد وراه في كرسي #3</span>
            </div>
          </div>
        </div>

        {/* Rows 1 & 2 */}
        {MICROBUS_ROWS.slice(1, 3).map((row) => (
          <div key={row.id} className="bus-grid-4">
            {row.seats.map((seatId) =>
              renderSeatButton(seatId, row.foldoutSeat === seatId)
            )}
          </div>
        ))}

        {/* Back Bench (4 seats normally, 5 seats when "خدو بس!" squeezes #15!) */}
        <div className={hasExtraSeat15 ? 'bus-grid-5' : 'bus-grid-4'}>
          {[11, 12, 13, 14].map((seatId) => renderSeatButton(seatId))}
          {hasExtraSeat15 && renderSeatButton(15)}
        </div>
      </div>

      {/* Diegetic Dropped Cash + Flashlight Combo (OGRA-018 + 027 + 035) */}
      {droppedCash && (
        <div className="dropped-cash-bar" role="alert">
          <div className="dropped-cash-info">
            <span className="dropped-emoji">🪙</span>
            <span>
              المطب وقّع <b>{formatEGP(droppedCash.amountHalves, { withUnit: true })}</b>{' '}
              {droppedCash.seatHint}!
            </span>
          </div>
          <button
            type="button"
            className="btn-flashlight-recover"
            onClick={onRecoverDroppedCash}
          >
            <Flashlight size={14} />
            <span>فلاش الموبايل وهاتها!</span>
          </button>
        </div>
      )}
    </section>
  );
};
