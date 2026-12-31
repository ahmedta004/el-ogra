import React from 'react';
import { Banknote, Megaphone, Trash2, X } from 'lucide-react';
import { DENOMINATIONS, DENOM_META } from '../data/currency';
import {
  formatEGP,
  getBreakableDenomination,
  getWalletTotal,
} from '../engine/money';
import type { DenomHalves, Wallet } from '../types/game';

interface WalletDrawerProps {
  wallet: Wallet;
  stagedChange: DenomHalves[];
  selectedChangeHalves: number;
  shouldPulseBreak: boolean;
  speedBumpActive: boolean;
  hasHalfPoundRoute: boolean;
  peerCallCooldownSec: number;
  goodwill: number;
  tornBillsAcceptedCount: number;
  onAddChangeDenom: (denom: DenomHalves) => void;
  onRemoveStagedIndex: (idx: number) => void;
  onClearStaged: () => void;
  onPeerChangeCall: () => void;
  onDriverBreakBill: () => void;
}

export const WalletDrawer: React.FC<WalletDrawerProps> = ({
  wallet,
  stagedChange,
  selectedChangeHalves,
  shouldPulseBreak,
  speedBumpActive,
  hasHalfPoundRoute,
  peerCallCooldownSec,
  goodwill,
  tornBillsAcceptedCount,
  onAddChangeDenom,
  onRemoveStagedIndex,
  onClearStaged,
  onPeerChangeCall,
  onDriverBreakBill,
}) => {
  const stagedCounts: Partial<Record<DenomHalves, number>> = {};
  for (const d of stagedChange) {
    stagedCounts[d] = (stagedCounts[d] ?? 0) + 1;
  }

  const breakableDenom = getBreakableDenomination(wallet, hasHalfPoundRoute);
  const walletTotal = getWalletTotal(wallet);
  const peerReady = Boolean(breakableDenom) && peerCallCooldownSec <= 0;

  return (
    <section
      aria-label="درج الفكة"
      className={`wallet-drawer ${speedBumpActive ? 'wallet-jolt' : ''}`}
    >
      {/* Top Strip: Staged Change Chips + Peer-Break ("حد معاه فكة؟") + Driver Break */}
      <div className="wallet-top-strip">
        <div className="wallet-staged-area">
          <span className="staged-lbl">الباقي المختار:</span>
          <span dir="ltr" className="staged-total-pill">
            {formatEGP(selectedChangeHalves)} ج
          </span>

          {stagedChange.length > 0 && (
            <>
              <div className="staged-chips">
                {stagedChange.map((denom, idx) => (
                  <button
                    key={`st-${denom}-${idx}`}
                    type="button"
                    onClick={() => onRemoveStagedIndex(idx)}
                    className="staged-chip"
                    title="دوس للإزالة"
                  >
                    <span dir="ltr">{DENOM_META[denom].label}</span>
                    <X size={11} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClearStaged}
                className="staged-clear-btn"
              >
                <Trash2 size={12} />
                <span>مسح</span>
              </button>
            </>
          )}
        </div>

        <div className="wallet-break-controls">
          {tornBillsAcceptedCount > 0 && (
            <span
              className="drawer-torn-badge"
              title="قبلت ورقة مقطوعة وملزوقة ببلاستر — السواق هيسألك عليها في الجرد!"
            >
              🩹 مقطوعة: {tornBillsAcceptedCount}
            </span>
          )}
          <span className="drawer-total-hint">
            الدرج: <b dir="ltr">{formatEGP(walletTotal)} ج</b>
          </span>

          {/* OGRA-032 + Goodwill Economy: "حد معاه فكة؟" (Free, Social Cooldown) */}
          <button
            type="button"
            disabled={!peerReady}
            onClick={onPeerChangeCall}
            className={`btn-peer-break ${
              shouldPulseBreak && peerReady ? 'pulse-break-free' : ''
            }`}
            title={`اسأل الركاب «حد معاه فكة؟» (مجاناً بدون خصم خلق — نجاح مضمون عند جدعنة ٤٠+، حالياً ${Math.round(goodwill)})`}
          >
            <Megaphone size={13} />
            <span>
              {peerCallCooldownSec > 0
                ? `حد معاه فكة؟ (${Math.ceil(peerCallCooldownSec)}ث)`
                : 'حد معاه فكة؟'}
            </span>
          </button>

          {/* Driver / Neighboring Microbus Break (-8% patience) */}
          <button
            type="button"
            disabled={!breakableDenom}
            onClick={onDriverBreakBill}
            className={`btn-driver-break ${
              shouldPulseBreak && !peerReady ? 'pulse-break-driver' : ''
            }`}
            title="فك ورقة كبيرة من الميكروباص اللي جنبك في الإشارة (-8% خلق)"
          >
            <Banknote size={13} />
            <span>
              فك في الإشارة
              {breakableDenom ? ` (${DENOM_META[breakableDenom].label})` : ''}
            </span>
            <span dir="ltr" className="cost-chip">
              -8%
            </span>
          </button>
        </div>
      </div>

      {/* Compact 2x4 Grid of Authentic Egyptian Denominations */}
      <div className="wallet-grid-2x4">
        {DENOMINATIONS.map((denom) => {
          const meta = DENOM_META[denom];
          const remaining = (wallet[denom] ?? 0) - (stagedCounts[denom] ?? 0);
          const disabled = remaining <= 0;

          return (
            <button
              key={denom}
              data-testid={`wallet-denom-${denom}`}
              type="button"
              disabled={disabled}
              onClick={() => onAddChangeDenom(denom)}
              className={`wallet-denom-btn ${meta.isCoin ? 'is-coin' : ''} ${
                meta.isPolymer ? 'is-polymer' : ''
              }`}
              style={
                {
                  '--bill-primary': meta.primaryColor,
                  '--bill-secondary': meta.secondaryColor,
                  '--bill-text': meta.textColor,
                } as React.CSSProperties
              }
            >
              <div className="denom-left">
                <span dir="ltr" className={`denom-num ${meta.isCoin ? 'coin-circle' : ''}`}>
                  {meta.label}
                </span>
                <span className="denom-unit">{denom === 1 ? 'نص' : 'ج'}</span>
              </div>
              <span dir="ltr" className="denom-qty">
                ×{remaining}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
