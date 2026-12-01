export interface PhotoZoomCursorState {
  readonly frameX: number;
  readonly frameY: number;
  readonly rotateZ: number;
  readonly rotateX: number;
  readonly rotateY: number;
  readonly imageX: number;
  readonly imageY: number;
  readonly pillX: number;
  readonly pillY: number;
  readonly sheenX: number;
  readonly sheenY: number;
}

export const PHOTO_WALL_ZOOM_MOTION = {
  /** Subtle organic resting tilt of the hovered 3x Liquid Glass frame */
  restingTiltDeg: -2.2,
  /** Subtle frame translation following the cursor (px) */
  maxCursorTranslatePx: 11,
  /** Additional micro-roll around Z as cursor moves horizontally (deg) */
  maxCursorTiltZDeg: 1.0,
  /** Subtle 3D liquid tilt (deg) */
  maxCursorTilt3DDeg: 3.6,
  /** Counter-parallax on the inner photo for optical glass depth (px) */
  maxImageParallaxPx: 4.2,
  /** Note pill follows with slightly softer buoyant inertia */
  pillFollowFactor: 0.65,
  /** Specular liquid sheen travel across the bezel (%) */
  maxSheenShiftPct: 14,
  /** Exponential frame-rate-independent damping factor (liquid glide) */
  lerpRate: 0.0105,
  /** Silky liquid zoom-in duration (ms) */
  openDurationMs: 520,
  /** Full unclipped liquid zoom-out duration (ms) */
  closeDurationMs: 440,
  /** Exact 400ms pure B/W -> color reveal duration (ms) */
  colorRevealDurationMs: 400,
} as const;

export function createRestingPhotoZoomCursorState(): PhotoZoomCursorState {
  return {
    frameX: 0,
    frameY: 0,
    rotateZ: PHOTO_WALL_ZOOM_MOTION.restingTiltDeg,
    rotateX: 0,
    rotateY: 0,
    imageX: 0,
    imageY: 0,
    pillX: 0,
    pillY: 0,
    sheenX: 0,
    sheenY: 0,
  };
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

/**
 * Computes the subtle cursor-driven liquid motion target for an expanded Photo Wall zoom frame.
 */
export function computePhotoZoomCursorTarget(
  pointerX: number,
  pointerY: number,
  frameCenterX: number,
  frameCenterY: number,
  frameHalfSize: number,
  reducedMotion: boolean,
): PhotoZoomCursorState {
  const rest = createRestingPhotoZoomCursorState();
  if (reducedMotion || frameHalfSize <= 0) {
    return rest;
  }

  const nx = clampUnit((pointerX - frameCenterX) / frameHalfSize);
  const ny = clampUnit((pointerY - frameCenterY) / frameHalfSize);

  const frameX = nx * PHOTO_WALL_ZOOM_MOTION.maxCursorTranslatePx;
  const frameY = ny * PHOTO_WALL_ZOOM_MOTION.maxCursorTranslatePx;

  return {
    frameX,
    frameY,
    rotateZ:
      PHOTO_WALL_ZOOM_MOTION.restingTiltDeg +
      nx * PHOTO_WALL_ZOOM_MOTION.maxCursorTiltZDeg,
    rotateX: -ny * PHOTO_WALL_ZOOM_MOTION.maxCursorTilt3DDeg,
    rotateY: nx * PHOTO_WALL_ZOOM_MOTION.maxCursorTilt3DDeg,
    imageX: -nx * PHOTO_WALL_ZOOM_MOTION.maxImageParallaxPx,
    imageY: -ny * PHOTO_WALL_ZOOM_MOTION.maxImageParallaxPx,
    pillX: frameX * PHOTO_WALL_ZOOM_MOTION.pillFollowFactor,
    pillY: frameY * PHOTO_WALL_ZOOM_MOTION.pillFollowFactor,
    sheenX: nx * PHOTO_WALL_ZOOM_MOTION.maxSheenShiftPct,
    sheenY: ny * PHOTO_WALL_ZOOM_MOTION.maxSheenShiftPct,
  };
}

/**
 * Smooth, frame-rate-independent exponential interpolation for liquid cursor following.
 */
export function lerpPhotoZoomCursorState(
  current: PhotoZoomCursorState,
  target: PhotoZoomCursorState,
  dtMs: number,
): PhotoZoomCursorState {
  const safeDt = Math.max(0, Math.min(64, dtMs));
  const alpha = 1 - Math.exp(-PHOTO_WALL_ZOOM_MOTION.lerpRate * safeDt);
  const mix = (a: number, b: number) => a + (b - a) * alpha;

  return {
    frameX: mix(current.frameX, target.frameX),
    frameY: mix(current.frameY, target.frameY),
    rotateZ: mix(current.rotateZ, target.rotateZ),
    rotateX: mix(current.rotateX, target.rotateX),
    rotateY: mix(current.rotateY, target.rotateY),
    imageX: mix(current.imageX, target.imageX),
    imageY: mix(current.imageY, target.imageY),
    pillX: mix(current.pillX, target.pillX),
    pillY: mix(current.pillY, target.pillY),
    sheenX: mix(current.sheenX, target.sheenX),
    sheenY: mix(current.sheenY, target.sheenY),
  };
}

export function isPhotoZoomCursorSettled(
  current: PhotoZoomCursorState,
  target: PhotoZoomCursorState,
): boolean {
  return (
    Math.abs(current.frameX - target.frameX) < 0.04 &&
    Math.abs(current.frameY - target.frameY) < 0.04 &&
    Math.abs(current.rotateZ - target.rotateZ) < 0.02 &&
    Math.abs(current.rotateX - target.rotateX) < 0.02 &&
    Math.abs(current.rotateY - target.rotateY) < 0.02
  );
}

/**
 * Pure helper: returns true only when the user physically moved the cursor beyond
 * a micro-jitter threshold (filtering out synthetic 0px hit-tests caused by a moving background wall).
 */
export function isIntentionalPointerMove(
  prevX: number | null,
  prevY: number | null,
  nextX: number,
  nextY: number,
  minDeltaPx = 1.5,
): boolean {
  if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) return false;
  if (prevX === null || prevY === null) return true;
  return Math.hypot(nextX - prevX, nextY - prevY) >= minDeltaPx;
}

/**
 * Pure helper: returns true only if an intentional cursor movement occurred recently
 * enough to justify opening or switching a photo frame hover.
 */
export function shouldAcceptIntentionalHover(
  lastIntentionalMoveAtMs: number,
  nowMs: number,
  maxWindowMs = 120,
): boolean {
  if (!Number.isFinite(lastIntentionalMoveAtMs) || lastIntentionalMoveAtMs <= 0) {
    return false;
  }
  const elapsed = nowMs - lastIntentionalMoveAtMs;
  return elapsed >= 0 && elapsed <= maxWindowMs;
}
