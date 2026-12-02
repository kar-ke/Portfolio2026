import path from 'node:path';
import { rebuildImageManifest } from '../src/server/cmsAssets.ts';
import { syncPhotoWallDualCopiesOnDisk } from '../src/server/photoWallProcessor.ts';

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * One-command CLI backfill & sync script for CMS Photo Wall images:
 * - Scans public/assets/optimized/photo-wall/ for existing AVIF (or legacy JPG/PNG) photos
 * - Automatically generates crisp, small WebP thumbnail copies (<= 48 KB each) alongside
 *   each high-quality AVIF hover copy
 * - Cleans orphaned thumbnails and rebuilds src/generated/imageManifest.ts
 */
async function main(): Promise<void> {
  const projectRoot = process.cwd();
  const photoWallDir = path.join(projectRoot, 'public', 'assets', 'optimized', 'photo-wall');

  const report = await syncPhotoWallDualCopiesOnDisk(photoWallDir);
  await rebuildImageManifest(projectRoot);

  console.log(
    `[photo-wall:sync] Verified ${report.pairs.length} paired Photo Wall images (WebP thumb + AVIF hover).`,
  );
  console.log(
    `[photo-wall:sync] Generated ${report.generatedThumbs} WebP thumbnails, ${report.generatedHovers} AVIF copies, removed ${report.removedOrphans} orphan files.`,
  );
  console.log(
    `[photo-wall:sync] Total WebP thumbnail payload: ${formatKb(report.totalThumbBytes)} (${formatMb(report.totalThumbBytes)}) | Hover AVIF payload: ${formatMb(report.totalHoverBytes)}.`,
  );
}

main().catch((error) => {
  console.error('[photo-wall:sync] Failed:', error);
  process.exit(1);
});
