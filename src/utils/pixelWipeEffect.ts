/**
 * Pure deterministic math for the retro 8-bit pixel-dither wipe and TV-snow shimmer
 * used by <PixelWipeButton />. Strictly monochrome: #f1f1f1, #000000, #ffffff, and mid-grey specks.
 */

export const PIXEL_WIPE_CONFIG = {
  cellSizePx: 3,
  bandCols: 18,
  wipeDurationMs: 620,
  speckSizePx: 2,
  minSpecks: 16,
  maxSpecks: 22,
  shimmerMinIntervalMs: 110,
  shimmerMaxIntervalMs: 180,
  restBg: '#f1f1f1',
  hoverBg: '#000000',
  restText: '#000000',
  hoverText: '#ffffff',
} as const;

export const SHIMMER_SPECK_SHADES = [
  '#ffffff',
  '#d4d4d4',
  '#a3a3a3',
  '#7a7a7a',
] as const;

/** Classic 4x4 Bayer ordered dither matrix (values 0..15) for crisp checkerboard transitions. */
const BAYER_4X4: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export interface ShimmerSpeck {
  /** Pixel coordinate snapped to the speck grid */
  readonly x: number;
  readonly y: number;
  readonly color: (typeof SHIMMER_SPECK_SHADES)[number];
  readonly opacity: number;
  readonly zone: 'top' | 'right' | 'interior';
}

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/** Smooth symmetric sine ease-in-out so the pixel curtain accelerates & settles smoothly without abrupt stops. */
export function easeWipeProgress(rawProgress: number): number {
  const t = clamp01(rawProgress);
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

/** Normalized threshold in (0, 1) for a given cell coordinate in the 4x4 Bayer matrix. */
export function getBayerThreshold(col: number, row: number): number {
  const c = ((col % 4) + 4) % 4;
  const r = ((row % 4) + 4) % 4;
  return (BAYER_4X4[r][c] + 0.5) / 16;
}

/**
 * Returns true if cell (col, row) should render solid black (#000000),
 * or false if it should render light grey (#f1f1f1).
 *
 * - progress = 0 -> 100% light grey
 * - progress = 1 -> 100% solid black
 * - 0 < progress < 1 -> solid black behind the band, crisp checkerboard dither inside the band,
 *   thinning out cell-by-cell toward the leading front.
 * - Hover-in advances progress 0 -> 1 (left to right); hover-out reverses 1 -> 0 (right to left).
 */
export function computeWipeCellBlack(
  col: number,
  row: number,
  progress: number,
  totalCols: number,
  bandCols: number = PIXEL_WIPE_CONFIG.bandCols,
): boolean {
  const p = clamp01(progress);
  if (p <= 0) return false;
  if (p >= 1) return true;

  const frontCol = p * (totalCols + bandCols);
  const density = clamp01((frontCol - col) / bandCols);
  if (density <= 0) return false;
  if (density >= 1) return true;

  return density > getBayerThreshold(col, row);
}

/**
 * Computes the smooth integer-pixel X split (in CSS px) where the button label flips
 * cleanly between #000000 (right/grey side) and #ffffff (left/black side) with zero flicker.
 */
export function computeLabelSplitX(
  progress: number,
  widthPx: number,
  cellSizePx: number = PIXEL_WIPE_CONFIG.cellSizePx,
  bandCols: number = PIXEL_WIPE_CONFIG.bandCols,
): number {
  const p = clamp01(progress);
  if (p <= 0 || widthPx <= 0) return 0;
  if (p >= 1) return widthPx;

  const totalCols = Math.ceil(widthPx / cellSizePx);
  const frontCol = p * (totalCols + bandCols);
  const midCol = frontCol - bandCols * 0.5;
  const rawX = Math.max(0, Math.min(widthPx, midCol * cellSizePx));
  return Math.max(0, Math.min(widthPx, Math.round(rawX)));
}

function snapToGrid(value: number, step: number, maxExclusive: number): number {
  const maxStep = Math.max(0, Math.floor((maxExclusive - step) / step));
  const idx = Math.max(0, Math.min(maxStep, Math.floor(value / step)));
  return idx * step;
}

function createSingleSpeck(
  widthPx: number,
  heightPx: number,
  speckSize: number,
  rng: () => number,
): ShimmerSpeck {
  const roll = rng();
  let zone: ShimmerSpeck['zone'];
  let rawX: number;
  let rawY: number;
  let opacity: number;

  if (roll < 0.42) {
    // Top edge bias (slight pull toward right)
    zone = 'top';
    rawX = (0.12 + 0.86 * Math.pow(rng(), 0.72)) * widthPx;
    rawY = Math.pow(rng(), 1.35) * (heightPx * 0.34);
    opacity = 0.24 + rng() * 0.44;
  } else if (roll < 0.78) {
    // Right edge bias (slight pull toward top)
    zone = 'right';
    rawX = widthPx - Math.pow(rng(), 1.25) * (widthPx * 0.34) - speckSize;
    rawY = Math.pow(rng(), 0.82) * heightPx;
    opacity = 0.24 + rng() * 0.44;
  } else {
    // A few sparse specks drifting inward, kept subtler so text stays clean & legible
    zone = 'interior';
    rawX = (0.14 + 0.72 * rng()) * widthPx;
    rawY = (0.18 + 0.64 * rng()) * heightPx;
    opacity = 0.14 + rng() * 0.22;
  }

  const shadeIndex = Math.min(
    SHIMMER_SPECK_SHADES.length - 1,
    Math.floor(rng() * SHIMMER_SPECK_SHADES.length),
  );

  return {
    x: snapToGrid(rawX, speckSize, widthPx),
    y: snapToGrid(rawY, speckSize, heightPx),
    color: SHIMMER_SPECK_SHADES[shadeIndex],
    opacity: Number(opacity.toFixed(2)),
    zone,
  };
}

/** Generates a sparse cluster of 16-22 hard-edged monochrome static specks. */
export function generateShimmerSpecks(
  widthPx: number,
  heightPx: number,
  speckSize: number = PIXEL_WIPE_CONFIG.speckSizePx,
  rng: () => number = Math.random,
): ShimmerSpeck[] {
  if (widthPx <= speckSize || heightPx <= speckSize) return [];
  const span = PIXEL_WIPE_CONFIG.maxSpecks - PIXEL_WIPE_CONFIG.minSpecks;
  const count = PIXEL_WIPE_CONFIG.minSpecks + Math.floor(rng() * (span + 1));
  const specks: ShimmerSpeck[] = [];
  for (let i = 0; i < count; i++) {
    specks.push(createSingleSpeck(widthPx, heightPx, speckSize, rng));
  }
  return specks;
}

/**
 * Advances the static TV-snow specks by one discrete 100-200ms tick:
 * some vanish & respawn, some shift by 1-2 crisp cells, keeping total count in 16-22.
 */
export function stepShimmerSpecks(
  prevSpecks: readonly ShimmerSpeck[],
  widthPx: number,
  heightPx: number,
  speckSize: number = PIXEL_WIPE_CONFIG.speckSizePx,
  rng: () => number = Math.random,
): ShimmerSpeck[] {
  if (widthPx <= speckSize || heightPx <= speckSize) return [];

  const next: ShimmerSpeck[] = [];
  for (const speck of prevSpecks) {
    const action = rng();
    if (action < 0.36) {
      // Vanish (will be replenished below to keep 16-22 range)
      continue;
    }
    if (action < 0.78) {
      // Shift position by 1-2 cells in crisp discrete steps
      const dxCells = Math.floor(rng() * 3) - 1; // -1, 0, +1
      const dyCells = Math.floor(rng() * 3) - 1;
      const nx = snapToGrid(speck.x + dxCells * speckSize, speckSize, widthPx);
      const ny = snapToGrid(speck.y + dyCells * speckSize, speckSize, heightPx);
      const opacityDelta = (rng() - 0.5) * 0.16;
      const minOp = speck.zone === 'interior' ? 0.12 : 0.18;
      const maxOp = speck.zone === 'interior' ? 0.34 : 0.68;
      const nextOp = Math.max(minOp, Math.min(maxOp, speck.opacity + opacityDelta));
      next.push({
        ...speck,
        x: nx,
        y: ny,
        opacity: Number(nextOp.toFixed(2)),
      });
    } else {
      // Hold still for one tick
      next.push(speck);
    }
  }

  const span = PIXEL_WIPE_CONFIG.maxSpecks - PIXEL_WIPE_CONFIG.minSpecks;
  const targetCount = PIXEL_WIPE_CONFIG.minSpecks + Math.floor(rng() * (span + 1));

  while (next.length < targetCount) {
    next.push(createSingleSpeck(widthPx, heightPx, speckSize, rng));
  }
  if (next.length > PIXEL_WIPE_CONFIG.maxSpecks) {
    next.length = PIXEL_WIPE_CONFIG.maxSpecks;
  }

  return next;
}
