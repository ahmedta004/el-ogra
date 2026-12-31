import React from 'react';
import { Play, Sparkles, ShieldAlert, Coins, Users, Store, RotateCcw } from 'lucide-react';
import { ROUTES } from '../data/routes';
import { formatEGP } from '../engine/money';
import type { PaceMode, PlayerProfile } from '../types/game';

interface StartScreenProps {
  profile: PlayerProfile;
  onSelectRoute: (routeId: string) => void;
  onStartShift: () => void;
  onOpenKiosk: () => void;
  onChangePaceMode: (mode: PaceMode) => void;
  onResetProfile: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  profile,
  onSelectRoute,
  onStartShift,
  onOpenKiosk,
  onChangePaceMode,
  onResetProfile,
}) => {
  return (
    <div className="start-screen">
      <div className="hazard-stripe" />

      <main className="start-container">
        {/* Hero Banner */}
        <section className="start-hero">
          <div className="start-hero-content">
            <div className="start-eyebrow-row">
              <span className="start-badge">🚐 الكرسي اللي ورا السواق • v2.0</span>
              <span className="start-badge subtle">14 راكب (+خدو بس!)</span>
            </div>

            <h1 className="start-title">
              لمّ الأُجْـرَة — <span>El Ogra</span>
            </h1>

            <p className="start-desc">
              أنت <b>سامي</b>، طالب هندسة طالع من امتحانات الفاينال ومضطر تقعد في{' '}
              <b>كرسي #3 ورا السواق</b>! لمّ الأجرة بالمليم والنص جنيه، ارفض الورق
              المقطوع ببلاستر، صحّي النايمين، وطّي كاسيت المهرجانات،{' '}
              <b>ومتنساش تدفع أجرة نفسك قبل جرد السواق!</b>
            </p>

            {/* Persistent Wallet & Goodwill Strip */}
            <div className="start-profile-strip">
              <div className="prof-chip">
                <span>👛 مصروفك:</span>
                <strong className="text-amber">{profile.pocketEgp} جنيه</strong>
              </div>
              <div className="prof-chip">
                <span>🤝 سمعة الجدعنة:</span>
                <strong className="text-emerald">{Math.round(profile.goodwill)}</strong>
              </div>
              <button
                type="button"
                onClick={onOpenKiosk}
                className="btn-kiosk-pill"
              >
                <Store size={15} />
                <span>كشك عم صابر ({profile.ownedTools.length} من 3 أدوات)</span>
              </button>
              <button
                type="button"
                onClick={onResetProfile}
                className="btn-reset-pill"
                title="إعادة بدء التقدم من الصفر"
              >
                <RotateCcw size={13} />
                <span>بدء جديد</span>
              </button>
            </div>

            {/* Pace Mode Switch (Relaxed vs Fast Arcade) */}
            <div className="pace-switch-row">
              <span className="pace-label">إيقاع اللعب:</span>
              <div className="pace-pills">
                <button
                  type="button"
                  onClick={() => onChangePaceMode('relaxed')}
                  className={`pace-btn ${profile.paceMode === 'relaxed' ? 'active' : ''}`}
                >
                  😌 على مهلك (موزون للقراءة)
                </button>
                <button
                  type="button"
                  onClick={() => onChangePaceMode('fast')}
                  className={`pace-btn ${profile.paceMode === 'fast' ? 'active' : ''}`}
                >
                  ⚡ سريع (تحدي الموقف)
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartShift}
            className="btn-shift-cta"
          >
            <Play size={20} fill="currentColor" />
            <div>
              <strong>ابدأ أسبوع الامتحانات</strong>
              <small>٥ مشاوير متصاعدة • يومية شغّال</small>
            </div>
          </button>
        </section>

        {/* 4 Crisp Quick Rules */}
        <section className="quick-rules-grid">
          <div className="rule-mini-card">
            <Coins size={18} className="text-amber shrink-0" />
            <div>
              <strong>احسب بالمليم والنص</strong>
              <p>كوّن الباقي من الدرج أو دوس «ثانية هدّيك الباقي» لو ناقصك فكة.</p>
            </div>
          </div>
          <div className="rule-mini-card">
            <ShieldAlert size={18} className="text-rose shrink-0" />
            <div>
              <strong>اقفش الورق المقطوع</strong>
              <p>لو الورقة مقطوعة أو ملزوقة ببلاستر رجّعها فوراً قبل الجرد.</p>
            </div>
          </div>
          <div className="rule-mini-card">
            <Users size={18} className="text-sky shrink-0" />
            <div>
              <strong>صحّي النايم وادفع لنفسك!</strong>
              <p>النايم دوس عليه مرتين… ومتنساش كرسيك #3 وإلا السواق هيقفشك!</p>
            </div>
          </div>
          <div className="rule-mini-card">
            <Sparkles size={18} className="text-emerald shrink-0" />
            <div>
              <strong>الجدعنة بتجيب فكة!</strong>
              <p>رجّع فلوس الحاج وشغّل الفلاش في المطب عشان الركاب يفكولك مجاناً.</p>
            </div>
          </div>
        </section>

        {/* 5 Routes Picker */}
        <section className="routes-section">
          <div className="routes-head">
            <h2>أو اختار خط ومشوار محدد:</h2>
            <span className="hotline-note">
              الشكاوى على الخط الساخن <b dir="ltr">114</b>
            </span>
          </div>

          <div className="routes-grid">
            {ROUTES.map((route) => {
              const completed = profile.completedRouteIds.includes(route.id);
              return (
                <button
                  key={route.id}
                  data-testid={`route-${route.id}`}
                  type="button"
                  onClick={() => onSelectRoute(route.id)}
                  className={`route-tile ${completed ? 'is-completed' : ''}`}
                >
                  <div className="route-tile-top">
                    <div>
                      <h3>{route.name}</h3>
                      <p className="route-sub">{route.subtitle}</p>
                    </div>
                    <span className={`tone-pill tone-${route.difficultyTone}`}>
                      {completed ? '✅ ' : ''}
                      {route.difficultyLabel}
                    </span>
                  </div>

                  <p className="route-desc">{route.description}</p>

                  <div className="route-tile-footer">
                    <div className="route-fare-group">
                      <span className="fare-chip">
                        <b dir="ltr">{formatEGP(route.fareHalves)}</b> جنيه
                      </span>
                      {route.hasHalfPound && (
                        <span className="half-chip">فكة 0.5</span>
                      )}
                      {route.extraPassengerEnabled && (
                        <span className="extra-chip">خدو بس!</span>
                      )}
                    </div>
                    <span className="go-arrow">اطلع المشوار ←</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
