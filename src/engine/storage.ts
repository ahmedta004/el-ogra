import type { PlayerProfile } from '../types/game';

const STORAGE_KEY = 'el_ogra_profile_v2_0';

export const DEFAULT_PROFILE: PlayerProfile = {
  pocketEgp: 45,
  goodwill: 25,
  ownedTools: [],
  hasNextRideChangePack: false,
  completedRouteIds: [],
  muted: false,
  paceMode: 'relaxed',
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      ownedTools: Array.isArray(parsed.ownedTools) ? parsed.ownedTools : [],
      completedRouteIds: Array.isArray(parsed.completedRouteIds)
        ? parsed.completedRouteIds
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
    // Ignore storage quota issues
  }
}

export function resetProfile(): PlayerProfile {
  const fresh = { ...DEFAULT_PROFILE };
  saveProfile(fresh);
  return fresh;
}
