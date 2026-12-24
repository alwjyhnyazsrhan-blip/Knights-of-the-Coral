import { FishFreshnessState } from '../types';

export const FISH_FRESHNESS_DECAY_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
export const FISH_FRESHNESS_DECAY_STEP_PCT = 1; // -1% every 1 hour
export const FISH_FREEZE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

export const createDefaultFishFreshnessState = (nowMs: number = Date.now()): FishFreshnessState => ({
  anchorTime: Number.isFinite(nowMs) ? nowMs : Date.now(),
  anchorFreshness: 100,
  isFrozen: false,
});

export const normalizeFishFreshnessState = (
  raw: unknown,
  fallbackNowMs: number = Date.now()
): FishFreshnessState => {
  const safeNow = Number.isFinite(fallbackNowMs) ? fallbackNowMs : Date.now();
  if (!raw || typeof raw !== 'object') {
    return createDefaultFishFreshnessState(safeNow);
  }
  const obj = raw as Record<string, unknown>;
  const anchorTime =
    typeof obj.anchorTime === 'number' && Number.isFinite(obj.anchorTime) && obj.anchorTime > 0
      ? obj.anchorTime
      : safeNow;
  const anchorFreshness =
    typeof obj.anchorFreshness === 'number' && Number.isFinite(obj.anchorFreshness)
      ? Math.max(0, Math.min(100, Math.round(obj.anchorFreshness)))
      : 100;
  const isFrozen = Boolean(obj.isFrozen);
  const freezeExpiresAt =
    typeof obj.freezeExpiresAt === 'number' && Number.isFinite(obj.freezeExpiresAt) && obj.freezeExpiresAt > 0
      ? obj.freezeExpiresAt
      : undefined;

  return freezeExpiresAt !== undefined
    ? { anchorTime, anchorFreshness, isFrozen, freezeExpiresAt }
    : { anchorTime, anchorFreshness, isFrozen };
};

export interface FishFreshnessMetrics {
  freshnessPct: number;
  isFrozen: boolean;
  nextDecayInMs: number;
  decayedIntervals: number;
  freezeRemainingMs: number;
  freezeExpiresAt: number;
}

export const computeFishFreshnessMetrics = (
  state: FishFreshnessState | null | undefined,
  totalFishCount: number,
  nowMs: number = Date.now()
): FishFreshnessMetrics => {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeState = normalizeFishFreshnessState(state, safeNow);
  const hasTimedFreeze = typeof safeState.freezeExpiresAt === 'number' && safeState.freezeExpiresAt > 0;
  const isFreezeActive = safeState.isFrozen && (!hasTimedFreeze || safeNow < (safeState.freezeExpiresAt as number));
  const freezeRemainingMs =
    isFreezeActive && hasTimedFreeze ? Math.max(0, (safeState.freezeExpiresAt as number) - safeNow) : 0;
  const effectiveFreezeExpiresAt = isFreezeActive && hasTimedFreeze ? (safeState.freezeExpiresAt as number) : 0;

  if (totalFishCount <= 0) {
    return {
      freshnessPct: 100,
      isFrozen: isFreezeActive,
      nextDecayInMs: 0,
      decayedIntervals: 0,
      freezeRemainingMs,
      freezeExpiresAt: effectiveFreezeExpiresAt,
    };
  }

  if (isFreezeActive) {
    return {
      freshnessPct: safeState.anchorFreshness,
      isFrozen: true,
      nextDecayInMs: 0,
      decayedIntervals: 0,
      freezeRemainingMs,
      freezeExpiresAt: effectiveFreezeExpiresAt,
    };
  }

  // When a timed freeze has expired, freshness decay starts from freezeExpiresAt
  const decayStartTime =
    safeState.isFrozen && hasTimedFreeze && safeNow >= (safeState.freezeExpiresAt as number)
      ? (safeState.freezeExpiresAt as number)
      : safeState.anchorTime;

  const elapsedMs = Math.max(0, safeNow - decayStartTime);
  const decayedIntervals = Math.floor(elapsedMs / FISH_FRESHNESS_DECAY_INTERVAL_MS);
  const freshnessPct = Math.max(
    0,
    Math.min(100, safeState.anchorFreshness - decayedIntervals * FISH_FRESHNESS_DECAY_STEP_PCT)
  );
  const nextDecayInMs =
    freshnessPct > 0
      ? FISH_FRESHNESS_DECAY_INTERVAL_MS - (elapsedMs % FISH_FRESHNESS_DECAY_INTERVAL_MS)
      : 0;

  return {
    freshnessPct,
    isFrozen: false,
    nextDecayInMs,
    decayedIntervals,
    freezeRemainingMs: 0,
    freezeExpiresAt: 0,
  };
};

export const activateFishFreezeCard = (
  state: FishFreshnessState | null | undefined,
  totalFishCount: number,
  nowMs: number = Date.now(),
  durationMs: number = FISH_FREEZE_DURATION_MS
): FishFreshnessState => {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeDuration = Math.max(1000, Number(durationMs) || FISH_FREEZE_DURATION_MS);
  const metrics = computeFishFreshnessMetrics(state, totalFishCount, safeNow);
  const baseExpiry = metrics.isFrozen && metrics.freezeExpiresAt > safeNow ? metrics.freezeExpiresAt : safeNow;

  return {
    anchorTime: safeNow,
    anchorFreshness: totalFishCount <= 0 ? 100 : metrics.freshnessPct,
    isFrozen: true,
    freezeExpiresAt: baseExpiry + safeDuration,
  };
};

export const toggleFishFreezeState = (
  state: FishFreshnessState | null | undefined,
  totalFishCount: number,
  nowMs: number = Date.now()
): FishFreshnessState => {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const metrics = computeFishFreshnessMetrics(state, totalFishCount, safeNow);
  if (metrics.isFrozen) {
    return {
      anchorTime: safeNow,
      anchorFreshness: metrics.freshnessPct,
      isFrozen: false,
    };
  }
  return {
    anchorTime: safeNow,
    anchorFreshness: metrics.freshnessPct,
    isFrozen: true,
    freezeExpiresAt: safeNow + FISH_FREEZE_DURATION_MS,
  };
};

export const applyFishAddedToFreshnessState = (
  state: FishFreshnessState | null | undefined,
  previousTotalFish: number,
  addedFishAmount: number,
  nowMs: number = Date.now()
): FishFreshnessState => {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeState = normalizeFishFreshnessState(state, safeNow);
  const hasTimedFreeze = typeof safeState.freezeExpiresAt === 'number' && safeState.freezeExpiresAt > 0;
  const isFreezeActive = safeState.isFrozen && (!hasTimedFreeze || safeNow < (safeState.freezeExpiresAt as number));
  const freezePatch = isFreezeActive
    ? hasTimedFreeze
      ? { isFrozen: true, freezeExpiresAt: safeState.freezeExpiresAt }
      : { isFrozen: true }
    : { isFrozen: false };

  const safeAdded = Math.max(0, Math.round(addedFishAmount));
  if (safeAdded <= 0) {
    return {
      anchorTime: safeState.anchorTime,
      anchorFreshness: safeState.anchorFreshness,
      ...freezePatch,
    };
  }

  const safePrev = Math.max(0, Math.round(previousTotalFish));
  if (safePrev <= 0) {
    return {
      anchorTime: safeNow,
      anchorFreshness: 100,
      ...freezePatch,
    };
  }

  const currentMetrics = computeFishFreshnessMetrics(safeState, safePrev, safeNow);
  const blended = Math.max(
    0,
    Math.min(100, Math.round((safePrev * currentMetrics.freshnessPct + safeAdded * 100) / (safePrev + safeAdded)))
  );

  return {
    anchorTime: safeNow,
    anchorFreshness: blended,
    ...freezePatch,
  };
};

export const applyFishRemovedToFreshnessState = (
  state: FishFreshnessState | null | undefined,
  remainingFishCount: number,
  nowMs: number = Date.now()
): FishFreshnessState => {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeState = normalizeFishFreshnessState(state, safeNow);
  const hasTimedFreeze = typeof safeState.freezeExpiresAt === 'number' && safeState.freezeExpiresAt > 0;
  const isFreezeActive = safeState.isFrozen && (!hasTimedFreeze || safeNow < (safeState.freezeExpiresAt as number));
  const freezePatch = isFreezeActive
    ? hasTimedFreeze
      ? { isFrozen: true, freezeExpiresAt: safeState.freezeExpiresAt }
      : { isFrozen: true }
    : { isFrozen: false };

  if (remainingFishCount <= 0) {
    return {
      anchorTime: safeNow,
      anchorFreshness: 100,
      ...freezePatch,
    };
  }
  return safeState;
};

export const applyFreshnessToGoldValue = (
  grossGold: number,
  freshnessPct: number
): { grossGold: number; netGold: number; freshnessPenalty: number } => {
  const safeGross = Math.max(0, Math.round(grossGold));
  const clampedPct = Math.max(0, Math.min(100, Number(freshnessPct) || 0));
  const netGold = Math.max(0, Math.round(safeGross * (clampedPct / 100)));
  const freshnessPenalty = Math.max(0, safeGross - netGold);
  return {
    grossGold: safeGross,
    netGold,
    freshnessPenalty,
  };
};
