/**
 * Pure sizing math for the floating CV side drawer:
 * - Reference viewport ("this screen"): 1440px -> 50% = 720px default pixel width.
 * - Uses 720px as the default pixel width (clamped gracefully on smaller viewports)
 *   rather than a fixed 50% on every screen.
 * - Scales smoothly and relatively on screens wider than 1440px up to a balanced cap.
 */

export const CV_DRAWER_SIZING = {
  baseViewportPx: 1440,
  defaultWidthPx: 720,
  mobileFullBreakpointPx: 640,
  tabletMaxViewportRatio: 0.92,
  largeScreenGrowthRate: 0.25,
  maxWidthPx: 960,
} as const;

export function computeCvDrawerWidthPx(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    return CV_DRAWER_SIZING.defaultWidthPx;
  }

  const vw = Math.round(viewportWidth);

  if (vw <= CV_DRAWER_SIZING.mobileFullBreakpointPx) {
    return vw;
  }

  if (vw <= CV_DRAWER_SIZING.baseViewportPx) {
    return Math.min(
      CV_DRAWER_SIZING.defaultWidthPx,
      Math.round(vw * CV_DRAWER_SIZING.tabletMaxViewportRatio),
    );
  }

  const extraPx = Math.round(
    (vw - CV_DRAWER_SIZING.baseViewportPx) * CV_DRAWER_SIZING.largeScreenGrowthRate,
  );
  return Math.min(
    CV_DRAWER_SIZING.maxWidthPx,
    CV_DRAWER_SIZING.defaultWidthPx + extraPx,
  );
}
