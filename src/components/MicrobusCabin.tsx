import React from 'react';
import { ARCHETYPES, CABIN_SEATS } from '../data/archetypes';
import { CharacterAvatar } from './CharacterAvatar';
import type { Passenger, RouteConfig } from '../types/game';

interface MicrobusCabinProps {
  route: RouteConfig;
  passengers: Passenger[];
  selectedPassengerId: string | null;
  driverPatience: number;
  maxDriverPatience: number;
  isCassetteLoud: boolean;
  isBumping: boolean;
  hasAbdoHelper: boolean;
  onSeatClick: (passenger: Passenger) => void;
}

function scrambleText(text: string): string {
  return text
    .split(' ')
    .map((word, idx) => (idx % 2 === 1 && word.length > 2 ? '🔊' + word.slice(0, 2) + '...' : word))
    .join(' ');
}

export const MicrobusCabin: React.FC<MicrobusCabinProps> = ({
  route,
  passengers,
  selectedPassengerId,
  driverPatience,
  maxDriverPatience,
  isCassetteLoud,
  isBumping,
  hasAbdoHelper,
  onSeatClick,
}) => {
  const passengerBySeat = new Map<number, Passenger>();
  for (const p of passengers) {
    passengerBySeat.set(p.seatIndex, p);
  }

  const driverPct = Math.round((driverPatience / maxDriverPatience) * 100);
  const driverMood: 'happy' | 'normal' | 'angry' =
    driverPct >= 65 ? 'happy' : driverPct >= 35 ? 'normal' : 'angry';

  const driverQuote = isCassetteLoud
    ? '🎵 ولّع يا كاسيت! اللي مش عاجبه يركب أوبر!'
    : driverPct < 35
    ? 'انجز في الأجرة يا هندسة خلقي ضاق!! 😤'
    : driverPct < 65
    ? 'فين الأجرة يا بشمهندس؟ قربنا نوصل!'
    : 'على مهلك يا بطل، الطريق سالك أهو 🚐';

  const rows = [0, 1, 2, 3, 4];

  return (
    <div
      className={`microbus-shell ${isBumping ? 'cabin-bump-shake' : ''} ${
        isCassetteLoud ? 'cabin-cassette-pulse' : ''
      }`}
    >
      {/* Windshield & Rearview Mirror Header */}
      <div className="microbus-windshield">
        <div className="windshield-road-lines" />
        <div className="driver-sticker">✨ {route.driverSticker} ✨</div>

        <div className="front-dashboard-row">
          {/* Driver Seat + Mirror */}
          <div className={`driver-box mood-${driverMood}`}>
            <CharacterAvatar variant="driver" mood={driverMood} size={44} />
            <div className="driver-info">
              <div className="driver-name-row">
                <strong>{route.driverName}</strong>
                <span className={`cassette-badge ${isCassetteLoud ? 'blasting' : ''}`}>
                  {isCassetteLoud ? '🔊 مهرجانات!' : '📻 كاسيت هادي'}
                </span>
              </div>
              <p className="driver-quote">{driverQuote}</p>
            </div>
          </div>

          {/* Front Cabin Seats (Row 0) */}
          <div className="front-cabin-seats">
            {CABIN_SEATS.filter((s) => s.row === 0).map((seat) => {
              const p = passengerBySeat.get(seat.seatIndex);
              if (!p) {
                return (
                  <div key={seat.seatIndex} className="seat-card empty-seat compact">
                    <span className="seat-empty-label">كرسي فاضي</span>
                  </div>
                );
              }
              return renderPassengerSeat(
                p,
                seat.label,
                selectedPassengerId === p.id,
                isCassetteLoud,
                hasAbdoHelper,
                onSeatClick,
                true
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Passenger Cabin (Rows 1..4) */}
      <div className="microbus-body">
        <div className="sliding-door-marker">
          <span>🚪 باب الميكروباص</span>
        </div>

        <div className="cabin-rows">
          {rows.slice(1).map((rowNum) => {
            const seatsInRow = CABIN_SEATS.filter((s) => s.row === rowNum);
            return (
              <div key={rowNum} className={`cabin-row row-${rowNum}`}>
                <div className="row-tag">
                  {rowNum === 1
                    ? 'صف ١ (ورا السواق)'
                    : rowNum === 4
                    ? 'الكنبة الأخيرة'
                    : `صف ${rowNum}`}
                </div>
                <div className="row-seats-grid">
                  {seatsInRow.map((seat) => {
                    if (seat.isPlayerSeat) {
                      return (
                        <div key={seat.seatIndex} className="seat-card player-seat">
                          <div className="seat-top-badges">
                            <span className="pill-badge player-pill">أنت (ورا السواق)</span>
                          </div>
                          <div className="seat-main-row">
                            <CharacterAvatar
                              variant="karim"
                              mood={isCassetteLoud ? 'urgent' : 'normal'}
                              size={46}
                            />
                            <div className="seat-meta">
                              <div className="seat-name">كريم (هندسة)</div>
                              <div className="seat-sub">
                                ماسك الأجرة والفكة 🧮
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const p = passengerBySeat.get(seat.seatIndex);
                    if (!p) {
                      return (
                        <div key={seat.seatIndex} className="seat-card empty-seat">
                          <span className="seat-empty-label">{seat.label} — فاضي</span>
                        </div>
                      );
                    }

                    return renderPassengerSeat(
                      p,
                      seat.label,
                      selectedPassengerId === p.id,
                      isCassetteLoud,
                      hasAbdoHelper,
                      onSeatClick,
                      false,
                      seat.isFoldingSeat
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

function renderPassengerSeat(
  p: Passenger,
  seatLabel: string,
  isSelected: boolean,
  isCassetteLoud: boolean,
  hasAbdoHelper: boolean,
  onSeatClick: (p: Passenger) => void,
  compact = false,
  isFoldingSeat = false
) {
  const arch = ARCHETYPES[p.archetypeId];
  const isAbdo = p.name.includes('عبده');
  const patiencePct = Math.max(0, Math.min(100, Math.round((p.patience / p.maxPatience) * 100)));

  const clickable =
    p.status === 'sleeping' ||
    p.status === 'ready_to_pay' ||
    p.status === 'needs_change' ||
    p.status === 'underpaid';

  let statusBadge = '';
  let statusClass = `status-${p.status}`;

  switch (p.status) {
    case 'idle':
      statusBadge = 'بيطلّع المحفظة...';
      break;
    case 'sleeping':
      statusBadge = hasAbdoHelper ? '⚠️ عبده: نايم! صحّيه!' : '💤 نايم — اضغط تصحّيه!';
      break;
    case 'ready_to_pay':
      statusBadge = `💵 استلم ${p.amountPaid} ج${p.partySize === 2 ? ' (نفرين)' : ''}`;
      break;
    case 'underpaid':
      statusBadge = `🤨 ناقص ${p.shortfallAmount} ج!`;
      break;
    case 'needs_change':
      statusBadge = p.isEarlyExit
        ? `🚨 نازل حالاً! (دفع ${p.amountPaid}ج)`
        : `💸 مستني باقي (دفع ${p.amountPaid}ج)`;
      break;
    case 'settled':
      statusBadge = '✅ خالص';
      break;
    case 'covered':
      statusBadge = '✅ مدفوع مع اللي جنبه';
      break;
  }

  const shouldScramble =
    isCassetteLoud &&
    p.seatIndex >= 5 &&
    (p.status === 'ready_to_pay' || p.status === 'needs_change');

  const displaySpeech = shouldScramble ? scrambleText(p.speechText) : p.speechText;

  return (
    <button
      key={p.id}
      type="button"
      onClick={() => clickable && onSeatClick(p)}
      disabled={!clickable}
      className={`seat-card ${statusClass} ${isSelected ? 'selected' : ''} ${
        compact ? 'compact' : ''
      } ${p.isEarlyExit ? 'early-exit-flash' : ''} ${isFoldingSeat ? 'folding-seat' : ''}`}
      style={{ '--arch-accent': arch.accentColor } as React.CSSProperties}
    >
      <div className="seat-top-badges">
        <span className="seat-pos-tag">
          {isFoldingSeat ? '🪑 القلاب' : seatLabel}
        </span>
        {p.partySize === 2 && <span className="party-badge">👥 نفرين</span>}
        <span className="status-pill">{statusBadge}</span>
      </div>

      <div className="seat-main-row">
        <CharacterAvatar
          variant={isAbdo ? 'abdo' : arch.avatarVariant}
          mood={
            p.status === 'sleeping'
              ? 'sleep'
              : p.status === 'settled' || p.status === 'covered'
              ? 'happy'
              : p.isEarlyExit || patiencePct < 30 || p.status === 'underpaid'
              ? 'urgent'
              : p.speechMood
          }
          size={compact ? 36 : 42}
        />
        <div className="seat-meta">
          <div className="seat-name">{p.name}</div>
          {(p.status === 'ready_to_pay' ||
            p.status === 'needs_change' ||
            p.status === 'underpaid' ||
            p.status === 'sleeping') && (
            <div className={`seat-bubble ${shouldScramble ? 'scrambled' : ''}`}>
              {displaySpeech}
            </div>
          )}
          {(p.status === 'settled' || p.status === 'covered') && (
            <div className="seat-settled-quote">{p.speechText}</div>
          )}
        </div>
      </div>

      {/* Patience bar for active waiting riders */}
      {(p.status === 'needs_change' ||
        p.status === 'ready_to_pay' ||
        p.status === 'underpaid') && (
        <div className="seat-patience-track">
          <div
            className={`seat-patience-fill ${
              patiencePct < 30 ? 'danger' : patiencePct < 60 ? 'warn' : 'ok'
            }`}
            style={{ width: `${patiencePct}%` }}
          />
        </div>
      )}
    </button>
  );
}
