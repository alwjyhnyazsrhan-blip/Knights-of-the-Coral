import { supabase } from '../supabase';
import { saveUserPushSubscription, updateUserLastActiveAt } from './supabaseDb';

export interface GameAlertPayload {
  id: string;
  attackerId?: string;
  attackerName: string;
  attackerAvatar?: string;
  weaponTitle: string;
  weaponIcon: string;
  summary: string;
  damage?: number;
  goldLost?: number;
  stolenFishAmount?: number;
  stolenFishName?: string;
  customMessage?: string;
  time: string;
  eventType: 'ROCKET' | 'BOMB' | 'STEAL' | 'DISABLE_DEFENSE' | 'MONSTER_ATTACK' | 'GENERAL_ATTACK';
  timestamp?: number;
}

// In-memory cooldown dictionary: key -> timestamp of last notification
const notificationCooldowns = new Map<string, number>();
const lastSavedPushEndpointByUser = new Map<string, string>();

// Global throttle to prevent spamming audio or animations
let lastAnyNotificationAt = 0;
const GLOBAL_MIN_INTERVAL_MS = 3500; // 3.5s minimum gap
const DEFAULT_ATTACKER_COOLDOWN_MS = 180000; // 3 minutes per attacker/type

// Track player activity in foreground
let lastUserInteractionAt = Date.now();
let isActivityTrackingInitialized = false;

function initActivityListeners() {
  if (isActivityTrackingInitialized || typeof window === 'undefined') return;
  isActivityTrackingInitialized = true;

  const updateActivity = () => {
    lastUserInteractionAt = Date.now();
  };

  window.addEventListener('pointerdown', updateActivity, { passive: true });
  window.addEventListener('keydown', updateActivity, { passive: true });
  window.addEventListener('scroll', updateActivity, { passive: true });
  window.addEventListener('touchstart', updateActivity, { passive: true });
}

/**
 * Converts a URL-safe Base64 VAPID public key string into a Uint8Array
 * required by PushManager.subscribe({ applicationServerKey }).
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const cleaned = base64String.trim();
  const padding = '='.repeat((4 - (cleaned.length % 4)) % 4);
  const base64 = (cleaned + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Checks if the player is actively looking at and interacting with the game.
 * Returns false if the game is in the background, minimized, screen is locked,
 * or no user activity occurred in the last 45 seconds.
 */
export function isPlayerActiveInGame(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.hidden || document.visibilityState !== 'visible') {
    return false;
  }
  const idleMs = Date.now() - lastUserInteractionAt;
  return idleMs < 45000;
}

/**
 * Anti-Spam & Cooldown Check:
 * Ensures players don't receive repeated notifications for the same attacker and event type
 * within a cooldown period (default: 3 minutes).
 */
export function canDispatchNotification(
  eventType: string,
  attackerId?: string,
  cooldownMs = DEFAULT_ATTACKER_COOLDOWN_MS
): boolean {
  const now = Date.now();

  if (now - lastAnyNotificationAt < GLOBAL_MIN_INTERVAL_MS) {
    return false;
  }

  const key = `${eventType}_${attackerId || 'unknown'}`;
  const lastSent = notificationCooldowns.get(key) || 0;
  if (now - lastSent < cooldownMs) {
    console.debug(
      `[Notification Cooldown Active]: Blocked duplicate alert for ${key} (Remaining: ${Math.round(
        (cooldownMs - (now - lastSent)) / 1000
      )}s)`
    );
    return false;
  }

  return true;
}

/**
 * Records a notification dispatch in the cooldown cache
 */
export function recordNotificationDispatched(eventType: string, attackerId?: string): void {
  const now = Date.now();
  lastAnyNotificationAt = now;
  const key = `${eventType}_${attackerId || 'unknown'}`;
  notificationCooldowns.set(key, now);
}

/**
 * Play a naval alert chime using Web Audio API
 */
export function playNavalAlertSound(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(440, now);
    osc1.frequency.exponentialRampToValueAtTime(320, now + 0.35);

    gain1.gain.setValueAtTime(0.25, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.45);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(740, now + 0.08);
    osc2.frequency.exponentialRampToValueAtTime(880, now + 0.38);

    gain2.gain.setValueAtTime(0.2, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.55);
  } catch (err) {
    console.debug('[Audio Alert Info]: Web Audio context playback avoided or muted', err);
  }
}

/**
 * Get current browser notification permission status
 */
export function getNotificationPermissionStatus(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Returns configured VAPID Public Key from Vite environment variables
 */
export function getVapidPublicKey(): string {
  return String((import.meta as any).env?.VITE_VAPID_PUBLIC_KEY || '').trim();
}

/**
 * Registers `/sw.js`, requests notification permission (when promptIfDefault is true),
 * subscribes via standard Web Push API (VAPID), and persists PushSubscription JSON
 * into Supabase `users.push_subscription`.
 */
export async function setupWebPushNotifications(
  userId: string,
  options?: { promptIfDefault?: boolean; customVapidPublicKey?: string }
): Promise<{
  success: boolean;
  subscribed: boolean;
  subscription?: PushSubscriptionJSON;
  error?: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { success: false, subscribed: false, error: 'المتصفح لا يدعم الإشعارات' };
  }

  initActivityListeners();

  try {
    // 1. Check or Request Browser Notification Permission
    let permission = Notification.permission;
    const shouldPrompt = options?.promptIfDefault !== false;
    if (permission === 'default' && shouldPrompt) {
      permission = await Notification.requestPermission();
    }

    if (permission !== 'granted') {
      return {
        success: false,
        subscribed: false,
        error:
          permission === 'denied'
            ? 'تم حظر الإشعارات من إعدادات المتصفح. يرجى السماح بها من إعدادات الموقع.'
            : 'لم يتم منح إذن الإشعارات بعد',
      };
    }

    // 2. Register Standard Service Worker (/sw.js)
    if (!('serviceWorker' in navigator)) {
      return {
        success: true,
        subscribed: false,
        error: 'المتصفح يدعم الإشعارات الأساسية لكنه لا يدعم Service Worker',
      };
    }

    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;

    // 3. Subscribe to Standard Web Push using VAPID Public Key
    if (!('PushManager' in window) || !registration.pushManager) {
      return {
        success: true,
        subscribed: false,
        error: 'المتصفح لا يدعم PushManager للإشعارات الخلفية',
      };
    }

    const vapidPublicKey = (options?.customVapidPublicKey || getVapidPublicKey()).trim();
    if (!vapidPublicKey) {
      console.warn(
        '[Web Push]: VITE_VAPID_PUBLIC_KEY is not configured yet. Service Worker registered for local alerts only.'
      );
      return {
        success: true,
        subscribed: false,
        error: 'تم منح الإذن، لكن لم يتم ضبط مفتاح VITE_VAPID_PUBLIC_KEY في متغيرات البيئة بعد.',
      };
    }

    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    let subscription = await registration.pushManager.getSubscription();

    // If an existing subscription exists with a different VAPID key, rotate it cleanly
    if (subscription) {
      const existingKey = subscription.options?.applicationServerKey;
      if (existingKey) {
        const existingBytes = new Uint8Array(existingKey);
        const keyMismatch =
          existingBytes.length !== applicationServerKey.length ||
          existingBytes.some((b, idx) => b !== applicationServerKey[idx]);
        if (keyMismatch) {
          await subscription.unsubscribe().catch(() => {});
          subscription = null;
        }
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const subJson = subscription.toJSON();

    // 4. Persist PushSubscription JSON in Supabase public.users.push_subscription
    if (userId && subJson?.endpoint) {
      const lastSavedEndpoint = lastSavedPushEndpointByUser.get(userId);
      if (lastSavedEndpoint !== subJson.endpoint) {
        await saveUserPushSubscription(userId, subJson);
        lastSavedPushEndpointByUser.set(userId, subJson.endpoint);
      } else {
        // Still refresh last_active_at silently
        void updateUserLastActiveAt(userId);
      }
    }

    return {
      success: true,
      subscribed: true,
      subscription: subJson,
    };
  } catch (err: any) {
    console.error('[Web Push Setup Error]:', err);
    return {
      success: false,
      subscribed: false,
      error: err?.message || 'حدث خطأ أثناء تفعيل إشعارات Web Push',
    };
  }
}

/**
 * Unsubscribes the current browser from Web Push and clears `push_subscription` in Supabase.
 */
export async function unsubscribeWebPushNotifications(userId?: string): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) {
        await sub.unsubscribe().catch(() => {});
      }
    }
    if (userId) {
      lastSavedPushEndpointByUser.delete(userId);
      await saveUserPushSubscription(userId, null).catch(() => {});
    }
  } catch (err) {
    console.debug('[Web Push Unsubscribe Info]:', err);
  }
}

/**
 * Keeps `public.users.last_active_at` updated in Supabase while the player is actively
 * viewing the game, so the Edge Function avoids sending external pushes to active players.
 * Returns a cleanup function.
 */
export function startPresenceHeartbeat(userId: string): () => void {
  if (!userId || typeof window === 'undefined') return () => {};
  initActivityListeners();

  let lastSentAt = 0;
  const MIN_PUSH_INTERVAL_MS = 25000;

  const pingPresence = (force = false) => {
    if (!force && (document.hidden || document.visibilityState !== 'visible')) return;
    const now = Date.now();
    if (!force && now - lastSentAt < MIN_PUSH_INTERVAL_MS) return;
    lastSentAt = now;
    void updateUserLastActiveAt(userId);
  };

  // Immediate heartbeat on start
  pingPresence(true);

  const intervalId = window.setInterval(() => {
    if (isPlayerActiveInGame()) {
      pingPresence(false);
    }
  }, 30000);

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      lastUserInteractionAt = Date.now();
      pingPresence(true);
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);

  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', handleVisibility);
  };
}

/**
 * Triggers the Supabase Edge Function `send-attack-notification` so offline defenders
 * receive a standard Web Push notification via VAPID.
 * Safe to call alongside a Database Webhook (Edge Function enforces cooldown/deduplication).
 */
export async function triggerAttackPushEdgeFunction(params: {
  eventId?: string;
  eventType: string;
  attackerId: string;
  attackerName: string;
  targetId: string;
  payload?: Record<string, any>;
}): Promise<void> {
  if (!params.targetId || params.targetId === params.attackerId) return;
  try {
    await supabase.functions.invoke('send-attack-notification', {
      body: {
        eventId: params.eventId || '',
        type: params.eventType,
        attackerId: params.attackerId,
        attackerName: params.attackerName,
        targetId: params.targetId,
        payload: params.payload || {},
      },
    });
  } catch (err) {
    // Non-blocking: Edge Function may not be deployed yet or defender has no subscription
    console.debug('[Supabase Edge Function Push Info]:', err);
  }
}

/**
 * Dispatches a manual test notification via Service Worker (/sw.js)
 * Used ONLY when the user explicitly clicks the test button in SettingsView.
 * Real background attack alerts are delivered exclusively via Web Push (VAPID -> /sw.js)
 * to prevent duplicate notifications.
 */
export async function showSystemNotification(alert: GameAlertPayload): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const title =
    alert.eventType === 'STEAL'
      ? 'قام أحدهم بسرقة مينائك'
      : alert.eventType === 'DISABLE_DEFENSE'
      ? 'تم تعطيل دفاعات مينائك'
      : alert.eventType === 'MONSTER_ATTACK'
      ? 'وحش القبيلة هاجم سفينتك'
      : 'قام أحدهم بمهاجمة سفينتك';
  const cleanName = (alert.attackerName || '').replace(/^@+/, '').trim();
  const body = cleanName ? `من ${cleanName}` : 'من أسطول الظلام';
  const icon = '/dark-fleet-icon-192.png';
  const badge = '/dark-fleet-icon-192.png';

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        const swOptions: NotificationOptions & {
          renotify?: boolean;
          vibrate?: number[];
        } = {
          body,
          icon,
          badge,
          tag: `kod-test-${alert.eventType}`,
          renotify: true,
          requireInteraction: false,
          dir: 'rtl',
          lang: 'ar',
          data: {
            url: '/',
            attackerId: alert.attackerId,
            attackerName: alert.attackerName,
            eventType: alert.eventType,
          },
          vibrate: [200, 100, 200],
        };
        await reg.showNotification(title, swOptions);
        return;
      }
    }

    new Notification(title, {
      body,
      icon,
      badge,
      tag: `kod-test-${alert.eventType}`,
      dir: 'rtl',
      lang: 'ar',
    });
  } catch (err) {
    console.warn('[System Notification Trigger Warning]:', err);
  }
}

/**
 * Intelligent In-Game Notification Dispatcher:
 * 1. Checks spam/cooldown rules (3 min per attacker + eventType).
 * 2. If player is active in game -> triggers instant top-pinned In-App Banner & audio.
 * 3. If player is in background -> does NOT fire a duplicate local browser Notification,
 *    leaving external OS delivery exclusively to Web Push (VAPID) via `send-attack-notification` + `/sw.js`.
 */
export function dispatchGameNotification(
  alert: GameAlertPayload,
  triggerInAppUi: (alert: GameAlertPayload) => void
): boolean {
  initActivityListeners();

  if (!canDispatchNotification(alert.eventType, alert.attackerId)) {
    return false;
  }

  recordNotificationDispatched(alert.eventType, alert.attackerId);

  if (isPlayerActiveInGame()) {
    playNavalAlertSound();
    triggerInAppUi(alert);
    return true;
  }

  // Player is in background: skip duplicate local Notification (Web Push VAPID handles OS delivery)
  return false;
}
