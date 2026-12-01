import { PHOTO_WALL_IMAGE_KEYS } from '../generated/imageManifest';

export const OTHER_WORLD_COPY = {
  leftLine1: 'Welcome',
  leftLine2: 'other',
  rightLine1: 'to my',
  rightLine2: 'world',
  leftSubtitle: 'Off the screen,',
  rightSubtitle: 'still very much me',
} as const;

export type PhotoWallRowDirection = 'left' | 'right';

export const PHOTO_WALL_CONFIG = {
  tileSizePx: 100,
  gapPx: 12,
  placeholderColor: '#D4D4D8',
  /** Slower, calmer marquee cycle durations (seconds) per row for silky editorial drift */
  rowDurationsSec: [
    84, 98, 78, 94, 88, 104, 80, 96, 90, 100, 82, 92,
  ] as readonly number[],
  /** Organic non-alternating directional pattern so rows never feel predictably striped */
  rowDirections: [
    'left',
    'left',
    'right',
    'left',
    'right',
    'right',
    'left',
    'right',
    'left',
    'left',
    'right',
    'right',
  ] as readonly PhotoWallRowDirection[],
  /** Smooth color reveal & zoom transition duration (ms) */
  hoverRevealDurationMs: 400,
  /** Hovered photo zoom multiplier (3x = 300x300px) */
  hoverZoomScale: 3,
} as const;

/** All 41 high-quality Retina AVIF personal photos for the Other World photo wall */
export const PHOTO_WALL_IMAGES: readonly string[] = PHOTO_WALL_IMAGE_KEYS;

/** Short personal notes displayed in the frosted white pill when hovering each photo */
export const PHOTO_WALL_NOTES: readonly string[] = [
  'Rainbow hats, zero regrets',
  'Auto crew, bandana edition',
  'Paper crowns & classroom chaos',
  'Late-night train ride',
  'Post-run medals with the squad',
  'Classic monochrome clock tower',
  'Sand flower art on the beach',
  'Into the green with friends',
  'Late-night iPad illustration',
  'Sticker-bombed work CPU',
  'Morning metro commute',
  '10:37 — don’t leave things for later',
  'Ayyayoooo... desk doodle',
  'Commute POV, feet up',
  'Temple gopuram colors',
  'Festive flower kolam',
  'Proper banana-leaf meals',
  'Ayudha Pooja for the monitor',
  'Tiny roadside yellow blooms',
  'Rainy day bike check',
  'Deep in café focus mode',
  'Ethnic day with Team Sciflare',
  'Chai + evening sketching',
  'Team Sciflare, all in black',
  'Caught the 99,999 km mark',
  'Shipping pixels at the desk',
  'Balcony morning view',
  'Quick mall mirror check',
  'Testing the store iPad camera',
  'Picking the next match ball',
  '“It works on my computer”',
  'Lost in rows of books',
  'Underwater pool hangout',
  'Post-workout flex check',
  'Birthday cake time',
  'Throwback passport snap, 2022',
  'Quiet evening thoughts',
  'Sandcastle engineering by the sea',
  'Golden hour with the gang',
  'All smiles, favorite crew',
  'Pink helmet & best company',
] as const;

export function getPhotoWallNote(photoIndex: number): string {
  if (photoIndex < 0 || PHOTO_WALL_NOTES.length === 0) {
    return 'Off the screen';
  }
  return PHOTO_WALL_NOTES[photoIndex % PHOTO_WALL_NOTES.length];
}

export type PhotoWallCell =
  | { readonly kind: 'empty'; readonly shellId: string }
  | { readonly kind: 'photo'; readonly photoIndex: number };

function deterministicHash(a: number, b: number, c = 0): number {
  let x = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * Deterministic, seamless-looping tile mapper (kept for backward compatibility & direct lookups).
 */
export function getPhotoWallTilePhotoIndex(
  rowIndex: number,
  tileIdx: number,
  colsPerLoop: number,
  totalPhotos: number,
): number {
  if (totalPhotos <= 0 || colsPerLoop <= 0) return -1;
  const loopCol = ((tileIdx % colsPerLoop) + colsPerLoop) % colsPerLoop;
  const slot = rowIndex * colsPerLoop + loopCol;
  const cycle = Math.floor(slot / totalPhotos);
  const phaseShift = totalPhotos > 13 ? 13 : 0;
  return (slot + cycle * phaseShift) % totalPhotos;
}

/**
 * Builds a complete, anti-clustered Photo Wall layout matrix (`rows × colsPerLoop`) with:
 * - Organic empty light-grey shells (~26–28% density) spaced so they never clump horizontally
 *   or stack into solid vertical columns.
 * - Balanced inclusion of ALL `totalPhotos` (all 41 unique photos appear before any repeats).
 * - Toroidal spatial repulsion so identical photos never align vertically, horizontally,
 *   or diagonally nearby (even across the seamless -50% horizontal marquee wrap).
 */
export function buildPhotoWallLayout(
  rows: number,
  colsPerLoop: number,
  totalPhotos: number,
): PhotoWallCell[][] {
  if (rows <= 0 || colsPerLoop <= 0) return [];

  const isEmpty: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: colsPerLoop }, () => false),
  );

  // Reserve enough photo slots so all unique photos can always be displayed
  const totalSlots = rows * colsPerLoop;
  const maxEmptyAllowed = Math.max(
    0,
    Math.min(
      Math.floor(totalSlots * 0.28),
      totalSlots - Math.min(totalPhotos, totalSlots),
    ),
  );

  let emptyCount = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < colsPerLoop; c++) {
      if (emptyCount >= maxEmptyAllowed) break;
      const roll = deterministicHash(r + 7, c + 19, 31) % 100;
      if (roll >= 34) continue;

      // Avoid adjacent horizontal empty shells (including wrap across marquee seam)
      const prevCol = (c - 1 + colsPerLoop) % colsPerLoop;
      if (isEmpty[r][prevCol]) continue;
      if (c === colsPerLoop - 1 && isEmpty[r][0]) continue;

      // Avoid vertical stacking directly above
      if (r > 0 && isEmpty[r - 1][c]) continue;

      isEmpty[r][c] = true;
      emptyCount += 1;
    }
  }

  // Assign photos with balanced frequency + maximum toroidal spatial separation
  const usageCounts = new Array<number>(Math.max(0, totalPhotos)).fill(0);
  const placements: Array<Array<{ r: number; c: number }>> = Array.from(
    { length: Math.max(0, totalPhotos) },
    () => [],
  );

  const grid: PhotoWallCell[][] = [];

  for (let r = 0; r < rows; r++) {
    const rowCells: PhotoWallCell[] = [];
    for (let c = 0; c < colsPerLoop; c++) {
      if (isEmpty[r][c] || totalPhotos <= 0) {
        rowCells.push({ kind: 'empty', shellId: `shell-${r}-${c}` });
        continue;
      }

      // Only consider photos with the current minimum usage count so all 41 appear evenly
      let minUsage = Infinity;
      for (let p = 0; p < totalPhotos; p++) {
        if (usageCounts[p] < minUsage) minUsage = usageCounts[p];
      }

      let bestPhoto = 0;
      let bestScore = -Infinity;

      for (let p = 0; p < totalPhotos; p++) {
        if (usageCounts[p] !== minUsage) continue;

        const prev = placements[p];
        let minDistSq = 10_000;

        for (let k = 0; k < prev.length; k++) {
          const pr = prev[k].r;
          const pc = prev[k].c;
          const dy = Math.abs(r - pr);
          const rawDx = Math.abs(c - pc);
          const dx = Math.min(rawDx, colsPerLoop - rawDx);

          // Heavily penalize vertical column alignment (dx <= 1) and close neighbors
          const columnPenalty = dx === 0 ? 0.45 : dx === 1 ? 0.72 : 1;
          const distSq = (dx * dx * 1.15 + dy * dy * 1.45) * columnPenalty;
          if (distSq < minDistSq) minDistSq = distSq;
        }

        // Deterministic organic jitter breaks ties cleanly without creating sequential runs
        const tieBreak = (deterministicHash(r + 13, c + 29, p + 53) % 1000) / 10000;
        const score = minDistSq + tieBreak;

        if (score > bestScore) {
          bestScore = score;
          bestPhoto = p;
        }
      }

      usageCounts[bestPhoto] += 1;
      placements[bestPhoto].push({ r, c });
      rowCells.push({ kind: 'photo', photoIndex: bestPhoto });
    }
    grid.push(rowCells);
  }

  return grid;
}
