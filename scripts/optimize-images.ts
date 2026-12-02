import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {
  encodePhotoWallDualCopy,
  PHOTO_WALL_HOVER_RETINA_PX,
  PHOTO_WALL_THUMB_PX,
  resolveConfinedPhotoWallFile,
  syncPhotoWallDualCopiesOnDisk,
} from '../src/server/photoWallProcessor.ts';

interface OptimizationTarget {
  /** Public URL key used across portfolio config (e.g. '/assets/aistudio/image_3c6051a0.png') */
  readonly sourceUrl: string;
  /** Target responsive widths in CSS/device pixels; widths exceeding source width are clamped cleanly */
  readonly widths: readonly number[];
}

const PROJECT_ROOT = process.cwd();
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');
const AISTUDIO_DIR = path.join(PUBLIC_DIR, 'assets', 'aistudio');
const OUTPUT_DIR = path.join(PUBLIC_DIR, 'assets', 'optimized');
const PHOTO_WALL_OUTPUT_DIR = path.join(OUTPUT_DIR, 'photo-wall');
const PHOTO_WALL_INBOX_DIR = path.join(PUBLIC_DIR, 'assets', 'photo-wall-inbox');
const MANIFEST_OUTPUT_PATH = path.join(
  PROJECT_ROOT,
  'src',
  'generated',
  'imageManifest.ts',
);

/**
 * Core portfolio images generated as crisp, responsive lossless PNGs + inline LQIPs.
 */
const ACTIVE_TARGETS: readonly OptimizationTarget[] = [
  {
    sourceUrl: '/assets/aistudio/image_3c6051a0.png',
    widths: [320, 640, 960],
  },
  {
    sourceUrl: '/assets/aistudio/img_1_f642dcc5.png',
    widths: [400, 577],
  },
  {
    sourceUrl: '/assets/aistudio/img_2_15f535c0.png',
    widths: [400, 577],
  },
  {
    sourceUrl: '/assets/aistudio/img_3_0b02b75d.png',
    widths: [400, 577],
  },
  {
    sourceUrl: '/assets/aistudio/img_4_1f9fbb52.png',
    widths: [400, 577],
  },
  {
    sourceUrl: '/assets/aistudio/karthikeyan_resume_sheet.png',
    widths: [620, 1240],
  },
];

interface GeneratedVariant {
  readonly width: number;
  readonly webp?: string;
  readonly webpBytes?: number;
  readonly avif?: string;
  readonly avifBytes?: number;
  readonly jpg?: string;
  readonly jpgBytes?: number;
  readonly png?: string;
  readonly pngBytes?: number;
}

interface GeneratedEntry {
  readonly sourceUrl: string;
  readonly width: number;
  readonly height: number;
  readonly dominantColor: string;
  readonly lqip: string;
  readonly variants: readonly GeneratedVariant[];
  readonly thumbSrc?: string;
  readonly thumbBytes?: number;
  readonly hoverSrc?: string;
  readonly hoverBytes?: number;
  readonly avifSrcSet?: string;
  readonly defaultAvifSrc?: string;
  readonly pngSrcSet?: string;
  readonly defaultPngSrc?: string;
  readonly defaultSrc: string;
  readonly fallbackSrc: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
  );
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function computeLqipAndColor(
  buffer: Buffer,
  lqipSize = 24,
): Promise<{ dominantColor: string; lqip: string; lqipBytes: number }> {
  const stats = await sharp(buffer).stats();
  const dominantColor = rgbToHex(
    stats.dominant.r,
    stats.dominant.g,
    stats.dominant.b,
  );

  const lqipBuffer = await sharp(buffer)
    .resize({ width: lqipSize, withoutEnlargement: true })
    .blur(0.8)
    .png({ compressionLevel: 9, palette: true, quality: 70 })
    .toBuffer();

  return {
    dominantColor,
    lqip: `data:image/png;base64,${lqipBuffer.toString('base64')}`,
    lqipBytes: lqipBuffer.length,
  };
}

async function optimizeTarget(target: OptimizationTarget): Promise<GeneratedEntry> {
  const relPath = target.sourceUrl.replace(/^\/+/, '');
  const sourcePath = path.join(PUBLIC_DIR, relPath);
  const sourceBuffer = await fs.readFile(sourcePath);
  const hash = crypto
    .createHash('sha256')
    .update(sourceBuffer)
    .digest('hex')
    .slice(0, 8);

  const baseName = path.basename(sourcePath, path.extname(sourcePath));
  const metadata = await sharp(sourceBuffer).metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error(`Could not determine dimensions for ${target.sourceUrl}`);
  }

  const intrinsicWidth = metadata.width;
  const intrinsicHeight = metadata.height;

  const uniqueWidths = Array.from(
    new Set(
      target.widths.map((w) => Math.min(w, intrinsicWidth)).filter((w) => w > 0),
    ),
  ).sort((a, b) => a - b);

  const { dominantColor, lqip, lqipBytes } = await computeLqipAndColor(
    sourceBuffer,
    24,
  );

  const variants: GeneratedVariant[] = [];

  for (const width of uniqueWidths) {
    const pngFile = `${baseName}-${width}w.${hash}.png`;

    const pngBuffer = await sharp(sourceBuffer)
      .resize({
        width,
        kernel: sharp.kernel.lanczos3,
        withoutEnlargement: true,
      })
      .png({
        compressionLevel: 9,
        adaptiveFiltering: true,
      })
      .toBuffer();

    await fs.writeFile(path.join(OUTPUT_DIR, pngFile), pngBuffer);

    variants.push({
      width,
      png: `/assets/optimized/${pngFile}`,
      pngBytes: pngBuffer.length,
    });
  }

  const pngSrcSet = variants.map((v) => `${v.png} ${v.width}w`).join(', ');
  const largest = variants[variants.length - 1];
  const largestPng = largest.png ?? target.sourceUrl;

  console.log(
    `[optimize-images] ${baseName}: ${formatKb(sourceBuffer.length)} (${intrinsicWidth}x${intrinsicHeight}) -> crisp PNG ${formatKb(largest.pngBytes ?? 0)} (LQIP ${lqipBytes}B)`,
  );

  return {
    sourceUrl: target.sourceUrl,
    width: intrinsicWidth,
    height: intrinsicHeight,
    dominantColor,
    lqip,
    variants,
    pngSrcSet,
    defaultPngSrc: largestPng,
    defaultSrc: largestPng,
    fallbackSrc: target.sourceUrl,
  };
}

interface RawPhotoWallUpload {
  readonly order: number;
  readonly filePath: string;
}

/**
 * Discovers newly uploaded numbered photo wall images in public/assets/aistudio/
 * (e.g. 1_e82a1547.png .. 41_e294859f.png) or public/assets/photo-wall-inbox/.
 */
async function discoverRawPhotoWallUploads(): Promise<RawPhotoWallUpload[]> {
  const uploads: RawPhotoWallUpload[] = [];
  const numberedPattern = /^(\d+)_[0-9a-f]+\.(png|jpe?g|webp|avif)$/i;

  try {
    const files = await fs.readdir(AISTUDIO_DIR);
    for (const file of files) {
      const match = file.match(numberedPattern);
      if (match) {
        uploads.push({
          order: Number.parseInt(match[1], 10),
          filePath: path.join(AISTUDIO_DIR, file),
        });
      }
    }
  } catch {
    // Ignore if directory does not exist
  }

  try {
    const inboxFiles = await fs.readdir(PHOTO_WALL_INBOX_DIR);
    const rasterExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
    let nextOrder =
      uploads.reduce((max, item) => Math.max(max, item.order), 0) + 1;
    for (const file of inboxFiles.sort()) {
      if (!rasterExtensions.has(path.extname(file).toLowerCase())) continue;
      const numMatch = file.match(/^(\d+)/);
      const order = numMatch ? Number.parseInt(numMatch[1], 10) : nextOrder++;
      uploads.push({
        order,
        filePath: path.join(PHOTO_WALL_INBOX_DIR, file),
      });
    }
  } catch {
    // Inbox folder is optional
  }

  return uploads.sort((a, b) => a.order - b.order);
}

/**
 * Converts all newly uploaded high-quality Photo Wall images into paired copies:
 * 1) Crisp small WebP thumbnail (200x200 Retina, <= 48 KB) for sub-1 MB initial wall load
 * 2) High-quality AVIF hover copy (600x600 Retina) loaded on demand on hover
 * Also backfills missing WebP thumbnails for any existing AVIF images on disk.
 */
async function processPhotoWallAssets(): Promise<{
  keys: string[];
  entries: Record<string, Omit<GeneratedEntry, 'sourceUrl'>>;
  totalThumbBytes: number;
  totalHoverBytes: number;
}> {
  await fs.mkdir(PHOTO_WALL_OUTPUT_DIR, { recursive: true });

  // 1. Convert any newly uploaded raw images into paired WebP thumbnail + AVIF hover copies
  const rawUploads = await discoverRawPhotoWallUploads();
  if (rawUploads.length > 0) {
    const existingFiles = await fs.readdir(PHOTO_WALL_OUTPUT_DIR);

    for (const upload of rawUploads) {
      const slotId = `photo-${String(upload.order).padStart(2, '0')}`;
      const sourceBuffer = await fs.readFile(upload.filePath);
      const dual = await encodePhotoWallDualCopy(sourceBuffer, slotId);

      // Remove stale versions for this slot before writing the new pair
      for (const existing of existingFiles) {
        if (
          existing !== dual.hoverFilename &&
          existing !== dual.thumbFilename &&
          (existing.startsWith(`${slotId}-`) || existing.startsWith(`${slotId}.`))
        ) {
          const oldPath = resolveConfinedPhotoWallFile(PHOTO_WALL_OUTPUT_DIR, existing);
          if (oldPath) {
            await fs.rm(oldPath, { force: true });
          }
        }
      }

      const hoverPath = resolveConfinedPhotoWallFile(PHOTO_WALL_OUTPUT_DIR, dual.hoverFilename);
      const thumbPath = resolveConfinedPhotoWallFile(PHOTO_WALL_OUTPUT_DIR, dual.thumbFilename);
      if (hoverPath && thumbPath) {
        await fs.writeFile(hoverPath, dual.hoverBuffer);
        await fs.writeFile(thumbPath, dual.thumbBuffer);
      }
      await fs.rm(upload.filePath, { force: true });
    }
  }

  // 2. Ensure every existing Photo Wall image on disk has BOTH its small WebP thumb and AVIF hover copy
  const syncReport = await syncPhotoWallDualCopiesOnDisk(PHOTO_WALL_OUTPUT_DIR);

  const keys: string[] = [];
  const entries: Record<string, Omit<GeneratedEntry, 'sourceUrl'>> = {};

  for (const pair of syncReport.pairs) {
    const [thumbBuffer, hoverBuffer] = await Promise.all([
      fs.readFile(pair.thumbPath),
      fs.readFile(pair.hoverPath),
    ]);
    const [thumbMeta, hoverMeta] = await Promise.all([
      sharp(thumbBuffer).metadata(),
      sharp(hoverBuffer).metadata(),
    ]);
    const thumbDim = thumbMeta.width ?? PHOTO_WALL_THUMB_PX;
    const hoverDim = hoverMeta.width ?? PHOTO_WALL_HOVER_RETINA_PX;
    const { dominantColor, lqip } = await computeLqipAndColor(thumbBuffer, 16);

    const variants: GeneratedVariant[] = [
      {
        width: thumbDim,
        webp: pair.thumbUrl,
        webpBytes: thumbBuffer.length,
      },
      {
        width: hoverDim,
        avif: pair.hoverUrl,
        avifBytes: hoverBuffer.length,
      },
    ];

    keys.push(pair.hoverUrl);
    entries[pair.hoverUrl] = {
      width: hoverDim,
      height: hoverMeta.height ?? hoverDim,
      dominantColor,
      lqip,
      variants,
      thumbSrc: pair.thumbUrl,
      thumbBytes: thumbBuffer.length,
      hoverSrc: pair.hoverUrl,
      hoverBytes: hoverBuffer.length,
      avifSrcSet: `${pair.hoverUrl} ${hoverDim}w`,
      defaultAvifSrc: pair.hoverUrl,
      defaultSrc: pair.thumbUrl,
      fallbackSrc: pair.thumbUrl,
    };
  }

  console.log(
    `[optimize-images] photo-wall (${keys.length} pairs): WebP thumbs ${formatKb(syncReport.totalThumbBytes)} total | AVIF hover ${formatKb(syncReport.totalHoverBytes)} total`,
  );

  return {
    keys,
    entries,
    totalThumbBytes: syncReport.totalThumbBytes,
    totalHoverBytes: syncReport.totalHoverBytes,
  };
}

async function run(): Promise<void> {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.mkdir(path.dirname(MANIFEST_OUTPUT_PATH), { recursive: true });

  // Clean all stale top-level files while preserving photo-wall subfolder
  const existingTopLevel = await fs.readdir(OUTPUT_DIR, { withFileTypes: true });
  for (const dirent of existingTopLevel) {
    if (dirent.isFile()) {
      await fs.rm(path.join(OUTPUT_DIR, dirent.name), { force: true });
    }
  }

  let totalSourceBytes = 0;
  let totalLargestPngBytes = 0;

  const entries: Record<string, Omit<GeneratedEntry, 'sourceUrl'>> = {};

  for (const target of ACTIVE_TARGETS) {
    const sourcePath = path.join(PUBLIC_DIR, target.sourceUrl.replace(/^\/+/, ''));
    const stat = await fs.stat(sourcePath);
    totalSourceBytes += stat.size;

    const entry = await optimizeTarget(target);
    const largest = entry.variants[entry.variants.length - 1];
    totalLargestPngBytes += largest.pngBytes ?? 0;

    const { sourceUrl, ...rest } = entry;
    entries[sourceUrl] = rest;
  }

  const photoWall = await processPhotoWallAssets();
  Object.assign(entries, photoWall.entries);

  const fileContents = `/* eslint-disable */
// AUTO-GENERATED by scripts/optimize-images.ts — do not edit by hand.
// Run \`npm run optimize:images\` after adding or updating portfolio images.

export interface OptimizedImageVariant {
  readonly width: number;
  readonly webp?: string;
  readonly webpBytes?: number;
  readonly avif?: string;
  readonly avifBytes?: number;
  readonly jpg?: string;
  readonly jpgBytes?: number;
  readonly png?: string;
  readonly pngBytes?: number;
}

export interface OptimizedImageEntry {
  readonly width: number;
  readonly height: number;
  readonly dominantColor: string;
  readonly lqip: string;
  readonly variants: readonly OptimizedImageVariant[];
  readonly thumbSrc?: string;
  readonly thumbBytes?: number;
  readonly hoverSrc?: string;
  readonly hoverBytes?: number;
  readonly avifSrcSet?: string;
  readonly defaultAvifSrc?: string;
  readonly pngSrcSet?: string;
  readonly defaultPngSrc?: string;
  readonly defaultSrc: string;
  readonly fallbackSrc: string;
}

export const PHOTO_WALL_IMAGE_KEYS: readonly string[] = ${JSON.stringify(
    photoWall.keys,
    null,
    2,
  )} as const;

export const IMAGE_MANIFEST: Readonly<Record<string, OptimizedImageEntry>> = ${JSON.stringify(
    entries,
    null,
    2,
  )} as const;

export function getOptimizedImageEntry(
  sourceUrl: string,
): OptimizedImageEntry | undefined {
  return IMAGE_MANIFEST[sourceUrl];
}
`;

  await fs.writeFile(MANIFEST_OUTPUT_PATH, fileContents, 'utf8');

  console.log(
    `\n[optimize-images] Done! Core images: ${formatKb(totalSourceBytes)} -> crisp responsive PNG ${formatKb(totalLargestPngBytes)}.`,
  );
  console.log(
    `[optimize-images] Photo wall: ${photoWall.keys.length} dual-copy pairs ready (WebP thumbs ${formatKb(photoWall.totalThumbBytes)}, AVIF hover ${formatKb(photoWall.totalHoverBytes)}).`,
  );
  console.log(`[optimize-images] Manifest written to src/generated/imageManifest.ts`);
}

run().catch((err) => {
  console.error('[optimize-images] Failed:', err);
  process.exit(1);
});
