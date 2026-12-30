import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  Radio,
  CheckCircle2,
  ArrowRight,
  Pause,
  Play,
  MessageSquareText,
} from 'lucide-react';
import { formatEGP } from '../engine/money';
import { getDriverFaceByPatience } from '../data/quotes';
import type { RouteConfig } from '../types/game';

interface WindshieldHudProps {
  route: RouteConfig;
  shiftLabel: string | null;
  patience: number;
  goodwill: number;
  settledCount: number;
  totalSeats: number;
  speedBumpActive: boolean;
  hasActiveDispute: boolean;
  cassetteBlasting: boolean;
  cassettePlaying: boolean;
  muted: boolean;
  isPaused: boolean;
  jokeHistory: string[];
  onResolveDispute: () => void;
  onToggleCassette: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onOpenHandoff: () => void;
  onBackToStart: () => void;
}

export const WindshieldHud: React.FC<WindshieldHudProps> = ({
  route,
  shiftLabel,
  patience,
  goodwill,
  settledCount,
  totalSeats,
  speedBumpActive,
  hasActiveDispute,
  cassetteBlasting,
  cassettePlaying,
  muted,
  isPaused,
  jokeHistory,
  onResolveDispute,
  onToggleCassette,
  onToggleMute,
  onTogglePause,
  onOpenHandoff,
  onBackToStart,
}) => {
  const [showLog, setShowLog] = useState(false);
  const face = getDriverFaceByPatience(patience);
  const allDone = settledCount >= totalSeats;

  const patienceClass =
    patience >= 65 ? 'ok' : patience >= 35 ? 'warn' : 'danger';

  return (
    <header className="windshield-hud">
      {/* Right side (RTL): Fare Sticker (114) + Hanging Tasbih */}
      <div className="hud-sticker-cluster">
        <button
          type="button"
          onClick={onResolveDispute}
          className={`fare-sticker-btn ${hasActiveDispute ? 'dispute-pulse' : ''}`}
          title={
            hasActiveDispute
              ? 'دوس هنا لتوضيح التعريفة الرسمية للراكب!'
              : 'ملصق التعريفة الرسمي — الخط الساخن 114'
          }
        >
          <div className="sticker-lines">
            <div className="sticker-top-row">
              <strong>{route.name}</strong>
              {shiftLabel && <span className="shift-pill">{shiftLabel}</span>}
            </div>
            <div className="sticker-sub-row">
              <span>
                الأجرة:{' '}
                <b dir="ltr" className="text-amber">
                  {formatEGP(route.fareHalves)}
                </b>{' '}
                ج
              </span>
              <span className="sep">|</span>
              <span className="hotline-114">شكاوى 114</span>
            </div>
          </div>
          {hasActiveDispute && (
            <span className="dispute-cta">أثبت التعريفة!</span>
          )}
        </button>

        {/* Hanging Tasbih (السبحة) — swings wildly on speed bumps! */}
        <div className="tasbih-wrap" aria-hidden="true" title="سبحة المراية">
          <div className="tasbih-hook" />
          <svg
            viewBox="0 0 36 42"
            className={`tasbih-svg ${
              speedBumpActive ? 'tasbih-wild' : 'tasbih-idle'
            }`}
          >
            <path
              d="M18 1 C11 11, 11 22, 18 29 C25 22, 25 11, 18 1"
              fill="none"
              stroke="#d97706"
              strokeWidth="1.5"
            />
            <circle cx="18" cy="4" r="2.2" fill="#f59e0b" />
            <circle cx="13.5" cy="11" r="2.3" fill="#fbbf24" />
            <circle cx="22.5" cy="11" r="2.3" fill="#fbbf24" />
            <circle cx="12.5" cy="18" r="2.3" fill="#f59e0b" />
            <circle cx="23.5" cy="18" r="2.3" fill="#f59e0b" />
            <circle cx="14.5" cy="24.5" r="2.2" fill="#fbbf24" />
            <circle cx="21.5" cy="24.5" r="2.2" fill="#fbbf24" />
            <circle cx="18" cy="29" r="2.6" fill="#d97706" />
            <line
              x1="18"
              y1="31"
              x2="18"
              y2="39"
              stroke="#f59e0b"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      {/* Left side (RTL): Driver Patience + Goodwill + Seats + Controls */}
      <div className="hud-controls-cluster">
        <div className="hud-patience-box">
          <div className="hud-patience-top">
            <span>{face} خُلُق السواق</span>
            <b dir="ltr">{Math.round(patience)}%</b>
          </div>
          <div className="hud-bar-track">
            <div
              className={`hud-bar-fill ${patienceClass}`}
              style={{ width: `${Math.max(0, Math.min(100, patience))}%` }}
            />
          </div>
        </div>

        <div
          className="hud-goodwill-pill"
          title="سمعة الجدعنة (أهل الخط) — كل ما تعلى الركاب يفكولك مجاناً لما تسأل «حد معاه فكة؟»"
        >
          <span>🤝 جدعنة</span>
          <b dir="ltr">{Math.round(goodwill)}</b>
        </div>

        <div className="hud-seats-pill" title="الكراسي الخالصة">
          <strong>
            {settledCount} من {totalSeats}
          </strong>
        </div>

        <button
          type="button"
          onClick={onToggleCassette}
          className={`hud-cassette-btn ${
            cassetteBlasting
              ? 'blasting'
              : cassettePlaying
                ? 'playing'
                : ''
          }`}
          title={
            cassetteBlasting
              ? 'الأسطى علّى المهرجانات! دوس لتوطية الكاسيت فوراً'
              : cassettePlaying
                ? 'وطّي الكاسيت'
                : 'شغّل الكاسيت'
          }
        >
          <Radio size={15} />
          <span>
            {cassetteBlasting
              ? 'وطّي الكاسيت! 🔊'
              : cassettePlaying
                ? 'وطّي الكاسيت'
                : 'الكاسيت'}
          </span>
        </button>

        {/* Joke / Events Log Button */}
        <div className="hud-log-wrap">
          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            className={`hud-sq-btn ${showLog ? 'active-btn' : ''}`}
            aria-label="آخر كلام العربية والإفيهات"
            title="آخر كلام العربية والميمز (لو فاتتك جملة)"
          >
            <MessageSquareText size={16} />
          </button>

          {showLog && (
            <div className="hud-log-popover">
              <div className="hud-log-head">
                <strong>💬 آخر كلام العربية</strong>
                <button type="button" onClick={() => setShowLog(false)}>
                  ✕
                </button>
              </div>
              {jokeHistory.length === 0 ? (
                <p className="hud-log-empty">لسه المشوار بادئ…</p>
              ) : (
                <ul className="hud-log-list">
                  {jokeHistory.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePause}
          className={`hud-sq-btn ${isPaused ? 'active-btn' : ''}`}
          aria-label={isPaused ? 'كمّل المشوار' : 'إيقاف مؤقت'}
          title={isPaused ? 'كمّل المشوار' : 'إيقاف مؤقت (اقرا على مهلك)'}
        >
          {isPaused ? <Play size={16} /> : <Pause size={16} />}
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          className="hud-sq-btn"
          aria-label={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
          title={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
        >
          {muted ? (
            <VolumeX size={16} className="text-rose" />
          ) : (
            <Volume2 size={16} />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenHandoff}
          className={`hud-handoff-btn ${allDone ? 'all-done' : ''}`}
        >
          <CheckCircle2 size={16} />
          <span>سلّم الأجرة</span>
        </button>

        <button
          type="button"
          onClick={onBackToStart}
          className="hud-sq-btn"
          aria-label="رجوع للخطوط"
          title="رجوع للخطوط"
        >
          <ArrowRight size={16} />
        </button>
      </div>
    </header>
  );
};
