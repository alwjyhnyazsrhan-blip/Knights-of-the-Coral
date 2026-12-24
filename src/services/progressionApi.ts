import { supabase } from '../supabase';
import { getLocalSessionId, getOrCreateDeviceId } from './sessionManager';

interface CachedToken {
  uid: string;
  token: string;
  expiresAt: number;
}

let cachedPlayerToken: CachedToken | null = null;

export async function getAuthenticatedPlayerToken(params: {
  userId?: string | null;
  email?: string | null;
  name?: string | null;
}): Promise<string | null> {
  const cleanUid = String(params.userId || '').trim();
  if (!cleanUid) return null;

  if (cachedPlayerToken && cachedPlayerToken.uid === cleanUid && cachedPlayerToken.expiresAt - Date.now() > 60_000) {
    return cachedPlayerToken.token;
  }

  try {
    const { data: supaSessionData } = await supabase.auth.getSession();
    const supaToken = supaSessionData?.session?.access_token;
    if (supaToken) {
      return supaToken;
    }
  } catch {
    // Fall through to player-session exchange
  }

  try {
    const resp = await fetch('/api/auth/player-session', {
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
    if (!resp.ok) return null;
    const data = await resp.json().catch(() => null);
    if (data?.success && typeof data?.token === 'string') {
      cachedPlayerToken = {
        uid: cleanUid,
        token: data.token,
        expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : Date.now() + 30 * 60 * 1000,
      };
      return data.token;
    }
  } catch {
    return null;
  }
  return null;
}

export interface ServerBuildingUpgradeResult {
  handled: boolean;
  success: boolean;
  level?: number;
  upgrade?: any;
  gold?: number;
  gems?: number;
  code?: string;
  error?: string;
}

export async function callServerBuildingUpgrade(params: {
  userId?: string | null;
  email?: string | null;
  name?: string | null;
  building: 'shipTower' | 'fishStorage';
  action: 'start' | 'complete' | 'skip';
}): Promise<ServerBuildingUpgradeResult> {
  const token = await getAuthenticatedPlayerToken(params);
  if (!token) {
    return { handled: false, success: false };
  }

  try {
    const resp = await fetch('/api/db/building/upgrade', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        building: params.building,
        action: params.action,
      }),
    });

    const data = await resp.json().catch(() => null);
    // If server has no Supabase service config or endpoint unreachable, allow safe fallback
    if (resp.status === 503 && data?.code === 'SUPABASE_NOT_CONFIGURED') {
      return { handled: false, success: false };
    }
    if (!data || typeof data !== 'object') {
      return { handled: false, success: false };
    }

    return {
      handled: true,
      success: Boolean(resp.ok && data.success),
      level: typeof data.level === 'number' ? data.level : undefined,
      upgrade: data.upgrade !== undefined ? data.upgrade : undefined,
      gold: typeof data.gold === 'number' ? data.gold : undefined,
      gems: typeof data.gems === 'number' ? data.gems : undefined,
      code: typeof data.code === 'string' ? data.code : undefined,
      error: typeof data.error === 'string' ? data.error : undefined,
    };
  } catch {
    return { handled: false, success: false };
  }
}

export interface ServerShipPurchaseResult {
  handled: boolean;
  success: boolean;
  gold?: number;
  ships?: any[];
  crewServices?: Record<string, any>;
  shipTowerLevel?: number;
  ownedCount?: number;
  code?: string;
  error?: string;
}

export async function callServerShipPurchase(params: {
  userId?: string | null;
  email?: string | null;
  name?: string | null;
  specLevel: number;
  shipId: string;
}): Promise<ServerShipPurchaseResult> {
  const token = await getAuthenticatedPlayerToken(params);
  if (!token) {
    return { handled: false, success: false };
  }

  try {
    const resp = await fetch('/api/db/ship/purchase', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        specLevel: params.specLevel,
        shipId: params.shipId,
      }),
    });

    const data = await resp.json().catch(() => null);
    if (resp.status === 503 && data?.code === 'SUPABASE_NOT_CONFIGURED') {
      return { handled: false, success: false };
    }
    if (!data || typeof data !== 'object') {
      return { handled: false, success: false };
    }

    return {
      handled: true,
      success: Boolean(resp.ok && data.success),
      gold: typeof data.gold === 'number' ? data.gold : undefined,
      ships: Array.isArray(data.ships) ? data.ships : undefined,
      crewServices: data.crewServices && typeof data.crewServices === 'object' ? data.crewServices : undefined,
      shipTowerLevel: typeof data.shipTowerLevel === 'number' ? data.shipTowerLevel : undefined,
      ownedCount: typeof data.ownedCount === 'number' ? data.ownedCount : undefined,
      code: typeof data.code === 'string' ? data.code : undefined,
      error: typeof data.error === 'string' ? data.error : undefined,
    };
  } catch {
    return { handled: false, success: false };
  }
}
