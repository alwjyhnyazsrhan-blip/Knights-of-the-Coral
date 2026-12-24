import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPlatform = 'ios' | 'android' | 'desktop';

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(event: BeforeInstallPromptEvent | null) => void>();

function notifyPromptListeners() {
  promptListeners.forEach((listener) => listener(sharedDeferredPrompt));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyPromptListeners();
  });

  window.addEventListener('appinstalled', () => {
    sharedDeferredPrompt = null;
    notifyPromptListeners();
  });
}

export function detectPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/.test(ua) || isIPadOS) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

export function isInstalledAppContext(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      document.referrer.startsWith('android-app://') ||
      (window as unknown as { __KOD_NATIVE_APP__?: boolean }).__KOD_NATIVE_APP__ === true
    );
  } catch {
    return false;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => sharedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isInstalledAppContext());
  const [platform] = useState<InstallPlatform>(() => detectPlatform());

  useEffect(() => {
    setIsInstalled(isInstalledAppContext());
    setDeferredPrompt(sharedDeferredPrompt);

    const handlePromptChange = (ev: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(ev);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mqlStandalone = window.matchMedia('(display-mode: standalone)');
    const mqlFullscreen = window.matchMedia('(display-mode: fullscreen)');
    const mqlMinimal = window.matchMedia('(display-mode: minimal-ui)');
    const handleDisplayChange = () => {
      setIsInstalled(isInstalledAppContext());
    };

    promptListeners.add(handlePromptChange);
    window.addEventListener('appinstalled', handleAppInstalled);
    [mqlStandalone, mqlFullscreen, mqlMinimal].forEach((mql) => {
      if (mql.addEventListener) {
        mql.addEventListener('change', handleDisplayChange);
      }
    });

    return () => {
      promptListeners.delete(handlePromptChange);
      window.removeEventListener('appinstalled', handleAppInstalled);
      [mqlStandalone, mqlFullscreen, mqlMinimal].forEach((mql) => {
        if (mql.removeEventListener) {
          mql.removeEventListener('change', handleDisplayChange);
        }
      });
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = sharedDeferredPrompt || deferredPrompt;
    if (!promptEvent) return 'unavailable';

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        sharedDeferredPrompt = null;
        setDeferredPrompt(null);
        setIsInstalled(true);
        notifyPromptListeners();
      }
      return outcome;
    } catch {
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    platform,
    isIOS: platform === 'ios',
    install,
  };
}
