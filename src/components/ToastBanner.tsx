import React from 'react';
import type { ToastMessage } from '../types/game';

interface ToastBannerProps {
  toast: ToastMessage | null;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast }) => {
  if (!toast) return null;

  return (
    <div className="toast-host" aria-live="polite">
      <div key={toast.id} className={`toast-pill tone-${toast.tone}`}>
        {toast.text}
      </div>
    </div>
  );
};
