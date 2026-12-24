import React, { useEffect, useRef } from 'react';
import { getFireNoiseSprites } from '../utils/fireNoiseSprites';

export interface HarborInfernoOverlayProps {
  bgTheme?: string;
  lowGraphics?: boolean;
}

interface FireHotspot {
  /** Normalized 0..1 position matching actual land/shoreline structures on the harbor map */
  nx: number;
  ny: number;
  scale: number;
  /** Optional water reflection zone directly below this shoreline blaze */
  waterReflectY?: number;
  waterReflectSpan?: number;
  waterReflectWidth?: number;
}

interface PlumeSmoke {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  maxSize: number;
  life: number;
  maxLife: number;
  rot: number;
  vr: number;
  spriteIdx: number;
  litIdx: number;
  density: number;
  curlPhase: number;
}

interface PlumeFlame {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  life: number;
  maxLife: number;
  rot: number;
  vr: number;
  spriteIdx: number;
  intensity: number;
}

interface WindEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  phase: number;
  bright: number;
}

interface AshParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  alpha: number;
  phase: number;
}

interface SkySmokeBank {
  x: number;
  y: number;
  vx: number;
  size: number;
  alpha: number;
  rot: number;
  vr: number;
  spriteIdx: number;
}

const PIRATE_BAY_HOTSPOTS: FireHotspot[] = [
  // Main watchtower & wooden village huts on upper-left shore
  { nx: 0.28, ny: 0.25, scale: 1.15, waterReflectY: 0.36, waterReflectSpan: 0.18, waterReflectWidth: 0.22 },
  { nx: 0.11, ny: 0.27, scale: 0.90, waterReflectY: 0.39, waterReflectSpan: 0.14, waterReflectWidth: 0.16 },
  // Secondary bay watchtower
  { nx: 0.54, ny: 0.25, scale: 0.88, waterReflectY: 0.34, waterReflectSpan: 0.16, waterReflectWidth: 0.16 },
  // Foreground wooden pier & pirate flag on lower-left beach
  { nx: 0.22, ny: 0.78, scale: 0.85, waterReflectY: 0.84, waterReflectSpan: 0.12, waterReflectWidth: 0.18 },
];

const LONDON_HOTSPOTS: FireHotspot[] = [
  { nx: 0.28, ny: 0.27, scale: 1.08, waterReflectY: 0.32, waterReflectSpan: 0.20, waterReflectWidth: 0.24 },
  { nx: 0.85, ny: 0.25, scale: 0.96, waterReflectY: 0.32, waterReflectSpan: 0.18, waterReflectWidth: 0.20 },
  { nx: 0.15, ny: 0.45, scale: 0.94, waterReflectY: 0.51, waterReflectSpan: 0.14, waterReflectWidth: 0.16 },
  { nx: 0.19, ny: 0.76, scale: 0.84, waterReflectY: 0.82, waterReflectSpan: 0.12, waterReflectWidth: 0.18 },
];

const GREEN_COAST_HOTSPOTS: FireHotspot[] = [
  { nx: 0.38, ny: 0.31, scale: 0.96, waterReflectY: 0.46, waterReflectSpan: 0.16, waterReflectWidth: 0.20 },
  { nx: 0.85, ny: 0.25, scale: 0.96, waterReflectY: 0.34, waterReflectSpan: 0.18, waterReflectWidth: 0.20 },
  { nx: 0.15, ny: 0.45, scale: 0.94, waterReflectY: 0.51, waterReflectSpan: 0.14, waterReflectWidth: 0.16 },
  { nx: 0.19, ny: 0.76, scale: 0.84, waterReflectY: 0.82, waterReflectSpan: 0.12, waterReflectWidth: 0.18 },
];

const MOONLIT_BAY_HOTSPOTS: FireHotspot[] = [
  { nx: 0.36, ny: 0.29, scale: 0.96, waterReflectY: 0.41, waterReflectSpan: 0.16, waterReflectWidth: 0.20 },
  { nx: 0.85, ny: 0.25, scale: 0.96, waterReflectY: 0.34, waterReflectSpan: 0.18, waterReflectWidth: 0.20 },
  { nx: 0.15, ny: 0.45, scale: 0.94, waterReflectY: 0.51, waterReflectSpan: 0.14, waterReflectWidth: 0.16 },
  { nx: 0.19, ny: 0.76, scale: 0.84, waterReflectY: 0.82, waterReflectSpan: 0.12, waterReflectWidth: 0.18 },
];

/**
 * Photorealistic harbor-wide burning atmosphere:
 * - Back canvas (zIndex 6): real-time shimmering fire reflections on water, shoreline volumetric smoke plumes,
 *   turbulent licking coastal blazes, and drifting high-altitude soot clouds.
 * - Front canvas (zIndex 16): subtle wind-swept glowing embers, hot spark trails, and drifting charred ash
 *   that float cleanly in front of buildings and ships for genuine 3D depth.
 */
export const HarborInfernoOverlay: React.FC<HarborInfernoOverlayProps> = ({
  bgTheme = 'pirate_bay',
  lowGraphics = false,
}) => {
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const backCanvas = backCanvasRef.current;
    const frontCanvas = frontCanvasRef.current;
    if (!backCanvas || !frontCanvas) return;

    const bCtx = backCanvas.getContext('2d');
    const fCtx = frontCanvas.getContext('2d');
    if (!bCtx || !fCtx) return;

    const sprites = getFireNoiseSprites();
    const hotspots =
      bgTheme === 'london_day' || bgTheme === 'london_night' || bgTheme === 'statue_of_liberty_day' || bgTheme === 'statue_of_liberty_night'
        ? LONDON_HOTSPOTS
        : bgTheme === 'green_coast_day' || bgTheme === 'green_coast_night'
        ? GREEN_COAST_HOTSPOTS
        : bgTheme === 'moonlit_bay'
        ? MOONLIT_BAY_HOTSPOTS
        : PIRATE_BAY_HOTSPOTS;

    // Work at a crisp but mobile-friendly logical resolution scaled to cover the harbor container
    let W = 640;
    let H = 960;

    const syncSize = () => {
      const parent = backCanvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      // Keep internal resolution bounded by DPR <= 1.5 and 780px max edge for cool mobile rendering
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const scale = Math.min(dpr, 780 / Math.max(rect.width, rect.height));
      W = Math.max(320, Math.round(rect.width * scale));
      H = Math.max(420, Math.round(rect.height * scale));
      backCanvas.width = W;
      backCanvas.height = H;
      frontCanvas.width = W;
      frontCanvas.height = H;
    };

    syncSize();
    window.addEventListener('resize', syncSize);
    const resizeTimer = window.setTimeout(syncSize, 150);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const smokes: PlumeSmoke[] = [];
    const flames: PlumeFlame[] = [];
    const embers: WindEmber[] = [];
    const ashes: AshParticle[] = [];
    const skyBanks: SkySmokeBank[] = [];

    const maxSmokes = lowGraphics ? 36 : 74;
    const maxFlames = lowGraphics ? 28 : 56;
    const maxEmbers = lowGraphics ? 24 : 58;
    const maxAsh = lowGraphics ? 14 : 34;

    // Seed drifting high-altitude smoke canopy across upper sky
    for (let i = 0; i < (lowGraphics ? 6 : 12); i++) {
      skyBanks.push({
        x: Math.random() * W,
        y: H * (0.02 + Math.random() * 0.24),
        vx: 0.14 + Math.random() * 0.24,
        size: Math.min(W, H) * (0.34 + Math.random() * 0.28),
        alpha: 0.18 + Math.random() * 0.2,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.002,
        spriteIdx: i % sprites.smokeDark.length,
      });
    }

    const spawnSmoke = (prewarm = 0) => {
      const hs = hotspots[Math.floor(Math.random() * hotspots.length)];
      const baseUnit = Math.min(W, H) * 0.00145;
      const maxLife = 135 + Math.random() * 75;
      const vx = (0.32 + Math.random() * 0.42) * baseUnit * 1.4;
      const vy = -(0.88 + Math.random() * 0.56) * baseUnit * 1.45;
      const startSize = (28 + Math.random() * 18) * hs.scale * baseUnit;
      const maxSize = (118 + Math.random() * 68) * hs.scale * baseUnit;

      const p: PlumeSmoke = {
        x: hs.nx * W + (Math.random() - 0.5) * 28 * hs.scale * baseUnit,
        y: hs.ny * H - 6 * hs.scale * baseUnit,
        vx,
        vy,
        size: startSize,
        maxSize,
        life: maxLife * (1 - prewarm),
        maxLife,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.016,
        spriteIdx: Math.floor(Math.random() * sprites.smokeDark.length),
        litIdx: Math.floor(Math.random() * sprites.smokeLit.length),
        density: 0.52 + Math.random() * 0.28,
        curlPhase: Math.random() * Math.PI * 2,
      };

      if (prewarm > 0) {
        const steps = Math.floor(maxLife * prewarm);
        for (let s = 0; s < steps; s++) {
          const prog = s / maxLife;
          p.x += p.vx * (1 + prog * 0.65);
          p.y += p.vy * (1 - prog * 0.18);
          p.rot += p.vr;
        }
        p.size = startSize + (maxSize - startSize) * Math.pow(prewarm, 0.72);
      }

      smokes.push(p);
    };

    const spawnFlame = (prewarm = 0) => {
      const hs = hotspots[Math.floor(Math.random() * hotspots.length)];
      const baseUnit = Math.min(W, H) * 0.00145;
      const maxLife = 22 + Math.random() * 20;
      const width = (22 + Math.random() * 20) * hs.scale * baseUnit;
      const height = (38 + Math.random() * 34) * hs.scale * baseUnit;

      const f: PlumeFlame = {
        x: hs.nx * W + (Math.random() - 0.5) * 26 * hs.scale * baseUnit,
        y: hs.ny * H + (Math.random() - 0.5) * 6 * baseUnit,
        vx: (0.14 + Math.random() * 0.28) * baseUnit,
        vy: -(0.78 + Math.random() * 0.72) * baseUnit,
        width,
        height,
        life: maxLife * (1 - prewarm),
        maxLife,
        rot: (Math.random() - 0.35) * 0.24,
        vr: (Math.random() - 0.5) * 0.015,
        spriteIdx: Math.floor(Math.random() * sprites.flameWisp.length),
        intensity: 0.72 + Math.random() * 0.34,
      };

      if (prewarm > 0) {
        const steps = Math.floor(maxLife * prewarm);
        f.x += f.vx * steps;
        f.y += f.vy * steps;
      }

      flames.push(f);
    };

    const spawnEmber = (anywhere = false) => {
      const baseUnit = Math.min(W, H) * 0.00145;
      const hs = hotspots[Math.floor(Math.random() * hotspots.length)];
      const maxLife = 75 + Math.random() * 95;
      embers.push({
        x: anywhere ? Math.random() * W : hs.nx * W + (Math.random() - 0.5) * 52 * baseUnit,
        y: anywhere ? Math.random() * H : hs.ny * H - Math.random() * 20 * baseUnit,
        vx: (0.42 + Math.random() * 0.95) * baseUnit * 1.2,
        vy: -(0.65 + Math.random() * 1.35) * baseUnit * 1.2,
        size: (1.5 + Math.random() * 2.6) * Math.max(0.75, baseUnit),
        life: maxLife * (anywhere ? Math.random() : 1),
        maxLife,
        phase: Math.random() * Math.PI * 2,
        bright: 0.7 + Math.random() * 0.3,
      });
    };

    const spawnAsh = (anywhere = false) => {
      const baseUnit = Math.min(W, H) * 0.00145;
      ashes.push({
        x: anywhere ? Math.random() * W : -20 + Math.random() * (W * 0.85),
        y: anywhere ? Math.random() * H : -15 + Math.random() * (H * 0.2),
        vx: (0.28 + Math.random() * 0.55) * baseUnit,
        vy: (0.35 + Math.random() * 0.55) * baseUnit,
        size: (2.8 + Math.random() * 4.2) * Math.max(0.8, baseUnit),
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.06,
        alpha: 0.22 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2,
      });
    };

    // Prewarm immediately so burning harbor looks fully alive on frame 1
    for (let i = 0; i < Math.floor(maxSmokes * 0.85); i++) {
      spawnSmoke(i / Math.floor(maxSmokes * 0.85));
    }
    for (let i = 0; i < Math.floor(maxFlames * 0.75); i++) {
      spawnFlame(i / Math.floor(maxFlames * 0.75));
    }
    for (let i = 0; i < maxEmbers; i++) {
      spawnEmber(true);
    }
    for (let i = 0; i < maxAsh; i++) {
      spawnAsh(true);
    }

    let rafId = 0;
    let frame = 0;
    let lastTime = performance.now();

    const drawWaterReflections = (t: number) => {
      // A. Still dark soot & oil-slick patches resting on the frozen burned sea
      bCtx.save();
      bCtx.globalCompositeOperation = 'multiply';
      const slickCount = lowGraphics ? 3 : 5;
      for (let s = 0; s < slickCount; s++) {
        const sx = W * (0.42 + s * 0.12);
        const sy = H * (0.46 + (s % 3) * 0.15);
        const rx = W * (0.14 + (s % 2) * 0.06);
        const ry = H * (0.045 + (s % 2) * 0.02);
        const slickGrad = bCtx.createRadialGradient(sx, sy, 2, sx, sy, rx);
        slickGrad.addColorStop(0, 'rgba(24, 14, 12, 0.42)');
        slickGrad.addColorStop(0.55, 'rgba(38, 18, 14, 0.24)');
        slickGrad.addColorStop(1, 'rgba(30, 15, 12, 0)');
        bCtx.fillStyle = slickGrad;
        bCtx.beginPath();
        bCtx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        bCtx.fill();
      }
      bCtx.restore();

      // B. Still-water ambient firelight reflections (flickering gently with flames, no moving waves)
      bCtx.save();
      bCtx.globalCompositeOperation = 'screen';

      for (let hIdx = 0; hIdx < hotspots.length; hIdx++) {
        const hs = hotspots[hIdx];
        if (!hs.waterReflectY || !hs.waterReflectSpan || !hs.waterReflectWidth) continue;

        const cx = hs.nx * W;
        const startY = hs.waterReflectY * H;
        const spanY = hs.waterReflectSpan * H;
        const maxWidth = hs.waterReflectWidth * W;

        // Soft vertical flame-glow reflection synced to fire flicker on calm dead water
        const flicker =
          0.84 +
          0.11 * Math.sin(t * 5.2 + hIdx * 2.1) +
          0.05 * Math.cos(t * 11.3 + hIdx * 4.3);

        const washGrad = bCtx.createRadialGradient(
          cx,
          startY + spanY * 0.28,
          2,
          cx,
          startY + spanY * 0.36,
          Math.max(maxWidth, spanY) * 0.85
        );
        washGrad.addColorStop(0, `rgba(255, 142, 38, ${0.3 * flicker * hs.scale})`);
        washGrad.addColorStop(0.5, `rgba(220, 68, 16, ${0.16 * flicker * hs.scale})`);
        washGrad.addColorStop(1, 'rgba(180, 30, 10, 0)');
        bCtx.fillStyle = washGrad;
        bCtx.beginPath();
        bCtx.ellipse(cx, startY + spanY * 0.36, maxWidth * 0.82, spanY * 0.65, 0, 0, Math.PI * 2);
        bCtx.fill();
      }

      bCtx.restore();
    };

    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    const minFrameMs = lowGraphics || isTouchDevice ? 66 : 42; // ~15fps mobile/low, ~24fps desktop

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      if (now - lastTime < minFrameMs) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min((now - lastTime) / 16.67, 2.4);
      lastTime = now;
      const t = now * 0.001;
      frame += 1;

      if (!prefersReducedMotion || frame % 3 === 0) {
        bCtx.clearRect(0, 0, W, H);
        fCtx.clearRect(0, 0, W, H);

        // Continuous spawning
        if (smokes.length < maxSmokes && frame % (lowGraphics ? 3 : 2) === 0) {
          spawnSmoke(0);
        }
        if (flames.length < maxFlames) {
          spawnFlame(0);
          if (!lowGraphics && frame % 2 === 0 && flames.length < maxFlames) {
            spawnFlame(0);
          }
        }
        if (embers.length < maxEmbers && frame % 2 === 0) {
          spawnEmber(false);
        }
        if (ashes.length < maxAsh && frame % 5 === 0) {
          spawnAsh(false);
        }

        // 1. High-altitude drifting smoke canopy across sky
        for (const bank of skyBanks) {
          bank.x += bank.vx * dt;
          bank.rot += bank.vr * dt;
          if (bank.x - bank.size * 0.55 > W) {
            bank.x = -bank.size * 0.5;
          }
          bCtx.save();
          bCtx.globalAlpha = bank.alpha;
          bCtx.translate(bank.x, bank.y);
          bCtx.rotate(bank.rot);
          bCtx.scale(1.65, 0.72);
          bCtx.drawImage(
            sprites.smokeDark[bank.spriteIdx],
            -bank.size * 0.5,
            -bank.size * 0.5,
            bank.size,
            bank.size
          );
          bCtx.restore();
        }

        // 2. Shimmering firelight reflections dancing across the ocean waves
        drawWaterReflections(t);

        // 3. Soft flickering firelight halos illuminating shoreline trees/rocks/fortress walls
        bCtx.save();
        bCtx.globalCompositeOperation = 'screen';
        for (let i = 0; i < hotspots.length; i++) {
          const hs = hotspots[i];
          const pulse =
            0.84 +
            0.14 * Math.sin(t * 7.8 + i * 1.9) +
            0.07 * Math.cos(t * 15.1 + i * 3.7);
          const hx = hs.nx * W;
          const hy = hs.ny * H;
          const r = Math.min(W, H) * 0.17 * hs.scale * pulse;
          const halo = bCtx.createRadialGradient(hx, hy - r * 0.08, 2, hx, hy, r);
          halo.addColorStop(0, `rgba(255, 178, 72, ${0.42 * pulse})`);
          halo.addColorStop(0.38, `rgba(240, 86, 18, ${0.24 * pulse})`);
          halo.addColorStop(0.75, `rgba(170, 28, 12, ${0.09 * pulse})`);
          halo.addColorStop(1, 'rgba(140, 20, 8, 0)');
          bCtx.fillStyle = halo;
          bCtx.beginPath();
          bCtx.arc(hx, hy, r, 0, Math.PI * 2);
          bCtx.fill();
        }
        bCtx.restore();

        // 4. Billowing volumetric shoreline smoke columns (textured fBm clouds)
        for (let i = smokes.length - 1; i >= 0; i--) {
          const p = smokes[i];
          p.life -= dt;
          if (p.life <= 0) {
            smokes.splice(i, 1);
            continue;
          }
          const prog = 1 - p.life / p.maxLife;
          const windGust = Math.sin(t * 1.5 + p.curlPhase + prog * 4.5) * 0.35;
          p.x += (p.vx * (1 + prog * 0.72) + windGust) * dt;
          p.y += p.vy * (1 - prog * 0.16) * dt;
          p.rot += p.vr * dt;
          p.size = p.size + (p.maxSize - p.size) * 0.025 * dt;

          const fadeIn = Math.min(1, prog * 5.8);
          const fadeOut = Math.pow(Math.max(0, 1 - Math.max(0, prog - 0.52) / 0.48), 1.4);
          const alpha = p.density * fadeIn * fadeOut;
          if (alpha <= 0.01) continue;

          // Lower smoke near the flames catches warm orange under-illumination; upper smoke turns charcoal soot
          const litFactor = Math.max(0, 1 - prog * 3.4);

          bCtx.save();
          bCtx.translate(p.x, p.y);
          bCtx.rotate(p.rot);
          bCtx.scale(1.18, 0.94);

          bCtx.globalAlpha = alpha * (1 - litFactor * 0.45);
          bCtx.drawImage(
            sprites.smokeDark[p.spriteIdx],
            -p.size * 0.5,
            -p.size * 0.5,
            p.size,
            p.size
          );

          if (litFactor > 0.06) {
            bCtx.globalAlpha = alpha * litFactor * 0.92;
            bCtx.drawImage(
              sprites.smokeLit[p.litIdx],
              -p.size * 0.5,
              -p.size * 0.5,
              p.size,
              p.size
            );
          }

          bCtx.restore();
        }

        // 5. Turbulent licking shoreline flames (textured additive wisps)
        bCtx.save();
        bCtx.globalCompositeOperation = 'lighter';
        for (let i = flames.length - 1; i >= 0; i--) {
          const f = flames[i];
          f.life -= dt;
          if (f.life <= 0) {
            flames.splice(i, 1);
            continue;
          }
          const prog = 1 - f.life / f.maxLife;
          const sway = Math.sin(t * 9.5 + i * 1.7 + prog * 5) * 0.42;
          f.x += (f.vx + sway) * dt;
          f.y += f.vy * (1 + prog * 0.45) * dt;
          f.rot += f.vr * dt;

          const scaleX = (1 - prog * 0.62) * (0.92 + 0.14 * Math.sin(t * 14 + i));
          const scaleY = 0.85 + Math.sin(prog * Math.PI) * 0.48;
          const fadeIn = Math.min(1, prog * 6.5);
          const fadeOut = Math.pow(1 - prog, 1.35);
          const alpha = f.intensity * fadeIn * fadeOut;
          if (alpha <= 0.015) continue;

          bCtx.save();
          bCtx.globalAlpha = Math.min(1, alpha);
          bCtx.translate(f.x, f.y);
          bCtx.rotate(f.rot + sway * 0.14);
          const dw = f.width * scaleX;
          const dh = f.height * scaleY;
          bCtx.drawImage(sprites.flameWisp[f.spriteIdx], -dw * 0.5, -dh * 0.72, dw, dh);
          bCtx.restore();
        }
        bCtx.restore();

        // 6. Front Layer — Wind-swept incandescent embers with motion trails
        fCtx.save();
        fCtx.globalCompositeOperation = 'lighter';
        for (let i = embers.length - 1; i >= 0; i--) {
          const e = embers[i];
          e.life -= dt;
          if (e.life <= 0 || e.x > W + 30 || e.y < -30) {
            embers.splice(i, 1);
            continue;
          }
          const prog = 1 - e.life / e.maxLife;
          const gustX = Math.sin(t * 3.8 + e.phase + prog * 5) * 0.65;
          const gustY = Math.cos(t * 4.4 + e.phase) * 0.25;
          const stepX = (e.vx + gustX) * dt;
          const stepY = (e.vy + gustY) * dt;
          e.x += stepX;
          e.y += stepY;

          const twinkle = 0.55 + 0.45 * Math.sin(t * 16 + e.phase * 3);
          const alpha = Math.min(1, prog * 6) * Math.pow(1 - prog, 1.1) * e.bright * twinkle;
          if (alpha <= 0.02) continue;

          // Subtle luminous motion streak
          fCtx.strokeStyle =
            prog < 0.35
              ? `rgba(255, 240, 175, ${alpha * 0.9})`
              : `rgba(249, 115, 22, ${alpha * 0.75})`;
          fCtx.lineWidth = Math.max(0.8, e.size * 0.48);
          fCtx.lineCap = 'round';
          fCtx.beginPath();
          fCtx.moveTo(e.x, e.y);
          fCtx.lineTo(e.x - stepX * 2.8, e.y - stepY * 2.8);
          fCtx.stroke();

          // Soft glowing ember head
          const glowSz = e.size * 3.8;
          fCtx.globalAlpha = alpha;
          fCtx.drawImage(sprites.emberGlow, e.x - glowSz * 0.5, e.y - glowSz * 0.5, glowSz, glowSz);
          fCtx.globalAlpha = 1;
        }
        fCtx.restore();

        // 7. Front Layer — Drifting charred ash flakes gently tumbling across the harbor
        for (let i = ashes.length - 1; i >= 0; i--) {
          const a = ashes[i];
          const flutter = Math.sin(t * 2.6 + a.phase) * 0.45;
          a.x += (a.vx + flutter) * dt;
          a.y += a.vy * dt;
          a.rot += a.vr * dt;

          if (a.y > H + 20 || a.x > W + 20) {
            ashes.splice(i, 1);
            continue;
          }

          fCtx.save();
          fCtx.globalAlpha = a.alpha;
          fCtx.translate(a.x, a.y);
          fCtx.rotate(a.rot);
          // Tumbling flat paper-ash foreshortening
          fCtx.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(t * 3.1 + a.phase)));
          fCtx.drawImage(sprites.ashFlake, -a.size * 0.5, -a.size * 0.5, a.size, a.size);
          fCtx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
      window.clearTimeout(resizeTimer);
    };
  }, [bgTheme, lowGraphics]);

  return (
    <>
      {/* Subtle natural smoked-dusk sky & darkened ash-sea depth gradient */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 5,
          background:
            'linear-gradient(180deg, rgba(16, 11, 10, 0.52) 0%, rgba(28, 15, 11, 0.28) 36%, rgba(36, 14, 10, 0.34) 64%, rgba(16, 8, 7, 0.54) 100%)',
        }}
      />
      {/* Realistic sea-surface color shift: turns bright blue ocean into smoky volcanic crimson-charcoal water */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '30%',
          bottom: 0,
          pointerEvents: 'none',
          zIndex: 5,
          background:
            'linear-gradient(180deg, rgba(140, 42, 16, 0) 0%, rgba(122, 34, 14, 0.42) 24%, rgba(88, 24, 12, 0.52) 68%, rgba(44, 14, 10, 0.58) 100%)',
          mixBlendMode: 'color',
        }}
      />
      {/* Warm distant firelight horizon & sea glow */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 5,
          background:
            'radial-gradient(ellipse at 52% 40%, rgba(234, 88, 12, 0.24) 0%, rgba(145, 42, 16, 0.14) 50%, transparent 80%)',
          mixBlendMode: 'screen',
        }}
      />
      {/* Back volumetric fire, smoke columns & water reflections canvas (behind buildings & ships) */}
      <canvas
        ref={backCanvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 6,
        }}
      />
      {/* Front drifting incandescent embers & falling charred ash (in front of buildings & ships) */}
      <canvas
        ref={frontCanvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 16,
        }}
      />
    </>
  );
};

export default React.memo(HarborInfernoOverlay);
