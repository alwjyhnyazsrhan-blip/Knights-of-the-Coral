import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CLIENT_BRAND_NAME, CLIENT_BRAND_TAGLINE, CLIENT_NEW_HARBOR_BG } from '../utils/clientThemeAssets';

export interface HarborLoadingScreenProps {
  mode?: 'boot' | 'scene';
  backgroundUrl?: string;
  assetUrls?: string[];
  isSceneReady?: boolean;
  initialProgress?: number;
  onPreReveal?: () => void;
  onFadeStart?: () => void;
  onComplete?: () => void;
}

const getStageLabel = (pct: number, mode: 'boot' | 'scene'): string => {
  if (pct >= 100) return 'المرفأ الإمبراطوري جاهز للانطلاق!';
  if (mode === 'boot' || pct < 26) return 'جاري الاتصال بميناء أسطول الظلام...';
  if (pct < 58) return 'جاري تحميل البحيرة والأبراج الجديدة...';
  if (pct < 86) return 'جاري تجهيز الأسطول والمركبات...';
  return 'جاري الدخول إلى الميناء الرئيسي...';
};

const preloadImage = (url: string): Promise<void> =>
  new Promise((resolve) => {
    if (!url || typeof window === 'undefined') {
      resolve();
      return;
    }
    const img = new Image();
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timeout = window.setTimeout(done, 1000);
    img.onload = () => {
      window.clearTimeout(timeout);
      done();
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      done();
    };
    img.decoding = 'async';
    img.src = url;
    if (img.complete) {
      window.clearTimeout(timeout);
      done();
    }
  });

export const HarborLoadingScreen: React.FC<HarborLoadingScreenProps> = ({
  mode = 'scene',
  backgroundUrl = CLIENT_NEW_HARBOR_BG,
  assetUrls = [],
  isSceneReady = true,
  initialProgress = 0,
  onPreReveal,
  onFadeStart,
  onComplete,
}) => {
  const [phase, setPhase] = useState<'loading' | 'complete' | 'fading'>('loading');

  const displayRef = useRef<number>(initialProgress);
  const targetRef = useRef<number>(Math.max(initialProgress, mode === 'boot' ? 18 : 24));
  const assetsRatioRef = useRef<number>(0);
  const fontsReadyRef = useRef<boolean>(false);
  const sceneReadyRef = useRef<boolean>(isSceneReady);
  const modeRef = useRef<'boot' | 'scene'>(mode);
  const mountTimeRef = useRef<number>(performance.now());
  const completionTriggeredRef = useRef<boolean>(false);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const captionRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const pctRef = useRef<HTMLDivElement | null>(null);

  const onPreRevealRef = useRef(onPreReveal);
  const onCompleteRef = useRef(onComplete);
  const onFadeStartRef = useRef(onFadeStart);
  onPreRevealRef.current = onPreReveal;
  onCompleteRef.current = onComplete;
  onFadeStartRef.current = onFadeStart;
  sceneReadyRef.current = isSceneReady;
  modeRef.current = mode;

  const resolvedBg =
    backgroundUrl && !backgroundUrl.includes('IMG-20261215-WA0029')
      ? backgroundUrl
      : CLIENT_NEW_HARBOR_BG;

  const uniqueAssets = useMemo(() => {
    const set = new Set<string>();
    if (resolvedBg) set.add(resolvedBg);
    for (const u of assetUrls) {
      if (u && typeof u === 'string') set.add(u);
    }
    return Array.from(set);
  }, [resolvedBg, assetUrls]);

  useEffect(() => {
    let cancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) fontsReadyRef.current = true;
      });
    } else {
      fontsReadyRef.current = true;
    }

    if (uniqueAssets.length === 0) {
      assetsRatioRef.current = 1;
      return;
    }

    let loadedCount = 0;
    const total = uniqueAssets.length;
    uniqueAssets.forEach((url) => {
      preloadImage(url).then(() => {
        if (cancelled) return;
        loadedCount += 1;
        assetsRatioRef.current = Math.min(1, loadedCount / total);
      });
    });

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) {
        assetsRatioRef.current = 1;
        fontsReadyRef.current = true;
      }
    }, 1500);

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
    };
  }, [uniqueAssets]);

  useEffect(() => {
    let rafId = 0;
    let holdTimer: number | null = null;
    let fadeTimer: number | null = null;
    let lastTime = performance.now();
    let lastCaption = '';
    let lastRoundedPct = -1;

    const MIN_SCENE_SWEEP_MS = 1400;
    const MAX_FORCE_COMPLETE_MS = 4800;

    const applyVisuals = (pctValue: number) => {
      const clampedFill = Math.min(100, Math.max(0, pctValue));
      const roundedPct = Math.min(100, Math.max(0, Math.round(clampedFill)));
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${clampedFill / 100})`;
      }
      if (roundedPct !== lastRoundedPct) {
        lastRoundedPct = roundedPct;
        if (pctRef.current) pctRef.current.textContent = `${roundedPct}%`;
        if (overlayRef.current) overlayRef.current.setAttribute('aria-valuenow', String(roundedPct));
      }
      const nextCaption = getStageLabel(roundedPct, modeRef.current);
      if (nextCaption !== lastCaption) {
        lastCaption = nextCaption;
        if (captionRef.current) captionRef.current.textContent = nextCaption;
      }
    };

    applyVisuals(displayRef.current);

    const tick = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const elapsed = now - mountTimeRef.current;

      if (modeRef.current === 'boot') {
        const canBootFinish = sceneReadyRef.current || elapsed >= MAX_FORCE_COMPLETE_MS;
        if (canBootFinish) {
          targetRef.current = 100;
        } else {
          const bootCurve = 82 * (1 - Math.exp(-elapsed / 1800));
          const assetBonus = assetsRatioRef.current * 10;
          targetRef.current = Math.max(targetRef.current, Math.min(88, bootCurve + assetBonus));
        }
      } else {
        const timeGate = Math.min(1, elapsed / MIN_SCENE_SWEEP_MS);
        const rawRealProgress =
          assetsRatioRef.current * 64 + (fontsReadyRef.current ? 12 : 0) + (sceneReadyRef.current ? 24 : 0);
        const canFinish =
          (assetsRatioRef.current >= 0.99 && sceneReadyRef.current && elapsed >= MIN_SCENE_SWEEP_MS) ||
          elapsed >= MAX_FORCE_COMPLETE_MS;
        if (canFinish) {
          targetRef.current = 100;
        } else {
          const pacedTarget = Math.min(96, Math.max(timeGate * 86, rawRealProgress * (0.45 + 0.55 * timeGate)));
          targetRef.current = Math.max(targetRef.current, pacedTarget);
        }
      }

      const diff = targetRef.current - displayRef.current;
      const speed = targetRef.current >= 100 ? 8.0 : 3.2;
      displayRef.current += diff * (1 - Math.exp(-dt * speed));

      if (targetRef.current >= 100 && displayRef.current >= 98.8) {
        displayRef.current = 100;
        applyVisuals(100);
        if (!completionTriggeredRef.current) {
          completionTriggeredRef.current = true;
          setPhase('complete');
          onPreRevealRef.current?.();
          holdTimer = window.setTimeout(() => {
            setPhase('fading');
            onFadeStartRef.current?.();
            fadeTimer = window.setTimeout(() => {
              onCompleteRef.current?.();
            }, 260);
          }, 80);
        }
        return;
      }

      applyVisuals(displayRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (holdTimer !== null) window.clearTimeout(holdTimer);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
    };
  }, []);

  const initialRoundedPct = Math.min(100, Math.max(0, Math.round(initialProgress)));

  return (
    <div
      ref={overlayRef}
      role="progressbar"
      aria-label="تحميل اللعبة"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={initialRoundedPct}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95000,
        backgroundColor: '#041517',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: 'center',
        opacity: phase === 'fading' ? 0 : 1,
        pointerEvents: phase === 'fading' ? 'none' : 'auto',
        transition: 'opacity 250ms cubic-bezier(0.22, 1, 0.36, 1)',
        fontFamily: "'Tajawal', 'Readex Pro', system-ui, sans-serif",
        userSelect: 'none',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `url('${resolvedBg}')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(4,21,23,0.2) 0%, rgba(4,21,23,0.42) 55%, rgba(4,21,23,0.92) 100%)',
        }}
      />

      {/* Brand Wordmark Center Top */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          marginBottom: 'auto',
          marginTop: 'clamp(40px, 10vh, 96px)',
          textAlign: 'center',
          padding: '0 24px',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: "'Readex Pro', 'Tajawal', sans-serif",
            fontSize: 'clamp(36px, 5vw, 58px)',
            fontWeight: 700,
            color: '#f0fdfa',
            textShadow: '0 6px 24px rgba(2, 12, 15, 0.85), 0 0 24px rgba(45, 212, 191, 0.35)',
          }}
        >
          {CLIENT_BRAND_NAME}
        </h1>
        <p
          style={{
            margin: '8px 0 0',
            fontSize: 'clamp(16px, 2vw, 22px)',
            fontWeight: 700,
            color: '#ffd5bd',
            textShadow: '0 2px 10px rgba(2, 12, 15, 0.9)',
          }}
        >
          {CLIENT_BRAND_TAGLINE}
        </p>
      </div>

      {/* Bottom Jade-Copper Loading Bar */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: 'min(86vw, 760px)',
          padding: '0 20px clamp(32px, 5.5vh, 64px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div
          ref={captionRef}
          style={{
            color: '#e6faf7',
            fontSize: 'clamp(18px, 2.2vh, 24px)',
            fontWeight: 800,
            textShadow: '0 2px 8px rgba(0,0,0,0.9)',
          }}
        >
          {getStageLabel(initialRoundedPct, mode)}
        </div>

        <div
          dir="ltr"
          style={{
            position: 'relative',
            width: '100%',
            height: '52px',
            padding: '6px',
            borderRadius: '14px',
            background: 'rgba(4, 21, 23, 0.94)',
            border: '2px solid #f07c4a',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.8)',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              borderRadius: '9px',
              overflow: 'hidden',
              background: '#072429',
            }}
          >
            <div
              ref={fillRef}
              style={{
                position: 'absolute',
                inset: 0,
                transformOrigin: 'left center',
                transform: `scaleX(${Math.min(100, Math.max(0, initialProgress)) / 100})`,
                background: 'linear-gradient(90deg, #0d9488 0%, #2dd4bf 55%, #f07c4a 100%)',
                borderRadius: '9px',
              }}
            />
            <div
              ref={pctRef}
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                fontWeight: 900,
                color: '#f0fdfa',
                fontVariantNumeric: 'tabular-nums',
                textShadow: '0 2px 6px rgba(0, 0, 0, 0.9)',
              }}
            >
              {initialRoundedPct}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(HarborLoadingScreen);
