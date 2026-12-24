import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const rootDir = process.cwd();
const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = rootPkg.version || '1.0.0';

const electronPkgPath = path.join(rootDir, 'electron', 'package.json');
const electronPkg = JSON.parse(fs.readFileSync(electronPkgPath, 'utf8'));
electronPkg.version = version;
fs.writeFileSync(electronPkgPath, JSON.stringify(electronPkg, null, 2) + '\n', 'utf8');

const rawUrl = String(
  process.env.INPUT_URL || process.env.VAR_URL || 'https://kingsofthedeep.vercel.app'
)
  .trim()
  .replace(/\/+$/, '');

if (!rawUrl.startsWith('https://')) {
  throw new Error(`APP_URL must start with https:// (received: ${rawUrl})`);
}

const configPath = path.join(rootDir, 'electron', 'app-config.json');
fs.writeFileSync(configPath, JSON.stringify({ appUrl: rawUrl }, null, 2) + '\n', 'utf8');

const buildDir = path.join(rootDir, 'electron', 'build');
fs.mkdirSync(buildDir, { recursive: true });

const dstPng = path.join(buildDir, 'icon.png');
const icoPath = path.join(buildDir, 'icon.ico');

const pngCandidates = [
  path.join(rootDir, 'public', 'icon-512.png'),
  dstPng,
  path.join(rootDir, 'public', 'icon-maskable-512.png'),
  path.join(rootDir, 'public', 'icon-192.png'),
  path.join(rootDir, 'public', 'apple-touch-icon.png'),
];

const icoFallbackCandidates = [
  path.join(rootDir, 'public', 'icon.ico'),
  path.join(rootDir, 'public', 'favicon.ico'),
  path.join(rootDir, 'build', 'icon.ico'),
  path.join(rootDir, 'assets', 'icon.ico'),
];

function isValidIcoFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return false;
    const buf = fs.readFileSync(filePath);
    if (buf.length < 22) return false;
    const reserved = buf.readUInt16LE(0);
    const type = buf.readUInt16LE(2);
    const count = buf.readUInt16LE(4);
    if (reserved !== 0 || type !== 1 || count < 1) return false;
    if (buf.length < 6 + count * 16) return false;
    for (let i = 0; i < count; i++) {
      const entryOffset = 6 + i * 16;
      const bytesInRes = buf.readUInt32LE(entryOffset + 8);
      const imageOffset = buf.readUInt32LE(entryOffset + 12);
      if (bytesInRes === 0 || imageOffset + bytesInRes > buf.length) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getIcoInfo(filePath) {
  const buf = fs.readFileSync(filePath);
  return { count: buf.readUInt16LE(4), bytes: buf.length };
}

function packIcoFromPngBuffers(frames) {
  // Each frame: { size: number, data: Buffer (PNG or DIB) }
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);

  const entries = [];
  let offset = 6 + frames.length * 16;
  for (const frame of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 0);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += frame.data.length;
  }

  return Buffer.concat([header, ...entries, ...frames.map((f) => f.data)]);
}

function makeDib32FromRgba(width, height, rgba) {
  const headerSize = 40;
  const xorSize = width * height * 4;
  const andRowBytes = Math.ceil(width / 32) * 4;
  const andSize = andRowBytes * height;
  const buf = Buffer.alloc(headerSize + xorSize + andSize);

  buf.writeUInt32LE(headerSize, 0);
  buf.writeInt32LE(width, 4);
  buf.writeInt32LE(height * 2, 8);
  buf.writeUInt16LE(1, 12);
  buf.writeUInt16LE(32, 14);
  buf.writeUInt32LE(0, 16);
  buf.writeUInt32LE(xorSize + andSize, 20);

  let offset = headerSize;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const idx = (width * y + x) * 4;
      buf[offset++] = rgba[idx + 2]; // B
      buf[offset++] = rgba[idx + 1]; // G
      buf[offset++] = rgba[idx];     // R
      buf[offset++] = rgba[idx + 3]; // A
    }
  }
  return buf;
}

function generateIcoWithImageMagick(srcPng, targetIco) {
  try {
    execFileSync('convert', ['-version'], { stdio: 'ignore' });
  } catch {
    return false;
  }

  const require = createRequire(import.meta.url);
  let PNG = null;
  try {
    ({ PNG } = require('pngjs'));
  } catch {
    PNG = null;
  }

  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const tmpDir = fs.mkdtempSync(path.join(buildDir, '.ico-tmp-'));
  try {
    const frames = [];
    for (const size of sizes) {
      const tmpPng = path.join(tmpDir, `${size}.png`);
      execFileSync('convert', [
        srcPng,
        '-filter',
        'Lanczos',
        '-resize',
        `${size}x${size}!`,
        '-alpha',
        'set',
        '-strip',
        `PNG32:${tmpPng}`,
      ]);
      const pngBuf = fs.readFileSync(tmpPng);
      if (size < 256 && PNG) {
        const parsed = PNG.sync.read(pngBuf);
        frames.push({ size, data: makeDib32FromRgba(parsed.width, parsed.height, parsed.data) });
      } else {
        frames.push({ size, data: pngBuf });
      }
    }
    fs.writeFileSync(targetIco, packIcoFromPngBuffers(frames));
    return isValidIcoFile(targetIco);
  } catch {
    return false;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function generateIcoWithPowerShell(srcPng, targetIco) {
  if (process.platform !== 'win32') return false;
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const tmpDir = fs.mkdtempSync(path.join(buildDir, '.ico-ps-'));
  try {
    const psScript = `
      Add-Type -AssemblyName System.Drawing
      $src = [System.Drawing.Bitmap]::FromFile($env:KOD_SRC_PNG)
      try {
        foreach ($s in 16,24,32,48,64,128,256) {
          $bmp = New-Object System.Drawing.Bitmap($s, $s, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
          $g = [System.Drawing.Graphics]::FromImage($bmp)
          $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
          $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
          $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
          $g.DrawImage($src, 0, 0, $s, $s)
          $out = Join-Path $env:KOD_TMP_DIR "$s.png"
          $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
          $g.Dispose()
          $bmp.Dispose()
        }
      } finally {
        $src.Dispose()
      }
    `;
    const shellCmd = 'powershell';
    execFileSync(shellCmd, ['-NoProfile', '-NonInteractive', '-Command', psScript], {
      env: { ...process.env, KOD_SRC_PNG: srcPng, KOD_TMP_DIR: tmpDir },
      stdio: 'pipe',
    });

    const frames = sizes.map((size) => ({
      size,
      data: fs.readFileSync(path.join(tmpDir, `${size}.png`)),
    }));
    fs.writeFileSync(targetIco, packIcoFromPngBuffers(frames));
    return isValidIcoFile(targetIco);
  } catch {
    return false;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function generateIcoWithRawPngFallback(srcPng, targetIco) {
  try {
    const pngBuf = fs.readFileSync(srcPng);
    if (pngBuf.length < 24 || pngBuf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') {
      return false;
    }
    const width = pngBuf.readUInt32BE(16);
    const height = pngBuf.readUInt32BE(20);
    const frameSize = Math.min(256, Math.max(width, height));
    fs.writeFileSync(targetIco, packIcoFromPngBuffers([{ size: frameSize, data: pngBuf }]));
    return isValidIcoFile(targetIco);
  } catch {
    return false;
  }
}

// 1. Ensure electron/build/icon.png exists from best available PNG source
const sourcePng = pngCandidates.find((candidate) => fs.existsSync(candidate)) || null;
if (sourcePng && path.resolve(sourcePng) !== path.resolve(dstPng)) {
  fs.copyFileSync(sourcePng, dstPng);
}

// 2. Ensure electron/build/icon.ico exists and is valid (auto-copy or auto-generate fallback)
let iconStatus = '';
if (isValidIcoFile(icoPath)) {
  const info = getIcoInfo(icoPath);
  iconStatus = `existing icon.ico valid (${info.count} frames, ${info.bytes} bytes)`;
} else {
  const fallbackIco = icoFallbackCandidates.find((candidate) => isValidIcoFile(candidate));
  if (fallbackIco) {
    fs.copyFileSync(fallbackIco, icoPath);
    const info = getIcoInfo(icoPath);
    iconStatus = `copied fallback icon from ${path.relative(rootDir, fallbackIco)} (${info.count} frames, ${info.bytes} bytes)`;
  } else if (sourcePng) {
    if (generateIcoWithImageMagick(sourcePng, icoPath)) {
      const info = getIcoInfo(icoPath);
      iconStatus = `generated icon.ico via ImageMagick from ${path.relative(rootDir, sourcePng)} (${info.count} frames, ${info.bytes} bytes)`;
    } else if (generateIcoWithPowerShell(sourcePng, icoPath)) {
      const info = getIcoInfo(icoPath);
      iconStatus = `generated icon.ico via PowerShell System.Drawing from ${path.relative(rootDir, sourcePng)} (${info.count} frames, ${info.bytes} bytes)`;
    } else if (generateIcoWithRawPngFallback(sourcePng, icoPath)) {
      const info = getIcoInfo(icoPath);
      iconStatus = `generated PNG-in-ICO fallback from ${path.relative(rootDir, sourcePng)} (${info.count} frames, ${info.bytes} bytes)`;
    } else {
      console.warn(`[prepare-electron] WARNING: Could not generate ${icoPath} from ${sourcePng}; continuing so electron-builder can attempt PNG fallback.`);
      iconStatus = 'icon.ico unavailable (continuing with warning)';
    }
  } else {
    console.warn('[prepare-electron] WARNING: No icon.ico or PNG icon source found in project; continuing build without stopping.');
    iconStatus = 'no icon source found (continuing with warning)';
  }
}

console.log(`[prepare-electron] Configured v${version} -> ${rawUrl} | ${iconStatus}`);
