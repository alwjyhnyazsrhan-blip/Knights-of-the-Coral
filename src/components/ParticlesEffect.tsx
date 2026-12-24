import React, { useEffect, useRef } from 'react';
import { getFireNoiseSprites } from '../utils/fireNoiseSprites';

export interface ParticlesEffectProps {
  // Preserved prop for API compatibility (continuous harbor inferno is rendered by HarborInfernoOverlay)
  portDestroyed?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  life: number;
  maxLife: number;
  rot: number;
  vr: number;
  spriteIdx: number;
  type: 'fire' | 'smoke' | 'spark' | 'water' | 'gold';
}

export default function ParticlesEffect({ portDestroyed: _portDestroyed }: ParticlesEffectProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationRef = useRef<number | null>(null);
  const logicalSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  // Resize handler to keep canvas aligned with its parent
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        logicalSizeRef.current = { w: rect.width, h: rect.height };
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    const timer = setTimeout(handleResize, 120);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timer);
    };
  }, []);

  const startLoopRef = useRef<() => void>(() => {});

  // Main Animation Loop (demand-driven: 0% CPU/GPU when idle or hidden)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = getFireNoiseSprites();
    let isRunning = false;
    let lastDrawTime = 0;
    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    const minFrameMs = isTouchDevice ? 33 : 16; // ~30fps on mobile, 60fps on desktop

    const stopLoop = () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      isRunning = false;
    };

    const render = (now: number) => {
      if (document.hidden) {
        stopLoop();
        return;
      }

      if (lastDrawTime && now - lastDrawTime < minFrameMs) {
        animationRef.current = requestAnimationFrame(render);
        return;
      }
      lastDrawTime = now;

      const particles = particlesRef.current;
      const { w: lw, h: lh } = logicalSizeRef.current;
      ctx.clearRect(0, 0, lw || canvas.width, lh || canvas.height);

      if (particles.length === 0) {
        stopLoop();
        return;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rot += p.vr;
        p.life -= 1;

        if (p.type === 'smoke') {
          p.size += 0.45;
          p.vx *= 0.985;
          p.alpha = Math.max(0, (p.life / p.maxLife) * 0.78);
        } else if (p.type === 'fire') {
          p.size = Math.max(0.1, p.size * 0.975);
          p.vx *= 0.97;
          p.alpha = Math.max(0, p.life / p.maxLife);
        } else {
          p.alpha = Math.max(0, p.life / p.maxLife);
        }

        if (p.life <= 0 || p.size <= 0.1 || p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;

        if (p.type === 'fire') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          const drawSz = p.size * 3.1;
          ctx.drawImage(
            sprites.flameWisp[p.spriteIdx % sprites.flameWisp.length],
            -drawSz * 0.5,
            -drawSz * 0.5,
            drawSz,
            drawSz
          );
        } else if (p.type === 'smoke') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          const drawSz = p.size * 3.0;
          ctx.drawImage(
            sprites.smokeDark[p.spriteIdx % sprites.smokeDark.length],
            -drawSz * 0.5,
            -drawSz * 0.5,
            drawSz,
            drawSz
          );
        } else if (p.type === 'spark') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, p.size * 0.85);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
          ctx.stroke();

          const glowSz = p.size * 4.2;
          ctx.drawImage(sprites.emberGlow, p.x - glowSz * 0.5, p.y - glowSz * 0.5, glowSz, glowSz);
        } else if (p.type === 'gold') {
          ctx.shadowBlur = isTouchDevice ? 0 : 8;
          ctx.shadowColor = '#fbbf24';
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      if (particles.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        stopLoop();
        return;
      }

      animationRef.current = requestAnimationFrame(render);
    };

    const startLoop = () => {
      if (isRunning || document.hidden || particlesRef.current.length === 0) return;
      isRunning = true;
      lastDrawTime = 0;
      animationRef.current = requestAnimationFrame(render);
    };

    startLoopRef.current = startLoop;

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else if (particlesRef.current.length > 0) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopLoop();
    };
  }, []);

  // Function to spawn particles at dynamic coordinates
  const spawnExplosion = (pctX: number, pctY: number, count = 30, type: string = 'explosion') => {
    const canvas = canvasRef.current;
    const lw = logicalSizeRef.current.w || canvas?.width || 0;
    const lh = logicalSizeRef.current.h || canvas?.height || 0;
    if (!canvas || lw === 0 || lh === 0) return;

    const px = (pctX / 100) * lw;
    const py = (pctY / 100) * lh;

    const particles = particlesRef.current;

    if (type === 'explosion' || type === 'destroy') {
      const actualCount = type === 'destroy' ? count * 1.5 : count;

      for (let i = 0; i < actualCount * 0.6; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 8;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (1 + Math.random() * 2),
          size: 1 + Math.random() * 2.8,
          color: Math.random() > 0.4 ? '#fde68a' : '#ffffff',
          alpha: 1,
          decay: 0.02,
          gravity: 0.14,
          life: 22 + Math.random() * 26,
          maxLife: 48,
          rot: 0,
          vr: 0,
          spriteIdx: i,
          type: 'spark',
        });
      }

      for (let i = 0; i < actualCount * 0.5; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.5 + Math.random() * 3.8;
        particles.push({
          x: px + (Math.random() - 0.5) * 18,
          y: py + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          size: 10 + Math.random() * 14,
          color: '#f97316',
          alpha: 1,
          decay: 0.03,
          gravity: -0.06,
          life: 18 + Math.random() * 20,
          maxLife: 38,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.06,
          spriteIdx: Math.floor(Math.random() * 3),
          type: 'fire',
        });
      }

      for (let i = 0; i < actualCount * 0.4; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.2 + Math.random() * 2.2;
        particles.push({
          x: px + (Math.random() - 0.5) * 24,
          y: py + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          size: 14 + Math.random() * 18,
          color: '#262322',
          alpha: 0.8,
          decay: 0.01,
          gravity: -0.06,
          life: 32 + Math.random() * 38,
          maxLife: 70,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.03,
          spriteIdx: Math.floor(Math.random() * 3),
          type: 'smoke',
        });
      }
    } else if (type === 'fire-ember') {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: px + (Math.random() - 0.5) * 32,
          y: py + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 1.4,
          vy: -1.6 - Math.random() * 1.8,
          size: 7 + Math.random() * 9,
          color: '#f97316',
          alpha: 0.9,
          decay: 0.02,
          gravity: -0.03,
          life: 20 + Math.random() * 18,
          maxLife: 38,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.04,
          spriteIdx: Math.floor(Math.random() * 3),
          type: 'fire',
        });

        if (Math.random() > 0.55) {
          particles.push({
            x: px + (Math.random() - 0.5) * 36,
            y: py - 10,
            vx: (Math.random() - 0.5) * 0.9,
            vy: -0.9 - Math.random() * 1.1,
            size: 12 + Math.random() * 14,
            color: '#2a2624',
            alpha: 0.6,
            decay: 0.01,
            gravity: -0.04,
            life: 28 + Math.random() * 28,
            maxLife: 56,
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 0.02,
            spriteIdx: Math.floor(Math.random() * 3),
            type: 'smoke',
          });
        }
      }
    } else if (type === 'water-splash') {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 4 - Math.random() * Math.PI / 2;
        const speed = 1.5 + Math.random() * 5;
        const color = Math.random() > 0.5 ? '#e0f2fe' : '#7dd3fc';
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 5,
          color,
          alpha: 0.9,
          decay: 0.02,
          gravity: 0.18,
          life: 22 + Math.random() * 18,
          maxLife: 40,
          rot: 0,
          vr: 0,
          spriteIdx: 0,
          type: 'water',
        });
      }
    } else if (type === 'gold-gain') {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
        const speed = 2 + Math.random() * 4;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 3 + Math.random() * 3,
          color: '#fbbf24',
          alpha: 1,
          decay: 0.015,
          gravity: 0.12,
          life: 25 + Math.random() * 20,
          maxLife: 45,
          rot: 0,
          vr: 0,
          spriteIdx: 0,
          type: 'gold',
        });
      }
    }

    if (particles.length > 0) {
      startLoopRef.current();
    }
  };

  // Listen to custom window events for dynamic triggerings across app
  useEffect(() => {
    const handleSpawnRequest = (e: Event) => {
      const customEvent = e as CustomEvent<{ x: number; y: number; type: string; count?: number }>;
      const { x, y, type, count } = customEvent.detail;
      spawnExplosion(x, y, count || 20, type);
    };

    window.addEventListener('spawn-pirate-particles', handleSpawnRequest);
    return () => {
      window.removeEventListener('spawn-pirate-particles', handleSpawnRequest);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 99,
      }}
    />
  );
}
