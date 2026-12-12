import { memo, useCallback, useEffect, useRef } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  computeLabelSplitX,
  computeWipeCellBlack,
  easeWipeProgress,
  generateShimmerSpecks,
  PIXEL_WIPE_CONFIG,
  stepShimmerSpecks,
  type ShimmerSpeck,
} from '../../utils/pixelWipeEffect';

interface PixelWipeButtonProps {
  label?: string;
  onClick?: () => void;
  href?: string;
  target?: string;
  rel?: string;
  className?: string;
  showArrow?: boolean;
  arrowDirection?: 'up-right' | 'left';
  dataTestId?: string;
  'aria-label'?: string;
}

/**
 * Retro 8-bit tactile pill button:
 * - Rest: solid #f1f1f1 pill, #000000 text, zero idle motion.
 * - Hover-in: pixel-art pointing hand cursor + 360ms left-to-right hard-edged 5px Bayer dither black wipe
 *   with razor-sharp zero-flicker label inversion (#000000 -> #ffffff).
 * - Hover hold: sparse 16-22 white/mid-grey pixel static specks twinkling every 110-180ms mostly near
 *   the top and right edges.
 * - Hover-out: 360ms right-to-left reverse dither wipe back to #f1f1f1; specks vanish cell-by-cell as
 *   grey sweeps over them and label flips cleanly back to #000000.
 */
export const PixelWipeButton = memo(function PixelWipeButton({
  label = 'View case study',
  onClick,
  href,
  target,
  rel,
  className = '',
  showArrow = true,
  arrowDirection = 'up-right',
  dataTestId,
  'aria-label': ariaLabel,
}: PixelWipeButtonProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const buttonRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const blackLabelRef = useRef<HTMLSpanElement>(null);
  const whiteLabelRef = useRef<HTMLSpanElement>(null);

  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const hoveredRef = useRef(false);
  const progressRef = useRef(0); // 0 = solid #f1f1f1, 1 = solid #000000
  const specksRef = useRef<ShimmerSpeck[]>([]);
  const nextShimmerTimeRef = useRef(0);
  const lastFrameTimeRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const applyLabelClip = useCallback((progress: number, width: number) => {
    const blackEl = blackLabelRef.current;
    const whiteEl = whiteLabelRef.current;
    if (!blackEl || !whiteEl) return;

    if (progress <= 0 || width <= 0) {
      blackEl.style.clipPath = 'inset(0px 0px 0px 0px)';
      whiteEl.style.clipPath = 'inset(0px 100% 0px 0px)';
      return;
    }
    if (progress >= 1) {
      blackEl.style.clipPath = 'inset(0px 0px 0px 100%)';
      whiteEl.style.clipPath = 'inset(0px 0px 0px 0px)';
      return;
    }

    const splitX = computeLabelSplitX(
      progress,
      width,
      PIXEL_WIPE_CONFIG.cellSizePx,
      PIXEL_WIPE_CONFIG.bandCols,
    );
    const rightClip = Math.max(0, width - splitX);
    blackEl.style.clipPath = `inset(0px 0px 0px ${splitX}px)`;
    whiteEl.style.clipPath = `inset(0px ${rightClip}px 0px 0px)`;
  }, []);

  const drawFrame = useCallback(
    (progress: number, specks: readonly ShimmerSpeck[]) => {
      const canvas = canvasRef.current;
      const { width, height, dpr } = sizeRef.current;
      if (!canvas || width <= 0 || height <= 0) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const pixelW = Math.max(1, Math.round(width * dpr));
      const pixelH = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;

      // Base fill: solid #f1f1f1 at rest, or solid #000000 when fully wiped
      if (progress <= 0) {
        ctx.fillStyle = PIXEL_WIPE_CONFIG.restBg;
        ctx.fillRect(0, 0, pixelW, pixelH);
        applyLabelClip(0, width);
        return;
      }

      const cellCss = PIXEL_WIPE_CONFIG.cellSizePx;
      const totalCols = Math.ceil(width / cellCss);
      const totalRows = Math.ceil(height / cellCss);

      if (progress >= 1) {
        ctx.fillStyle = PIXEL_WIPE_CONFIG.hoverBg;
        ctx.fillRect(0, 0, pixelW, pixelH);
      } else {
        // Fill full light grey first, then stamp crisp hard-edged black square cells
        ctx.fillStyle = PIXEL_WIPE_CONFIG.restBg;
        ctx.fillRect(0, 0, pixelW, pixelH);

        ctx.fillStyle = PIXEL_WIPE_CONFIG.hoverBg;
        for (let row = 0; row < totalRows; row++) {
          const y0 = Math.round(row * cellCss * dpr);
          const y1 = Math.round((row + 1) * cellCss * dpr);
          const cellH = Math.max(1, y1 - y0);

          for (let col = 0; col < totalCols; col++) {
            if (
              computeWipeCellBlack(
                col,
                row,
                progress,
                totalCols,
                PIXEL_WIPE_CONFIG.bandCols,
              )
            ) {
              const x0 = Math.round(col * cellCss * dpr);
              const x1 = Math.round((col + 1) * cellCss * dpr);
              ctx.fillRect(x0, y0, Math.max(1, x1 - x0), cellH);
            }
          }
        }
      }

      // Draw sparse monochrome static specks strictly on cells that are currently black.
      // On hover-out, specks vanish cell-by-cell the instant light grey passes over them.
      if (specks.length > 0 && progress > 0) {
        const speckCss = PIXEL_WIPE_CONFIG.speckSizePx;
        for (const speck of specks) {
          if (progress < 1) {
            const col = Math.floor((speck.x + speckCss * 0.5) / cellCss);
            const row = Math.floor((speck.y + speckCss * 0.5) / cellCss);
            if (
              !computeWipeCellBlack(
                col,
                row,
                progress,
                totalCols,
                PIXEL_WIPE_CONFIG.bandCols,
              )
            ) {
              continue;
            }
          }

          const sx0 = Math.round(speck.x * dpr);
          const sy0 = Math.round(speck.y * dpr);
          const sx1 = Math.round((speck.x + speckCss) * dpr);
          const sy1 = Math.round((speck.y + speckCss) * dpr);
          ctx.globalAlpha = speck.opacity;
          ctx.fillStyle = speck.color;
          ctx.fillRect(sx0, sy0, Math.max(1, sx1 - sx0), Math.max(1, sy1 - sy0));
        }
        ctx.globalAlpha = 1;
      }

      applyLabelClip(progress, width);
    },
    [applyLabelClip],
  );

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

  const startLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;

    const tick = (now: number) => {
      const dt = lastFrameTimeRef.current === null ? 16.667 : Math.min(64, now - lastFrameTimeRef.current);
      lastFrameTimeRef.current = now;

      const target = hoveredRef.current ? 1 : 0;
      let progress = progressRef.current;
      let needsRedraw = false;

      if (progress !== target) {
        const delta = dt / PIXEL_WIPE_CONFIG.wipeDurationMs;
        if (target > progress) {
          progress = Math.min(1, progress + delta);
        } else {
          progress = Math.max(0, progress - delta);
        }
        progressRef.current = progress;
        needsRedraw = true;

        // Spawn static specks right as the hover-in wipe completes
        if (progress >= 1 && hoveredRef.current && specksRef.current.length === 0) {
          specksRef.current = generateShimmerSpecks(
            sizeRef.current.width,
            sizeRef.current.height,
          );
          scheduleNextShimmer(now);
        }
      }

      // While held fully black on hover, twinkle static specks every 110-180ms
      if (hoveredRef.current && progress >= 1) {
        if (specksRef.current.length === 0) {
          specksRef.current = generateShimmerSpecks(
            sizeRef.current.width,
            sizeRef.current.height,
          );
          scheduleNextShimmer(now);
          needsRedraw = true;
        } else if (now >= nextShimmerTimeRef.current) {
          specksRef.current = stepShimmerSpecks(
            specksRef.current,
            sizeRef.current.width,
            sizeRef.current.height,
          );
          scheduleNextShimmer(now);
          needsRedraw = true;
        }
      }

      // Clear speck buffer once fully returned to resting light grey
      if (!hoveredRef.current && progress <= 0 && specksRef.current.length > 0) {
        specksRef.current = [];
        needsRedraw = true;
      }

      if (needsRedraw) {
        drawFrame(easeWipeProgress(progress), specksRef.current);
      }

      // Update dataset state for testability
      const btn = buttonRef.current;
      if (btn) {
        btn.dataset.wipeProgress = progress.toFixed(3);
        btn.dataset.state = hoveredRef.current
          ? progress >= 1
            ? 'hovered'
            : 'wiping-in'
          : progress <= 0
            ? 'rest'
            : 'wiping-out';
        btn.dataset.speckCount = String(specksRef.current.length);
      }

      // Stop loop completely at rest so zero work runs while cursor is away
      if (!hoveredRef.current && progress <= 0) {
        stopLoop();
        return;
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [drawFrame, scheduleNextShimmer, stopLoop]);

  const measureAndSync = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    sizeRef.current = {
      width: Math.ceil(rect.width),
      height: Math.ceil(rect.height),
      dpr,
    };
    drawFrame(easeWipeProgress(progressRef.current), specksRef.current);
  }, [drawFrame]);

  useEffect(() => {
    measureAndSync();
    const btn = buttonRef.current;
    if (!btn) return;

    const ro = new ResizeObserver(() => measureAndSync());
    ro.observe(btn);

    return () => {
      ro.disconnect();
      stopLoop();
    };
  }, [measureAndSync, stopLoop]);

  const setActiveState = useCallback(
    (active: boolean) => {
      hoveredRef.current = active;

      if (prefersReducedMotion) {
        stopLoop();
        progressRef.current = active ? 1 : 0;
        specksRef.current = active
          ? generateShimmerSpecks(sizeRef.current.width, sizeRef.current.height)
          : [];
        drawFrame(progressRef.current, specksRef.current);
        const btn = buttonRef.current;
        if (btn) {
          btn.dataset.wipeProgress = active ? '1.000' : '0.000';
          btn.dataset.state = active ? 'hovered' : 'rest';
          btn.dataset.speckCount = String(specksRef.current.length);
        }
        return;
      }

      // Keep existing specks alive on hover-out so the returning grey wipe clears them cell-by-cell
      if (active && progressRef.current < 1) {
        specksRef.current = [];
      }
      startLoop();
    },
    [drawFrame, prefersReducedMotion, startLoop, stopLoop],
  );

  const labelContent = (
    <>
      {showArrow && arrowDirection === 'left' && (
        <ArrowLeft
          aria-hidden="true"
          className="w-3.5 h-3.5 shrink-0"
          strokeWidth={2}
        />
      )}
      <span>{label}</span>
      {showArrow && arrowDirection === 'up-right' && (
        <ArrowUpRight
          aria-hidden="true"
          className="w-3.5 h-3.5 shrink-0"
          strokeWidth={2}
        />
      )}
    </>
  );

  const sharedClassName = [
    'pixel-wipe-btn relative inline-flex items-center justify-center rounded-full overflow-hidden isolate select-none',
    'bg-[#f1f1f1] text-[#000000]',
    'px-[22px] py-[11px] sm:px-[24px] sm:py-[12px]',
    'text-s font-semibold whitespace-nowrap shrink-0',
    'active:scale-[0.985] transition-transform duration-150',
    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC]',
    className,
  ].join(' ');

  const innerContent = (
    <>
      {/* Crisp hard-edged 8-bit pixel dither & shimmer canvas clipped strictly inside the rounded pill */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pixel-wipe-btn__canvas pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Invisible flow spacer sets natural pill dimensions & provides single accessible label */}
      <span className="inline-flex items-center justify-center gap-1.5 opacity-0 pointer-events-none">
        {labelContent}
      </span>

      {/* Crisp black label visible on the #f1f1f1 light-grey side of the wipe */}
      <span
        ref={blackLabelRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 inline-flex items-center justify-center gap-1.5 text-[#000000]"
        style={{ clipPath: 'inset(0px 0px 0px 0px)' }}
      >
        {labelContent}
      </span>

      {/* Crisp white label visible on the #000000 black side of the wipe */}
      <span
        ref={whiteLabelRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 inline-flex items-center justify-center gap-1.5 text-[#ffffff]"
        style={{ clipPath: 'inset(0px 100% 0px 0px)' }}
      >
        {labelContent}
      </span>
    </>
  );

  if (href) {
    return (
      <a
        ref={(el) => {
          buttonRef.current = el;
        }}
        href={href}
        target={target}
        rel={rel}
        onClick={onClick}
        aria-label={ariaLabel}
        data-testid={dataTestId}
        data-state="rest"
        data-wipe-progress="0.000"
        data-speck-count="0"
        onMouseEnter={() => setActiveState(true)}
        onMouseLeave={() => setActiveState(false)}
        onFocus={(event) => {
          if (event.target.matches(':focus-visible')) {
            setActiveState(true);
          }
        }}
        onBlur={() => setActiveState(false)}
        className={sharedClassName}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <button
      ref={(el) => {
        buttonRef.current = el;
      }}
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      data-testid={dataTestId}
      data-state="rest"
      data-wipe-progress="0.000"
      data-speck-count="0"
      onMouseEnter={() => setActiveState(true)}
      onMouseLeave={() => setActiveState(false)}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) {
          setActiveState(true);
        }
      }}
      onBlur={() => setActiveState(false)}
      className={sharedClassName}
    >
      {innerContent}
    </button>
  );
});
