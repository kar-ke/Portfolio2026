export const CMS_ROUTE_PATH = '/cms';
export const CMS_LONG_PRESS_DURATION_MS = 650;
export const CMS_LONG_PRESS_MAX_DRIFT_PX = 10;
export const CMS_LONG_PRESS_MAX_BLUR_VH = 5;

/**
 * Returns true if the pointer drifted far enough from its initial press point
 * that the gesture should no longer be treated as a stationary long-press.
 */
export function shouldCancelLongPress(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  maxDriftPx: number = CMS_LONG_PRESS_MAX_DRIFT_PX,
): boolean {
  if (
    !Number.isFinite(startX) ||
    !Number.isFinite(startY) ||
    !Number.isFinite(currentX) ||
    !Number.isFinite(currentY)
  ) {
    return true;
  }
  return Math.hypot(currentX - startX, currentY - startY) > maxDriftPx;
}

/**
 * Clamped 0..1 progress for the Karke navbar long-press gesture.
 */
export function computeLongPressProgress(
  elapsedMs: number,
  durationMs: number = CMS_LONG_PRESS_DURATION_MS,
): number {
  if (!Number.isFinite(elapsedMs) || durationMs <= 0) return 0;
  return Math.max(0, Math.min(1, elapsedMs / durationMs));
}

/**
 * Maps normalized 0..1 long-press progress to the bottom-edge linear blur band height (0 -> 5vh).
 */
export function computeLongPressBlurHeightVh(
  progress: number,
  maxVh: number = CMS_LONG_PRESS_MAX_BLUR_VH,
): number {
  if (!Number.isFinite(progress) || maxVh <= 0) return 0;
  const clamped = Math.max(0, Math.min(1, progress));
  return clamped * maxVh;
}
