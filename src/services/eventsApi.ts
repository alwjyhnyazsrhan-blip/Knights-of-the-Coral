import { supabase } from '../supabase';
import { getLocalSessionId, getOrCreateDeviceId } from './sessionManager';
import { dispatchUserAccountDeleted } from './supabaseDb';

export type GameEventType = 'reward' | 'event' | 'announcement';

export interface GameEventItem {
  id: string;
  title: string;
  description: string;
  type: GameEventType;
  badge: string;
  rewardGold: number;
  rewardGems: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  claimsCount?: number;
}

export interface ClaimEventRewardResult {
  success: boolean;
  eventId?: string;
  eventTitle?: string;
  rewardGold?: number;
  rewardGems?: number;
  gold?: number;
  gems?: number;
  claimedEventIds?: string[];
  code?: string;
  error?: string;
}

interface CachedToken {
  uid: string;
  token: string;
  expiresAt: number;
}

let cachedEventToken: CachedToken | null = null;

async function resolvePlayerAuthToken(
  params: {
    userId: string;
    email?: string;
    name?: string;
  },
  forceRefresh = false
): Promise<{ token: string | null; error?: string }> {
  const cleanUid = String(params.userId || '').trim();
  if (!cleanUid) {
    return { token: null, error: 'يرجى تسجيل الدخول أولاً لاستلام الجائزة.' };
  }

  if (
    !forceRefresh &&
    cachedEventToken &&
    cachedEventToken.uid === cleanUid &&
    cachedEventToken.expiresAt - Date.now() > 60_000
  ) {
    return { token: cachedEventToken.token };
  }

  // Prefer an active Supabase session token when available
  if (!forceRefresh) {
    try {
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const accessToken = data?.session?.access_token;
        if (accessToken && typeof accessToken === 'string') {
          return { token: accessToken };
        }
      }
    } catch {
      // Fall back to /api/auth/player-session
    }
  }

  try {
    const res = await fetch('/api/auth/player-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: cleanUid,
        sessionId: getLocalSessionId() || '',
        deviceId: getOrCreateDeviceId(),
        email: String(params.email || '').trim().toLowerCase(),
        name: String(params.name || '').trim(),
      }),
    });
    const data = await res.json().catch(() => null);

    if (
      (res.status === 401 || res.status === 404) &&
      (data?.code === 'USER_DELETED' || data?.accountDeleted === true)
    ) {
      cachedEventToken = null;
      dispatchUserAccountDeleted(cleanUid, data?.error);
      return {
        token: null,
        error: data?.error || 'تم حذف هذا الحساب من قاعدة البيانات.',
      };
    }

    const token = data?.playerToken || data?.token;
    if (!res.ok || !data?.success || typeof token !== 'string' || !token) {
      cachedEventToken = null;
      return {
        token: null,
        error: data?.error || 'تعذر التحقق من جلسة اللاعب. أعد المحاولة.',
      };
    }

    const expiresAt =
      typeof data.expiresAt === 'number' ? data.expiresAt : Date.now() + 20 * 60 * 60 * 1000;
    cachedEventToken = { uid: cleanUid, token, expiresAt };
    return { token };
  } catch {
    return { token: null, error: 'تعذر الاتصال بالخادم للتحقق من الجلسة.' };
  }
}

export async function fetchActiveGameEvents(): Promise<GameEventItem[]> {
  try {
    const res = await fetch('/api/events', { method: 'GET' });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !Array.isArray(data.events)) {
      return [];
    }
    return data.events as GameEventItem[];
  } catch {
    return [];
  }
}

export async function claimGameEventReward(params: {
  userId: string;
  email?: string;
  name?: string;
  eventId: string;
}): Promise<ClaimEventRewardResult> {
  const cleanEventId = String(params.eventId || '').trim();
  if (!cleanEventId) {
    return { success: false, error: 'معرّف الفعالية غير صالح.' };
  }
  if (!params.userId) {
    return { success: false, error: 'يرجى تسجيل الدخول أولاً لاستلام الجائزة.' };
  }

  const attemptClaim = async (forceRefresh: boolean): Promise<{ status: number; data: any } | { error: string }> => {
    const authRes = await resolvePlayerAuthToken(
      {
        userId: params.userId,
        email: params.email,
        name: params.name,
      },
      forceRefresh
    );
    if (!authRes.token) {
      return { error: authRes.error || 'تعذر التحقق من جلسة اللاعب. أعد المحاولة.' };
    }

    try {
      const res = await fetch(`/api/events/${encodeURIComponent(cleanEventId)}/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authRes.token}`,
        },
      });
      const data = await res.json().catch(() => null);
      return { status: res.status, data };
    } catch {
      return { error: 'تعذر الاتصال بالخادم أثناء استلام الجائزة.' };
    }
  };

  let result = await attemptClaim(false);
  if ('error' in result) {
    return { success: false, error: result.error };
  }

  // If the cached or Supabase token was rejected as 401, refresh the player-session token once and retry
  if (result.status === 401 && result.data?.code !== 'USER_DELETED') {
    cachedEventToken = null;
    result = await attemptClaim(true);
    if ('error' in result) {
      return { success: false, error: result.error };
    }
  }

  const { status, data } = result;
  if (status < 200 || status >= 300 || !data?.success) {
    if (
      (status === 401 || status === 404) &&
      (data?.code === 'USER_DELETED' || data?.accountDeleted === true)
    ) {
      cachedEventToken = null;
      dispatchUserAccountDeleted(params.userId.trim(), data?.error);
    }
    return {
      success: false,
      code: data?.code,
      error: data?.error || 'تعذر استلام الجائزة حالياً.',
    };
  }

  return {
    success: true,
    eventId: data.eventId,
    eventTitle: data.eventTitle,
    rewardGold: Number(data.rewardGold) || 0,
    rewardGems: Number(data.rewardGems) || 0,
    gold: typeof data.gold === 'number' ? data.gold : undefined,
    gems: typeof data.gems === 'number' ? data.gems : undefined,
    claimedEventIds: Array.isArray(data.claimedEventIds) ? data.claimedEventIds : undefined,
  };
}
