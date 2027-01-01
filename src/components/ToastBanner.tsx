import React from 'react';
import { X } from 'lucide-react';
import type { ToastMessage } from '../types/game';

interface ToastBannerProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
  onHoverChange: (hovered: boolean) => void;
}

/**
 * Non-overwriting stacked comedy & event toast feed.
 * Pauses auto-dismiss while hovered so calm readers never miss a joke!
 */
export const ToastBanner: React.FC<ToastBannerProps> = ({
  toasts,
  onDismiss,
  onHoverChange,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="toast-host"
      aria-live="polite"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && window.matchMedia('(hover: hover)').matches) onHoverChange(true);
      }}
      onPointerLeave={() => onHoverChange(false)}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast-pill tone-${toast.tone} cat-${toast.category}`}
          onClick={() => onDismiss(toast.id)}
          title="اضغط لإغلاق الإشعار (أو قف بالماوس عشان تقراه براحتك)"
        >
          <span className="toast-text">{toast.text}</span>
          <button
            type="button"
            className="toast-close-btn"
            aria-label="إغلاق"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss(toast.id);
            }}
          >
            <X size={13} />
          </button>
          <span
            className="toast-progress-bar"
            style={{ animationDuration: `${toast.durationMs}ms` }}
          />
        </div>
      ))}
    </div>
  );
};
