/**
 * الإعدادات المركزية لروابط تحميل تطبيق «فرسان المرجان»
 * ضع رابط ملف APK المباشر أو رابط نسخة Windows مباشرة هنا لاحقاً
 * (أو عبر متغيرات البيئة VITE_ANDROID_APK_URL و VITE_WINDOWS_APP_URL)
 */

// رابط تحميل حزمة أندرويد المباشرة (.apk) — اتركه فارغاً لحين تجهيز الملف
export const ANDROID_APK_URL: string = String(
  import.meta.env.VITE_ANDROID_APK_URL || ''
).trim();

// رابط تحميل نسخة الكمبيوتر (Windows PC .exe / .msix) — اتركه فارغاً لحين تجهيز الملف
export const WINDOWS_APP_URL: string = String(
  import.meta.env.VITE_WINDOWS_APP_URL || ''
).trim();

// التحقق الأمني من صلاحية الروابط الخارجية قبل استخدامها في أزرار التحميل
export function sanitizeDownloadUrl(rawUrl: string): string {
  const value = String(rawUrl || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value, typeof window !== 'undefined' ? window.location.origin : 'https://kingsofthedeep.vercel.app');
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}
