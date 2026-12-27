import type { PlayerProfile } from '../types/game';

const STORAGE_KEY = 'el_ogra_profile_v1_2';

export const DEFAULT_PROFILE: PlayerProfile = {
  pocketMoney: 65,
  unlockedDay: 1,
  ownedUpgrades: [],
  hasNextRideChangePack: false,
  bestEndlessScore: 0,
  completedDays: [],
  soundEnabled: true,
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      ownedUpgrades: Array.isArray(parsed.ownedUpgrades)
        ? parsed.ownedUpgrades
        : [],
      completedDays: Array.isArray(parsed.completedDays)
        ? parsed.completedDays
        : [],
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function resetProfile(): PlayerProfile {
  const fresh = { ...DEFAULT_PROFILE };
  saveProfile(fresh);
  return fresh;
}
