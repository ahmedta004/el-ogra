import React from 'react';
import { CharacterAvatar } from './CharacterAvatar';
import type { PlayerProfile, RouteConfig } from '../types/game';

interface BriefingScreenProps {
  route: RouteConfig;
  profile: PlayerProfile;
  onStartRide: () => void;
  onBack: () => void;
  onOpenKiosk: () => void;
}

export const BriefingScreen: React.FC<BriefingScreenProps> = ({
  route,
  profile,
  onStartRide,
  onBack,
  onOpenKiosk,
}) => {
  return (
    <div className="modal-page-screen">
      <div className="briefing-card">
        <div className="briefing-header">
          <span className="briefing-sticker">✨ {route.driverSticker} ✨</span>
          <h2>{route.title}</h2>
          <p className="briefing-context">{route.examContext}</p>
        </div>

        <div className="driver-brief-box">
          <CharacterAvatar variant="driver" mood="normal" size={62} />
          <div>
            <strong>{route.driverName} بيقولك:</strong>
            <blockquote>{route.introDialogue}</blockquote>
          </div>
        </div>

        <div className="briefing-stats-grid">
          <div className="b-stat">
            <span>خط السير</span>
            <strong>{route.from} ⬅ {route.to}</strong>
          </div>
          <div className="b-stat">
            <span>أجرة النفر</span>
            <strong className="text-amber">{route.farePerSeat} جنيه</strong>
          </div>
          <div className="b-stat">
            <span>عدد الركاب</span>
            <strong>{route.passengerCount} راكب</strong>
          </div>
          <div className="b-stat">
            <span>وقت المشوار</span>
            <strong>{route.durationSec} ثانية</strong>
          </div>
        </div>

        {/* Active Perks Strip */}
        <div className="active-perks-box">
          <span>🎒 تجهيزاتك للمشوار ده:</span>
          <div className="perk-tags">
            {profile.ownedUpgrades.includes('casio_calculator') && (
              <span className="perk-pill">🧮 آلة Casio</span>
            )}
            {profile.ownedUpgrades.includes('abdo_helper') && (
              <span className="perk-pill">🤝 صاحبك عبده</span>
            )}
            {profile.hasNextRideChangePack && (
              <span className="perk-pill gold">🪙 باقة فكة من الكشك</span>
            )}
            {profile.ownedUpgrades.includes('peer_break_charm') && (
              <span className="perk-pill">🔄 ٥ فكّات مجانية</span>
            )}
            {profile.ownedUpgrades.includes('driver_tea') && (
              <span className="perk-pill">🍵 شاي للأسطى</span>
            )}
            {profile.ownedUpgrades.includes('turkish_coffee') && (
              <span className="perk-pill">☕ قهوة فوقان</span>
            )}
            {profile.ownedUpgrades.length === 0 && !profile.hasNextRideChangePack && (
              <span className="perk-pill muted">معكش مساعدات لسه — تقدر تزور كشك عم صابر!</span>
            )}
          </div>
        </div>

        <div className="briefing-actions">
          <button type="button" className="btn-start-route big" onClick={onStartRide}>
            🚐 توكّل على الله واطلع!
          </button>
          <button type="button" className="btn-kiosk-open" onClick={onOpenKiosk}>
            🏪 جهّز من كشك عم صابر ({profile.pocketMoney} ج)
          </button>
          <button type="button" className="btn-ghost-neutral" onClick={onBack}>
            رجوع
          </button>
        </div>
      </div>
    </div>
  );
};
