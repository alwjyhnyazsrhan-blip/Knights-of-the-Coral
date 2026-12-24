#!/usr/bin/env node
/**
 * Image Optimization & WebP Conversion Script (sharp)
 * - Scans images inside `public/` and `src/assets/images/`
 * - Converts PNG/JPG/JPEG images to mobile-friendly WebP (quality: 75)
 * - Preserves PWA icons, Apple touch icon, and OpenGraph social cover in original formats
 * - Updates static code references (.png/.jpg/.jpeg -> .webp) when run with `--update-refs` or by default
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SRC_ASSETS_DIR = path.join(ROOT_DIR, 'src', 'assets', 'images');

// Keep PWA manifest icons, iOS touch icon, and OG social cover in PNG/JPG for crawler/OS compatibility
const PROTECTED_PUBLIC_PATHS = new Set([
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-192.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'og-cover.jpg',
]);

const RASTER_EXTS = new Set(['.png', '.jpg', '.jpeg']);
const CODE_SCAN_ROOTS = [
  path.join(ROOT_DIR, 'src'),
  path.join(ROOT_DIR, 'index.html'),
  path.join(PUBLIC_DIR, 'sw.js'),
];

const WEBP_OPTIONS = {
  quality: 75,
  alphaQuality: 85,
  effort: 5,
};

function walkDir(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDir(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function getTargetDimensions(relPath, width, height) {
  const norm = relPath.replace(/\\/g, '/').toLowerCase();
  const isPortrait = (height || 0) > (width || 0);

  // Fish encyclopedia & catch modal artwork
  if (norm.startsWith('fish/')) {
    return { width: 320, height: 240 };
  }

  // Harbor & view backgrounds
  if (
    norm.startsWith('backgrounds/') ||
    norm.includes('pirate_bay_') ||
    norm.includes('img-20261201-') ||
    norm.includes('img-20261205-wa0017') ||
    norm.includes('img-20261215-') ||
    norm.includes('img-20261221-') ||
    norm.includes('img-20261222-') ||
    norm.includes('sale_result_')
  ) {
    return isPortrait ? { width: 720, height: 1280 } : { width: 1024, height: 768 };
  }

  // Landing / download banners
  if (norm.includes('landing_')) {
    return { width: 1024, height: 640 };
  }

  // Wide bottom navigation / header artwork
  if (norm.includes('orig_bg') || norm.includes('ship_workshop_header')) {
    return { width: 1024, height: 320 };
  }

  // Ships, monster boss, ship action menu card
  if (
    norm.startsWith('ships/') ||
    norm.includes('ship-') ||
    norm.includes('giant_monster_fish') ||
    norm.includes('ship_menu_card')
  ) {
    return { width: 512, height: 512 };
  }

  // Crew full-body cutouts
  if (norm.startsWith('images/') && norm.includes('_cutout')) {
    return { width: 320, height: 480 };
  }

  // Recharge & UI icons / avatars
  if (norm.includes('recharge_') || norm.includes('tribe_monster_icon') || norm.includes('alerts_skull_icon')) {
    return { width: 384, height: 384 };
  }

  if (norm.includes('top_hud_clean')) {
    return { width: 720, height: 220 };
  }

  if (norm.startsWith('assets/chat_avatar_') || norm.startsWith('assets/icon_') || norm.startsWith('assets/mechanic_')) {
    return { width: 200, height: 200 };
  }

  // Screenshots or miscellaneous uploaded images
  if (norm.includes('screenshot_')) {
    return isPortrait ? { width: 640, height: 1280 } : { width: 1024, height: 768 };
  }

  return { width: 720, height: 720 };
}

async function convertFileToWebp(filePath, relPath) {
  const ext = path.extname(filePath).toLowerCase();
  if (!RASTER_EXTS.has(ext)) return null;

  const normRel = relPath.replace(/\\/g, '/');
  if (PROTECTED_PUBLIC_PATHS.has(normRel)) {
    return null;
  }

  const outPath = filePath.slice(0, -ext.length) + '.webp';
  const tempOutPath = outPath + '.tmp.webp';
  const beforeBytes = fs.statSync(filePath).size;

  const meta = await sharp(filePath).metadata();
  const bounds = getTargetDimensions(normRel, meta.width, meta.height);

  await sharp(filePath)
    .rotate()
    .resize({
      width: bounds.width,
      height: bounds.height,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp(WEBP_OPTIONS)
    .toFile(tempOutPath);

  const afterBytes = fs.statSync(tempOutPath).size;
  if (afterBytes <= 0) {
    fs.unlinkSync(tempOutPath);
    throw new Error(`Empty WebP output generated for ${filePath}`);
  }

  fs.renameSync(tempOutPath, outPath);
  if (outPath !== filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  return {
    filePath,
    outPath,
    normRel,
    newRel: normRel.slice(0, -ext.length) + '.webp',
    beforeBytes,
    afterBytes,
  };
}

function collectCodeFiles() {
  const out = [];
  for (const target of CODE_SCAN_ROOTS) {
    if (!fs.existsSync(target)) continue;
    const stat = fs.statSync(target);
    if (stat.isFile()) {
      out.push(target);
    } else if (stat.isDirectory()) {
      for (const file of walkDir(target)) {
        if (/\.(ts|tsx|js|jsx|css|html)$/i.test(file)) {
          out.push(file);
        }
      }
    }
  }
  return out;
}

function updateCodeReferences(convertedItems) {
  if (convertedItems.length === 0) return 0;

  // Build exact path replacements from both public (/...) and src/assets/images (...)
  const replacements = [];
  for (const item of convertedItems) {
    if (item.filePath.startsWith(PUBLIC_DIR)) {
      replacements.push({
        from: '/' + item.normRel,
        to: '/' + item.newRel,
      });
    } else if (item.filePath.startsWith(SRC_ASSETS_DIR)) {
      const baseFrom = path.basename(item.filePath);
      const baseTo = path.basename(item.outPath);
      replacements.push({
        from: `assets/images/${baseFrom}`,
        to: `assets/images/${baseTo}`,
      });
    }
  }

  // Sort longest match first to avoid partial collisions
  replacements.sort((a, b) => b.from.length - a.from.length);

  let updatedFileCount = 0;
  for (const codeFile of collectCodeFiles()) {
    let content = fs.readFileSync(codeFile, 'utf8');
    let nextContent = content;

    for (const rep of replacements) {
      if (nextContent.includes(rep.from)) {
        nextContent = nextContent.split(rep.from).join(rep.to);
      }
    }

    if (nextContent !== content) {
      fs.writeFileSync(codeFile, nextContent, 'utf8');
      updatedFileCount += 1;
      console.log(`[refs] Updated ${path.relative(ROOT_DIR, codeFile)}`);
    }
  }
  return updatedFileCount;
}

async function main() {
  const shouldUpdateRefs = !process.argv.includes('--no-update-refs');

  const publicFiles = walkDir(PUBLIC_DIR).map((f) => ({
    filePath: f,
    relPath: path.relative(PUBLIC_DIR, f),
  }));
  const srcAssetFiles = walkDir(SRC_ASSETS_DIR).map((f) => ({
    filePath: f,
    relPath: 'src/assets/images/' + path.relative(SRC_ASSETS_DIR, f),
  }));

  const candidates = [...publicFiles, ...srcAssetFiles];
  const converted = [];

  for (const entry of candidates) {
    try {
      const result = await convertFileToWebp(entry.filePath, entry.relPath);
      if (result) {
        converted.push(result);
        const savedPct = Math.round((1 - result.afterBytes / Math.max(1, result.beforeBytes)) * 100);
        console.log(
          `[webp] ${result.normRel} -> ${path.basename(result.outPath)} | ${(result.beforeBytes / 1024).toFixed(1)}KB -> ${(result.afterBytes / 1024).toFixed(1)}KB (-${savedPct}%)`
        );
      }
    } catch (err) {
      console.error(`[error] Failed converting ${entry.relPath}:`, err.message);
      process.exitCode = 1;
    }
  }

  let updatedFiles = 0;
  if (shouldUpdateRefs && converted.length > 0) {
    updatedFiles = updateCodeReferences(converted);
  }

  const totalBefore = converted.reduce((sum, item) => sum + item.beforeBytes, 0);
  const totalAfter = converted.reduce((sum, item) => sum + item.afterBytes, 0);
  const savedMB = ((totalBefore - totalAfter) / (1024 * 1024)).toFixed(2);
  const savedPct = totalBefore > 0 ? Math.round((1 - totalAfter / totalBefore) * 100) : 0;

  console.log('\n=== Image Optimization Summary ===');
  console.log(`Converted files: ${converted.length}`);
  console.log(`Updated code files: ${updatedFiles}`);
  console.log(
    `Total size: ${(totalBefore / (1024 * 1024)).toFixed(2)} MB -> ${(totalAfter / (1024 * 1024)).toFixed(2)} MB (Saved ${savedMB} MB / ${savedPct}%)`
  );
}

main();
