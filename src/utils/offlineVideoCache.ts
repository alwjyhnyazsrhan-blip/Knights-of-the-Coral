/**
 * Pure in-memory Blob URL manager for the harbor background video (zero browser storage).
 */

export const HARBOR_BG_VIDEO_URL = '/background_video.mp4?v=2';

let cachedBlobUrl: string | null = null;
let inflightPromise: Promise<string> | null = null;

async function fetchVideoToRamWithRetry(url: string, maxAttempts = 2): Promise<Blob | null> {
  let attempt = 0;
  while (attempt < maxAttempts) {
    attempt += 1;
    try {
      const response = await fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (response.ok && response.status === 200) {
        const blob = await response.blob();
        if (blob && blob.size > 10_000) {
          return blob;
        }
      }
    } catch {
      // Fall through to retry or direct streaming URL
    }
    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  return null;
}

export async function getOfflineHarborVideoUrl(url = HARBOR_BG_VIDEO_URL): Promise<string> {
  if (cachedBlobUrl) return cachedBlobUrl;
  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    const fetchedBlob = await fetchVideoToRamWithRetry(url, 2);
    if (fetchedBlob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      cachedBlobUrl = URL.createObjectURL(fetchedBlob);
      return cachedBlobUrl;
    }
    return url;
  })().finally(() => {
    inflightPromise = null;
  });

  return inflightPromise;
}

export function getCachedHarborVideoUrlSync(): string | null {
  return cachedBlobUrl;
}
