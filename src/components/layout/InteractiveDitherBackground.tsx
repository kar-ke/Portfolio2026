import { memo, useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  DITHER_BG_CONFIG,
  evaluateDitherCell,
  type PointerFieldState,
  type RipplePulse,
  type TrailPoint,
} from '../../utils/ditherBackground';

interface InternalTrailPoint {
  x: number;
  y: number;
  bornAt: number;
}

interface InternalRipple {
  x: number;
  y: number;
  bornAt: number;
}

/**
 * Full-viewport fixed ambient ordered-dither pixel background.
 * Uses 3-bucket batched canvas rect drawing for low CPU usage, crisp pixel edges,
 * gentle cloud-like drifting waves, and tactile cursor halo + click ripple interactivity.
 */
export const InteractiveDitherBackground = memo(function InteractiveDitherBackground() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(1, Math.round(vw * dpr));
      const ph = Math.max(1, Math.round(vh * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    };

    resizeCanvas();

    // Pointer tracking state
    let pointerActive = false;
    let targetX = vw * 0.5;
    let targetY = vh * 0.35;
    let smoothX = targetX;
    let smoothY = targetY;
    let smoothStrength = 0;
    let lastPointerMoveAt = 0;
    let lastTrailSampleX = -9999;
    let lastTrailSampleY = -9999;

    const trailBuffer: InternalTrailPoint[] = [];
    const ripplesBuffer: InternalRipple[] = [];

    const drawField = (
      timeSec: number,
      scrollY: number,
      pointer: PointerFieldState,
      trail: readonly TrailPoint[],
      ripples: readonly RipplePulse[],
    ) => {
      const pw = canvas.width;
      const ph = canvas.height;
      ctx.clearRect(0, 0, pw, ph);
      ctx.imageSmoothingEnabled = false;

      const stride = DITHER_BG_CONFIG.stridePx;
      const pixelSize = DITHER_BG_CONFIG.pixelSizePx;
      const cols = Math.ceil(vw / stride);
      const rows = Math.ceil(vh / stride);
      const scrollOffsetRows = (scrollY * DITHER_BG_CONFIG.scrollParallaxFactor) / stride;
      const halfPixel = pixelSize * 0.5;
      const rectSize = Math.max(1, Math.round(pixelSize * dpr));

      // Bucket coordinates into 3 flat arrays so we issue at most 3 ctx.fill() calls per frame
      const b1: number[] = [];
      const b2: number[] = [];
      const b3: number[] = [];

      for (let row = 0; row < rows; row++) {
        const cssY = row * stride;
        const centerY = cssY + halfPixel;
        const py = Math.round(cssY * dpr);

        for (let col = 0; col < cols; col++) {
          const cssX = col * stride;
          const level = evaluateDitherCell(
            col,
            row,
            cssX + halfPixel,
            centerY,
            timeSec,
            scrollOffsetRows,
            pointer,
            trail,
            ripples,
          );

          if (level === 0) continue;
          const px = Math.round(cssX * dpr);
          if (level === 1) {
            b1.push(px, py);
          } else if (level === 2) {
            b2.push(px, py);
          } else {
            b3.push(px, py);
          }
        }
      }

      const buckets: readonly (readonly number[])[] = [b1, b2, b3];
      for (let b = 0; b < 3; b++) {
        const coords = buckets[b];
        if (coords.length === 0) continue;
        ctx.fillStyle = DITHER_BG_CONFIG.bucketColors[b];
        ctx.beginPath();
        for (let i = 0; i < coords.length; i += 2) {
          ctx.rect(coords[i], coords[i + 1], rectSize, rectSize);
        }
        ctx.fill();
      }
    };

    // Reduced motion: draw one calm static Bayer field on mount & resize, zero rAF loop
    if (prefersReducedMotion) {
      const drawStatic = () => {
        resizeCanvas();
        drawField(
          1.4,
          window.scrollY,
          { x: vw * 0.72, y: vh * 0.14, strength: 0.45 },
          [],
          [],
        );
      };
      drawStatic();
      window.addEventListener('resize', drawStatic, { passive: true });
      return () => {
        window.removeEventListener('resize', drawStatic);
      };
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      targetX = event.clientX;
      targetY = event.clientY;
      const now = performance.now();
      if (!pointerActive) {
        smoothX = targetX;
        smoothY = targetY;
      }
      pointerActive = true;
      lastPointerMoveAt = now;

      const dist = Math.hypot(targetX - lastTrailSampleX, targetY - lastTrailSampleY);
      if (dist >= 24) {
        lastTrailSampleX = targetX;
        lastTrailSampleY = targetY;
        trailBuffer.push({ x: targetX, y: targetY, bornAt: now });
        if (trailBuffer.length > 6) {
          trailBuffer.shift();
        }
      }
    };

    const handlePointerLeave = () => {
      pointerActive = false;
    };

    const handlePointerDown = (event: PointerEvent) => {
      const now = performance.now();
      ripplesBuffer.push({ x: event.clientX, y: event.clientY, bornAt: now });
      if (ripplesBuffer.length > 3) {
        ripplesBuffer.shift();
      }
    };

    let rafId: number | null = null;
    let lastDrawTime = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) return;

      const recentlyInteractive =
        pointerActive ||
        smoothStrength > 0.01 ||
        trailBuffer.length > 0 ||
        ripplesBuffer.length > 0;

      // Throttle to ~30fps during calm ambient drift; full 60fps during pointer/ripple interaction
      const minFrameMs = recentlyInteractive ? 15 : 33;
      if (now - lastDrawTime < minFrameMs) return;
      lastDrawTime = now;

      // Fade out pointer halo gently if mouse leaves or rests idle for > 4s
      const idleMs = now - lastPointerMoveAt;
      const desiredStrength = pointerActive && idleMs < 4200 ? 1 : 0;
      smoothStrength += (desiredStrength - smoothStrength) * 0.12;
      if (smoothStrength < 0.005 && desiredStrength === 0) {
        smoothStrength = 0;
      }

      smoothX += (targetX - smoothX) * 0.18;
      smoothY += (targetY - smoothY) * 0.18;

      // Prune & normalize trail knots
      const activeTrail: TrailPoint[] = [];
      for (let i = trailBuffer.length - 1; i >= 0; i--) {
        const age = now - trailBuffer[i].bornAt;
        if (age >= DITHER_BG_CONFIG.trailLifetimeMs) {
          trailBuffer.splice(i, 1);
        } else {
          activeTrail.push({
            x: trailBuffer[i].x,
            y: trailBuffer[i].y,
            life: 1 - age / DITHER_BG_CONFIG.trailLifetimeMs,
          });
        }
      }

      // Prune & normalize click ripples
      const activeRipples: RipplePulse[] = [];
      for (let i = ripplesBuffer.length - 1; i >= 0; i--) {
        const age = now - ripplesBuffer[i].bornAt;
        if (age >= DITHER_BG_CONFIG.rippleDurationMs) {
          ripplesBuffer.splice(i, 1);
        } else {
          activeRipples.push({
            x: ripplesBuffer[i].x,
            y: ripplesBuffer[i].y,
            progress: age / DITHER_BG_CONFIG.rippleDurationMs,
          });
        }
      }

      drawField(
        (now - startTime) * 0.001,
        window.scrollY,
        { x: smoothX, y: smoothY, strength: smoothStrength },
        activeTrail,
        activeRipples,
      );
    };

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('mouseleave', handlePointerLeave);
    };
  }, [prefersReducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="interactive-dither-bg"
      className="pixel-wipe-btn__canvas pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
});
