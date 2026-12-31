import { auth } from '../firebase';
import {
  getUserDoc,
  upsertUserDoc,
  subscribeToUserDoc,
  isTransientRealtimeError,
  dispatchUserAccountDeleted,
  isUserDeletedError,
} from './supabaseDb';

export interface ActiveSessionInfo {
  sessionId: string;
  deviceId: string;
  deviceInfo: string;
  sessionStatus: 'ACTIVE' | 'EXPIRED';
  createdAt: string;
  lastActiveAt: string;
}

export interface DeviceDetails {
  deviceId: string;
  deviceType: string;
  browserName: string;
  formatted: string;
}

let inMemorySessionId: string | null = null;
let inMemoryDeviceId: string | null = null;
let inMemoryLoginInProgress = false;

export function setLoginInProgress(active: boolean): void {
  inMemoryLoginInProgress = active;
}

export function isLoginInProgress(): boolean {
  return inMemoryLoginInProgress;
}

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

function hashFingerprint(input: string): string {
  let hash1 = 0x811c9dc5;
  let hash2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    hash1 ^= ch;
    hash1 = Math.imul(hash1, 0x01000193);
    hash2 ^= ch;
    hash2 = Math.imul(hash2, 0x85ebca6b);
  }
  return `${(hash1 >>> 0).toString(36)}_${(hash2 >>> 0).toString(36)}`;
}

export function getOrCreateDeviceId(): string {
  if (inMemoryDeviceId) return inMemoryDeviceId;
  if (typeof navigator === 'undefined') {
    inMemoryDeviceId = 'dev_ssr';
    return inMemoryDeviceId;
  }
  const tz = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || '' : '';
  const scr = typeof screen !== 'undefined' ? `${screen.width}x${screen.height}x${screen.colorDepth}` : '';
  const raw = `${navigator.userAgent || ''}|${navigator.platform || ''}|${navigator.language || ''}|${scr}|${tz}`;
  inMemoryDeviceId = `dev_${hashFingerprint(raw)}`;
  return inMemoryDeviceId;
}

export function getDeviceDetails(): DeviceDetails {
  const deviceId = getOrCreateDeviceId();
  if (typeof navigator === 'undefined') {
    return {
      deviceId,
      deviceType: 'جهاز غير معروف',
      browserName: 'متصفح ويب',
      formatted: 'جهاز غير معروف (متصفح ويب)',
    };
  }

  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  let browserName = 'متصفح ويب';
  if (/Edg/i.test(ua)) browserName = 'Edge';
  else if (/Chrome/i.test(ua)) browserName = 'Chrome';
  else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browserName = 'Safari';
  else if (/Firefox/i.test(ua)) browserName = 'Firefox';
  else if (/Opera|OPR/i.test(ua)) browserName = 'Opera';

  let deviceType = 'كمبيوتر';
  if (/Android/i.test(ua)) deviceType = 'هاتف أندرويد';
  else if (/iPhone/i.test(ua)) deviceType = 'هاتف آيفون';
  else if (/iPad/i.test(ua)) deviceType = 'آيباد';
  else if (/Windows/i.test(ua)) deviceType = 'كمبيوتر (Windows)';
  else if (/Macintosh/i.test(ua)) deviceType = 'ماك';
  else if (/Linux/i.test(ua)) deviceType = 'لينكس';

  const formatted = `${isMobile ? '📱' : '💻'} ${deviceType} (${browserName})`;

  return {
    deviceId,
    deviceType,
    browserName,
    formatted,
  };
}

export function getClientDeviceInfo(): string {
  return getDeviceDetails().formatted;
}

export function generateSessionId(): string {
  return `sess_${Date.now()}_${generateUUID()}`;
}

export function getLocalSessionId(): string | null {
  return inMemorySessionId;
}

export function setLocalSessionId(sessionId: string): void {
  inMemorySessionId = sessionId;
}

export function clearLocalSessionId(): void {
  inMemorySessionId = null;
}

/**
 * Completely wipes in-memory user/session state and accessible cookies when a user account is deleted.
 */
export function clearAllUserLocalData(uid?: string | null): void {
  inMemorySessionId = null;
  inMemoryDeviceId = null;
  inMemoryLoginInProgress = false;

  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      if (uid) {
        const clean = String(uid).replace(/[^a-zA-Z0-9_-]/g, '_');
        window.localStorage.removeItem(`dark_fleet_dragon_state_v1_${clean}`);
      }
      window.localStorage.removeItem('dark_fleet_dragon_state_v1_guest');
    } catch {
      // ignore storage errors
    }
  }

  if (typeof document !== 'undefined' && typeof document.cookie === 'string') {
    try {
      const cookies = document.cookie.split(';');
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      for (const rawCookie of cookies) {
        const eqIdx = rawCookie.indexOf('=');
        const cookieName = (eqIdx >= 0 ? rawCookie.slice(0, eqIdx) : rawCookie).trim();
        if (!cookieName) continue;
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
        if (host) {
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${host}`;
        }
      }
    } catch (err) {
      console.warn('[SESSION] Failed clearing cookies:', err);
    }
  }
}

/**
 * Registers a new session in Supabase `users` table when the user logs in from this device.
 */
export async function registerNewUserSession(
  userId: string,
  existingDoc?: Record<string, any> | null
): Promise<{ sessionId: string; deviceId: string }> {
  const newSessionId = generateSessionId();
  const deviceId = getOrCreateDeviceId();
  const deviceInfo = getClientDeviceInfo();
  const now = new Date().toISOString();

  setLocalSessionId(newSessionId);

  try {
    const existing = existingDoc !== undefined ? existingDoc : await getUserDoc(userId);
    if (existing) {
      await upsertUserDoc(
        userId,
        {
          currentSessionId: newSessionId,
          currentDeviceId: deviceId,
          sessionStatus: 'ACTIVE',
          lastLoginDevice: deviceInfo,
          lastLoginAt: now,
          sessionUpdatedAt: now,
          updatedAt: now,
        },
        { mustExist: true }
      );
    } else {
      clearLocalSessionId();
      dispatchUserAccountDeleted(userId);
    }
  } catch (error: any) {
    if (isUserDeletedError(error)) {
      clearLocalSessionId();
      dispatchUserAccountDeleted(userId);
    }
    console.error('[SESSION] Error registering session in Supabase:', error?.message || error, error);
  }

  return { sessionId: newSessionId, deviceId };
}

/**
 * Recovers an expired session from this device in Supabase `users` table.
 */
export async function recoverSessionFromDevice(
  userId: string
): Promise<{ sessionId: string; deviceId: string; userDocData?: any; userDeleted?: boolean }> {
  const newSessionId = generateSessionId();
  const deviceId = getOrCreateDeviceId();
  const deviceInfo = getClientDeviceInfo();
  const now = new Date().toISOString();

  setLocalSessionId(newSessionId);

  const existing = await getUserDoc(userId);
  if (!existing) {
    clearLocalSessionId();
    dispatchUserAccountDeleted(userId);
    return { sessionId: newSessionId, deviceId, userDeleted: true };
  }

  const saved = await upsertUserDoc(
    userId,
    {
      currentSessionId: newSessionId,
      currentDeviceId: deviceId,
      sessionStatus: 'ACTIVE',
      lastLoginDevice: deviceInfo,
      lastLoginAt: now,
      sessionUpdatedAt: now,
      updatedAt: now,
    },
    { mustExist: true }
  );

  return { sessionId: newSessionId, deviceId, userDocData: saved };
}

/**
 * Verifies directly against Supabase if the current browser/device holds the active session.
 */
export async function verifyActiveSession(
  userId?: string,
  _force: boolean = false
): Promise<{
  isValid: boolean;
  isDeleted?: boolean;
  activeSessionId?: string;
  localSessionId?: string | null;
  deviceInfo?: string;
  isSameDevice?: boolean;
  error?: string;
}> {
  const targetUid = userId || auth.currentUser?.uid;
  if (!targetUid) {
    return { isValid: true };
  }

  const localDeviceId = getOrCreateDeviceId();
  const localSessionId = getLocalSessionId();

  try {
    const data = await getUserDoc(targetUid);
    if (!data) {
      clearLocalSessionId();
      dispatchUserAccountDeleted(targetUid);
      return {
        isValid: false,
        isDeleted: true,
        localSessionId,
        isSameDevice: false,
        error: 'USER_DELETED',
      };
    }

    const serverDeviceId = data.currentDeviceId;
    const serverSessionId = data.currentSessionId;
    const serverStatus = data.sessionStatus;
    const deviceInfo = data.lastLoginDevice || 'جهاز / متصفح آخر';

    if (!serverDeviceId || !serverSessionId) {
      const newSessionId = localSessionId || generateSessionId();
      await upsertUserDoc(
        targetUid,
        {
          currentSessionId: newSessionId,
          currentDeviceId: localDeviceId,
          sessionStatus: 'ACTIVE',
          lastLoginDevice: getClientDeviceInfo(),
          sessionUpdatedAt: new Date().toISOString(),
        },
        { mustExist: true }
      ).catch((err) => {
        if (isUserDeletedError(err)) {
          clearLocalSessionId();
          dispatchUserAccountDeleted(targetUid);
          throw err;
        }
        console.error('[SESSION] Failed to initialize missing session in Supabase:', err);
      });
      setLocalSessionId(newSessionId);
      return { isValid: true, activeSessionId: newSessionId, isSameDevice: true };
    }

    if (serverDeviceId === localDeviceId) {
      if (serverSessionId && (!localSessionId || localSessionId !== serverSessionId)) {
        setLocalSessionId(serverSessionId);
      }
      return {
        isValid: serverStatus !== 'EXPIRED',
        activeSessionId: serverSessionId,
        localSessionId: serverSessionId,
        deviceInfo,
        isSameDevice: true,
      };
    }

    return {
      isValid: false,
      activeSessionId: serverSessionId,
      localSessionId,
      deviceInfo,
      isSameDevice: false,
    };
  } catch (error: any) {
    console.error('[SESSION] Error verifying session status in Supabase:', error?.message || error, error);
    return {
      isValid: true,
      localSessionId,
      isSameDevice: true,
      error: error?.message,
    };
  }
}

/**
 * Listens in real-time to the user row in Supabase to detect if a newer session was registered elsewhere.
 */
export function listenToActiveSession(
  userId: string,
  onTerminated: (info: { newDevice: string; lastLoginAt?: string; browser?: string }) => void
): () => void {
  return subscribeToUserDoc(
    userId,
    (data) => {
      const serverDeviceId = data?.currentDeviceId;
      const serverSessionId = data?.currentSessionId;
      const sessionStatus = data?.sessionStatus;
      const localDeviceId = getOrCreateDeviceId();
      const localSessionId = getLocalSessionId();

      if (serverDeviceId && localDeviceId && serverDeviceId !== localDeviceId) {
        console.warn(`[SESSION CONFLICT] Active session transferred to another device: ${serverDeviceId}`);
        onTerminated({
          newDevice: data?.lastLoginDevice || 'جهاز أو متصفح آخر',
          lastLoginAt: data?.lastLoginAt,
        });
        return;
      }

      if (sessionStatus === 'EXPIRED') {
        console.warn('[SESSION EXPIRED] Session status is EXPIRED on server');
        onTerminated({
          newDevice: data?.lastLoginDevice || 'جهاز أو متصفح آخر',
          lastLoginAt: data?.lastLoginAt,
        });
        return;
      }

      if (serverDeviceId === localDeviceId && (!localSessionId || localSessionId !== serverSessionId)) {
        if (serverSessionId) {
          setLocalSessionId(serverSessionId);
        }
      }
    },
    (err) => {
      if (isTransientRealtimeError(err)) {
        console.debug('[SESSION] Transient Supabase session realtime disconnect:', err);
        return;
      }
      console.warn('[SESSION] Real-time Supabase session listener warning:', err);
    }
  );
}
