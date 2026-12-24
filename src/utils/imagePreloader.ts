// Pure in-memory session image preloader (zero localStorage / IndexedDB / game data caching)

const PROTECTED_LOCAL_IMAGE_RE = /^\/(?:(?:dark-fleet-)?(?:icon-(?:192|512)|(?:icon-)?maskable-(?:192|512)|apple-touch-icon))\.png$|^\/og-cover\.jpg$/i;

export const normalizeLocalImageUrl = (url?: string): string => {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/api/assets/proxy?url=')) return trimmed;
  if (/^https:\/\/raw\.githubusercontent\.com\/alwjyhnyazsrhan-blip\/(?:my-game-assets|Aamaaq|FISH)\/.+$/i.test(trimmed)) {
    return `/api/assets/proxy?url=${encodeURIComponent(trimmed)}`;
  }
  if (!trimmed.startsWith('/')) return trimmed;
  if (PROTECTED_LOCAL_IMAGE_RE.test(trimmed)) return trimmed;
  if (/^\/(?:assets|backgrounds|fish|images|ships|icons)\/.+\.(?:png|jpe?g)(?:\?.*)?$/i.test(trimmed)) {
    return trimmed.replace(/\.(?:png|jpe?g)(\?.*)?$"/i, '.webp$1');
  }
  return trimmed;
};

const readyImageUrls = new Set<string>();
const inflightImagePreloads = new Map<string, Promise<void>>();

export const isImageReady = (url?: string): boolean => {
  if (!url) return false;
  return readyImageUrls.has(url);
};

export const markImageReady = (url?: string): void => {
  if (url) {
    readyImageUrls.add(url);
  }
};

export const preloadImage = (
  url?: string,
  priority: 'high' | 'auto' | 'low' = 'auto',
  decodeBitmap = priority === 'high'
): Promise<void> => {
  if (!url || typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (readyImageUrls.has(url)) {
    return Promise.resolve();
  }
  const existing = inflightImagePreloads.get(url);
  if (existing) {
    return existing;
  }

  const promise = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    try {
      (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = priority;
    } catch {
      // Ignore if browser does not support fetchPriority
    }

    const finalize = () => {
      inflightImagePreloads.delete(url);
      resolve();
    };

    const timeout = window.setTimeout(finalize, priority === 'high' ? 4500 : 3000);

    img.onload = () => {
      window.clearTimeout(timeout);
      readyImageUrls.add(url);
      if (decodeBitmap && typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(finalize);
      } else {
        finalize();
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      finalize();
    };

    img.src = url;

    if (img.complete && img.naturalWidth > 0) {
      window.clearTimeout(timeout);
      readyImageUrls.add(url);
      if (decodeBitmap && typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(finalize);
      } else {
        finalize();
      }
    }
  });

  inflightImagePreloads.set(url, promise);
  return promise;
};

export const preloadImageBatch = (
  urls: (string | undefined | null)[],
  concurrency = 4,
  priority: 'high' | 'auto' | 'low' = 'auto'
): void => {
  if (typeof window === 'undefined') return;

  const uniquePending: string[] = [];
  const seen = new Set<string>();
  for (const raw of urls) {
    if (!raw || seen.has(raw) || readyImageUrls.has(raw)) continue;
    seen.add(raw);
    uniquePending.push(raw);
  }

  if (uniquePending.length === 0) return;

  let index = 0;
  const maxAllowed = priority === 'low' ? 2 : 4;
  const workerCount = Math.max(1, Math.min(concurrency, maxAllowed, uniquePending.length));
  const shouldDecode = priority === 'high' && uniquePending.length <= 12;

  const runWorker = async () => {
    while (index < uniquePending.length) {
      if (priority === 'low' && typeof document !== 'undefined' && document.hidden) {
        await new Promise((r) => window.setTimeout(r, 800));
        continue;
      }
      const nextUrl = uniquePending[index++];
      if (nextUrl) {
        await preloadImage(nextUrl, priority, shouldDecode);
      }
    }
  };

  for (let i = 0; i < workerCount; i++) {
    void runWorker();
  }
};
