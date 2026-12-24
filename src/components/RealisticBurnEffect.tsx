import React, { useEffect, useId, useRef } from 'react';
import { getFireNoiseSprites } from '../utils/fireNoiseSprites';

export interface RealisticBurnEffectProps {
  variant?: 'ship' | 'building';
  /** Pass true when parent ship container applies scaleX(-1) so wind drift stays natural */
  flipX?: boolean;
  /** Optional seed so each ship/building flickers independently */
  seed?: string | number;
  /** Intensity multiplier (default 1) */
  intensity?: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  maxSize: number;
  life: number;
  maxLife: number;
  rotation: number;
  vr: number;
  warmth: number;
  spriteIdx: number;
  litIdx: number;
  density: number;
  curlPhase: number;
}

interface FlameParticle {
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
  isLick: boolean;
}

interface EmberSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  phase: number;
}

const hashSeed = (seed: string | number | undefined): number => {
  if (seed === undefined || seed === null) return 17;
  const str = String(seed);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
};

export const RealisticBurnEffect: React.FC<RealisticBurnEffectProps> = ({
  variant = 'ship',
  flipX = false,
  seed,
  intensity = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const svgRawId = useId();
  const safeId = svgRawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const numericSeed = hashSeed(seed);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = getFireNoiseSprites();

    // Logical canvas coordinate space:
    // Width = 320, Height = 380 so smoke column has generous headroom above hull/roof
    const W = 320;
    const H = 380;
    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    const dpr = isTouchDevice ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const emitters =
      variant === 'building'
        ? [
            { x: 114, y: 274, scale: 1.0 * intensity }, // left wing / porch
            { x: 162, y: 244, scale: 1.24 * intensity }, // central roof blaze
            { x: 206, y: 278, scale: 0.94 * intensity }, // right wing
            { x: 142, y: 266, scale: 0.85 * intensity }, // lower facade flame
          ]
        : [
            { x: 170, y: 286, scale: 1.12 * intensity }, // main mid-deck / hull breach fire
            { x: 192, y: 294, scale: 0.82 * intensity }, // side deck fire tongue
            { x: 150, y: 292, scale: 0.68 * intensity }, // inner deck flare
          ];

    // Keep visual wind drifting smoothly upward-right across the entire harbor regardless of ship scaleX flip
    const windDir = flipX ? -1 : 1;

    const smokePuffs: SmokePuff[] = [];
    const flameParticles: FlameParticle[] = [];
    const embers: EmberSpark[] = [];

    const maxSmoke = variant === 'building' ? 54 : 42;
    const maxFlames = variant === 'building' ? 52 : 40;
    const maxEmbers = variant === 'building' ? 30 : 24;

    const spawnSmoke = (prewarmFrac = 0) => {
      const em = emitters[Math.floor(Math.random() * emitters.length)];
      const maxLife = (variant === 'building' ? 120 : 98) + Math.random() * 48;
      const startLife = maxLife * (1 - prewarmFrac);
      const vx = windDir * ((variant === 'building' ? 0.56 : 0.78) + Math.random() * 0.44);
      const vy = -((variant === 'building' ? 1.48 : 1.28) + Math.random() * 0.56);
      const startSize = (28 + Math.random() * 14) * em.scale;
      const maxSize = (92 + Math.random() * 44) * em.scale;

      const puff: SmokePuff = {
        x: em.x + (Math.random() - 0.5) * (variant === 'building' ? 24 : 18),
        y: em.y - 14 - Math.random() * 14,
        vx,
        vy,
        size: startSize,
        maxSize,
        life: startLife,
        maxLife,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.022,
        warmth: 0.75 + Math.random() * 0.25,
        spriteIdx: Math.floor(Math.random() * sprites.smokeDark.length),
        litIdx: Math.floor(Math.random() * sprites.smokeLit.length),
        density: 0.58 + Math.random() * 0.28,
        curlPhase: numericSeed * 0.01 + Math.random() * Math.PI * 2,
      };

      if (prewarmFrac > 0) {
        const steps = Math.floor(maxLife * prewarmFrac);
        for (let s = 0; s < steps; s++) {
          puff.x += puff.vx * (1 + (s / maxLife) * 0.38);
          puff.y += puff.vy;
          puff.rotation += puff.vr;
        }
        puff.size = startSize + (maxSize - startSize) * Math.pow(prewarmFrac, 0.72);
      }

      smokePuffs.push(puff);
    };

    const spawnFlame = (prewarmFrac = 0) => {
      const em = emitters[Math.floor(Math.random() * emitters.length)];
      const isLick = Math.random() < 0.26;
      const maxLife = (isLick ? 16 : 20) + Math.random() * 14;
      const startLife = maxLife * (1 - prewarmFrac);
      const spreadX = (Math.random() - 0.5) * (variant === 'building' ? 24 : 18) * em.scale;

      const fp: FlameParticle = {
        x: em.x + spreadX,
        y: em.y + (Math.random() - 0.5) * 6,
        vx: windDir * (0.28 + Math.random() * 0.48) + (Math.random() - 0.5) * 0.3,
        vy: -(isLick ? 1.9 + Math.random() * 1.3 : 1.15 + Math.random() * 0.95) * em.scale,
        width: (isLick ? 18 + Math.random() * 14 : 28 + Math.random() * 20) * em.scale,
        height: (isLick ? 34 + Math.random() * 26 : 46 + Math.random() * 34) * em.scale,
        life: startLife,
        maxLife,
        rot: windDir * (0.06 + Math.random() * 0.16) + (Math.random() - 0.5) * 0.14,
        vr: (Math.random() - 0.5) * 0.02,
        spriteIdx: Math.floor(Math.random() * sprites.flameWisp.length),
        intensity: isLick ? 0.65 + Math.random() * 0.3 : 0.78 + Math.random() * 0.28,
        isLick,
      };

      if (prewarmFrac > 0) {
        const steps = Math.floor(maxLife * prewarmFrac);
        fp.x += fp.vx * steps;
        fp.y += fp.vy * steps;
      }

      flameParticles.push(fp);
    };

    const spawnEmber = () => {
      const em = emitters[Math.floor(Math.random() * emitters.length)];
      const maxLife = 34 + Math.random() * 36;
      embers.push({
        x: em.x + (Math.random() - 0.5) * 28,
        y: em.y - 6 - Math.random() * 18,
        vx: windDir * (0.45 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.65,
        vy: -(1.7 + Math.random() * 2.1),
        size: 1.2 + Math.random() * 1.7,
        life: maxLife,
        maxLife,
        phase: Math.random() * Math.PI * 2,
      });
    };

    // Prewarm smoke and flames immediately
    const initialPuffs = variant === 'building' ? 40 : 32;
    for (let i = 0; i < initialPuffs; i++) {
      spawnSmoke(i / initialPuffs);
    }
    const initialFlames = variant === 'building' ? 36 : 28;
    for (let i = 0; i < initialFlames; i++) {
      spawnFlame(i / initialFlames);
    }

    let frame = 0;
    let rafId = 0;
    let lastTime = performance.now();
    const minFrameMs = isTouchDevice ? 62 : 42; // ~16fps mobile, ~24fps desktop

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
      const dt = Math.min((now - lastTime) / 16.67, 2.5);
      lastTime = now;
      const t = now * 0.001 + numericSeed * 0.017;
      frame += 1;

      if (!prefersReducedMotion || frame % 3 === 0) {
        ctx.clearRect(0, 0, W, H);

        // Continuous volumetric smoke, turbulent flames & bright sparks
        if (frame % 2 === 0 && smokePuffs.length < maxSmoke) {
          spawnSmoke(0);
        }
        if (flameParticles.length < maxFlames) {
          spawnFlame(0);
          if (flameParticles.length < maxFlames) {
            spawnFlame(0);
          }
        }
        if (frame % 2 === 0 && embers.length < maxEmbers) {
          spawnEmber();
        }

        // 1. Thick Billowing Textured Charcoal Smoke Plume (with molten underside bounce light)
        for (let i = smokePuffs.length - 1; i >= 0; i--) {
          const p = smokePuffs[i];
          p.life -= dt;
          if (p.life <= 0) {
            smokePuffs.splice(i, 1);
            continue;
          }

          const progress = 1 - p.life / p.maxLife;
          const curl = Math.sin(t * 2.1 + p.curlPhase + progress * 4.2) * 0.34;
          p.x += (p.vx * (1 + progress * 0.45) + curl) * dt;
          p.y += p.vy * (1 - progress * 0.14) * dt;
          p.rotation += p.vr * dt;
          p.size = p.size + (p.maxSize - p.size) * 0.03 * dt;

          const fadeIn = Math.min(1, progress * 6.5);
          const fadeOut = Math.pow(Math.max(0, 1 - Math.max(0, progress - 0.5) / 0.5), 1.38);
          const alpha = p.density * fadeIn * fadeOut;
          if (alpha <= 0.012) continue;

          const underGlow = Math.max(0, 1 - progress * 3.1) * p.warmth;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(1.18, 0.94);

          ctx.globalAlpha = alpha * (1 - underGlow * 0.42);
          ctx.drawImage(
            sprites.smokeDark[p.spriteIdx],
            -p.size * 0.5,
            -p.size * 0.5,
            p.size,
            p.size
          );

          if (underGlow > 0.06) {
            ctx.globalAlpha = alpha * underGlow * 0.95;
            ctx.drawImage(
              sprites.smokeLit[p.litIdx],
              -p.size * 0.5,
              -p.size * 0.5,
              p.size,
              p.size
            );
          }

          ctx.restore();
        }

        // 2. Additive Warm Ambient Firelight & Incandescent Seat-of-Fire Cores
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (let eIdx = 0; eIdx < emitters.length; eIdx++) {
          const em = emitters[eIdx];
          const pulse =
            0.86 +
            0.12 * Math.sin(t * 8.4 + eIdx * 2.1) +
            0.06 * Math.cos(t * 17.3 + eIdx * 4.5);

          // Wide ambient firelight bloom
          const glowR = (variant === 'building' ? 76 : 64) * em.scale * pulse;
          const halo = ctx.createRadialGradient(em.x, em.y - 12, 2, em.x, em.y - 8, glowR);
          halo.addColorStop(0, `rgba(255, 198, 92, ${0.46 * pulse})`);
          halo.addColorStop(0.36, `rgba(242, 92, 18, ${0.28 * pulse})`);
          halo.addColorStop(0.72, `rgba(185, 28, 28, ${0.11 * pulse})`);
          halo.addColorStop(1, 'rgba(160, 20, 10, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(em.x, em.y - 8, glowR, 0, Math.PI * 2);
          ctx.fill();

          // White-hot molten base coal glow anchored tightly to the roof/hull breach
          const coreR = (variant === 'building' ? 20 : 17) * em.scale * pulse;
          const core = ctx.createRadialGradient(em.x, em.y - 3, 1, em.x, em.y - 3, coreR);
          core.addColorStop(0, `rgba(255, 255, 238, ${0.82 * pulse})`);
          core.addColorStop(0.42, `rgba(255, 190, 62, ${0.52 * pulse})`);
          core.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = core;
          ctx.beginPath();
          ctx.ellipse(em.x, em.y - 3, coreR * 1.18, coreR * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3. Turbulent Rising Textured Flame Plumes & Detached Licking Tongues
        for (let i = flameParticles.length - 1; i >= 0; i--) {
          const f = flameParticles[i];
          f.life -= dt;
          if (f.life <= 0) {
            flameParticles.splice(i, 1);
            continue;
          }

          const prog = 1 - f.life / f.maxLife;
          const turbSway = Math.sin(t * 10.5 + i * 1.9 + prog * 5.2) * (f.isLick ? 1.15 : 0.65);
          f.x += (f.vx + turbSway) * dt;
          f.y += f.vy * (1 + prog * 0.35) * dt;
          f.rot += f.vr * dt;

          const widthScale = (1 - prog * 0.68) * (0.9 + 0.14 * Math.sin(t * 16 + i));
          const heightScale = 0.8 + Math.sin(prog * Math.PI) * 0.54;
          const fadeIn = Math.min(1, prog * 7.2);
          const fadeOut = Math.pow(1 - prog, 1.32);
          const alpha = f.intensity * fadeIn * fadeOut;
          if (alpha <= 0.015) continue;

          ctx.save();
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot + turbSway * 0.12);
          const dw = f.width * widthScale;
          const dh = f.height * heightScale;
          ctx.drawImage(sprites.flameWisp[f.spriteIdx], -dw * 0.5, -dh * 0.74, dw, dh);
          ctx.restore();
        }

        // 4. Crackling Incandescent Sparks & Motion Trails shooting up into the smoke
        for (let i = embers.length - 1; i >= 0; i--) {
          const s = embers[i];
          s.life -= dt;
          if (s.life <= 0) {
            embers.splice(i, 1);
            continue;
          }
          const prog = 1 - s.life / s.maxLife;
          const stepX = (s.vx + Math.sin(t * 8.5 + s.phase) * 0.55) * dt;
          const stepY = s.vy * dt;
          s.x += stepX;
          s.y += stepY;

          const twinkle = 0.6 + 0.4 * Math.sin(t * 19 + s.phase * 3);
          const sparkAlpha = Math.max(0, (1 - prog) * twinkle);

          ctx.strokeStyle =
            prog < 0.35
              ? `rgba(255, 248, 190, ${sparkAlpha * 0.92})`
              : `rgba(251, 136, 36, ${sparkAlpha * 0.8})`;
          ctx.lineWidth = Math.max(0.75, s.size * 0.55);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - stepX * 2.6, s.y - stepY * 2.6);
          ctx.stroke();

          const glowSz = s.size * 4.2 * (1 - prog * 0.35);
          ctx.globalAlpha = sparkAlpha;
          ctx.drawImage(sprites.emberGlow, s.x - glowSz * 0.5, s.y - glowSz * 0.5, glowSz, glowSz);
          ctx.globalAlpha = 1;
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [variant, flipX, numericSeed, intensity]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 15,
        overflow: 'visible',
      }}
    >
      {/* 1. Localized Hull Scratches, Splintered Breach & Scorch Marks */}
      {variant === 'ship' ? (
        <>
          {/* Warm orange fire reflection cast directly across the mid-deck & hull */}
          <div
            style={{
              position: 'absolute',
              left: '16%',
              top: '28%',
              width: '72%',
              height: '52%',
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at 58% 58%, rgba(255, 145, 35, 0.44) 0%, rgba(234, 88, 12, 0.22) 45%, transparent 78%)',
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />

          {/* Localized charred impact breach & jagged hull scratches on the ship side */}
          <svg
            viewBox="0 0 200 190"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              overflow: 'visible',
            }}
          >
            <defs>
              <radialGradient id={`hull-scorch-${safeId}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(10, 6, 4, 0.94)" />
                <stop offset="45%" stopColor="rgba(26, 14, 8, 0.78)" />
                <stop offset="78%" stopColor="rgba(48, 22, 10, 0.32)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
              <radialGradient id={`hull-ember-${safeId}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255, 220, 120, 0.92)" />
                <stop offset="45%" stopColor="rgba(249, 115, 22, 0.72)" />
                <stop offset="100%" stopColor="rgba(220, 38, 38, 0)" />
              </radialGradient>
            </defs>

            <ellipse cx="114" cy="118" rx="30" ry="15" transform="rotate(-7 114 118)" fill={`url(#hull-scorch-${safeId})`} />
            <ellipse cx="94" cy="122" rx="18" ry="9" transform="rotate(5 94 122)" fill={`url(#hull-scorch-${safeId})`} />

            <path
              d="M98,113 L105,107 L110,112 L118,106 L124,113 L133,111 L128,119 L135,125 L123,124 L117,129 L111,123 L101,126 L95,120 Z"
              fill="#0b0604"
              fillOpacity="0.92"
              stroke="#2a1408"
              strokeWidth="1.2"
            />

            <ellipse cx="114" cy="117" rx="10" ry="4.5" fill={`url(#hull-ember-${safeId})`} />

            <g stroke="#0d0705" strokeLinecap="round" opacity="0.88">
              <path d="M74,115 L96,118 L104,115" strokeWidth="2.1" fill="none" />
              <path d="M78,123 L100,121 L110,124" strokeWidth="1.7" fill="none" />
              <path d="M84,108 L99,113" strokeWidth="1.5" fill="none" />
              <path d="M126,112 L146,105 L154,107" strokeWidth="2.0" fill="none" />
              <path d="M128,119 L149,115" strokeWidth="1.8" fill="none" />
              <path d="M123,125 L143,128 L151,125" strokeWidth="1.6" fill="none" />
              <path d="M107,104 L112,96" strokeWidth="1.6" fill="none" />
              <path d="M119,105 L125,95" strokeWidth="1.5" fill="none" />
            </g>

            <g stroke="#f97316" strokeLinecap="round" opacity="0.72">
              <path d="M98,116 L106,114" strokeWidth="1.1" fill="none" />
              <path d="M122,114 L131,112" strokeWidth="1.1" fill="none" />
              <path d="M112,123 L121,124" strokeWidth="1.1" fill="none" />
            </g>
          </svg>
        </>
      ) : (
        <>
          {/* Warm golden-orange firelight wash across charred building walls & roof */}
          <div
            style={{
              position: 'absolute',
              left: '2%',
              top: '14%',
              width: '96%',
              height: '80%',
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at 50% 56%, rgba(255, 148, 36, 0.5) 0%, rgba(234, 88, 12, 0.26) 52%, transparent 80%)',
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />

          {/* Localized charred roof/facade soot & glowing structural cracks */}
          <svg
            viewBox="0 0 200 200"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <radialGradient id={`bldg-scorch-${safeId}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(10, 5, 3, 0.9)" />
                <stop offset="55%" stopColor="rgba(28, 12, 6, 0.56)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
              <radialGradient id={`bldg-ember-${safeId}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255, 224, 120, 0.9)" />
                <stop offset="50%" stopColor="rgba(249, 115, 22, 0.62)" />
                <stop offset="100%" stopColor="rgba(220, 38, 38, 0)" />
              </radialGradient>
            </defs>
            <ellipse cx="96" cy="96" rx="34" ry="22" fill={`url(#bldg-scorch-${safeId})`} />
            <ellipse cx="64" cy="126" rx="26" ry="16" fill={`url(#bldg-scorch-${safeId})`} />
            <ellipse cx="136" cy="128" rx="26" ry="16" fill={`url(#bldg-scorch-${safeId})`} />
            <ellipse cx="98" cy="98" rx="14" ry="8" fill={`url(#bldg-ember-${safeId})`} />
            <ellipse cx="66" cy="124" rx="10" ry="5" fill={`url(#bldg-ember-${safeId})`} />
            <ellipse cx="134" cy="126" rx="10" ry="5" fill={`url(#bldg-ember-${safeId})`} />
            <g stroke="#140905" strokeLinecap="round" opacity="0.88" fill="none">
              <path d="M74,94 L94,86 L112,97" strokeWidth="2.4" />
              <path d="M52,124 L72,118 L82,127" strokeWidth="2.0" />
              <path d="M122,126 L142,119 L152,128" strokeWidth="2.0" />
            </g>
            <g stroke="#fb923c" strokeLinecap="round" opacity="0.82" fill="none">
              <path d="M86,91 L99,88" strokeWidth="1.4" />
              <path d="M60,122 L72,119" strokeWidth="1.2" />
              <path d="M130,124 L142,120" strokeWidth="1.2" />
            </g>
          </svg>
        </>
      )}

      {/* 2. Photorealistic Volumetric Fire, Embers & Billowing Soot Smoke Canvas */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          left: '-25%',
          top: '-110%',
          width: '150%',
          height: '215%',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

export default React.memo(RealisticBurnEffect);
