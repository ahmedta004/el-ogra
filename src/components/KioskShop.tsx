import React from 'react';
import { KIOSK_TOOLS } from '../data/upgrades';
import type { PlayerProfile, ToolUpgrade } from '../types/game';

interface KioskShopProps {
  profile: PlayerProfile;
  onBuyTool: (tool: ToolUpgrade) => void;
  onBack: () => void;
}

export const KioskShop: React.FC<KioskShopProps> = ({
  profile,
  onBuyTool,
  onBack,
}) => {
  return (
    <div className="modal-shell">
      <div className="hazard-stripe" />
      <main className="kiosk-box">
        <header className="kiosk-top">
          <div>
            <span className="kiosk-tag">🏪 الموقف — عدة الشغل الحقيقية</span>
            <h2>كشك عم صابر</h2>
            <p>
              كل الخطوط تقدر تكسبها من غير أي أدوات — بس دي عدة حقيقية تسهل
              حياتك ورا السواق!
            </p>
          </div>
          <div className="kiosk-wallet">
            <span>👛 مصروفك</span>
            <strong>{profile.pocketEgp} جنيه</strong>
          </div>
        </header>

        <div className="kiosk-grid">
          {KIOSK_TOOLS.map((tool) => {
            const owned = tool.repeatable
              ? profile.hasNextRideChangePack
              : profile.ownedTools.includes(tool.id);
            const canAfford = profile.pocketEgp >= tool.priceEgp;

            return (
              <div
                key={tool.id}
                className={`kiosk-card ${owned ? 'owned' : ''}`}
              >
                <div className="kiosk-card-top">
                  <span className="kiosk-icon">{tool.icon}</span>
                  <span className={`kiosk-badge ${owned ? 'owned' : ''}`}>
                    {owned ? '✅ جاهزة معاك' : tool.badge}
                  </span>
                </div>
                <h3>{tool.name}</h3>
                <div className="kiosk-sub">{tool.subtitle}</div>
                <p className="kiosk-desc">{tool.description}</p>
                <button
                  type="button"
                  disabled={owned || !canAfford}
                  onClick={() => onBuyTool(tool)}
                  className="btn-kiosk-buy"
                >
                  {owned
                    ? '✅ في شنطتك'
                    : canAfford
                      ? `اشترِ بـ ${tool.priceEgp} جنيه`
                      : `محتاج ${tool.priceEgp} جنيه`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="kiosk-bottom">
          <button type="button" onClick={onBack} className="btn-tray-amber">
            ⬅ رجوع
          </button>
        </div>
      </main>
    </div>
  );
};
