import React, { useEffect, useState } from 'react';
import { CAMPAIGN_ROUTES, generateEndlessRoute } from './data/routes';
import { soundEngine } from './engine/soundEngine';
import { loadProfile, resetProfile, saveProfile } from './engine/storage';
import { BriefingScreen } from './components/BriefingScreen';
import { GameBoard } from './components/GameBoard';
import { KioskShop } from './components/KioskShop';
import { SummaryScreen } from './components/SummaryScreen';
import { TitleScreen } from './components/TitleScreen';
import type {
  PlayerProfile,
  RouteConfig,
  ScreenMode,
  TripSummary,
  UpgradeDefinition,
} from './types/game';

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [returnScreenFromKiosk, setReturnScreenFromKiosk] =
    useState<ScreenMode>('title');
  const [activeRoute, setActiveRoute] = useState<RouteConfig>(CAMPAIGN_ROUTES[0]);
  const [endlessRound, setEndlessRound] = useState(1);
  const [lastSummary, setLastSummary] = useState<TripSummary | null>(null);
  const [rideSeed, setRideSeed] = useState(1);

  useEffect(() => {
    soundEngine.setEnabled(profile.soundEnabled);
    saveProfile(profile);
  }, [profile]);

  const handleSelectRoute = (route: RouteConfig) => {
    setActiveRoute(route);
    setScreen('briefing');
  };

  const handleStartEndless = () => {
    const nextRoute = generateEndlessRoute(endlessRound);
    setActiveRoute(nextRoute);
    setScreen('briefing');
  };

  const handleStartRide = () => {
    soundEngine.playSfx('horn');
    setRideSeed((s) => s + 1);
    setScreen('playing');
  };

  const handleFinishTrip = (summary: TripSummary) => {
    setLastSummary(summary);
    setProfile((prev) => {
      const nextPocket = Math.max(15, prev.pocketMoney + summary.netPocketDelta);
      const completedDays =
        summary.won &&
        activeRoute.id !== 'endless' &&
        !prev.completedDays.includes(activeRoute.dayNumber)
          ? [...prev.completedDays, activeRoute.dayNumber]
          : prev.completedDays;

      const unlockedDay =
        summary.won && activeRoute.id !== 'endless'
          ? Math.max(prev.unlockedDay, activeRoute.dayNumber + 1)
          : prev.unlockedDay;

      const bestEndlessScore =
        activeRoute.id === 'endless' && summary.won
          ? Math.max(prev.bestEndlessScore, Math.max(0, summary.netPocketDelta))
          : prev.bestEndlessScore;

      return {
        ...prev,
        pocketMoney: nextPocket,
        unlockedDay,
        completedDays,
        bestEndlessScore,
        hasNextRideChangePack: false, // consumed on this ride
      };
    });
    setScreen('summary');
  };

  const handleBuyUpgrade = (u: UpgradeDefinition) => {
    setProfile((prev) => {
      if (prev.pocketMoney < u.price) return prev;
      if (u.repeatable) {
        if (prev.hasNextRideChangePack) return prev;
        soundEngine.playSfx('coin');
        return {
          ...prev,
          pocketMoney: prev.pocketMoney - u.price,
          hasNextRideChangePack: true,
        };
      }
      if (prev.ownedUpgrades.includes(u.id)) return prev;
      soundEngine.playSfx('success');
      return {
        ...prev,
        pocketMoney: prev.pocketMoney - u.price,
        ownedUpgrades: [...prev.ownedUpgrades, u.id],
      };
    });
  };

  const handleNextDay = () => {
    if (activeRoute.id === 'endless') {
      const nextRound = endlessRound + 1;
      setEndlessRound(nextRound);
      setActiveRoute(generateEndlessRoute(nextRound));
      setScreen('briefing');
      return;
    }
    const nextCampaign = CAMPAIGN_ROUTES.find(
      (r) => r.dayNumber === activeRoute.dayNumber + 1
    );
    if (nextCampaign) {
      setActiveRoute(nextCampaign);
      setScreen('briefing');
    } else {
      handleStartEndless();
    }
  };

  const openKioskFrom = (from: ScreenMode) => {
    setReturnScreenFromKiosk(from);
    setScreen('kiosk');
  };

  const handleToggleSound = () => {
    setProfile((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  };

  const handleResetSave = () => {
    const fresh = resetProfile();
    setProfile(fresh);
    setEndlessRound(1);
  };

  if (screen === 'title') {
    return (
      <TitleScreen
        profile={profile}
        onSelectRoute={handleSelectRoute}
        onStartEndless={handleStartEndless}
        onOpenKiosk={() => openKioskFrom('title')}
        onResetSave={handleResetSave}
      />
    );
  }

  if (screen === 'briefing') {
    return (
      <BriefingScreen
        route={activeRoute}
        profile={profile}
        onStartRide={handleStartRide}
        onBack={() => setScreen('title')}
        onOpenKiosk={() => openKioskFrom('briefing')}
      />
    );
  }

  if (screen === 'kiosk') {
    return (
      <KioskShop
        profile={profile}
        onBuyUpgrade={handleBuyUpgrade}
        onBack={() => setScreen(returnScreenFromKiosk)}
      />
    );
  }

  if (screen === 'summary' && lastSummary) {
    const hasNextCampaign =
      activeRoute.id === 'endless' ||
      CAMPAIGN_ROUTES.some((r) => r.dayNumber === activeRoute.dayNumber + 1);
    return (
      <SummaryScreen
        summary={lastSummary}
        pocketMoneyAfter={profile.pocketMoney}
        hasNextCampaignDay={hasNextCampaign}
        onNextDay={handleNextDay}
        onRetry={handleStartRide}
        onOpenKiosk={() => openKioskFrom('summary')}
        onBackHome={() => setScreen('title')}
      />
    );
  }

  return (
    <GameBoard
      key={`${activeRoute.id}_${rideSeed}`}
      route={activeRoute}
      profile={profile}
      onFinishTrip={handleFinishTrip}
      onExitToMenu={() => {
        soundEngine.stopCassetteLoop();
        setScreen('title');
      }}
      onToggleSound={handleToggleSound}
    />
  );
};

export default App;
