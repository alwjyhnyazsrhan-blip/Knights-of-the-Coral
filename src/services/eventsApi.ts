import { supabase } from '../supabase';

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

async function resolvePlayerAuthToken(params: {
  userId: string;
  email?: string;
  name?: string;
}): Promise<string | null> {
  // Prefer an active Supabase session token when available
  try {
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      const accessToken = data?.session?.access_token;
      if (accessToken && typeof accessToken === 'string') {
        return accessToken;
      }
    }
  } catch {
    // Fall back to /api/auth/player-session
  }

  try {
    const res = await fetch('/api/auth/player-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: params.userId,
        email: params.email || undefined,
        name: params.name || undefined,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return null;
    const token = data?.playerToken || data?.token;
    return typeof token === 'string' && token.length > 0 ? token : null;
  } catch {
    return null;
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

  const token = await resolvePlayerAuthToken({
    userId: params.userId,
    email: params.email,
    name: params.name,
  });

  if (!token) {
    return { success: false, error: 'تعذر التحقق من جلسة اللاعب. أعد المحاولة.' };
  }

  try {
    const res = await fetch(`/api/events/${encodeURIComponent(cleanEventId)}/claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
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
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم أثناء استلام الجائزة.' };
  }
}
