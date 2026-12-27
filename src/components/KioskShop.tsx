import React from 'react';
import { KIOSK_UPGRADES } from '../data/upgrades';
import type { PlayerProfile, UpgradeDefinition } from '../types/game';

interface KioskShopProps {
  profile: PlayerProfile;
  onBuyUpgrade: (upgrade: UpgradeDefinition) => void;
  onBack: () => void;
}

export const KioskShop: React.FC<KioskShopProps> = ({
  profile,
  onBuyUpgrade,
  onBack,
}) => {
  return (
    <div className="modal-page-screen">
      <div className="kiosk-container">
        <header className="kiosk-header">
          <div>
            <span className="kiosk-eyebrow">🏪 موقف الميكروباص</span>
            <h2>كشك عم صابر — مساعدات وفكة قبل ما تركب!</h2>
            <p>
              «صباح الفل يا بشمهندس! جهّز نفسك قبل ما تلبس ورا السواق تاني!»
            </p>
          </div>
          <div className="kiosk-wallet-badge">
            <span>👛 مصروفك</span>
            <strong>{profile.pocketMoney} جنيه</strong>
          </div>
        </header>

        <div className="upgrades-grid">
          {KIOSK_UPGRADES.map((u) => {
            const owned = u.repeatable
              ? profile.hasNextRideChangePack
              : profile.ownedUpgrades.includes(u.id);
            const canAfford = profile.pocketMoney >= u.price;

            return (
              <div
                key={u.id}
                className={`upgrade-card ${owned ? 'owned' : ''}`}
              >
                <div className="upgrade-top-row">
                  <span className="upgrade-icon">{u.icon}</span>
                  <span className={`upgrade-badge ${owned ? 'owned' : ''}`}>
                    {owned ? '✅ جاهز معاك' : u.badge}
                  </span>
                </div>

                <h3>{u.name}</h3>
                <div className="upgrade-sub">{u.subtitle}</div>
                <p className="upgrade-desc">{u.description}</p>

                <button
                  type="button"
                  className="btn-buy-upgrade"
                  disabled={owned || !canAfford}
                  onClick={() => onBuyUpgrade(u)}
                >
                  {owned
                    ? '✅ تم التجهيز'
                    : canAfford
                    ? `اشترِ بـ ${u.price} جنيه`
                    : `محتاج ${u.price} جنيه`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="kiosk-footer">
          <button type="button" className="btn-start-route" onClick={onBack}>
            ⬅ رجوع للموقف
          </button>
        </div>
      </div>
    </div>
  );
};
