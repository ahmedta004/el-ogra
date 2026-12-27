import React, { useState } from 'react';
import { CAMPAIGN_ROUTES } from '../data/routes';
import { CharacterAvatar } from './CharacterAvatar';
import type { PlayerProfile, RouteConfig } from '../types/game';

interface TitleScreenProps {
  profile: PlayerProfile;
  onSelectRoute: (route: RouteConfig) => void;
  onStartEndless: () => void;
  onOpenKiosk: () => void;
  onResetSave: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  onSelectRoute,
  onStartEndless,
  onOpenKiosk,
  onResetSave,
}) => {
  const [showHowTo, setShowHowTo] = useState(false);

  return (
    <div className="title-screen">
      <div className="title-bg-pattern" />

      <div className="title-container">
        {/* Hero Banner */}
        <section className="hero-panel">
          <div className="hero-badge">🚐 لعبة مصرية 2D استراتيجية-كوميدية • MVP v1.2</div>
          <h1 className="game-logo">
            الأُجْـرَة
            <span className="logo-sub">الكرسي الملعون ورا السواق!</span>
          </h1>

          <p className="hero-story">
            أنت <b>كريم</b>، طالب هندسة طالع من امتحان <b>استاتيكا</b> دماغك بتلف…
            ركبت الميكروباص ومفيش غير الكرسي اللي ورا السواق!
            دلوقتي عليك تلم الأجرة، تفك ورق الـ ١٠٠ والـ ٢٠٠، تصحّي النايم في الكنبة،
            وتتعامل مع كاسيت الأسطى قبل ما توصل آخر الخط!
          </p>

          <div className="hero-cast-strip">
            <div className="cast-chip">
              <CharacterAvatar variant="karim" size={44} />
              <span>كريم (أنت)</span>
            </div>
            <div className="cast-chip">
              <CharacterAvatar variant="driver" mood="angry" size={44} />
              <span>الأسطى</span>
            </div>
            <div className="cast-chip">
              <CharacterAvatar variant="big_bill_kabini" size={44} />
              <span>بتاع الـ ١٠٠ ج</span>
            </div>
            <div className="cast-chip">
              <CharacterAvatar variant="sleeper" mood="sleep" size={44} />
              <span>النايم 💤</span>
            </div>
            <div className="cast-chip">
              <CharacterAvatar variant="monakef" mood="urgent" size={44} />
              <span>المناكف 🤨</span>
            </div>
          </div>

          <div className="hero-wallet-bar">
            <div className="wallet-stat">
              <span>👛 مصروفك الحالي:</span>
              <strong>{profile.pocketMoney} جنيه</strong>
            </div>
            <div className="wallet-stat">
              <span>🛠️ التطويرات المملوكة:</span>
              <strong>{profile.ownedUpgrades.length} من ٥</strong>
            </div>
            <button type="button" className="btn-kiosk-open" onClick={onOpenKiosk}>
              🏪 كشك عم صابر (التطويرات والمساعدات)
            </button>
            <button
              type="button"
              className="btn-howto-toggle"
              onClick={() => setShowHowTo((s) => !s)}
            >
              {showHowTo ? 'إخفاء الشرح ✕' : '📖 إزاي تلعب؟'}
            </button>
          </div>
        </section>

        {/* How-To-Play Collapsible Guide */}
        {showHowTo && (
          <section className="howto-panel">
            <div className="howto-card">
              <span className="howto-num">١</span>
              <h4>استلم الأجرة وصحّي النايمين</h4>
              <p>
                اضغط على أي راكب مدّ إيده بفلوس 💵 عشان الفلوس تنزل في حصالة حجرك.
                خلي بالك من الراكب النايم 💤 اضغط عليه عشان تصحّيه قبل ما نوصل!
              </p>
            </div>
            <div className="howto-card">
              <span className="howto-num">٢</span>
              <h4>احسب الباقي وفك الورق الكبير</h4>
              <p>
                الراكب اللي بيبعت ٥٠ أو ١٠٠ جنيه بيستنى الباقي. لو معكش فكة كفاية، استلم من
                ركاب تانيين أو اضغط <b>«✂️ فك»</b> على أي ورقة كبيرة عشان تفكها من الركاب أو الأسطى!
              </p>
            </div>
            <div className="howto-card">
              <span className="howto-num">٣</span>
              <h4>واجه مواقف الطريق وسلّم الأجرة</h4>
              <p>
                وطّي كاسيت الأسطى 🔊، فضّ خناقة الشباك 🪟، اقفش المناكف اللي بيدفع ناقص 🤨،
                وأول ما تخلّص كل الركاب اضغط <b>«سلّم الأجرة للأسطى»</b>!
              </p>
            </div>
          </section>
        )}

        {/* Campaign Days + Endless Mode Selector */}
        <section className="routes-grid-section">
          <div className="section-heading-row">
            <h2>🗺️ اختار مشوارك (طور أسبوع الامتحانات)</h2>
            <button
              type="button"
              className="btn-reset-tiny"
              onClick={onResetSave}
              title="إعادة بدء التقدم من الأول"
            >
              ↺ بدء جديد
            </button>
          </div>

          <div className="routes-cards-grid">
            {CAMPAIGN_ROUTES.map((route) => {
              const isCompleted = profile.completedDays.includes(route.dayNumber);
              return (
                <div
                  key={route.id}
                  className={`route-select-card ${isCompleted ? 'completed' : ''}`}
                >
                  <div className="route-card-top">
                    <span className={`diff-badge diff-${route.dayNumber}`}>
                      {route.difficulty}
                    </span>
                    {isCompleted && <span className="done-badge">✅ مكتمل</span>}
                  </div>

                  <h3>{route.title}</h3>
                  <p className="route-desc">{route.examContext}</p>

                  <div className="route-meta-pills">
                    <span>📍 {route.from} ⬅ {route.to}</span>
                    <span>💵 الأجرة: {route.farePerSeat} ج</span>
                    <span>👥 {route.passengerCount} راكب</span>
                    <span>🏆 مكافأة: +{route.completionReward} ج</span>
                  </div>

                  <button
                    type="button"
                    className="btn-start-route"
                    onClick={() => onSelectRoute(route)}
                  >
                    🚐 اركب ورا السواق!
                  </button>
                </div>
              );
            })}

            {/* Endless / Random Route Mode */}
            <div className="route-select-card endless-card">
              <div className="route-card-top">
                <span className="diff-badge diff-endless">لا نهائي ♾️</span>
                {profile.bestEndlessScore > 0 && (
                  <span className="done-badge">
                    🏆 أفضل نتيجة: {profile.bestEndlessScore} ج
                  </span>
                )}
              </div>

              <h3>وضع المشوار المفتوح (Endless)</h3>
              <p className="route-desc">
                خطوط عشوائية في القاهرة والجيزة وإسكندرية بأجرة متغيرة (٨، ٩، ١١، ١٣، ١٥ ج)
                وتحدي مفتوح تقدر تعيده قد ما تحب!
              </p>

              <div className="route-meta-pills">
                <span>🎲 أجرة وركاب عشوائيين</span>
                <span>⚡ مواقف طريق متصاعدة</span>
              </div>

              <button
                type="button"
                className="btn-start-endless"
                onClick={onStartEndless}
              >
                🔥 ابدأ مشوار مفتوح!
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
