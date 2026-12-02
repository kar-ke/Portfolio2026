import { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PHOTO_WALL_CONFIG } from '../../config/hobbies';
import type { OptimizedImageEntry } from '../../generated/imageManifest';
import {
  computePhotoZoomCursorTarget,
  createRestingPhotoZoomCursorState,
  isPhotoZoomCursorSettled,
  lerpPhotoZoomCursorState,
  PHOTO_WALL_ZOOM_MOTION,
  type PhotoZoomCursorState,
} from '../../utils/photoWallZoomPhysics';

export interface ActivePhotoZoom {
  readonly tileId: string;
  readonly entry: OptimizedImageEntry;
  /** Short personal note shown inside the left-aligned frosted white pill on hover */
  readonly note: string;
  /** Center X of the hovered 100x100 tile in viewport coordinates */
  readonly originCenterX: number;
  /** Center Y of the hovered 100x100 tile in viewport coordinates */
  readonly originCenterY: number;
  /** Original tile width in viewport px */
  readonly originSizePx: number;
}

interface PhotoWallZoomOverlayProps {
  activeZoom: ActivePhotoZoom | null;
  reducedMotion: boolean;
  onRequestClose: (
    tileId: string,
    exitClientX?: number,
    exitClientY?: number,
  ) => void;
}

interface ZoomInstance {
  readonly instanceId: number;
  readonly zoom: ActivePhotoZoom;
  readonly closing: boolean;
}

const GLASS_BEZEL_PX = 11;
const GLASS_BORDER_PX = 1;
const VIEWPORT_MARGIN_PX = 20;
const PILL_GAP_PX = 14;
const PILL_HEIGHT_ESTIMATE_PX = 38;
const BOTTOM_PILL_CLEARANCE_PX = PILL_GAP_PX + PILL_HEIGHT_ESTIMATE_PX;

function computeOverlayGeometry(
  originCenterX: number,
  originCenterY: number,
  vw: number,
  vh: number,
) {
  const bezelTotal = (GLASS_BEZEL_PX + GLASS_BORDER_PX) * 2;
  const targetPhotoSize = Math.min(
    PHOTO_WALL_CONFIG.tileSizePx * PHOTO_WALL_CONFIG.hoverZoomScale,
    vw - VIEWPORT_MARGIN_PX * 2 - bezelTotal,
    vh - VIEWPORT_MARGIN_PX * 2 - bezelTotal - BOTTOM_PILL_CLEARANCE_PX,
  );
  const frameOuterSize = targetPhotoSize + bezelTotal;
  const halfOuter = frameOuterSize / 2;

  const clampedCenterX = Math.max(
    VIEWPORT_MARGIN_PX + halfOuter,
    Math.min(vw - VIEWPORT_MARGIN_PX - halfOuter, originCenterX),
  );
  const clampedCenterY = Math.max(
    VIEWPORT_MARGIN_PX + halfOuter,
    Math.min(
      vh - VIEWPORT_MARGIN_PX - BOTTOM_PILL_CLEARANCE_PX - halfOuter,
      originCenterY,
    ),
  );

  return {
    targetPhotoSize,
    frameOuterSize,
    halfOuter,
    clampedCenterX,
    clampedCenterY,
  };
}

interface ZoomOverlayItemProps {
  instance: ZoomInstance;
  reducedMotion: boolean;
  onRequestClose: (
    tileId: string,
    exitClientX?: number,
    exitClientY?: number,
  ) => void;
}

const ZoomOverlayItem = memo(function ZoomOverlayItem({
  instance,
  reducedMotion,
  onRequestClose,
}: ZoomOverlayItemProps) {
  const { zoom, closing } = instance;
  const [expanded, setExpanded] = useState(reducedMotion);
  const thumbSrc = zoom.entry.thumbSrc || zoom.entry.defaultSrc || zoom.entry.fallbackSrc;
  const hoverSrc = zoom.entry.hoverSrc || zoom.entry.defaultAvifSrc || '';
  const shouldLoadHd = Boolean(hoverSrc && hoverSrc !== thumbSrc);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [hdFailed, setHdFailed] = useState(false);
  const [hdLoaded, setHdLoaded] = useState(false);
  const hdImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setThumbFailed(false);
  }, [thumbSrc]);

  useEffect(() => {
    setHdFailed(false);
    const img = hdImgRef.current;
    if (shouldLoadHd && img && img.complete && img.naturalWidth > 0) {
      setHdLoaded(true);
    } else {
      setHdLoaded(false);
    }
  }, [hoverSrc, shouldLoadHd]);

  const tiltLayerRef = useRef<HTMLDivElement>(null);
  const imageParallaxRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const pillParallaxRef = useRef<HTMLDivElement>(null);

  const currentMotionRef = useRef<PhotoZoomCursorState>(
    createRestingPhotoZoomCursorState(),
  );
  const targetMotionRef = useRef<PhotoZoomCursorState>(
    createRestingPhotoZoomCursorState(),
  );
  const rafIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Trigger silky liquid open on next paint frame, and fold back smoothly when closing
  useEffect(() => {
    if (closing) {
      setExpanded(false);
      targetMotionRef.current = createRestingPhotoZoomCursorState();
      return;
    }

    if (reducedMotion) {
      setExpanded(true);
      return;
    }

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setExpanded(true);
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [closing, reducedMotion]);

  // Apply cursor-driven liquid parallax & tilt at 60fps directly to GPU transform refs
  useEffect(() => {
    if (closing) return;

    const applyMotionToDom = (state: PhotoZoomCursorState) => {
      if (tiltLayerRef.current) {
        tiltLayerRef.current.style.transform = `perspective(920px) translate3d(${state.frameX.toFixed(2)}px, ${state.frameY.toFixed(2)}px, 0) rotateX(${state.rotateX.toFixed(2)}deg) rotateY(${state.rotateY.toFixed(2)}deg) rotateZ(${state.rotateZ.toFixed(2)}deg)`;
      }
      if (imageParallaxRef.current) {
        imageParallaxRef.current.style.transform = `translate3d(${state.imageX.toFixed(2)}px, ${state.imageY.toFixed(2)}px, 0) scale(1.045)`;
      }
      if (sheenRef.current) {
        sheenRef.current.style.transform = `translate3d(${state.sheenX.toFixed(2)}%, ${state.sheenY.toFixed(2)}%, 0)`;
      }
      if (pillParallaxRef.current) {
        pillParallaxRef.current.style.transform = `translate3d(${state.pillX.toFixed(2)}px, ${state.pillY.toFixed(2)}px, 0)`;
      }
    };

    const startPhysicsLoop = () => {
      if (rafIdRef.current !== null) return;

      const tick = (now: number) => {
        const dt =
          lastTimeRef.current === null
            ? 16.667
            : Math.min(64, now - lastTimeRef.current);
        lastTimeRef.current = now;

        const next = lerpPhotoZoomCursorState(
          currentMotionRef.current,
          targetMotionRef.current,
          dt,
        );
        currentMotionRef.current = next;
        applyMotionToDom(next);

        if (isPhotoZoomCursorSettled(next, targetMotionRef.current)) {
          currentMotionRef.current = targetMotionRef.current;
          applyMotionToDom(targetMotionRef.current);
          rafIdRef.current = null;
          lastTimeRef.current = null;
          return;
        }

        rafIdRef.current = window.requestAnimationFrame(tick);
      };

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    applyMotionToDom(currentMotionRef.current);

    const handlePointerMove = (event: PointerEvent) => {
      const { clampedCenterX, clampedCenterY, halfOuter } =
        computeOverlayGeometry(
          zoom.originCenterX,
          zoom.originCenterY,
          window.innerWidth,
          window.innerHeight,
        );

      const pad = 12;
      const inOverlay =
        event.clientX >= clampedCenterX - halfOuter - pad &&
        event.clientX <= clampedCenterX + halfOuter + pad &&
        event.clientY >= clampedCenterY - halfOuter - pad &&
        event.clientY <=
          clampedCenterY + halfOuter + BOTTOM_PILL_CLEARANCE_PX + pad;

      const halfOrig = zoom.originSizePx / 2 + pad;
      const inOrigin =
        event.clientX >= zoom.originCenterX - halfOrig &&
        event.clientX <= zoom.originCenterX + halfOrig &&
        event.clientY >= zoom.originCenterY - halfOrig &&
        event.clientY <= zoom.originCenterY + halfOrig;

      if (!inOverlay && !inOrigin) {
        onRequestClose(zoom.tileId, event.clientX, event.clientY);
        return;
      }

      if (!reducedMotion) {
        targetMotionRef.current = computePhotoZoomCursorTarget(
          event.clientX,
          event.clientY,
          clampedCenterX,
          clampedCenterY,
          halfOuter,
          false,
        );
        startPhysicsLoop();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      lastTimeRef.current = null;
    };
  }, [
    closing,
    onRequestClose,
    reducedMotion,
    zoom.originCenterX,
    zoom.originCenterY,
    zoom.originSizePx,
    zoom.tileId,
  ]);

  const {
    targetPhotoSize,
    frameOuterSize,
    halfOuter,
    clampedCenterX,
    clampedCenterY,
  } = computeOverlayGeometry(
    zoom.originCenterX,
    zoom.originCenterY,
    window.innerWidth,
    window.innerHeight,
  );

  const originOffsetX = zoom.originCenterX - clampedCenterX;
  const originOffsetY = zoom.originCenterY - clampedCenterY;
  const collapsedScale = Math.max(0.25, zoom.originSizePx / targetPhotoSize);

  const scaleTransform = expanded
    ? 'translate3d(0px, 0px, 0) scale(1)'
    : `translate3d(${originOffsetX.toFixed(1)}px, ${originOffsetY.toFixed(1)}px, 0) scale(${collapsedScale.toFixed(4)})`;

  const zoomTransition = reducedMotion
    ? 'opacity 140ms ease-out'
    : expanded
      ? `transform ${PHOTO_WALL_ZOOM_MOTION.openDurationMs}ms cubic-bezier(0.16, 1, 0.3, 1), opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)`
      : `transform ${PHOTO_WALL_ZOOM_MOTION.closeDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms cubic-bezier(0.22, 1, 0.36, 1) 80ms`;

  return (
    <div
      data-testid={closing ? 'photo-wall-zoom-exiting' : 'photo-wall-zoom-overlay'}
      data-expanded={expanded ? 'true' : 'false'}
      onPointerLeave={
        closing
          ? undefined
          : (event) =>
              onRequestClose(zoom.tileId, event.clientX, event.clientY)
      }
      style={{
        position: 'fixed',
        left: `${(clampedCenterX - halfOuter).toFixed(1)}px`,
        top: `${(clampedCenterY - halfOuter).toFixed(1)}px`,
        width: `${frameOuterSize}px`,
        zIndex: closing ? 34 : 36,
        pointerEvents: closing ? 'none' : 'auto',
      }}
      className="flex flex-col items-start select-none"
    >
      {/* Outer liquid scale/position glide wrapper */}
      <div
        style={{
          width: `${frameOuterSize}px`,
          height: `${frameOuterSize}px`,
          transform: scaleTransform,
          opacity: expanded ? 1 : 0,
          transition: zoomTransition,
        }}
        className="will-change-[transform,opacity]"
      >
        {/* Cursor-driven liquid tilt & subtle follow layer */}
        <div
          ref={tiltLayerRef}
          style={{
            width: '100%',
            height: '100%',
            transform: `perspective(920px) rotateZ(${PHOTO_WALL_ZOOM_MOTION.restingTiltDeg}deg)`,
          }}
          className="photo-wall-liquid-glass-frame will-change-transform"
        >
          {/* Refractive specular sheen gliding subtly with cursor movement */}
          <span
            ref={sheenRef}
            aria-hidden="true"
            className="photo-wall-liquid-glass-sheen"
          />

          {/* Instant WebP thumbnail base + real-time on-demand HD AVIF crossfade with synchronized 400ms B/W -> color reveal */}
          <div
            className="photo-wall-liquid-glass-inner"
            style={{
              backgroundColor: zoom.entry.dominantColor,
              backgroundImage: `url("${zoom.entry.lqip}")`,
            }}
          >
            <div
              ref={imageParallaxRef}
              style={{
                width: '100%',
                height: '100%',
                transform: reducedMotion ? 'none' : 'scale(1.045)',
              }}
              className="relative will-change-transform"
            >
              {thumbSrc && !thumbFailed && (
                <img
                  src={thumbSrc}
                  alt={shouldLoadHd && !hdFailed ? '' : zoom.note}
                  width={Math.round(targetPhotoSize)}
                  height={Math.round(targetPhotoSize)}
                  loading="eager"
                  decoding="sync"
                  draggable={false}
                  onError={() => setThumbFailed(true)}
                  style={{
                    filter: expanded ? 'grayscale(0%)' : 'grayscale(100%)',
                    transition: reducedMotion
                      ? 'none'
                      : `filter ${PHOTO_WALL_ZOOM_MOTION.colorRevealDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                  }}
                  className="block h-full w-full object-cover select-none pointer-events-none"
                />
              )}

              {shouldLoadHd && !hdFailed && (
                <img
                  ref={hdImgRef}
                  src={hoverSrc}
                  alt={zoom.note}
                  width={Math.round(targetPhotoSize)}
                  height={Math.round(targetPhotoSize)}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  draggable={false}
                  onLoad={(event) => {
                    const imgEl = event.currentTarget;
                    if (typeof imgEl.decode === 'function') {
                      imgEl
                        .decode()
                        .catch(() => {})
                        .finally(() => setHdLoaded(true));
                    } else {
                      setHdLoaded(true);
                    }
                  }}
                  onError={() => setHdFailed(true)}
                  style={{
                    opacity: hdLoaded ? 1 : 0,
                    filter: expanded ? 'grayscale(0%)' : 'grayscale(100%)',
                    transition: reducedMotion
                      ? 'none'
                      : `opacity 180ms ease-out, filter ${PHOTO_WALL_ZOOM_MOTION.colorRevealDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                  }}
                  className="absolute inset-0 block h-full w-full object-cover select-none pointer-events-none"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Left-aligned frosted white caption pill floating smoothly beneath the Liquid Glass frame */}
      {zoom.note && (
        <div
          ref={pillParallaxRef}
          style={{
            marginTop: `${PILL_GAP_PX}px`,
            marginLeft: '6px',
            alignSelf: 'flex-start',
          }}
          className="will-change-transform"
        >
          <div
            data-testid={closing ? undefined : 'photo-wall-note-pill'}
            className="photo-wall-note-pill"
            style={{
              opacity: expanded ? 1 : 0,
              transform: expanded
                ? 'translate3d(0px, 0px, 0) scale(1)'
                : 'translate3d(0px, -8px, 0) scale(0.94)',
              transition: reducedMotion
                ? 'opacity 120ms ease-out'
                : expanded
                  ? 'opacity 360ms cubic-bezier(0.16, 1, 0.3, 1) 80ms, transform 460ms cubic-bezier(0.16, 1, 0.3, 1) 50ms'
                  : 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {zoom.note}
          </div>
        </div>
      )}
    </div>
  );
});

/**
 * Multi-instance floating Liquid Glass 3x zoom portal.
 * Supports concurrent liquid zoom-out of a previous tile while smoothly lifting a new tile,
 * eliminating any visual snap or cut-off when zooming out or switching between photos.
 */
export const PhotoWallZoomOverlay = memo(function PhotoWallZoomOverlay({
  activeZoom,
  reducedMotion,
  onRequestClose,
}: PhotoWallZoomOverlayProps) {
  const nextIdRef = useRef(1);
  const cleanupTimersRef = useRef<Map<number, number>>(new Map());
  const [instances, setInstances] = useState<ZoomInstance[]>([]);

  useEffect(() => {
    const closeHoldMs = reducedMotion
      ? 0
      : PHOTO_WALL_ZOOM_MOTION.closeDurationMs + 50;

    setInstances((prev) => {
      const alreadyActive =
        activeZoom !== null &&
        prev.some((item) => !item.closing && item.zoom.tileId === activeZoom.tileId);

      if (alreadyActive) {
        return prev;
      }

      // Mark any currently open instance as smoothly closing and schedule its cleanup after full glide-out
      const updated = prev.map((item) => {
        if (item.closing) return item;
        if (!cleanupTimersRef.current.has(item.instanceId)) {
          const timer = window.setTimeout(() => {
            cleanupTimersRef.current.delete(item.instanceId);
            setInstances((curr) =>
              curr.filter((entry) => entry.instanceId !== item.instanceId),
            );
          }, closeHoldMs);
          cleanupTimersRef.current.set(item.instanceId, timer);
        }
        return { ...item, closing: true };
      });

      if (!activeZoom) {
        return updated;
      }

      const newInstance: ZoomInstance = {
        instanceId: nextIdRef.current++,
        zoom: activeZoom,
        closing: false,
      };

      // Keep at most 2 closing trails + 1 active instance for silky overlap without DOM buildup
      return [...updated.slice(-2), newInstance];
    });
  }, [activeZoom, reducedMotion]);

  useEffect(() => {
    const timers = cleanupTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  if (typeof document === 'undefined' || instances.length === 0) return null;

  return createPortal(
    <>
      {instances.map((instance) => (
        <ZoomOverlayItem
          key={instance.instanceId}
          instance={instance}
          reducedMotion={reducedMotion}
          onRequestClose={onRequestClose}
        />
      ))}
    </>,
    document.body,
  );
});
