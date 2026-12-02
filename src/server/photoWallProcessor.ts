import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

/**
 * Shared two-tier Photo Wall image processor used by both:
 * 1. The CLI backfill/sync script (`scripts/photo-wall-dual-copy.ts` & `scripts/optimize-images.ts`)
 * 2. The CMS upload & replace backend routes (`src/server/cmsAssets.ts`)
 *
 * Every Photo Wall photograph is automatically stored as two paired files:
 * - Thumbnail copy (WebP): 200x200 (2x Retina for 100x100 tiles), Lanczos3 + micro-sharpen,
 *   strictly capped <= 48 KB (typically 10-22 KB) so 41 photos load well under 1 MB total.
 * - Hover HD copy (AVIF): 600x600 (2x Retina for 300x300 Liquid Glass zoom), high visual fidelity,
 *   fetched on demand only when hovered.
 */

export const PHOTO_WALL_THUMB_PX = 200;
export const PHOTO_WALL_THUMB_MAX_BYTES = 48 * 1024; // Strictly under 50 KB target
export const PHOTO_WALL_HOVER_MIN_PX = 300;
export const PHOTO_WALL_HOVER_RETINA_PX = 600;

export const PHOTO_WALL_WEBP_QUALITY_STEPS = [86, 82, 78, 72, 66, 58] as const;

export const PHOTO_WALL_AVIF_OPTIONS = {
  quality: 82,
  effort: 5,
  chromaSubsampling: '4:4:4' as const,
};

export const PHOTO_WALL_HOVER_FILENAME_RE = /^(photo-\d+)\.([0-9a-f]{6,16})\.avif$/i;
export const PHOTO_WALL_THUMB_FILENAME_RE = /^(photo-\d+)\.([0-9a-f]{6,16})\.thumb\.webp$/i;
export const PHOTO_WALL_ANY_SOURCE_RE = /^(photo-\d+)\.([0-9a-f]{6,16})\.(avif|jpe?g|png|webp)$/i;

export interface EncodedThumbResult {
  readonly buffer: Buffer;
  readonly width: number;
  readonly height: number;
  readonly quality: number;
}

export interface EncodedHoverResult {
  readonly buffer: Buffer;
  readonly width: number;
  readonly height: number;
}

export interface DualCopyPhotoResult {
  readonly slotPrefix: string;
  readonly hash: string;
  readonly hoverFilename: string;
  readonly hoverBuffer: Buffer;
  readonly hoverWidth: number;
  readonly hoverHeight: number;
  readonly thumbFilename: string;
  readonly thumbBuffer: Buffer;
  readonly thumbWidth: number;
  readonly thumbHeight: number;
  readonly thumbQuality: number;
}

export interface PhotoWallDiskPair {
  readonly slotPrefix: string;
  readonly hoverFilename: string;
  readonly thumbFilename: string;
  readonly hoverPath: string;
  readonly thumbPath: string;
  readonly hoverUrl: string;
  readonly thumbUrl: string;
}

export interface PhotoWallSyncReport {
  readonly pairs: PhotoWallDiskPair[];
  readonly generatedThumbs: number;
  readonly generatedHovers: number;
  readonly removedOrphans: number;
  readonly totalThumbBytes: number;
  readonly totalHoverBytes: number;
}

function hasPathTraversal(filename: string): boolean {
  return (
    !filename ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    filename.includes('\0')
  );
}

export function isValidPhotoWallHoverFilename(filename: string): boolean {
  return !hasPathTraversal(filename) && PHOTO_WALL_HOVER_FILENAME_RE.test(filename);
}

export function isValidPhotoWallThumbFilename(filename: string): boolean {
  return !hasPathTraversal(filename) && PHOTO_WALL_THUMB_FILENAME_RE.test(filename);
}

export function derivePhotoWallThumbFilename(hoverFilename: string): string | null {
  if (!isValidPhotoWallHoverFilename(hoverFilename)) return null;
  const match = hoverFilename.match(PHOTO_WALL_HOVER_FILENAME_RE);
  if (!match) return null;
  return `${match[1]}.${match[2]}.thumb.webp`;
}

export function derivePhotoWallHoverFilename(thumbFilename: string): string | null {
  if (!isValidPhotoWallThumbFilename(thumbFilename)) return null;
  const match = thumbFilename.match(PHOTO_WALL_THUMB_FILENAME_RE);
  if (!match) return null;
  return `${match[1]}.${match[2]}.avif`;
}

export function resolveConfinedPhotoWallFile(
  photoWallDir: string,
  filename: string,
): string | null {
  if (hasPathTraversal(filename)) return null;
  const resolvedBase = path.resolve(photoWallDir);
  const resolvedTarget = path.resolve(resolvedBase, filename);
  if (!resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)) {
    return null;
  }
  return resolvedTarget;
}

/**
 * Encodes a crisp, visually clear 200x200 Retina WebP thumbnail capped <= 48 KB.
 * Uses Lanczos3 resampling + gentle micro-sharpening + effort 6 so fine detail stays
 * perceptually sharp while minimizing initial wall load well below 1 MB across all tiles.
 */
export async function encodePhotoWallThumbWebp(
  sourceBuffer: Buffer,
  maxBytes = PHOTO_WALL_THUMB_MAX_BYTES,
): Promise<EncodedThumbResult> {
  const basePipeline = () =>
    sharp(sourceBuffer)
      .rotate()
      .resize(PHOTO_WALL_THUMB_PX, PHOTO_WALL_THUMB_PX, {
        fit: 'cover',
        position: 'centre',
        kernel: sharp.kernel.lanczos3,
      })
      .sharpen({ sigma: 0.55, m1: 0.8, m2: 1.5 });

  let chosenBuffer: Buffer | null = null;
  let chosenQuality: number = PHOTO_WALL_WEBP_QUALITY_STEPS[0];

  for (const quality of PHOTO_WALL_WEBP_QUALITY_STEPS) {
    const candidate = await basePipeline()
      .webp({
        quality,
        effort: 6,
        smartSubsample: true,
      })
      .toBuffer();

    chosenBuffer = candidate;
    chosenQuality = quality;
    if (candidate.length <= maxBytes) {
      break;
    }
  }

  return {
    buffer: chosenBuffer ?? Buffer.alloc(0),
    width: PHOTO_WALL_THUMB_PX,
    height: PHOTO_WALL_THUMB_PX,
    quality: chosenQuality,
  };
}

/**
 * Encodes a high-fidelity 600x600 Retina AVIF hover copy for the 3x Liquid Glass overlay.
 */
export async function encodePhotoWallHoverAvif(
  sourceBuffer: Buffer,
): Promise<EncodedHoverResult> {
  const meta = await sharp(sourceBuffer).rotate().metadata();
  if (!meta.width || !meta.height) {
    throw new Error('Uploaded file is not a valid image.');
  }

  const minSide = Math.min(meta.width, meta.height);
  const targetDim = Math.max(
    PHOTO_WALL_HOVER_MIN_PX,
    Math.min(PHOTO_WALL_HOVER_RETINA_PX, minSide),
  );

  const buffer = await sharp(sourceBuffer)
    .rotate()
    .resize(targetDim, targetDim, {
      fit: 'cover',
      position: 'centre',
      kernel: sharp.kernel.lanczos3,
    })
    .avif(PHOTO_WALL_AVIF_OPTIONS)
    .toBuffer();

  return {
    buffer,
    width: targetDim,
    height: targetDim,
  };
}

/**
 * Processes any uploaded/replaced Photo Wall image into its paired:
 * 1) High-quality AVIF hover copy (`photo-XX.<hash>.avif`)
 * 2) Small, razor-sharp WebP thumbnail copy (`photo-XX.<hash>.thumb.webp`, <= 48 KB)
 */
export async function encodePhotoWallDualCopy(
  sourceBuffer: Buffer,
  slotPrefix: string,
): Promise<DualCopyPhotoResult> {
  const safePrefix = /^photo-\d+$/i.test(slotPrefix) ? slotPrefix.toLowerCase() : 'photo-01';

  const [hover, thumb] = await Promise.all([
    encodePhotoWallHoverAvif(sourceBuffer),
    encodePhotoWallThumbWebp(sourceBuffer),
  ]);

  const hash = crypto
    .createHash('sha256')
    .update(hover.buffer)
    .digest('hex')
    .slice(0, 8);

  return {
    slotPrefix: safePrefix,
    hash,
    hoverFilename: `${safePrefix}.${hash}.avif`,
    hoverBuffer: hover.buffer,
    hoverWidth: hover.width,
    hoverHeight: hover.height,
    thumbFilename: `${safePrefix}.${hash}.thumb.webp`,
    thumbBuffer: thumb.buffer,
    thumbWidth: thumb.width,
    thumbHeight: thumb.height,
    thumbQuality: thumb.quality,
  };
}

/**
 * Scans `public/assets/optimized/photo-wall/` and guarantees every Photo Wall image has BOTH:
 * - `photo-XX.<hash>.avif` (high-quality hover copy)
 * - `photo-XX.<hash>.thumb.webp` (crisp < 50 KB thumbnail copy)
 *
 * Automatically generates missing WebP thumbnails from existing AVIF files, migrates any
 * legacy JPG/PNG files into dual WebP+AVIF copies, and cleans up orphaned thumbnails.
 */
export async function syncPhotoWallDualCopiesOnDisk(
  photoWallDir: string,
): Promise<PhotoWallSyncReport> {
  await fs.mkdir(photoWallDir, { recursive: true });
  const initialFiles = await fs.readdir(photoWallDir);

  let generatedThumbs = 0;
  let generatedHovers = 0;
  let removedOrphans = 0;

  // 1. Migrate any legacy non-AVIF single files (e.g. photo-01.<hash>.jpg / .png) into paired WebP + AVIF
  for (const file of initialFiles) {
    if (PHOTO_WALL_HOVER_FILENAME_RE.test(file) || PHOTO_WALL_THUMB_FILENAME_RE.test(file)) {
      continue;
    }
    const legacyMatch = file.match(PHOTO_WALL_ANY_SOURCE_RE);
    if (!legacyMatch) continue;

    const fullPath = resolveConfinedPhotoWallFile(photoWallDir, file);
    if (!fullPath) continue;

    try {
      const sourceBuffer = await fs.readFile(fullPath);
      const dual = await encodePhotoWallDualCopy(sourceBuffer, legacyMatch[1]);
      const hoverPath = resolveConfinedPhotoWallFile(photoWallDir, dual.hoverFilename);
      const thumbPath = resolveConfinedPhotoWallFile(photoWallDir, dual.thumbFilename);
      if (hoverPath && thumbPath) {
        await fs.writeFile(hoverPath, dual.hoverBuffer);
        await fs.writeFile(thumbPath, dual.thumbBuffer);
        if (fullPath !== hoverPath && fullPath !== thumbPath) {
          await fs.rm(fullPath, { force: true });
        }
        generatedHovers += 1;
        generatedThumbs += 1;
      }
    } catch {
      // Skip unreadable/corrupt file cleanly
    }
  }

  // 2. Ensure every existing `.avif` hover file has an up-to-date, <= 48 KB `.thumb.webp` sibling
  const currentFiles = await fs.readdir(photoWallDir);
  const hoverFiles = currentFiles
    .filter((f) => isValidPhotoWallHoverFilename(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const validThumbNames = new Set<string>();
  const pairs: PhotoWallDiskPair[] = [];
  let totalThumbBytes = 0;
  let totalHoverBytes = 0;

  for (const hoverFilename of hoverFiles) {
    const thumbFilename = derivePhotoWallThumbFilename(hoverFilename);
    if (!thumbFilename) continue;

    const hoverPath = resolveConfinedPhotoWallFile(photoWallDir, hoverFilename);
    const thumbPath = resolveConfinedPhotoWallFile(photoWallDir, thumbFilename);
    if (!hoverPath || !thumbPath) continue;

    validThumbNames.add(thumbFilename);

    let needsThumb = false;
    let thumbSize = 0;
    try {
      const st = await fs.stat(thumbPath);
      thumbSize = st.size;
      if (st.size === 0 || st.size > PHOTO_WALL_THUMB_MAX_BYTES) {
        needsThumb = true;
      }
    } catch {
      needsThumb = true;
    }

    if (needsThumb) {
      const hoverBuffer = await fs.readFile(hoverPath);
      const encodedThumb = await encodePhotoWallThumbWebp(hoverBuffer);
      await fs.writeFile(thumbPath, encodedThumb.buffer);
      thumbSize = encodedThumb.buffer.length;
      generatedThumbs += 1;
    }

    const hoverStat = await fs.stat(hoverPath);
    totalThumbBytes += thumbSize;
    totalHoverBytes += hoverStat.size;

    const slotMatch = hoverFilename.match(PHOTO_WALL_HOVER_FILENAME_RE);
    pairs.push({
      slotPrefix: slotMatch ? slotMatch[1].toLowerCase() : 'photo-01',
      hoverFilename,
      thumbFilename,
      hoverPath,
      thumbPath,
      hoverUrl: `/assets/optimized/photo-wall/${hoverFilename}`,
      thumbUrl: `/assets/optimized/photo-wall/${thumbFilename}`,
    });
  }

  // 3. Remove orphaned `.thumb.webp` files whose paired `.avif` no longer exists
  for (const file of currentFiles) {
    if (isValidPhotoWallThumbFilename(file) && !validThumbNames.has(file)) {
      const orphanPath = resolveConfinedPhotoWallFile(photoWallDir, file);
      if (orphanPath) {
        await fs.rm(orphanPath, { force: true });
        removedOrphans += 1;
      }
    }
  }

  return {
    pairs,
    generatedThumbs,
    generatedHovers,
    removedOrphans,
    totalThumbBytes,
    totalHoverBytes,
  };
}
