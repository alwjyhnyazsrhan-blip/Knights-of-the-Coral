export interface FireNoiseSprites {
  smokeDark: HTMLCanvasElement[];
  smokeLit: HTMLCanvasElement[];
  flameWisp: HTMLCanvasElement[];
  emberGlow: HTMLCanvasElement;
  ashFlake: HTMLCanvasElement;
}

let cachedSprites: FireNoiseSprites | null = null;

// Fast deterministic 2D hash for smooth value noise
const hash2D = (ix: number, iy: number, seed: number): number => {
  let n = ix * 374761393 + iy * 668265263 + seed * 1442695041;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};

const smoothstep = (t: number): number => t * t * (3 - 2 * t);

const valueNoise2D = (x: number, y: number, seed: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const v00 = hash2D(ix, iy, seed);
  const v10 = hash2D(ix + 1, iy, seed);
  const v01 = hash2D(ix, iy + 1, seed);
  const v11 = hash2D(ix + 1, iy + 1, seed);

  const i1 = v00 + (v10 - v00) * fx;
  const i2 = v01 + (v11 - v01) * fx;
  return i1 + (i2 - i1) * fy;
};

const fbm2D = (x: number, y: number, seed: number, octaves = 4): number => {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let maxAmp = 0;
  for (let o = 0; o < octaves; o++) {
    value += amp * valueNoise2D(x * freq, y * freq, seed + o * 31);
    maxAmp += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return value / maxAmp;
};

/**
 * Generates an organic, billowing charcoal smoke puff sprite using multi-octave fBm noise
 * with dark soot core, crinkled billowing ridges, and optional molten-orange underlighting.
 */
const buildSmokeSprite = (size: number, seed: number, underLit: boolean): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size * 0.5;

  for (let y = 0; y < size; y++) {
    const ny = (y - half) / half; // -1..1
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half; // -1..1
      const dist = Math.sqrt(nx * nx + ny * ny);
      if (dist >= 1.0) continue;

      // Domain-warped fBm so the cloud has turbulent billowing curls rather than a circular silhouette
      const warpX = fbm2D(nx * 2.2 + 4.1, ny * 2.2 + 1.7, seed + 5, 3) - 0.5;
      const warpY = fbm2D(nx * 2.2 + 9.3, ny * 2.2 + 6.4, seed + 19, 3) - 0.5;
      const cloud = fbm2D((nx + warpX * 0.65) * 2.7 + 3.0, (ny + warpY * 0.65) * 2.7 + 3.0, seed, 4);

      // Irregular radial falloff modulated by noise
      const edgeFalloff = Math.max(0, 1 - Math.pow(dist / (0.68 + cloud * 0.34), 2.1));
      const density = Math.min(1, Math.max(0, edgeFalloff * (0.42 + cloud * 0.88)));
      if (density <= 0.008) continue;

      // Subtle directional self-shadowing (top-right slightly lighter ash, bottom-left denser soot)
      const ridge = fbm2D((nx - 0.14) * 3.1 + 2.0, (ny - 0.14) * 3.1 + 2.0, seed + 41, 3);
      const highlight = Math.max(0, Math.min(1, (cloud - ridge + 0.32) * 1.45));

      let r: number;
      let g: number;
      let b: number;

      if (underLit) {
        // Warm molten firelight illuminating the bottom underside of rising smoke
        const bottomWeight = Math.max(0, Math.min(1, (ny + 0.65) * 0.72));
        const glow = bottomWeight * (0.45 + highlight * 0.55) * (1 - dist * 0.35);
        r = Math.round(24 + highlight * 36 + glow * 195);
        g = Math.round(20 + highlight * 28 + glow * 88);
        b = Math.round(18 + highlight * 24 + glow * 18);
      } else {
        // Realistic dark soot / charcoal smoke with soft smoky-grey billow crests
        const base = 14 + highlight * 48 + (1 - density) * 16;
        r = Math.round(base * 1.04);
        g = Math.round(base * 0.99);
        b = Math.round(base * 0.96);
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.min(255, r);
      data[idx + 1] = Math.min(255, g);
      data[idx + 2] = Math.min(255, b);
      data[idx + 3] = Math.min(255, Math.round(density * 235));
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
};

/**
 * Generates an organic, turbulent, ragged flame wisp sprite designed for additive/screen blending.
 * Uses temperature-mapped blackbody colors (white-hot core -> gold -> deep fiery orange -> crimson edge).
 */
const buildFlameWispSprite = (size: number, seed: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size * 0.5;

  for (let y = 0; y < size; y++) {
    const ny = (y - half) / half; // -1 (top tip) .. +1 (base)
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half; // -1..1

      // Teardrop / flame-envelope tapering upward
      const taper = ny < 0 ? 1 + (-ny) * 1.15 : 1 - ny * 0.2;
      const sx = nx * taper;
      const sy = (ny - 0.14) * 0.92;
      const dist = Math.sqrt(sx * sx + sy * sy);
      if (dist >= 1.05) continue;

      // Vertical turbulent stretch for realistic licking fire filaments
      const warpX = (fbm2D(nx * 2.8 + 2.3, ny * 2.0 + 7.1, seed + 13, 3) - 0.5) * 0.68;
      const warpY = (fbm2D(nx * 2.4 + 6.8, ny * 2.6 + 1.9, seed + 29, 3) - 0.5) * 0.55;
      const turb = fbm2D((nx + warpX) * 3.6 + 5.0, (ny + warpY) * 2.6 + 5.0, seed, 4);

      const radial = Math.max(0, 1 - dist / (0.64 + turb * 0.42));
      const heat = Math.min(1, Math.max(0, Math.pow(radial, 1.35) * (0.45 + turb * 0.95)));
      if (heat <= 0.02) continue;

      // Physical blackbody flame color ramp:
      // low heat = deep red-crimson, mid = vibrant orange, high = molten gold, peak = incandescent white-yellow
      let r: number;
      let g: number;
      let b: number;
      if (heat > 0.78) {
        const k = (heat - 0.78) / 0.22;
        r = 255;
        g = Math.round(230 + k * 25);
        b = Math.round(130 + k * 115);
      } else if (heat > 0.48) {
        const k = (heat - 0.48) / 0.3;
        r = 255;
        g = Math.round(118 + k * 112);
        b = Math.round(16 + k * 114);
      } else if (heat > 0.2) {
        const k = (heat - 0.2) / 0.28;
        r = Math.round(215 + k * 40);
        g = Math.round(36 + k * 82);
        b = Math.round(4 + k * 12);
      } else {
        const k = heat / 0.2;
        r = Math.round(150 * k + 55);
        g = Math.round(28 * k);
        b = 0;
      }

      const alpha = Math.min(1, Math.pow(heat, 0.95) * 1.15);
      const idx = (y * size + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
};

const buildEmberGlowSprite = (size: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(255, 255, 235, 1)');
  g.addColorStop(0.22, 'rgba(255, 210, 95, 0.92)');
  g.addColorStop(0.52, 'rgba(249, 105, 18, 0.42)');
  g.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
};

const buildAshFlakeSprite = (size: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = 'rgba(215, 208, 200, 0.85)';
  ctx.beginPath();
  ctx.moveTo(size * 0.18, size * 0.35);
  ctx.lineTo(size * 0.56, size * 0.14);
  ctx.lineTo(size * 0.88, size * 0.42);
  ctx.lineTo(size * 0.72, size * 0.82);
  ctx.lineTo(size * 0.28, size * 0.74);
  ctx.closePath();
  ctx.fill();
  return canvas;
};

export const getFireNoiseSprites = (): FireNoiseSprites => {
  if (cachedSprites) return cachedSprites;

  cachedSprites = {
    smokeDark: [
      buildSmokeSprite(96, 101, false),
      buildSmokeSprite(96, 237, false),
      buildSmokeSprite(96, 419, false),
    ],
    smokeLit: [
      buildSmokeSprite(96, 571, true),
      buildSmokeSprite(96, 733, true),
    ],
    flameWisp: [
      buildFlameWispSprite(96, 821),
      buildFlameWispSprite(96, 947),
      buildFlameWispSprite(96, 1103),
    ],
    emberGlow: buildEmberGlowSprite(32),
    ashFlake: buildAshFlakeSprite(14),
  };

  return cachedSprites;
};
