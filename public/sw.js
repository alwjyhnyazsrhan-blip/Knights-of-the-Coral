// Service Worker for Dark Fleet (أسطول الظلام)
// Pure Web Push (VAPID) notification handler — zero browser cache or offline asset storage
/* eslint-disable no-undef */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Purge any legacy CacheStorage entries left by older builds, then claim clients
  const purgeLegacyCaches =
    typeof caches !== 'undefined' && caches && typeof caches.keys === 'function'
      ? caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))).catch(() => {})
      : Promise.resolve();
  event.waitUntil(purgeLegacyCaches.then(() => self.clients.claim()));
});

// ============================================================================
// Standard Web Push API (VAPID) — Works even when the game is closed/background
// ============================================================================

function resolveSafeTargetUrl(rawUrl) {
  try {
    if (typeof rawUrl === 'string' && rawUrl.startsWith('/') && !rawUrl.startsWith('//')) {
      return new URL(rawUrl, self.location.origin).href;
    }
    if (typeof rawUrl === 'string') {
      const parsed = new URL(rawUrl);
      if (parsed.origin === self.location.origin) {
        return parsed.href;
      }
    }
  } catch {
    // Fallback to app root
  }
  return self.location.origin + '/';
}

const DEFAULT_PUSH_ICON = '/dark-fleet-icon-192.png';
const DEFAULT_PUSH_BADGE = '/dark-fleet-icon-192.png';

self.addEventListener('push', (event) => {
  if (!event.data) {
    return;
  }

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    const textBody = event.data.text();
    payload = {
      title: 'قام أحدهم بمهاجمة سفينتك',
      body: textBody || 'من أسطول الظلام',
    };
  }

  const title =
    (typeof payload.title === 'string' && payload.title.trim()) ||
    'قام أحدهم بمهاجمة سفينتك';
  const body =
    (typeof payload.body === 'string' && payload.body.trim()) ||
    'من أسطول الظلام';
  const icon =
    typeof payload.icon === 'string' && (payload.icon.startsWith('/') || payload.icon.startsWith('https://'))
      ? payload.icon
      : DEFAULT_PUSH_ICON;
  const badge =
    typeof payload.badge === 'string' && (payload.badge.startsWith('/') || payload.badge.startsWith('https://'))
      ? payload.badge
      : DEFAULT_PUSH_BADGE;
  const tag =
    (typeof payload.tag === 'string' && payload.tag.trim()) ||
    `kod-attack-${(payload.data && payload.data.eventType) || 'alert'}`;

  const notificationOptions = {
    body,
    icon,
    badge,
    tag,
    renotify: true,
    requireInteraction: false,
    dir: 'rtl',
    lang: 'ar',
    vibrate: [200, 100, 200],
    data: {
      url: resolveSafeTargetUrl(payload.url || (payload.data && payload.data.url) || '/'),
      eventId: (payload.data && payload.data.eventId) || payload.eventId || '',
      eventType: (payload.data && payload.data.eventType) || payload.eventType || 'ATTACK',
      attackerId: (payload.data && payload.data.attackerId) || payload.attackerId || '',
      attackerName: (payload.data && payload.data.attackerName) || payload.attackerName || '',
      receivedAt: Date.now(),
    },
  };

  event.waitUntil(self.registration.showNotification(title, notificationOptions));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const notifData = event.notification.data || {};
  const targetUrl = resolveSafeTargetUrl(notifData.url || '/');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          try {
            client.postMessage({
              type: 'NOTIFICATION_CLICKED',
              payload: notifData,
            });
          } catch {
            // Ignore postMessage failures
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
