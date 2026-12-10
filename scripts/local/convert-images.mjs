#!/usr/bin/env node
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const PROJECT_ROOT = process.cwd();
const ASSETS_DIR = path.join(PROJECT_ROOT, 'public', 'assets');
const OPTIMIZED_DIR = path.join(ASSETS_DIR, 'optimized');

// Source images managed by scripts/optimize-images.ts and src/generated/imageManifest.ts
const MANIFEST_MANAGED_FILES = new Set([
  path.join(ASSETS_DIR, 'aistudio', 'image_3c6051a0.png'),
  path.join(ASSETS_DIR, 'aistudio', 'img_1_f642dcc5.png'),
  path.join(ASSETS_DIR, 'aistudio', 'img_2_15f535c0.png'),
  path.join(ASSETS_DIR, 'aistudio', 'img_3_0b02b75d.png'),
  path.join(ASSETS_DIR, 'aistudio', 'img_4_1f9fbb52.png'),
  path.join(ASSETS_DIR, 'aistudio', 'karthikeyan_resume_sheet.png'),
]);

const ELIGIBLE_EXTS = new Set(['.png', '.jpg', '.jpeg']);

function isInsideDir(filePath, dirPath) {
  const rel = path.relative(dirPath, filePath);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function isEligibleSource(filePath) {
  if (isInsideDir(filePath, OPTIMIZED_DIR)) return false;
  if (MANIFEST_MANAGED_FILES.has(filePath)) return false;
  const ext = path.extname(filePath).toLowerCase();
  return ELIGIBLE_EXTS.has(ext);
}

function getWebpPath(filePath) {
  const ext = path.extname(filePath);
  return filePath.slice(0, -ext.length) + '.webp';
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function collectFiles(dir) {
  const results = [];
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (isInsideDir(fullPath, OPTIMIZED_DIR)) continue;
      results.push(...(await collectFiles(fullPath)));
    } else if (entry.isFile() && isEligibleSource(fullPath)) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

async function convertFile(filePath) {
  const relName = path.relative(PROJECT_ROOT, filePath);
  const outPath = getWebpPath(filePath);

  let srcStat;
  try {
    srcStat = await fsp.stat(filePath);
  } catch {
    return null;
  }

  try {
    const outStat = await fsp.stat(outPath);
    if (outStat.mtimeMs >= srcStat.mtimeMs) {
      console.log(`${relName}: ${formatKb(srcStat.size)} -> ${formatKb(outStat.size)} (cached)`);
      return {
        status: 'cached',
        filePath,
        outPath,
        before: srcStat.size,
        after: outStat.size,
      };
    }
  } catch {
    // Output does not exist yet
  }

  const tmpPath = `${outPath}.tmp-${process.pid}-${Date.now()}`;
  try {
    await sharp(filePath)
      .rotate()
      .toColorspace('srgb')
      .webp({
        quality: 82,
        effort: 6,
        smartSubsample: true,
        alphaQuality: 100,
      })
      .toFile(tmpPath);

    const outStat = await fsp.stat(tmpPath);
    if (outStat.size > srcStat.size) {
      await fsp.unlink(tmpPath).catch(() => {});
      await fsp.unlink(outPath).catch(() => {});
      console.log(
        `${relName}: ${formatKb(srcStat.size)} -> ${formatKb(outStat.size)} (kept original, webp larger)`,
      );
      return {
        status: 'kept-original',
        filePath,
        outPath,
        before: srcStat.size,
        after: srcStat.size,
      };
    }

    await fsp.rename(tmpPath, outPath);
    console.log(`${relName}: ${formatKb(srcStat.size)} -> ${formatKb(outStat.size)}`);
    return {
      status: 'converted',
      filePath,
      outPath,
      before: srcStat.size,
      after: outStat.size,
    };
  } catch (err) {
    await fsp.unlink(tmpPath).catch(() => {});
    console.error(`${relName}: failed (${err instanceof Error ? err.message : String(err)})`);
    return {
      status: 'error',
      filePath,
      outPath,
      before: srcStat.size,
      after: srcStat.size,
    };
  }
}

async function runOnce() {
  const files = await collectFiles(ASSETS_DIR);
  let convertedCount = 0;
  let cachedCount = 0;
  let keptOriginalCount = 0;
  let totalBefore = 0;
  let totalAfter = 0;

  for (const filePath of files) {
    const res = await convertFile(filePath);
    if (!res) continue;
    totalBefore += res.before;
    totalAfter += res.after;
    if (res.status === 'converted') convertedCount += 1;
    else if (res.status === 'cached') cachedCount += 1;
    else if (res.status === 'kept-original') keptOriginalCount += 1;
  }

  const saved = totalBefore - totalAfter;
  const pct = totalBefore > 0 ? ((saved / totalBefore) * 100).toFixed(1) : '0.0';
  console.log(
    `Total (${convertedCount} converted, ${cachedCount} cached, ${keptOriginalCount} kept original): ${formatKb(totalBefore)} -> ${formatKb(totalAfter)} (saved ${formatKb(saved)}, ${pct}%)`,
  );
}

function startWatch() {
  const timers = new Map();
  console.log(`Watching ${path.relative(PROJECT_ROOT, ASSETS_DIR)} for new or changed images...`);

  fs.watch(ASSETS_DIR, { recursive: true }, (_eventType, filename) => {
    if (!filename) return;
    const fullPath = path.join(ASSETS_DIR, filename);
    if (!isEligibleSource(fullPath)) return;

    const existing = timers.get(fullPath);
    if (existing) clearTimeout(existing);
    timers.set(
      fullPath,
      setTimeout(() => {
        timers.delete(fullPath);
        void convertFile(fullPath);
      }, 150),
    );
  });
}

async function main() {
  const watchMode = process.argv.includes('--watch');
  await runOnce();
  if (watchMode) {
    startWatch();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
