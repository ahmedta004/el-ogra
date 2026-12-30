import React from 'react';
import { DENOM_META } from '../data/currency';
import type { DenomHalves } from '../types/game';

interface BanknoteVisualProps {
  denom: DenomHalves;
  isTorn?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Stylized Egyptian currency banknote or coin visual with realistic colors,
 * translucent polymer window, and optional jagged rip + scotch tape overlay!
 */
export const BanknoteVisual: React.FC<BanknoteVisualProps> = ({
  denom,
  isTorn = false,
  size = 'md',
}) => {
  const meta = DENOM_META[denom];
  if (!meta) return null;

  const style = {
    '--bill-primary': meta.primaryColor,
    '--bill-secondary': meta.secondaryColor,
    '--bill-accent': meta.accentColor,
    '--bill-text': meta.textColor,
  } as React.CSSProperties;

  if (meta.isCoin) {
    return (
      <div
        className={`egp-coin size-${size} ${denom === 1 ? 'coin-half' : 'coin-one'}`}
        style={style}
      >
        <div className="egp-coin-ring" />
        <span dir="ltr" className="egp-coin-num">
          {meta.label}
        </span>
        <span className="egp-coin-unit">{denom === 1 ? 'نص' : 'جنيه'}</span>
      </div>
    );
  }

  return (
    <div
      className={`egp-bill size-${size} ${meta.isPolymer ? 'is-polymer' : ''} ${
        isTorn ? 'is-torn' : ''
      }`}
      style={style}
    >
      <div className="egp-bill-frame" />
      {meta.isPolymer && <div className="egp-polymer-strip" />}

      <div className="egp-bill-top">
        <span dir="ltr" className="egp-bill-num">
          {meta.label}
        </span>
        <span className="egp-bill-unit">ج.م</span>
      </div>

      <div className="egp-bill-bottom">
        <span className="egp-bill-landmark">{meta.landmark}</span>
        <span className="egp-bill-dot" />
      </div>

      {isTorn && (
        <>
          <svg
            viewBox="0 0 100 50"
            preserveAspectRatio="none"
            className="egp-tear-svg"
            aria-hidden="true"
          >
            <path
              d="M46 0 L52 10 L43 20 L54 31 L45 41 L51 50"
              fill="none"
              stroke="#1c1917"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M46 0 L52 10 L43 20 L54 31 L45 41 L51 50"
              fill="none"
              stroke="#fef08a"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          </svg>
          <div className="egp-scotch-tape" />
          <span className="egp-torn-tag">مقطوعة!</span>
        </>
      )}
    </div>
  );
};
