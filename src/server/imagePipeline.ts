import sharp from 'sharp';
import {
  encodePhotoWallDualCopy,
  type DualCopyPhotoResult,
} from './photoWallProcessor.ts';

/**
 * High-fidelity AVIF settings for all non-Photo Wall portfolio uploads:
 * - quality 80 + effort 6 + 4:4:4 chroma subsampling preserves razor-sharp UI edges,
 *   typography, icons, and photographic detail with visually identical quality
 *   at a dramatically smaller file size than PNG/JPEG.
 */
export const STANDARD_AVIF_OPTIONS = {
  quality: 80,
  effort: 6,
  chromaSubsampling: '4:4:4' as const,
};

export interface EncodedAvifResult {
  readonly buffer: Buffer;
  readonly width: number;
  readonly height: number;
  readonly format: 'AVIF';
  readonly originalBytes: number;
  readonly avifBytes: number;
  readonly savingsPercent: number;
}

export type ImagePipelineTarget =
  | {
      readonly kind: 'photo-wall';
      readonly slotPrefix: string;
    }
  | {
      readonly kind: 'standard';
      readonly maxWidthPx?: number;
      readonly quality?: number;
    };

export type ImagePipelineOutput =
  | {
      readonly kind: 'photo-wall';
      readonly dual: DualCopyPhotoResult;
    }
  | {
      readonly kind: 'standard';
      readonly avif: EncodedAvifResult;
    };

/**
 * Converts any valid uploaded raster image buffer into a single high-quality,
 * size-reduced AVIF image (no WebP or PNG copy generated).
 */
export async function encodeHighQualityAvif(
  sourceBuffer: Buffer,
  options?: { readonly maxWidthPx?: number; readonly quality?: number },
): Promise<EncodedAvifResult> {
  const inputMeta = await sharp(sourceBuffer).rotate().metadata();
  if (!inputMeta.width || !inputMeta.height) {
    throw new Error('Uploaded file is not a valid image.');
  }

  let pipeline = sharp(sourceBuffer).rotate();
  if (options?.maxWidthPx && options.maxWidthPx > 0) {
    pipeline = pipeline.resize({
      width: options.maxWidthPx,
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3,
    });
  }

  const avifBuffer = await pipeline
    .avif({
      ...STANDARD_AVIF_OPTIONS,
      ...(options?.quality ? { quality: options.quality } : {}),
    })
    .toBuffer();

  const outputMeta = await sharp(avifBuffer).metadata();
  const originalBytes = sourceBuffer.length;
  const avifBytes = avifBuffer.length;
  const savingsPercent =
    originalBytes > 0
      ? Math.max(0, Math.round(((originalBytes - avifBytes) / originalBytes) * 100))
      : 0;

  return {
    buffer: avifBuffer,
    width: outputMeta.width ?? inputMeta.width,
    height: outputMeta.height ?? inputMeta.height,
    format: 'AVIF',
    originalBytes,
    avifBytes,
    savingsPercent,
  };
}

/**
 * Unified upload conversion pipeline:
 * - Photo Wall (`kind: 'photo-wall'`): generates BOTH AVIF (hover HD) and WebP (grid thumbnail).
 * - Everything else (`kind: 'standard'`): generates ONLY AVIF with preserved visual quality & reduced size.
 */
export async function processUploadedImage(
  sourceBuffer: Buffer,
  target: ImagePipelineTarget,
): Promise<ImagePipelineOutput> {
  if (target.kind === 'photo-wall') {
    const dual = await encodePhotoWallDualCopy(sourceBuffer, target.slotPrefix);
    return { kind: 'photo-wall', dual };
  }

  const avif = await encodeHighQualityAvif(sourceBuffer, {
    maxWidthPx: target.maxWidthPx,
    quality: target.quality,
  });
  return { kind: 'standard', avif };
}
