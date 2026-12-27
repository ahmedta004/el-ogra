import React from 'react';
import { CURRENCY_META } from '../data/currency';
import { canBreakDenomination } from '../engine/currencyEngine';
import type { Denomination } from '../types/game';

interface BanknoteCardProps {
  denom: Denomination;
  availableCount: number;
  selectedCount: number;
  isSuggested?: boolean;
  canSelect: boolean;
  canBreak: boolean;
  breakLabel: string;
  onAdd: () => void;
  onRemove: () => void;
  onBreak: () => void;
}

export const BanknoteCard: React.FC<BanknoteCardProps> = ({
  denom,
  availableCount,
  selectedCount,
  isSuggested = false,
  canSelect,
  canBreak,
  breakLabel,
  onAdd,
  onRemove,
  onBreak,
}) => {
  const meta = CURRENCY_META[denom];
  const remainingCount = Math.max(0, availableCount - selectedCount);
  const disabledAdd = !canSelect || remainingCount <= 0;

  return (
    <div
      className={`banknote-wrapper ${isSuggested ? 'suggested' : ''} ${
        availableCount === 0 ? 'empty' : ''
      }`}
    >
      {/* Break Bill quick chip */}
      {canBreakDenomination(denom) && availableCount > 0 && (
        <button
          type="button"
          className="bill-break-chip"
          disabled={!canBreak}
          onClick={(e) => {
            e.stopPropagation();
            onBreak();
          }}
          title={breakLabel}
        >
          ✂️ فك
        </button>
      )}

      <button
        type="button"
        className={`banknote-card ${meta.isCoin ? 'is-coin' : ''} ${
          meta.isPolymer ? 'is-polymer' : ''
        } ${selectedCount > 0 ? 'has-selected' : ''}`}
        disabled={disabledAdd}
        onClick={onAdd}
        onContextMenu={(e) => {
          e.preventDefault();
          if (selectedCount > 0) onRemove();
        }}
        style={
          {
            '--bill-primary': meta.primaryColor,
            '--bill-secondary': meta.secondaryColor,
            '--bill-accent': meta.accentColor,
            '--bill-text': meta.textColor,
          } as React.CSSProperties
        }
        title={`${meta.label} — متاح: ${remainingCount} (اضغط للإضافة، كليك يمين للإزالة)`}
      >
        <div className="banknote-pattern" />
        {meta.isPolymer && <div className="polymer-window" />}

        <div className="banknote-top">
          <span className="banknote-denom">{denom}</span>
          <span className="banknote-unit">جنيه</span>
        </div>

        <div className="banknote-landmark">{meta.landmark}</div>

        <div className="banknote-footer">
          <span className="banknote-stock">معاك: {remainingCount}</span>
          {selectedCount > 0 && (
            <span className="banknote-picked">+{selectedCount}</span>
          )}
        </div>
      </button>

      {selectedCount > 0 && (
        <button
          type="button"
          className="bill-minus-btn"
          onClick={onRemove}
          aria-label={`شيل ورقة ${denom} جنيه`}
        >
          −١
        </button>
      )}
    </div>
  );
};
