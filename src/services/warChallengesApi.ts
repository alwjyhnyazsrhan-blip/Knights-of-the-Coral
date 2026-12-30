import { supabase } from '../supabase';
import { getLocalSessionId, getOrCreateDeviceId } from './sessionManager';
import { dispatchUserAccountDeleted } from './supabaseDb';

export type WarChallengeStatus = 'open' | 'prep' | 'war' | 'finished' | 'cancelled';

export interface WarChallengeItem {
  id: string;
  status: WarChallengeStatus;
  note: string;
  challengerId: string;
  challengerName: string;
  challengerAvatar: string;
  opponentId: string | null;
  opponentName: string | null;
  opponentAvatar: string | null;
  createdAt: string;
  acceptedAt: string | null;
  prepEndsAt: string | null;
  warStartsAt: string | null;
  warEndsAt: string | null;
  finishedAt: string | null;
  restEndsAt: string | null;
  challengerGemsSpent: number;
  opponentGemsSpent: number;
  challengerGoldSpent: number;
  opponentGoldSpent: number;
  totalGemsSpent: number;
  totalGoldSpent: number;
  prizePoolGems: number;
  winnerId: string | null;
  winnerName: string | null;
  loserId: string | null;
  loserName: string | null;
  isDraw: boolean;
  prizeClaimedBy: string[];
}

export interface WarChallengesListResult {
  success: boolean;
  challenges: WarChallengeItem[];
  myCooldownEndsAt: string | null;
  myActiveChallengeId: string | null;
  error?: string;
}

export interface WarChallengeMutationResult {
  success: boolean;
  challenge?: WarChallengeItem;
  myCooldownEndsAt?: string | null;
  prizeGems?: number;
  newGems?: number;
  message?: string;
  error?: string;
}

interface AuthUserLite {
  userId: string;
  email?: string;
  name?: string;
}

interface CachedToken {
  uid: string;
  token: string;
  expiresAt: number;
}

let cachedWarToken: CachedToken | null = null;

async function resolvePlayerAuthToken(
  params: AuthUserLite,
  forceRefresh = false
): Promise<{ token: string | null; error?: string }> {
  const cleanUid = String(params.userId || '').trim();
  if (!cleanUid) {
    return { token: null, error: 'يرجى تسجيل الدخول أولاً.' };
  }

  if (
    !forceRefresh &&
    cachedWarToken &&
    cachedWarToken.uid === cleanUid &&
    cachedWarToken.expiresAt - Date.now() > 60_000
  ) {
    return { token: cachedWarToken.token };
  }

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
      cachedWarToken = null;
      dispatchUserAccountDeleted(cleanUid, data?.error);
      return { token: null, error: data?.error || 'تم حذف هذا الحساب من قاعدة البيانات.' };
    }

    const token = data?.playerToken || data?.token;
    if (!res.ok || !data?.success || typeof token !== 'string' || !token) {
      cachedWarToken = null;
      return { token: null, error: data?.error || 'تعذر التحقق من جلسة اللاعب. أعد المحاولة.' };
    }

    const expiresAt =
      typeof data.expiresAt === 'number' ? data.expiresAt : Date.now() + 20 * 60 * 60 * 1000;
    cachedWarToken = { uid: cleanUid, token, expiresAt };
    return { token };
  } catch {
    return { token: null, error: 'تعذر الاتصال بالخادم للتحقق من الجلسة.' };
  }
}

async function authedRequest(
  user: AuthUserLite,
  url: string,
  init: { method: 'GET' | 'POST'; body?: unknown }
): Promise<{ status: number; data: any } | { error: string }> {
  const sendOnce = async (forceRefresh: boolean) => {
    const authRes = await resolvePlayerAuthToken(user, forceRefresh);
    if (!authRes.token) {
      return { error: authRes.error || 'تعذر التحقق من جلسة اللاعب.' };
    }
    try {
      const res = await fetch(url, {
        method: init.method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authRes.token}`,
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
      const data = await res.json().catch(() => null);
      return { status: res.status, data };
    } catch {
      return { error: 'تعذر الاتصال بالخادم. أعد المحاولة.' };
    }
  };

  let result = await sendOnce(false);
  if ('error' in result) return result;

  if (result.status === 401 && result.data?.code !== 'USER_DELETED') {
    cachedWarToken = null;
    result = await sendOnce(true);
    if ('error' in result) return result;
  }

  if (
    (result.status === 401 || result.status === 404) &&
    (result.data?.code === 'USER_DELETED' || result.data?.accountDeleted === true)
  ) {
    cachedWarToken = null;
    dispatchUserAccountDeleted(user.userId.trim(), result.data?.error);
  }

  return result;
}

export async function fetchWarChallenges(viewer?: AuthUserLite): Promise<WarChallengesListResult> {
  try {
    const headers: Record<string, string> = {};
    if (viewer?.userId) {
      const authRes = await resolvePlayerAuthToken(viewer, false);
      if (authRes.token) {
        headers.Authorization = `Bearer ${authRes.token}`;
      }
    }
    const res = await fetch('/api/war-challenges', { method: 'GET', headers });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        challenges: [],
        myCooldownEndsAt: null,
        myActiveChallengeId: null,
        error: data?.error || 'تعذر جلب المباريات حالياً.',
      };
    }
    return {
      success: true,
      challenges: Array.isArray(data.challenges) ? (data.challenges as WarChallengeItem[]) : [],
      myCooldownEndsAt: typeof data.myCooldownEndsAt === 'string' ? data.myCooldownEndsAt : null,
      myActiveChallengeId: typeof data.myActiveChallengeId === 'string' ? data.myActiveChallengeId : null,
    };
  } catch {
    return {
      success: false,
      challenges: [],
      myCooldownEndsAt: null,
      myActiveChallengeId: null,
      error: 'تعذر الاتصال بالخادم لجلب المباريات.',
    };
  }
}

export async function createWarChallengeApi(
  user: AuthUserLite,
  note: string
): Promise<WarChallengeMutationResult> {
  const res = await authedRequest(user, '/api/war-challenges', {
    method: 'POST',
    body: { note },
  });
  if ('error' in res) return { success: false, error: res.error };
  if (res.status < 200 || res.status >= 300 || !res.data?.success) {
    return { success: false, error: res.data?.error || 'تعذر إرسال التحدي حالياً.' };
  }
  return {
    success: true,
    challenge: res.data.challenge as WarChallengeItem,
    myCooldownEndsAt: typeof res.data.myCooldownEndsAt === 'string' ? res.data.myCooldownEndsAt : null,
    message: res.data.message,
  };
}

export async function acceptWarChallengeApi(
  user: AuthUserLite,
  challengeId: string
): Promise<WarChallengeMutationResult> {
  const res = await authedRequest(
    user,
    `/api/war-challenges/${encodeURIComponent(challengeId)}/accept`,
    { method: 'POST' }
  );
  if ('error' in res) return { success: false, error: res.error };
  if (res.status < 200 || res.status >= 300 || !res.data?.success) {
    return { success: false, error: res.data?.error || 'تعذر قبول التحدي حالياً.' };
  }
  return {
    success: true,
    challenge: res.data.challenge as WarChallengeItem,
    message: res.data.message,
  };
}

export async function cancelWarChallengeApi(
  user: AuthUserLite,
  challengeId: string
): Promise<WarChallengeMutationResult> {
  const res = await authedRequest(
    user,
    `/api/war-challenges/${encodeURIComponent(challengeId)}/cancel`,
    { method: 'POST' }
  );
  if ('error' in res) return { success: false, error: res.error };
  if (res.status < 200 || res.status >= 300 || !res.data?.success) {
    return { success: false, error: res.data?.error || 'تعذر إلغاء التحدي حالياً.' };
  }
  return { success: true, message: res.data.message };
}

export async function syncWarChallengeSpendApi(
  user: AuthUserLite,
  challengeId: string
): Promise<WarChallengesListResult> {
  const res = await authedRequest(
    user,
    `/api/war-challenges/${encodeURIComponent(challengeId)}/sync`,
    { method: 'POST' }
  );
  if ('error' in res) {
    return {
      success: false,
      challenges: [],
      myCooldownEndsAt: null,
      myActiveChallengeId: null,
      error: res.error,
    };
  }
  if (res.status < 200 || res.status >= 300 || !res.data?.success) {
    return {
      success: false,
      challenges: [],
      myCooldownEndsAt: null,
      myActiveChallengeId: null,
      error: res.data?.error || 'تعذر تحديث الاستهلاك حالياً.',
    };
  }
  return {
    success: true,
    challenges: Array.isArray(res.data.challenges) ? (res.data.challenges as WarChallengeItem[]) : [],
    myCooldownEndsAt: typeof res.data.myCooldownEndsAt === 'string' ? res.data.myCooldownEndsAt : null,
    myActiveChallengeId: typeof res.data.myActiveChallengeId === 'string' ? res.data.myActiveChallengeId : null,
  };
}

export async function claimWarChallengePrizeApi(
  user: AuthUserLite,
  challengeId: string
): Promise<WarChallengeMutationResult> {
  const res = await authedRequest(
    user,
    `/api/war-challenges/${encodeURIComponent(challengeId)}/claim`,
    { method: 'POST' }
  );
  if ('error' in res) return { success: false, error: res.error };
  if (res.status < 200 || res.status >= 300 || !res.data?.success) {
    return { success: false, error: res.data?.error || 'تعذر استلام الجائزة حالياً.' };
  }
  return {
    success: true,
    prizeGems: Number(res.data.prizeGems) || 0,
    newGems: typeof res.data.newGems === 'number' ? res.data.newGems : undefined,
    challenge: res.data.challenge as WarChallengeItem,
    message: res.data.message,
  };
}
