import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import sharp from 'sharp';
import {
  HERO_PORTRAIT_ALT,
  HERO_PORTRAIT_CAPTION,
  HERO_PORTRAIT_DESCRIPTION,
  HERO_PORTRAIT_SRC,
  PORTFOLIO_COPY,
  SELECTED_WORK_PROJECTS,
} from '../config/portfolio.ts';
import {
  derivePhotoWallThumbFilename,
  isValidPhotoWallHoverFilename,
  PHOTO_WALL_HOVER_FILENAME_RE,
  PHOTO_WALL_HOVER_RETINA_PX,
  PHOTO_WALL_THUMB_PX,
  syncPhotoWallDualCopiesOnDisk,
} from './photoWallProcessor.ts';
import {
  processUploadedImage,
  STANDARD_AVIF_OPTIONS,
} from './imagePipeline.ts';

export type CmsAssetFolderId = 'photo-wall' | 'hero-polaroid' | 'projects';

export interface CmsAssetEssentials {
  readonly polaroidCaption?: string;
  readonly locationLabel?: string;
  readonly displayName?: string;
  readonly highlightBadge?: string;
  readonly role?: string;
  readonly timeline?: string;
}

export interface CmsAssetItem {
  readonly id: string;
  readonly filename: string;
  readonly folder: CmsAssetFolderId;
  readonly url: string;
  readonly thumbUrl?: string;
  readonly thumbSizeBytes?: number;
  readonly hoverUrl?: string;
  readonly hoverSizeBytes?: number;
  readonly description: string;
  readonly altText: string;
  readonly format: string;
  readonly sizeBytes: number;
  readonly width: number;
  readonly height: number;
  readonly deletable: boolean;
  readonly essentials?: CmsAssetEssentials;
}

export interface CmsAssetsSummaryResponse {
  readonly photoWall: CmsAssetItem[];
  readonly heroPolaroid: CmsAssetItem[];
  readonly projects: CmsAssetItem[];
  readonly totalBytes: number;
  readonly writable: boolean;
}

interface CoreTargetSpec {
  readonly id: string;
  readonly folder: 'hero-polaroid' | 'projects';
  readonly sourceUrl: string;
  readonly defaultDescription: string;
  readonly defaultAltText: string;
  readonly widths: readonly number[];
}

const CORE_TARGETS: readonly CoreTargetSpec[] = [
  {
    id: 'hero-polaroid',
    folder: 'hero-polaroid',
    sourceUrl: HERO_PORTRAIT_SRC,
    defaultDescription: HERO_PORTRAIT_DESCRIPTION,
    defaultAltText: HERO_PORTRAIT_ALT,
    widths: [320, 640, 960],
  },
  ...SELECTED_WORK_PROJECTS.map((project) => ({
    id: project.id,
    folder: 'projects' as const,
    sourceUrl: project.thumbnailSrc,
    defaultDescription: project.title,
    defaultAltText: project.thumbnailAlt,
    widths: [400, 577] as readonly number[],
  })),
];

const RESUME_TARGET = {
  sourceUrl: '/assets/aistudio/karthikeyan_resume_sheet.png',
  widths: [620, 1240] as readonly number[],
};

const ALLOWED_DATA_URL_RE = /^data:image\/(png|jpe?g|webp|avif);base64,([A-Za-z0-9+/=\s]+)$/i;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB decoded limit

export function isValidPhotoWallFilename(filename: string): boolean {
  return isValidPhotoWallHoverFilename(filename);
}

export function resolveConfinedChild(baseDir: string, filename: string): string | null {
  if (!filename || filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
    return null;
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, filename);
  if (!resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)) {
    return null;
  }
  return resolvedTarget;
}

export function decodeImageDataUrl(dataUrl: string): Buffer | null {
  const match = dataUrl.match(ALLOWED_DATA_URL_RE);
  if (!match) return null;
  const base64Body = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return null;
  }
  return buffer;
}

export function sanitizeMetadataText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  // Strip control characters except normal spaces, normalize whitespace
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/[\x00-\x1F\x7F]/g, '').trim();
  if (!cleaned || cleaned.length > maxLen) return null;
  return cleaned;
}

function escapeSingleQuotedTs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function unescapeTsString(raw: string): string {
  return raw
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

function parseConstStringArrayFromSource(source: string, exportName: string): string[] {
  const re = new RegExp(
    `export const ${exportName}:\\s*readonly string\\[\\]\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*as const;`,
  );
  const blockMatch = source.match(re);
  if (!blockMatch) return [];

  const body = blockMatch[1];
  const values: string[] = [];
  const lineRe = /^\s*(['"])((?:\\.|(?!\1).)*)\1,?\s*$/gm;
  let m: RegExpExecArray | null;
  while ((m = lineRe.exec(body)) !== null) {
    values.push(unescapeTsString(m[2]));
  }
  return values;
}

function replaceConstStringArrayInSource(
  source: string,
  exportName: string,
  nextValues: readonly string[],
): string {
  const blockRe = new RegExp(
    `(export const ${exportName}:\\s*readonly string\\[\\]\\s*=\\s*\\[)([\\s\\S]*?)(\\]\\s*as const;)`,
  );
  if (!blockRe.test(source)) return source;
  const formatted = nextValues
    .map((val) => `  '${escapeSingleQuotedTs(val)}',`)
    .join('\n');
  return source.replace(blockRe, `$1\n${formatted}\n$3`);
}

/**
 * Extracts the array of photo wall note strings from src/config/hobbies.ts.
 */
export function parsePhotoWallNotesFromSource(hobbiesSource: string): string[] {
  return parseConstStringArrayFromSource(hobbiesSource, 'PHOTO_WALL_NOTES');
}

/**
 * Extracts the array of photo wall alt text strings from src/config/hobbies.ts.
 */
export function parsePhotoWallAltsFromSource(hobbiesSource: string): string[] {
  return parseConstStringArrayFromSource(hobbiesSource, 'PHOTO_WALL_ALT_TEXTS');
}

/**
 * Removes the note at `removeIndex` inside PHOTO_WALL_NOTES in src/config/hobbies.ts
 * while preserving the rest of the file verbatim.
 */
export function removePhotoWallNoteAtIndex(
  hobbiesSource: string,
  removeIndex: number,
): string {
  const notes = parsePhotoWallNotesFromSource(hobbiesSource);
  if (removeIndex < 0 || removeIndex >= notes.length) {
    return hobbiesSource;
  }
  const nextNotes = notes.filter((_, idx) => idx !== removeIndex);
  return replaceConstStringArrayInSource(hobbiesSource, 'PHOTO_WALL_NOTES', nextNotes);
}

/**
 * Removes the alt text at `removeIndex` inside PHOTO_WALL_ALT_TEXTS in src/config/hobbies.ts.
 */
export function removePhotoWallAltAtIndex(
  hobbiesSource: string,
  removeIndex: number,
): string {
  const alts = parsePhotoWallAltsFromSource(hobbiesSource);
  if (removeIndex < 0 || removeIndex >= alts.length) {
    return hobbiesSource;
  }
  const nextAlts = alts.filter((_, idx) => idx !== removeIndex);
  return replaceConstStringArrayInSource(hobbiesSource, 'PHOTO_WALL_ALT_TEXTS', nextAlts);
}

/**
 * Updates description (note) and altText at a specific index in src/config/hobbies.ts.
 */
export function updatePhotoWallMetadataInSource(
  hobbiesSource: string,
  index: number,
  updates: { readonly description?: string; readonly altText?: string },
): string {
  let nextSource = hobbiesSource;

  if (updates.description !== undefined) {
    const notes = parsePhotoWallNotesFromSource(nextSource);
    if (index >= 0 && index < notes.length) {
      notes[index] = updates.description;
      nextSource = replaceConstStringArrayInSource(nextSource, 'PHOTO_WALL_NOTES', notes);
    }
  }

  if (updates.altText !== undefined) {
    const alts = parsePhotoWallAltsFromSource(nextSource);
    if (alts.length > 0 && index >= 0) {
      while (alts.length <= index) {
        alts.push(updates.description ?? 'Off the screen photograph');
      }
      alts[index] = updates.altText;
      nextSource = replaceConstStringArrayInSource(
        nextSource,
        'PHOTO_WALL_ALT_TEXTS',
        alts,
      );
    }
  }

  return nextSource;
}

function readExportedStringConst(source: string, constName: string, fallback: string): string {
  const re = new RegExp(
    `export const ${constName}\\s*=\\s*\\n?\\s*(['"])((?:\\\\.|(?!\\1).)*)\\1;`,
  );
  const match = source.match(re);
  return match ? unescapeTsString(match[2]) : fallback;
}

function replaceExportedStringConst(
  source: string,
  constName: string,
  nextValue: string,
): string {
  const re = new RegExp(
    `(export const ${constName}\\s*=\\s*\\n?\\s*)(['"])((?:\\\\.|(?!\\2).)*)\\2;`,
  );
  if (!re.test(source)) return source;
  return source.replace(re, `$1'${escapeSingleQuotedTs(nextValue)}';`);
}

function readObjectPropertyString(block: string, propName: string, fallback: string): string {
  const re = new RegExp(
    `\\b${propName}:\\s*\\n?\\s*(['"])((?:\\\\.|(?!\\1).)*)\\1`,
  );
  const match = block.match(re);
  return match ? unescapeTsString(match[2]) : fallback;
}

function replaceObjectPropertyString(
  block: string,
  propName: string,
  nextValue: string,
): string {
  const re = new RegExp(
    `(\\b${propName}:\\s*\\n?\\s*)(['"])((?:\\\\.|(?!\\2).)*)\\2`,
  );
  if (!re.test(block)) return block;
  return block.replace(re, `$1'${escapeSingleQuotedTs(nextValue)}'`);
}

export function readHeroMetadataFromPortfolioSource(portfolioSource: string): {
  readonly description: string;
  readonly altText: string;
  readonly polaroidCaption: string;
  readonly locationLabel: string;
} {
  return {
    description: readExportedStringConst(
      portfolioSource,
      'HERO_PORTRAIT_DESCRIPTION',
      HERO_PORTRAIT_DESCRIPTION,
    ),
    altText: readExportedStringConst(
      portfolioSource,
      'HERO_PORTRAIT_ALT',
      HERO_PORTRAIT_ALT,
    ),
    polaroidCaption: readExportedStringConst(
      portfolioSource,
      'HERO_PORTRAIT_CAPTION',
      HERO_PORTRAIT_CAPTION,
    ),
    locationLabel: readObjectPropertyString(
      portfolioSource,
      'locationLabel',
      PORTFOLIO_COPY.locationLabel,
    ),
  };
}

export function updateHeroMetadataInSource(
  portfolioSource: string,
  updates: {
    readonly sourceUrl?: string;
    readonly description?: string;
    readonly altText?: string;
    readonly polaroidCaption?: string;
    readonly locationLabel?: string;
  },
): string {
  let next = portfolioSource;
  if (updates.sourceUrl !== undefined) {
    next = replaceExportedStringConst(next, 'HERO_PORTRAIT_SRC', updates.sourceUrl);
  }
  if (updates.description !== undefined) {
    next = replaceExportedStringConst(next, 'HERO_PORTRAIT_DESCRIPTION', updates.description);
  }
  if (updates.altText !== undefined) {
    next = replaceExportedStringConst(next, 'HERO_PORTRAIT_ALT', updates.altText);
  }
  if (updates.polaroidCaption !== undefined) {
    next = replaceExportedStringConst(next, 'HERO_PORTRAIT_CAPTION', updates.polaroidCaption);
  }
  if (updates.locationLabel !== undefined) {
    next = replaceObjectPropertyString(next, 'locationLabel', updates.locationLabel);
  }
  return next;
}

function resolveCurrentCoreSourceUrl(
  portfolioSource: string,
  target: CoreTargetSpec,
): string {
  if (!portfolioSource) return target.sourceUrl;
  if (target.folder === 'hero-polaroid') {
    return readExportedStringConst(portfolioSource, 'HERO_PORTRAIT_SRC', target.sourceUrl);
  }
  const range = locateProjectBlockRange(portfolioSource, target.id);
  if (!range) return target.sourceUrl;
  const block = portfolioSource.slice(range.start, range.end);
  return readObjectPropertyString(block, 'thumbnailSrc', target.sourceUrl);
}

function locateProjectBlockRange(
  portfolioSource: string,
  projectId: string,
): { start: number; end: number } | null {
  const idPattern = new RegExp(`id:\\s*['"]${projectId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
  const idMatch = idPattern.exec(portfolioSource);
  if (!idMatch) return null;

  // Walk backward to the opening '{' of this project object literal
  let openIdx = idMatch.index;
  while (openIdx > 0 && portfolioSource[openIdx] !== '{') {
    openIdx -= 1;
  }
  if (portfolioSource[openIdx] !== '{') return null;

  // Walk forward tracking brace depth until matching '}'
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = openIdx; i < portfolioSource.length; i += 1) {
    const ch = portfolioSource[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && (inSingle || inDouble)) {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return { start: openIdx, end: i + 1 };
      }
    }
  }
  return null;
}

export function readProjectMetadataFromPortfolioSource(
  portfolioSource: string,
  projectId: string,
): {
  readonly description: string;
  readonly altText: string;
  readonly displayName: string;
  readonly highlightBadge: string;
  readonly role: string;
  readonly timeline: string;
} | null {
  const fallback = SELECTED_WORK_PROJECTS.find((p) => p.id === projectId);
  if (!fallback) return null;

  const range = locateProjectBlockRange(portfolioSource, projectId);
  if (!range) {
    return {
      description: fallback.title,
      altText: fallback.thumbnailAlt,
      displayName: fallback.displayName,
      highlightBadge: fallback.highlightBadge,
      role: fallback.role,
      timeline: fallback.timeline,
    };
  }
  const block = portfolioSource.slice(range.start, range.end);
  return {
    description: readObjectPropertyString(block, 'title', fallback.title),
    altText: readObjectPropertyString(block, 'thumbnailAlt', fallback.thumbnailAlt),
    displayName: readObjectPropertyString(block, 'displayName', fallback.displayName),
    highlightBadge: readObjectPropertyString(
      block,
      'highlightBadge',
      fallback.highlightBadge,
    ),
    role: readObjectPropertyString(block, 'role', fallback.role),
    timeline: readObjectPropertyString(block, 'timeline', fallback.timeline),
  };
}

export function updateProjectMetadataInSource(
  portfolioSource: string,
  projectId: string,
  updates: {
    readonly thumbnailSrc?: string;
    readonly description?: string;
    readonly altText?: string;
    readonly highlightBadge?: string;
    readonly role?: string;
    readonly timeline?: string;
  },
): string {
  const range = locateProjectBlockRange(portfolioSource, projectId);
  if (!range) return portfolioSource;

  let block = portfolioSource.slice(range.start, range.end);
  if (updates.thumbnailSrc !== undefined) {
    block = replaceObjectPropertyString(block, 'thumbnailSrc', updates.thumbnailSrc);
  }
  if (updates.description !== undefined) {
    block = replaceObjectPropertyString(block, 'title', updates.description);
  }
  if (updates.altText !== undefined) {
    block = replaceObjectPropertyString(block, 'thumbnailAlt', updates.altText);
  }
  if (updates.highlightBadge !== undefined) {
    block = replaceObjectPropertyString(block, 'highlightBadge', updates.highlightBadge);
  }
  if (updates.role !== undefined) {
    block = replaceObjectPropertyString(block, 'role', updates.role);
  }
  if (updates.timeline !== undefined) {
    block = replaceObjectPropertyString(block, 'timeline', updates.timeline);
  }

  return (
    portfolioSource.slice(0, range.start) +
    block +
    portfolioSource.slice(range.end)
  );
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

async function computeLqipAndColor(
  buffer: Buffer,
  lqipSize = 16,
): Promise<{ dominantColor: string; lqip: string }> {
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
  };
}

interface ManifestVariant {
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

interface ManifestEntry {
  readonly width: number;
  readonly height: number;
  readonly dominantColor: string;
  readonly lqip: string;
  readonly variants: readonly ManifestVariant[];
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

async function writeAtomicFile(targetPath: string, content: string): Promise<void> {
  const tmpPath = `${targetPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, content, 'utf8');
  await fs.rename(tmpPath, targetPath);
}

/**
 * Rebuilds src/generated/imageManifest.ts from the current files on disk in
 * public/assets/aistudio and paired WebP+AVIF files in public/assets/optimized/photo-wall/.
 */
export async function rebuildImageManifest(projectRoot: string): Promise<void> {
  const publicDir = path.join(projectRoot, 'public');
  const optimizedDir = path.join(publicDir, 'assets', 'optimized');
  const photoWallDir = path.join(optimizedDir, 'photo-wall');
  const manifestPath = path.join(projectRoot, 'src', 'generated', 'imageManifest.ts');

  await fs.mkdir(optimizedDir, { recursive: true });
  await fs.mkdir(photoWallDir, { recursive: true });

  const entries: Record<string, ManifestEntry> = {};

  // 1. Rebuild core responsive entries (AVIF-only for .avif assets, PNG for legacy .png assets)
  const portfolioPath = path.join(projectRoot, 'src', 'config', 'portfolio.ts');
  const portfolioSource = await fs.readFile(portfolioPath, 'utf8').catch(() => '');
  const allCoreTargets = [
    ...CORE_TARGETS.map((t) => ({
      sourceUrl: resolveCurrentCoreSourceUrl(portfolioSource, t),
      widths: t.widths,
    })),
    RESUME_TARGET,
  ];

  const existingTopFiles = await fs.readdir(optimizedDir, { withFileTypes: true });
  const keepTopFiles = new Set<string>();

  for (const target of allCoreTargets) {
    const relPath = target.sourceUrl.replace(/^\/+/, '');
    const sourcePath = path.join(publicDir, relPath);
    const sourceBuffer = await fs.readFile(sourcePath);
    const hash = crypto
      .createHash('sha256')
      .update(sourceBuffer)
      .digest('hex')
      .slice(0, 8);

    const ext = path.extname(sourcePath).toLowerCase();
    const isAvifSource = ext === '.avif';
    const baseName = path.basename(sourcePath, ext);
    const metadata = await sharp(sourceBuffer).metadata();
    const intrinsicWidth = metadata.width ?? 800;
    const intrinsicHeight = metadata.height ?? 800;

    const uniqueWidths = Array.from(
      new Set(
        target.widths.map((w) => Math.min(w, intrinsicWidth)).filter((w) => w > 0),
      ),
    ).sort((a, b) => a - b);

    const { dominantColor, lqip } = await computeLqipAndColor(sourceBuffer, 24);
    const variants: ManifestVariant[] = [];

    for (const width of uniqueWidths) {
      if (isAvifSource) {
        const avifFile = `${baseName}-${width}w.${hash}.avif`;
        keepTopFiles.add(avifFile);
        const avifPath = path.join(optimizedDir, avifFile);

        let avifBytes = 0;
        try {
          const st = await fs.stat(avifPath);
          avifBytes = st.size;
        } catch {
          const avifBuffer = await sharp(sourceBuffer)
            .resize({
              width,
              kernel: sharp.kernel.lanczos3,
              withoutEnlargement: true,
            })
            .avif(STANDARD_AVIF_OPTIONS)
            .toBuffer();
          await fs.writeFile(avifPath, avifBuffer);
          avifBytes = avifBuffer.length;
        }

        variants.push({
          width,
          avif: `/assets/optimized/${avifFile}`,
          avifBytes,
        });
      } else {
        const pngFile = `${baseName}-${width}w.${hash}.png`;
        keepTopFiles.add(pngFile);
        const pngPath = path.join(optimizedDir, pngFile);

        let pngBytes = 0;
        try {
          const st = await fs.stat(pngPath);
          pngBytes = st.size;
        } catch {
          const pngBuffer = await sharp(sourceBuffer)
            .resize({
              width,
              kernel: sharp.kernel.lanczos3,
              withoutEnlargement: true,
            })
            .png({ compressionLevel: 9, adaptiveFiltering: true })
            .toBuffer();
          await fs.writeFile(pngPath, pngBuffer);
          pngBytes = pngBuffer.length;
        }

        variants.push({
          width,
          png: `/assets/optimized/${pngFile}`,
          pngBytes,
        });
      }
    }

    if (isAvifSource) {
      const avifSrcSet = variants.map((v) => `${v.avif} ${v.width}w`).join(', ');
      const largest = variants[variants.length - 1];
      const largestAvif = largest?.avif ?? target.sourceUrl;

      entries[target.sourceUrl] = {
        width: intrinsicWidth,
        height: intrinsicHeight,
        dominantColor,
        lqip,
        variants,
        avifSrcSet,
        defaultAvifSrc: largestAvif,
        defaultSrc: largestAvif,
        fallbackSrc: target.sourceUrl,
      };
    } else {
      const pngSrcSet = variants.map((v) => `${v.png} ${v.width}w`).join(', ');
      const largest = variants[variants.length - 1];
      const largestPng = largest?.png ?? target.sourceUrl;

      entries[target.sourceUrl] = {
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
  }

  for (const dirent of existingTopFiles) {
    if (dirent.isFile() && !keepTopFiles.has(dirent.name)) {
      await fs.rm(path.join(optimizedDir, dirent.name), { force: true });
    }
  }

  // 2. Sync & index paired Photo Wall files (WebP thumb + AVIF hover)
  const syncReport = await syncPhotoWallDualCopiesOnDisk(photoWallDir);
  const photoWallKeys: string[] = [];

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

    photoWallKeys.push(pair.hoverUrl);
    entries[pair.hoverUrl] = {
      width: hoverDim,
      height: hoverMeta.height ?? hoverDim,
      dominantColor,
      lqip,
      variants: [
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
      ],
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

  const fileContents = `/* eslint-disable */
// AUTO-GENERATED by scripts/optimize-images.ts — do not edit by hand.
// Run \`npm run optimize:images\` or \`npm run photo-wall:sync\` after updating portfolio images.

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
    photoWallKeys,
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

  await writeAtomicFile(manifestPath, fileContents);
}

export interface CmsAssetsRouterOptions {
  readonly requireSession: (req: Request, res: Response, next: NextFunction) => void;
  readonly enforceSameOrigin: (req: Request, res: Response, next: NextFunction) => void;
  readonly projectRoot?: string;
}

export function createCmsAssetsRouter(options: CmsAssetsRouterOptions): Router {
  const router = express.Router();
  const projectRoot = options.projectRoot ?? process.cwd();
  const publicDir = path.join(projectRoot, 'public');
  const photoWallDir = path.join(publicDir, 'assets', 'optimized', 'photo-wall');
  const hobbiesPath = path.join(projectRoot, 'src', 'config', 'hobbies.ts');
  const portfolioPath = path.join(projectRoot, 'src', 'config', 'portfolio.ts');

  router.use(express.json({ limit: '16mb' }));
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Require signed-in admin session for ALL CMS asset operations
  router.use(options.requireSession);

  // List all assets across the 3 folders with real disk sizes, frame dimensions, formats, descriptions & alt texts
  router.get('/summary', async (_req, res) => {
    try {
      const [hobbiesSource, portfolioSource] = await Promise.all([
        fs.readFile(hobbiesPath, 'utf8').catch(() => ''),
        fs.readFile(portfolioPath, 'utf8').catch(() => ''),
      ]);
      const notes = parsePhotoWallNotesFromSource(hobbiesSource);
      const alts = parsePhotoWallAltsFromSource(hobbiesSource);

      // Ensure every Photo Wall image on disk has its paired small WebP thumbnail + AVIF hover copy
      const syncReport = await syncPhotoWallDualCopiesOnDisk(photoWallDir);
      if (syncReport.generatedThumbs > 0 || syncReport.generatedHovers > 0) {
        await rebuildImageManifest(projectRoot);
      }

      const photoWall: CmsAssetItem[] = [];
      let totalBytes = 0;

      for (let i = 0; i < syncReport.pairs.length; i += 1) {
        const pair = syncReport.pairs[i];
        const [thumbStat, hoverStat] = await Promise.all([
          fs.stat(pair.thumbPath),
          fs.stat(pair.hoverPath),
        ]);
        const meta = await sharp(pair.hoverPath)
          .metadata()
          .catch(() => ({ width: PHOTO_WALL_HOVER_RETINA_PX, height: PHOTO_WALL_HOVER_RETINA_PX }));
        const combinedBytes = thumbStat.size + hoverStat.size;
        totalBytes += combinedBytes;
        const noteText = notes[i] ?? 'Off the screen';
        photoWall.push({
          id: pair.hoverFilename,
          filename: pair.hoverFilename,
          folder: 'photo-wall',
          url: pair.thumbUrl,
          thumbUrl: pair.thumbUrl,
          thumbSizeBytes: thumbStat.size,
          hoverUrl: pair.hoverUrl,
          hoverSizeBytes: hoverStat.size,
          description: noteText,
          altText: alts[i] ?? noteText,
          format: 'WEBP + AVIF',
          sizeBytes: combinedBytes,
          width: meta.width ?? PHOTO_WALL_HOVER_RETINA_PX,
          height: meta.height ?? PHOTO_WALL_HOVER_RETINA_PX,
          deletable: true,
        });
      }

      const heroPolaroid: CmsAssetItem[] = [];
      const projects: CmsAssetItem[] = [];
      const heroMeta = readHeroMetadataFromPortfolioSource(portfolioSource);

      for (const target of CORE_TARGETS) {
        const currentSourceUrl = resolveCurrentCoreSourceUrl(portfolioSource, target);
        const rel = currentSourceUrl.replace(/^\/+/, '');
        const fullPath = path.join(publicDir, rel);
        try {
          const stat = await fs.stat(fullPath);
          const meta = await sharp(fullPath)
            .metadata()
            .catch(() => ({ width: 0, height: 0, format: 'png' }));
          totalBytes += stat.size;
          const detectedExt = path.extname(fullPath).slice(1).toUpperCase();
          const normalizedFormat =
            detectedExt === 'AVIF'
              ? 'AVIF'
              : (meta.format === 'heif' ? 'AVIF' : meta.format ?? detectedExt ?? 'PNG').toUpperCase();

          if (target.folder === 'hero-polaroid') {
            heroPolaroid.push({
              id: target.id,
              filename: path.basename(fullPath),
              folder: 'hero-polaroid',
              url: currentSourceUrl,
              description: heroMeta.description,
              altText: heroMeta.altText,
              format: normalizedFormat,
              sizeBytes: stat.size,
              width: meta.width ?? 0,
              height: meta.height ?? 0,
              deletable: false,
              essentials: {
                polaroidCaption: heroMeta.polaroidCaption,
                locationLabel: heroMeta.locationLabel,
              },
            });
          } else {
            const projMeta = readProjectMetadataFromPortfolioSource(
              portfolioSource,
              target.id,
            );
            projects.push({
              id: target.id,
              filename: path.basename(fullPath),
              folder: 'projects',
              url: currentSourceUrl,
              description: projMeta?.description ?? target.defaultDescription,
              altText: projMeta?.altText ?? target.defaultAltText,
              format: normalizedFormat,
              sizeBytes: stat.size,
              width: meta.width ?? 0,
              height: meta.height ?? 0,
              deletable: false,
              essentials: projMeta
                ? {
                    displayName: projMeta.displayName,
                    highlightBadge: projMeta.highlightBadge,
                    role: projMeta.role,
                    timeline: projMeta.timeline,
                  }
                : undefined,
            });
          }
        } catch {
          // Skip missing core asset gracefully
        }
      }

      const payload: CmsAssetsSummaryResponse = {
        photoWall,
        heroPolaroid,
        projects,
        totalBytes,
        writable: true,
      };
      res.json(payload);
    } catch {
      res.status(500).json({ error: 'Unable to load portfolio assets from disk.' });
    }
  });

  // Update metadata (description, alt text) for a Photo Wall asset in src/config/hobbies.ts
  router.patch(
    '/photo-wall/:filename',
    options.enforceSameOrigin,
    async (req, res) => {
      const filename = String(req.params.filename ?? '');
      if (!isValidPhotoWallFilename(filename)) {
        res.status(400).json({ error: 'Invalid photo wall asset filename.' });
        return;
      }

      const body = req.body as {
        description?: unknown;
        altText?: unknown;
      };
      const description = sanitizeMetadataText(body.description, 140);
      const altText = sanitizeMetadataText(body.altText, 240);

      if (!description || !altText) {
        res.status(400).json({
          error: 'Description and alt text are required (max 140 / 240 characters).',
        });
        return;
      }

      try {
        const hoverFiles = (await fs.readdir(photoWallDir))
          .filter((f) => isValidPhotoWallFilename(f))
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        const index = hoverFiles.indexOf(filename);
        if (index === -1) {
          res.status(404).json({ error: 'Photo wall asset not found.' });
          return;
        }

        const hobbiesSource = await fs.readFile(hobbiesPath, 'utf8');
        const updatedHobbies = updatePhotoWallMetadataInSource(hobbiesSource, index, {
          description,
          altText,
        });
        if (updatedHobbies !== hobbiesSource) {
          await writeAtomicFile(hobbiesPath, updatedHobbies);
        }

        const hoverPath = resolveConfinedChild(photoWallDir, filename);
        const thumbFilename = derivePhotoWallThumbFilename(filename);
        const thumbPath = thumbFilename ? resolveConfinedChild(photoWallDir, thumbFilename) : null;
        if (!hoverPath) {
          res.status(400).json({ error: 'Invalid asset path.' });
          return;
        }

        const hoverStat = await fs.stat(hoverPath);
        const thumbStat = thumbPath
          ? await fs.stat(thumbPath).catch(() => null)
          : null;
        const meta = await sharp(hoverPath)
          .metadata()
          .catch(() => ({ width: PHOTO_WALL_HOVER_RETINA_PX, height: PHOTO_WALL_HOVER_RETINA_PX }));

        const thumbUrl = thumbFilename
          ? `/assets/optimized/photo-wall/${thumbFilename}`
          : `/assets/optimized/photo-wall/${filename}`;
        const hoverUrl = `/assets/optimized/photo-wall/${filename}`;
        const thumbSizeBytes = thumbStat?.size ?? 0;

        const updatedItem: CmsAssetItem = {
          id: filename,
          filename,
          folder: 'photo-wall',
          url: thumbUrl,
          thumbUrl,
          thumbSizeBytes,
          hoverUrl,
          hoverSizeBytes: hoverStat.size,
          description,
          altText,
          format: 'WEBP + AVIF',
          sizeBytes: thumbSizeBytes + hoverStat.size,
          width: meta.width ?? PHOTO_WALL_HOVER_RETINA_PX,
          height: meta.height ?? PHOTO_WALL_HOVER_RETINA_PX,
          deletable: true,
        };
        res.json({ item: updatedItem });
      } catch {
        res.status(500).json({ error: 'Unable to save photo metadata.' });
      }
    },
  );

  // Update metadata (description, alt text, essentials) for Hero Polaroid or a Project in src/config/portfolio.ts
  router.patch(
    '/core/:assetId',
    options.enforceSameOrigin,
    async (req, res) => {
      const assetId = String(req.params.assetId ?? '');
      const target = CORE_TARGETS.find((item) => item.id === assetId);
      if (!target) {
        res.status(404).json({ error: 'Core asset not found.' });
        return;
      }

      const body = req.body as {
        description?: unknown;
        altText?: unknown;
        essentials?: {
          polaroidCaption?: unknown;
          locationLabel?: unknown;
          highlightBadge?: unknown;
          role?: unknown;
          timeline?: unknown;
        };
      };

      const description = sanitizeMetadataText(body.description, 160);
      const altText = sanitizeMetadataText(body.altText, 240);
      if (!description || !altText) {
        res.status(400).json({
          error: 'Description and alt text are required.',
        });
        return;
      }

      try {
        const portfolioSource = await fs.readFile(portfolioPath, 'utf8');
        let nextSource = portfolioSource;
        let nextEssentials: CmsAssetEssentials | undefined;

        if (target.folder === 'hero-polaroid') {
          const polaroidCaption =
            sanitizeMetadataText(body.essentials?.polaroidCaption, 60) ?? undefined;
          const locationLabel =
            sanitizeMetadataText(body.essentials?.locationLabel, 80) ?? undefined;
          nextSource = updateHeroMetadataInSource(portfolioSource, {
            description,
            altText,
            polaroidCaption,
            locationLabel,
          });
          const refreshed = readHeroMetadataFromPortfolioSource(nextSource);
          nextEssentials = {
            polaroidCaption: refreshed.polaroidCaption,
            locationLabel: refreshed.locationLabel,
          };
        } else {
          const highlightBadge =
            sanitizeMetadataText(body.essentials?.highlightBadge, 100) ?? undefined;
          const role = sanitizeMetadataText(body.essentials?.role, 80) ?? undefined;
          const timeline = sanitizeMetadataText(body.essentials?.timeline, 60) ?? undefined;
          nextSource = updateProjectMetadataInSource(portfolioSource, target.id, {
            description,
            altText,
            highlightBadge,
            role,
            timeline,
          });
          const refreshed = readProjectMetadataFromPortfolioSource(nextSource, target.id);
          nextEssentials = refreshed
            ? {
                displayName: refreshed.displayName,
                highlightBadge: refreshed.highlightBadge,
                role: refreshed.role,
                timeline: refreshed.timeline,
              }
            : undefined;
        }

        if (nextSource !== portfolioSource) {
          await writeAtomicFile(portfolioPath, nextSource);
        }

        const currentSourceUrl = resolveCurrentCoreSourceUrl(nextSource, target);
        const rel = currentSourceUrl.replace(/^\/+/, '');
        const fullPath = path.join(publicDir, rel);
        const stat = await fs.stat(fullPath);
        const meta = await sharp(fullPath)
          .metadata()
          .catch(() => ({ width: 0, height: 0, format: 'png' }));
        const detectedExt = path.extname(fullPath).slice(1).toUpperCase();
        const normalizedFormat =
          detectedExt === 'AVIF'
            ? 'AVIF'
            : (meta.format === 'heif' ? 'AVIF' : meta.format ?? detectedExt ?? 'PNG').toUpperCase();

        const updatedItem: CmsAssetItem = {
          id: target.id,
          filename: path.basename(fullPath),
          folder: target.folder,
          url: currentSourceUrl,
          description,
          altText,
          format: normalizedFormat,
          sizeBytes: stat.size,
          width: meta.width ?? 0,
          height: meta.height ?? 0,
          deletable: false,
          essentials: nextEssentials,
        };
        res.json({ item: updatedItem });
      } catch {
        res.status(500).json({ error: 'Unable to save asset details.' });
      }
    },
  );

  // Upload a new Photo Wall image: automatically runs through dual-copy processor -> saves WebP thumb + AVIF hover
  router.post(
    '/photo-wall/upload',
    options.enforceSameOrigin,
    async (req, res) => {
      const body = req.body as { dataUrl?: unknown; description?: unknown; altText?: unknown };
      if (typeof body.dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing image upload payload.' });
        return;
      }

      const imageBuffer = decodeImageDataUrl(body.dataUrl);
      if (!imageBuffer) {
        res.status(400).json({
          error: 'Unsupported image format or file exceeds 10 MB limit. Use PNG, JPG, WebP, or AVIF.',
        });
        return;
      }

      try {
        await fs.mkdir(photoWallDir, { recursive: true });
        const existingFiles = (await fs.readdir(photoWallDir))
          .filter((f) => isValidPhotoWallFilename(f))
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

        let maxOrder = 0;
        for (const f of existingFiles) {
          const m = f.match(/^photo-(\d+)/i);
          if (m) {
            maxOrder = Math.max(maxOrder, Number.parseInt(m[1], 10));
          }
        }
        const nextOrder = maxOrder + 1;
        const slotPrefix = `photo-${String(nextOrder).padStart(2, '0')}`;

        // Automatic Photo Wall dual-copy processing: WebP thumbnail (<=48 KB) + HD AVIF hover
        const processed = await processUploadedImage(imageBuffer, {
          kind: 'photo-wall',
          slotPrefix,
        });
        if (processed.kind !== 'photo-wall') {
          res.status(500).json({ error: 'Failed to process photo wall image.' });
          return;
        }
        const { dual } = processed;
        const hoverPath = resolveConfinedChild(photoWallDir, dual.hoverFilename);
        const thumbPath = resolveConfinedChild(photoWallDir, dual.thumbFilename);
        if (!hoverPath || !thumbPath) {
          res.status(500).json({ error: 'Failed to resolve output path.' });
          return;
        }

        await Promise.all([
          fs.writeFile(hoverPath, dual.hoverBuffer),
          fs.writeFile(thumbPath, dual.thumbBuffer),
        ]);
        await rebuildImageManifest(projectRoot);

        const hoverFiles = (await fs.readdir(photoWallDir))
          .filter((f) => isValidPhotoWallFilename(f))
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        const index = hoverFiles.indexOf(dual.hoverFilename);
        const hobbiesSource = await fs.readFile(hobbiesPath, 'utf8').catch(() => '');
        const notes = parsePhotoWallNotesFromSource(hobbiesSource);
        const alts = parsePhotoWallAltsFromSource(hobbiesSource);
        const noteText =
          sanitizeMetadataText(body.description, 140) ??
          (index >= 0 && notes[index] ? notes[index] : 'Off the screen');
        const altText =
          sanitizeMetadataText(body.altText, 240) ??
          (index >= 0 && alts[index] ? alts[index] : noteText);

        const thumbUrl = `/assets/optimized/photo-wall/${dual.thumbFilename}`;
        const hoverUrl = `/assets/optimized/photo-wall/${dual.hoverFilename}`;

        const createdItem: CmsAssetItem = {
          id: dual.hoverFilename,
          filename: dual.hoverFilename,
          folder: 'photo-wall',
          url: thumbUrl,
          thumbUrl,
          thumbSizeBytes: dual.thumbBuffer.length,
          hoverUrl,
          hoverSizeBytes: dual.hoverBuffer.length,
          description: noteText,
          altText,
          format: 'WEBP + AVIF',
          sizeBytes: dual.thumbBuffer.length + dual.hoverBuffer.length,
          width: dual.hoverWidth,
          height: dual.hoverHeight,
          deletable: true,
        };

        res.status(201).json({ item: createdItem });
      } catch {
        res.status(400).json({ error: 'Could not process the selected image file.' });
      }
    },
  );

  // Replace a Photo Wall image: automatically encodes new WebP thumb + AVIF hover pair & cleans up old pair
  router.post(
    '/photo-wall/:filename/replace',
    options.enforceSameOrigin,
    async (req, res) => {
      const filename = String(req.params.filename ?? '');
      if (!isValidPhotoWallFilename(filename)) {
        res.status(400).json({ error: 'Invalid photo wall asset filename.' });
        return;
      }

      const existingHoverPath = resolveConfinedChild(photoWallDir, filename);
      if (!existingHoverPath) {
        res.status(400).json({ error: 'Invalid asset path.' });
        return;
      }

      try {
        await fs.access(existingHoverPath);
      } catch {
        res.status(404).json({ error: 'Photo wall asset not found.' });
        return;
      }

      const body = req.body as { dataUrl?: unknown };
      if (typeof body.dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing replacement image payload.' });
        return;
      }

      const imageBuffer = decodeImageDataUrl(body.dataUrl);
      if (!imageBuffer) {
        res.status(400).json({
          error: 'Unsupported image format or file exceeds 10 MB limit. Use PNG, JPG, WebP, or AVIF.',
        });
        return;
      }

      try {
        const slotMatch = filename.match(PHOTO_WALL_HOVER_FILENAME_RE);
        const slotPrefix = slotMatch ? slotMatch[1] : 'photo-01';
        const processed = await processUploadedImage(imageBuffer, {
          kind: 'photo-wall',
          slotPrefix,
        });
        if (processed.kind !== 'photo-wall') {
          res.status(500).json({ error: 'Failed to process photo wall image.' });
          return;
        }
        const { dual } = processed;

        const nextHoverPath = resolveConfinedChild(photoWallDir, dual.hoverFilename);
        const nextThumbPath = resolveConfinedChild(photoWallDir, dual.thumbFilename);
        if (!nextHoverPath || !nextThumbPath) {
          res.status(500).json({ error: 'Failed to resolve output path.' });
          return;
        }

        await Promise.all([
          fs.writeFile(nextHoverPath, dual.hoverBuffer),
          fs.writeFile(nextThumbPath, dual.thumbBuffer),
        ]);

        // Clean up old paired hover + thumb files if hash changed
        if (nextHoverPath !== existingHoverPath) {
          await fs.rm(existingHoverPath, { force: true });
        }
        const existingThumbFilename = derivePhotoWallThumbFilename(filename);
        const existingThumbPath = existingThumbFilename
          ? resolveConfinedChild(photoWallDir, existingThumbFilename)
          : null;
        if (existingThumbPath && existingThumbPath !== nextThumbPath) {
          await fs.rm(existingThumbPath, { force: true });
        }

        await rebuildImageManifest(projectRoot);

        const hoverFiles = (await fs.readdir(photoWallDir))
          .filter((f) => isValidPhotoWallFilename(f))
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        const index = hoverFiles.indexOf(dual.hoverFilename);
        const hobbiesSource = await fs.readFile(hobbiesPath, 'utf8').catch(() => '');
        const notes = parsePhotoWallNotesFromSource(hobbiesSource);
        const alts = parsePhotoWallAltsFromSource(hobbiesSource);
        const noteText = index >= 0 && notes[index] ? notes[index] : 'Off the screen';

        const thumbUrl = `/assets/optimized/photo-wall/${dual.thumbFilename}`;
        const hoverUrl = `/assets/optimized/photo-wall/${dual.hoverFilename}`;

        const updatedItem: CmsAssetItem = {
          id: dual.hoverFilename,
          filename: dual.hoverFilename,
          folder: 'photo-wall',
          url: thumbUrl,
          thumbUrl,
          thumbSizeBytes: dual.thumbBuffer.length,
          hoverUrl,
          hoverSizeBytes: dual.hoverBuffer.length,
          description: noteText,
          altText: index >= 0 && alts[index] ? alts[index] : noteText,
          format: 'WEBP + AVIF',
          sizeBytes: dual.thumbBuffer.length + dual.hoverBuffer.length,
          width: dual.hoverWidth,
          height: dual.hoverHeight,
          deletable: true,
        };

        res.json({ item: updatedItem });
      } catch {
        res.status(400).json({ error: 'Could not process the selected image file.' });
      }
    },
  );

  // Permanently delete BOTH paired Photo Wall copies (AVIF hover + WebP thumb) + sync manifest, notes & alt texts
  router.delete(
    '/photo-wall/:filename',
    options.enforceSameOrigin,
    async (req, res) => {
      const filename = String(req.params.filename ?? '');
      if (!isValidPhotoWallFilename(filename)) {
        res.status(400).json({ error: 'Invalid photo wall asset filename.' });
        return;
      }

      const targetHoverPath = resolveConfinedChild(photoWallDir, filename);
      if (!targetHoverPath) {
        res.status(400).json({ error: 'Invalid asset path.' });
        return;
      }

      try {
        const hoverFiles = (await fs.readdir(photoWallDir))
          .filter((f) => isValidPhotoWallFilename(f))
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        const removeIndex = hoverFiles.indexOf(filename);

        if (removeIndex === -1) {
          res.status(404).json({ error: 'Photo wall asset not found.' });
          return;
        }

        await fs.rm(targetHoverPath, { force: true });
        const thumbFilename = derivePhotoWallThumbFilename(filename);
        const targetThumbPath = thumbFilename
          ? resolveConfinedChild(photoWallDir, thumbFilename)
          : null;
        if (targetThumbPath) {
          await fs.rm(targetThumbPath, { force: true });
        }

        // Keep PHOTO_WALL_NOTES and PHOTO_WALL_ALT_TEXTS aligned with remaining photo wall assets
        try {
          const hobbiesSource = await fs.readFile(hobbiesPath, 'utf8');
          let updatedHobbies = removePhotoWallNoteAtIndex(hobbiesSource, removeIndex);
          updatedHobbies = removePhotoWallAltAtIndex(updatedHobbies, removeIndex);
          if (updatedHobbies !== hobbiesSource) {
            await writeAtomicFile(hobbiesPath, updatedHobbies);
          }
        } catch {
          // Keep deletion atomic even if notes file is read-only
        }

        await rebuildImageManifest(projectRoot);

        res.json({
          deleted: true,
          filename,
          remainingCount: hoverFiles.length - 1,
        });
      } catch {
        res.status(500).json({ error: 'Could not delete photo wall asset from codebase.' });
      }
    },
  );

  // Replace Hero Polaroid or a Project thumbnail -> AVIF-only conversion pipeline (same visual quality, smaller size)
  router.post(
    '/core/:assetId/replace',
    options.enforceSameOrigin,
    async (req, res) => {
      const assetId = String(req.params.assetId ?? '');
      const target = CORE_TARGETS.find((item) => item.id === assetId);
      if (!target) {
        res.status(404).json({ error: 'Core asset not found.' });
        return;
      }

      const body = req.body as { dataUrl?: unknown };
      if (typeof body.dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing replacement image payload.' });
        return;
      }

      const imageBuffer = decodeImageDataUrl(body.dataUrl);
      if (!imageBuffer) {
        res.status(400).json({
          error: 'Unsupported image format or file exceeds 10 MB limit. Use PNG, JPG, WebP, or AVIF.',
        });
        return;
      }

      try {
        const maxWidthPx = target.folder === 'hero-polaroid' ? 1400 : 1400;
        const processed = await processUploadedImage(imageBuffer, {
          kind: 'standard',
          maxWidthPx,
        });
        if (processed.kind !== 'standard') {
          res.status(500).json({ error: 'Could not convert image to AVIF.' });
          return;
        }
        const { avif } = processed;

        const aistudioDir = path.join(publicDir, 'assets', 'aistudio');
        await fs.mkdir(aistudioDir, { recursive: true });
        const safePrefix = target.id.replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'asset';
        const hash = crypto
          .createHash('sha256')
          .update(avif.buffer)
          .digest('hex')
          .slice(0, 8);
        const nextFilename = `${safePrefix}_${hash}.avif`;
        const targetPath = resolveConfinedChild(aistudioDir, nextFilename);
        if (!targetPath) {
          res.status(500).json({ error: 'Failed to resolve output asset path.' });
          return;
        }

        await fs.writeFile(targetPath, avif.buffer);
        const nextPublicUrl = `/assets/aistudio/${nextFilename}`;

        const portfolioSource = await fs.readFile(portfolioPath, 'utf8').catch(() => '');
        if (portfolioSource) {
          const updatedSource =
            target.folder === 'hero-polaroid'
              ? updateHeroMetadataInSource(portfolioSource, { sourceUrl: nextPublicUrl })
              : updateProjectMetadataInSource(portfolioSource, target.id, {
                  thumbnailSrc: nextPublicUrl,
                });
          if (updatedSource !== portfolioSource) {
            await writeAtomicFile(portfolioPath, updatedSource);
          }
        }

        // Keep CMS Case Studies JSON store in sync when a project thumbnail is replaced from Assets
        if (target.folder === 'projects') {
          const caseStudiesStorePath = path.join(
            projectRoot,
            '.data',
            'cms-case-studies.json',
          );
          try {
            const rawStore = await fs.readFile(caseStudiesStorePath, 'utf8');
            const parsed = JSON.parse(rawStore) as {
              version?: number;
              items?: Array<{ id?: string; thumbnailSrc?: string; lastUpdated?: string }>;
            };
            if (Array.isArray(parsed.items)) {
              let changed = false;
              const nowIso = new Date().toISOString();
              const nextItems = parsed.items.map((entry) => {
                if (entry.id === target.id) {
                  changed = true;
                  return { ...entry, thumbnailSrc: nextPublicUrl, lastUpdated: nowIso };
                }
                return entry;
              });
              if (changed) {
                await writeAtomicFile(
                  caseStudiesStorePath,
                  JSON.stringify({ version: 1, items: nextItems }, null, 2),
                );
              }
            }
          } catch {
            // Store not initialized yet — will seed from portfolio.ts on first read
          }
        }

        await rebuildImageManifest(projectRoot);

        const refreshedPortfolio = await fs.readFile(portfolioPath, 'utf8').catch(() => '');
        const heroMeta =
          target.folder === 'hero-polaroid'
            ? readHeroMetadataFromPortfolioSource(refreshedPortfolio)
            : null;
        const projMeta =
          target.folder === 'projects'
            ? readProjectMetadataFromPortfolioSource(refreshedPortfolio, target.id)
            : null;

        const updatedItem: CmsAssetItem = {
          id: target.id,
          filename: nextFilename,
          folder: target.folder,
          url: `${nextPublicUrl}?v=${Date.now()}`,
          description:
            heroMeta?.description ?? projMeta?.description ?? target.defaultDescription,
          altText: heroMeta?.altText ?? projMeta?.altText ?? target.defaultAltText,
          format: 'AVIF',
          sizeBytes: avif.avifBytes,
          width: avif.width,
          height: avif.height,
          deletable: false,
          essentials: heroMeta
            ? {
                polaroidCaption: heroMeta.polaroidCaption,
                locationLabel: heroMeta.locationLabel,
              }
            : projMeta
              ? {
                  displayName: projMeta.displayName,
                  highlightBadge: projMeta.highlightBadge,
                  role: projMeta.role,
                  timeline: projMeta.timeline,
                }
              : undefined,
        };

        res.json({ item: updatedItem });
      } catch {
        res.status(400).json({ error: 'Could not process replacement image.' });
      }
    },
  );

  return router;
}
