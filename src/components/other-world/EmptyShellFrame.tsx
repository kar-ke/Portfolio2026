import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  computeWipeCellBlack,
  easeWipeProgress,
  generateShimmerSpecks,
  PIXEL_WIPE_CONFIG,
  stepShimmerSpecks,
  type ShimmerSpeck,
} from '../../utils/pixelWipeEffect';

export interface EmptyShellFrameProps {
  tileSizePx: number;
  gapPx: number;
  interactive?: boolean;
  /** Returns true only when the user intentionally moved the cursor (prevents stationary marquee triggers) */
  canTriggerHover?: () => boolean;
}

/** Light-grey monochrome palette for empty shell pixel-wipe hover matching the CTA dither feel */
const EMPTY_SHELL_PALETTE = {
  restBg: '#ECECEF',
  hoverBg: '#C8C8D0',
  speckShades: ['#FFFFFF', '#F3F3F6', '#DEDEE4', '#A6A6B0'] as const,
} as const;

function mapSpeckToLightGrey(color: ShimmerSpeck['color']): string {
  switch (color) {
    case '#ffffff':
      return EMPTY_SHELL_PALETTE.speckShades[0];
    case '#d4d4d4':
      return EMPTY_SHELL_PALETTE.speckShades[1];
    case '#a3a3a3':
      return EMPTY_SHELL_PALETTE.speckShades[2];
    default:
      return EMPTY_SHELL_PALETTE.speckShades[3];
  }
}

/**
 * Empty iOS-squircle shell tile interspersed in the Photo Wall.
 * - Idle: pure zero-CPU light-grey tile (#ECECEF) with no canvas mounted.
 * - Hover: mounts an on-demand crisp Bayer 4x4 pixel-dither wipe & twinkling pixel static
 *   (identical interaction language to the "View case study" CTA, rendered in light grey).
 */
export const EmptyShellFrame = memo(function EmptyShellFrame({
  tileSizePx,
  gapPx,
  interactive = true,
  canTriggerHover,
}: EmptyShellFrameProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [canvasActive, setCanvasActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoveredRef = useRef(false);
  const progressRef = useRef(0);
  const specksRef = useRef<ShimmerSpeck[]>([]);
  const nextShimmerTimeRef = useRef(0);
  const lastFrameTimeRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastFrameTimeRef.current = null;
  }, []);

  const scheduleNextShimmer = useCallback((now: number) => {
    const minMs = PIXEL_WIPE_CONFIG.shimmerMinIntervalMs;
    const maxMs = PIXEL_WIPE_CONFIG.shimmerMaxIntervalMs;
    nextShimmerTimeRef.current = now + minMs + Math.random() * (maxMs - minMs);
  }, []);

  const drawFrame = useCallback(
    (progress: number, specks: readonly ShimmerSpeck[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = tileSizePx;
      const height = tileSizePx;
      const pixelW = Math.max(1, Math.round(width * dpr));
      const pixelH = Math.max(1, Math.round(height * dpr));

      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;

      if (progress <= 0) {
        ctx.fillStyle = EMPTY_SHELL_PALETTE.restBg;
        ctx.fillRect(0, 0, pixelW, pixelH);
        return;
      }

      const cellCss = PIXEL_WIPE_CONFIG.cellSizePx;
      const totalCols = Math.ceil(width / cellCss);
      const totalRows = Math.ceil(height / cellCss);
      const bandCols = Math.min(PIXEL_WIPE_CONFIG.bandCols, 14);

      if (progress >= 1) {
        ctx.fillStyle = EMPTY_SHELL_PALETTE.hoverBg;
        ctx.fillRect(0, 0, pixelW, pixelH);
      } else {
        ctx.fillStyle = EMPTY_SHELL_PALETTE.restBg;
        ctx.fillRect(0, 0, pixelW, pixelH);

        ctx.fillStyle = EMPTY_SHELL_PALETTE.hoverBg;
        for (let row = 0; row < totalRows; row++) {
          const y0 = Math.round(row * cellCss * dpr);
          const y1 = Math.round((row + 1) * cellCss * dpr);
          const cellH = Math.max(1, y1 - y0);

          for (let col = 0; col < totalCols; col++) {
            if (computeWipeCellBlack(col, row, progress, totalCols, bandCols)) {
              const x0 = Math.round(col * cellCss * dpr);
              const x1 = Math.round((col + 1) * cellCss * dpr);
              ctx.fillRect(x0, y0, Math.max(1, x1 - x0), cellH);
            }
          }
        }
      }

      if (specks.length > 0 && progress > 0) {
        const speckCss = PIXEL_WIPE_CONFIG.speckSizePx;
        for (const speck of specks) {
          if (progress < 1) {
            const col = Math.floor((speck.x + speckCss * 0.5) / cellCss);
            const row = Math.floor((speck.y + speckCss * 0.5) / cellCss);
            if (!computeWipeCellBlack(col, row, progress, totalCols, bandCols)) {
              continue;
            }
          }
          const sx0 = Math.round(speck.x * dpr);
          const sy0 = Math.round(speck.y * dpr);
          const sx1 = Math.round((speck.x + speckCss) * dpr);
          const sy1 = Math.round((speck.y + speckCss) * dpr);
          ctx.globalAlpha = Math.min(1, speck.opacity + 0.12);
          ctx.fillStyle = mapSpeckToLightGrey(speck.color);
          ctx.fillRect(sx0, sy0, Math.max(1, sx1 - sx0), Math.max(1, sy1 - sy0));
        }
        ctx.globalAlpha = 1;
      }
    },
    [tileSizePx],
  );

  const startLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;

    const tick = (now: number) => {
      const dt =
        lastFrameTimeRef.current === null
          ? 16.667
          : Math.min(64, now - lastFrameTimeRef.current);
      lastFrameTimeRef.current = now;

      const target = hoveredRef.current ? 1 : 0;
      let progress = progressRef.current;
      let needsRedraw = false;

      if (progress !== target) {
        const delta = dt / PIXEL_WIPE_CONFIG.wipeDurationMs;
        progress =
          target > progress
            ? Math.min(1, progress + delta)
            : Math.max(0, progress - delta);
        progressRef.current = progress;
        needsRedraw = true;

        if (progress >= 1 && hoveredRef.current && specksRef.current.length === 0) {
          specksRef.current = generateShimmerSpecks(tileSizePx, tileSizePx);
          scheduleNextShimmer(now);
        }
      }

      if (hoveredRef.current && progress >= 1) {
        if (specksRef.current.length === 0) {
          specksRef.current = generateShimmerSpecks(tileSizePx, tileSizePx);
          scheduleNextShimmer(now);
          needsRedraw = true;
        } else if (now >= nextShimmerTimeRef.current) {
          specksRef.current = stepShimmerSpecks(
            specksRef.current,
            tileSizePx,
            tileSizePx,
          );
          scheduleNextShimmer(now);
          needsRedraw = true;
        }
      }

      if (!hoveredRef.current && progress <= 0 && specksRef.current.length > 0) {
        specksRef.current = [];
        needsRedraw = true;
      }

      if (needsRedraw) {
        drawFrame(easeWipeProgress(progress), specksRef.current);
      }

      if (!hoveredRef.current && progress <= 0) {
        stopLoop();
        setCanvasActive(false);
        return;
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [drawFrame, scheduleNextShimmer, stopLoop, tileSizePx]);

  useEffect(() => {
    if (!canvasActive) return;

    if (prefersReducedMotion) {
      progressRef.current = hoveredRef.current ? 1 : 0;
      specksRef.current = hoveredRef.current
        ? generateShimmerSpecks(tileSizePx, tileSizePx)
        : [];
      drawFrame(progressRef.current, specksRef.current);
      if (!hoveredRef.current) {
        setCanvasActive(false);
      }
      return;
    }

    drawFrame(easeWipeProgress(progressRef.current), specksRef.current);
    startLoop();

    return () => {
      stopLoop();
    };
  }, [canvasActive, drawFrame, prefersReducedMotion, startLoop, stopLoop, tileSizePx]);

  useEffect(() => {
    if (!interactive) {
      hoveredRef.current = false;
      stopLoop();
      progressRef.current = 0;
      specksRef.current = [];
      setCanvasActive(false);
    }
  }, [interactive, stopLoop]);

  const handlePointerInteract = useCallback(() => {
    if (!interactive || hoveredRef.current) return;
    if (canTriggerHover && !canTriggerHover()) return;
    hoveredRef.current = true;
    if (progressRef.current < 1) {
      specksRef.current = [];
    }
    if (!canvasActive) {
      setCanvasActive(true);
    } else if (prefersReducedMotion) {
      progressRef.current = 1;
      specksRef.current = generateShimmerSpecks(tileSizePx, tileSizePx);
      drawFrame(1, specksRef.current);
    } else {
      startLoop();
    }
  }, [
    canTriggerHover,
    canvasActive,
    drawFrame,
    interactive,
    prefersReducedMotion,
    startLoop,
    tileSizePx,
  ]);

  const handlePointerLeave = useCallback(() => {
    hoveredRef.current = false;
    if (prefersReducedMotion) {
      stopLoop();
      progressRef.current = 0;
      specksRef.current = [];
      setCanvasActive(false);
      return;
    }
    if (canvasActive) {
      startLoop();
    }
  }, [canvasActive, prefersReducedMotion, startLoop, stopLoop]);

  return (
    <div
      aria-hidden="true"
      data-testid="photo-wall-empty-shell"
      onPointerEnter={handlePointerInteract}
      onPointerMove={handlePointerInteract}
      onPointerLeave={handlePointerLeave}
      className="photo-wall-tile photo-wall-empty-shell"
      style={{
        marginRight: `${gapPx}px`,
        backgroundColor: EMPTY_SHELL_PALETTE.restBg,
      }}
    >
      {canvasActive && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pixel-wipe-btn__canvas pointer-events-none absolute inset-0 h-full w-full"
        />
      )}
    </div>
  );
});
