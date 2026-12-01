/**
 * Pure deterministic math for the subtle interactive ordered-dither background pattern
 * inspired by atmospheric Bayer pixel fields with a circular cursor halo clearing.
 */

export const DITHER_BG_CONFIG = {
  stridePx: 7,
  pixelSizePx: 3,
  haloInnerRadiusPx: 36,
  haloOuterRadiusPx: 168,
  trailRadiusPx: 86,
  trailLifetimeMs: 720,
  rippleDurationMs: 920,
  rippleMaxRadiusPx: 270,
  scrollParallaxFactor: 0.16,
  /** Whisper-subtle periwinkle-slate tones echoing the reference without overpowering #FCFCFB content */
  bucketColors: [
    'rgba(134, 150, 218, 0.13)', // Bucket 1: whisper-subtle ambient field
    'rgba(122, 140, 222, 0.22)', // Bucket 2: denser ambient dither wave crest
    'rgba(108, 128, 226, 0.34)', // Bucket 3: interactive cursor halo & click ripple
  ] as readonly [string, string, string],
} as const;

export interface PointerFieldState {
  readonly x: number;
  readonly y: number;
  /** 0 = inactive / faded out, 1 = actively hovering inside viewport */
  readonly strength: number;
}

export interface TrailPoint {
  readonly x: number;
  readonly y: number;
  /** Normalized remaining life in [0, 1] */
  readonly life: number;
}

export interface RipplePulse {
  readonly x: number;
  readonly y: number;
  /** Normalized progress in [0, 1] */
  readonly progress: number;
}

/** 4x4 Bayer ordered dither matrix normalized to (0, 1). */
const BAYER_4X4: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export type DitherCellLevel = 0 | 1 | 2 | 3;

export function getBackgroundBayerThreshold(col: number, row: number): number {
  const c = ((col % 4) + 4) % 4;
  const r = ((row % 4) + 4) % 4;
  return (BAYER_4X4[r][c] + 0.5) / 16;
}

/**
 * Multi-octave organic wave field returning a density value in [0, 1].
 * Creates slow-drifting cloud-like dither waves with natural open breathing pockets.
 */
export function sampleAmbientField(
  col: number,
  row: number,
  timeSec: number,
  scrollOffsetRows: number,
): number {
  const x = col * 0.036;
  const y = (row + scrollOffsetRows) * 0.042;
  const t = timeSec * 0.24;

  const w1 = Math.sin(x * 1.15 + t * 0.85) * Math.cos(y * 0.92 - t * 0.55);
  const w2 = Math.sin((x * 0.68 - y * 0.82) + t * 0.62) * 0.62;
  const w3 = Math.cos((x * 1.65 + y * 1.35) - t * 0.42) * 0.34;
  const w4 = Math.sin(x * 0.32 + y * 0.28 + t * 0.3) * 0.44;

  // Normalize roughly from [-2.4, 2.4] to [0, 1] and shape into airy open pockets + textured bands
  const normalized = (w1 + w2 + w3 + w4 + 2.4) / 4.8;
  const clamped = normalized <= 0 ? 0 : normalized >= 1 ? 1 : normalized;
  // Bias slightly toward open breathing whitespace while preserving delicate checkered bands
  return Math.max(0, Math.min(1, clamped * 0.78 - 0.08));
}

/**
 * Evaluates a single lattice cell against the Bayer matrix, ambient wave field,
 * circular cursor halo clearing, gentle pointer trail, and click ripple pulses.
 *
 * Returns:
 * - 0: empty (#FCFCFB whitespace)
 * - 1: subtle ambient square pixel
 * - 2: medium wave-crest square pixel
 * - 3: interactive cursor halo / click ripple accent square pixel
 */
export function evaluateDitherCell(
  col: number,
  row: number,
  cellX: number,
  cellY: number,
  timeSec: number,
  scrollOffsetRows: number,
  pointer: PointerFieldState,
  trail: readonly TrailPoint[],
  ripples: readonly RipplePulse[],
): DitherCellLevel {
  const threshold = getBackgroundBayerThreshold(col, row);
  let density = sampleAmbientField(col, row, timeSec, scrollOffsetRows);
  let interactiveBoost = 0;

  // Interactive cursor field: crisp circular clearing at the center + dithered halo ring around it
  if (pointer.strength > 0.01) {
    const dx = cellX - pointer.x;
    const dy = cellY - pointer.y;
    const distSq = dx * dx + dy * dy;
    const outerR = DITHER_BG_CONFIG.haloOuterRadiusPx;

    if (distSq < outerR * outerR) {
      const dist = Math.sqrt(distSq);
      const innerR = DITHER_BG_CONFIG.haloInnerRadiusPx;

      if (dist < innerR) {
        // Circular bright clearing right under the pointer (echoing reference cutout)
        const clearFactor = (1 - dist / innerR) * pointer.strength;
        density -= clearFactor * 0.95;
      } else {
        // Smooth bell-shaped dithered halo ring wrapping the clearing
        const ringT = (dist - innerR) / (outerR - innerR); // 0 at inner edge -> 1 at outer edge
        const ringWave = Math.sin(ringT * Math.PI);
        const haloBoost = ringWave * ringWave * pointer.strength;
        density += haloBoost * 0.42;
        interactiveBoost = Math.max(interactiveBoost, haloBoost);
      }
    }
  }

  // Soft decaying wake behind pointer motion
  const trailR = DITHER_BG_CONFIG.trailRadiusPx;
  const trailRSq = trailR * trailR;
  for (let i = 0; i < trail.length; i++) {
    const pt = trail[i];
    if (pt.life <= 0.02) continue;
    const dx = cellX - pt.x;
    const dy = cellY - pt.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < trailRSq) {
      const falloff = (1 - Math.sqrt(dSq) / trailR) * pt.life;
      density += falloff * 0.24;
      interactiveBoost = Math.max(interactiveBoost, falloff * 0.72);
    }
  }

  // Expanding concentric dithered click ripple
  for (let i = 0; i < ripples.length; i++) {
    const rip = ripples[i];
    const radius = 20 + rip.progress * DITHER_BG_CONFIG.rippleMaxRadiusPx;
    const dx = cellX - rip.x;
    const dy = cellY - rip.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const bandHalfWidth = 34;
    const delta = Math.abs(dist - radius);
    if (delta < bandHalfWidth) {
      const bandStrength = (1 - delta / bandHalfWidth) * (1 - rip.progress);
      density += bandStrength * 0.46;
      interactiveBoost = Math.max(interactiveBoost, bandStrength);
    }
  }

  if (density <= threshold) {
    return 0;
  }

  if (interactiveBoost > 0.26 && density > threshold + 0.04) {
    return 3;
  }
  if (density > threshold + 0.24) {
    return 2;
  }
  return 1;
}
