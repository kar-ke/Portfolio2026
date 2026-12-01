import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  buildPhotoWallLayout,
  getPhotoWallNote,
  PHOTO_WALL_CONFIG,
  PHOTO_WALL_IMAGES,
} from '../../config/hobbies';
import {
  getOptimizedImageEntry,
  type OptimizedImageEntry,
} from '../../generated/imageManifest';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { computePhotoWallGrid } from '../../utils/otherWorldTimeline';
import { PhotoWallBubbleSoundEngine } from '../../utils/photoWallBubbleAudio';
import {
  isIntentionalPointerMove,
  shouldAcceptIntentionalHover,
} from '../../utils/photoWallZoomPhysics';
import { EmptyShellFrame } from './EmptyShellFrame';
import { PhotoWallFrame } from './PhotoWallFrame';
import {
  PhotoWallZoomOverlay,
  type ActivePhotoZoom,
} from './PhotoWallZoomOverlay';

interface PhotoWallCarouselProps {
  viewportWidth: number;
  viewportHeight: number;
  wallRef?: RefObject<HTMLDivElement | null>;
  staticMode?: boolean;
  /** Hover interactions (photo zoom + empty-shell wipe) activate only after About me card is completely revealed */
  hoverEnabled?: boolean;
}

interface PhotoTileRecord {
  readonly entry: OptimizedImageEntry;
  readonly note: string;
}

/**
 * Full-screen moving photo wall carousel composed of reusable 100x100 iOS-squircle
 * PhotoWallFrame tiles and interspersed light-grey EmptyShellFrame tiles across
 * slow, organic, non-alternating horizontal marquee rows.
 *
 * The background wall runs continuously even while a photo is zoomed.
 * Background movement never triggers or alters hover — a zoomed frame only opens
 * or switches when the user intentionally moves the cursor onto a photo frame,
 * accompanied by a single tactile water bubble sound.
 */
export const PhotoWallCarousel = memo(function PhotoWallCarousel({
  viewportWidth,
  viewportHeight,
  wallRef,
  staticMode = false,
  hoverEnabled = true,
}: PhotoWallCarouselProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [activeZoom, setActiveZoom] = useState<ActivePhotoZoom | null>(null);
  const [wallBlurActive, setWallBlurActive] = useState(false);

  const activeZoomRef = useRef<ActivePhotoZoom | null>(null);
  const releaseBlurTimerRef = useRef<number | null>(null);
  const bubbleAudioRef = useRef<PhotoWallBubbleSoundEngine | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const lastIntentionalMoveAtRef = useRef<number>(0);

  const grid = useMemo(
    () =>
      computePhotoWallGrid(
        viewportWidth,
        viewportHeight,
        PHOTO_WALL_CONFIG.tileSizePx,
        PHOTO_WALL_CONFIG.gapPx,
      ),
    [viewportWidth, viewportHeight],
  );

  const totalPhotos = PHOTO_WALL_IMAGES.length;

  const layout = useMemo(
    () => buildPhotoWallLayout(grid.rows, grid.colsPerLoop, totalPhotos),
    [grid.rows, grid.colsPerLoop, totalPhotos],
  );

  const tileIndices = useMemo(
    () => Array.from({ length: grid.colsPerLoop * 2 }, (_, idx) => idx),
    [grid.colsPerLoop],
  );

  // Lookup map from tileId -> { entry, note } for seamless intentional switching via elementsFromPoint
  const photoTileMap = useMemo(() => {
    const map = new Map<string, PhotoTileRecord>();
    for (let rowIndex = 0; rowIndex < layout.length; rowIndex += 1) {
      const rowCells = layout[rowIndex];
      for (const tileIdx of tileIndices) {
        const cell = rowCells[tileIdx % grid.colsPerLoop];
        if (!cell || cell.kind !== 'photo') continue;
        const photoKey = PHOTO_WALL_IMAGES[cell.photoIndex];
        const entry = photoKey ? getOptimizedImageEntry(photoKey) : undefined;
        if (!entry) continue;
        map.set(`${rowIndex}-${tileIdx}`, {
          entry,
          note: getPhotoWallNote(cell.photoIndex),
        });
      }
    }
    return map;
  }, [grid.colsPerLoop, layout, tileIndices]);

  // Locate the first photo slot in row 0 for stable test targeting
  const samplePhotoTileCol = useMemo(() => {
    const firstRow = layout[0];
    if (!firstRow) return -1;
    return firstRow.findIndex((cell) => cell.kind === 'photo');
  }, [layout]);

  // Initialize lightweight procedural water-bubble audio engine and unlock on first gesture
  useEffect(() => {
    const engine = new PhotoWallBubbleSoundEngine();
    engine.attachUnlockListeners();
    bubbleAudioRef.current = engine;
    return () => {
      engine.dispose();
      if (bubbleAudioRef.current === engine) {
        bubbleAudioRef.current = null;
      }
    };
  }, []);

  // Track real physical cursor movement at capture phase so stationary marquee motion never triggers hover
  useEffect(() => {
    const handleGlobalPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const prev = lastPointerRef.current;
      if (
        isIntentionalPointerMove(
          prev ? prev.x : null,
          prev ? prev.y : null,
          event.clientX,
          event.clientY,
        )
      ) {
        lastPointerRef.current = { x: event.clientX, y: event.clientY };
        lastIntentionalMoveAtRef.current = performance.now();
      }
    };

    window.addEventListener('pointermove', handleGlobalPointerMove, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove, true);
    };
  }, []);

  const clearReleaseBlurTimer = useCallback(() => {
    if (releaseBlurTimerRef.current !== null) {
      window.clearTimeout(releaseBlurTimerRef.current);
      releaseBlurTimerRef.current = null;
    }
  }, []);

  const canTriggerIntentionalHover = useCallback(() => {
    if (!hoverEnabled) return false;
    return shouldAcceptIntentionalHover(
      lastIntentionalMoveAtRef.current,
      performance.now(),
    );
  }, [hoverEnabled]);

  const openPhotoZoom = useCallback(
    (
      tileId: string,
      entry: OptimizedImageEntry,
      note: string,
      rect: DOMRect,
    ) => {
      if (rect.width <= 0 || rect.height <= 0) return;
      if (activeZoomRef.current?.tileId === tileId) return;

      const nextZoom: ActivePhotoZoom = {
        tileId,
        entry,
        note,
        originCenterX: rect.left + rect.width / 2,
        originCenterY: rect.top + rect.height / 2,
        originSizePx: rect.width,
      };

      clearReleaseBlurTimer();
      activeZoomRef.current = nextZoom;
      setWallBlurActive(true);
      setActiveZoom(nextZoom);
      bubbleAudioRef.current?.playBubble();
    },
    [clearReleaseBlurTimer],
  );

  const handleHoverPhoto = useCallback(
    (
      tileId: string,
      entry: OptimizedImageEntry,
      note: string,
      element: HTMLDivElement,
      clientX: number,
      clientY: number,
    ) => {
      if (!hoverEnabled) return;
      if (activeZoomRef.current?.tileId === tileId) return;

      const now = performance.now();
      const prev = lastPointerRef.current;
      if (
        prev !== null &&
        isIntentionalPointerMove(prev.x, prev.y, clientX, clientY)
      ) {
        lastPointerRef.current = { x: clientX, y: clientY };
        lastIntentionalMoveAtRef.current = now;
      }

      if (!shouldAcceptIntentionalHover(lastIntentionalMoveAtRef.current, now)) {
        return;
      }

      const rect = element.getBoundingClientRect();
      openPhotoZoom(tileId, entry, note, rect);
    },
    [hoverEnabled, openPhotoZoom],
  );

  const handleCloseZoom = useCallback(
    (closingTileId: string, exitClientX?: number, exitClientY?: number) => {
      if (activeZoomRef.current?.tileId !== closingTileId) return;

      // If the user intentionally moved their cursor directly onto another unobstructed photo tile,
      // switch straight into it smoothly without flicker
      if (
        hoverEnabled &&
        exitClientX !== undefined &&
        exitClientY !== undefined &&
        typeof document !== 'undefined' &&
        shouldAcceptIntentionalHover(
          lastIntentionalMoveAtRef.current,
          performance.now(),
        )
      ) {
        const stack = document.elementsFromPoint(exitClientX, exitClientY);
        for (const el of stack) {
          if (
            el.closest('[data-testid="photo-wall-zoom-overlay"]') ||
            el.closest('[data-testid="photo-wall-zoom-exiting"]')
          ) {
            continue;
          }
          // Stop if the cursor landed on the About me card or another interactive overlay above the wall
          if (el.closest('[data-testid="about-frosted-card"]')) {
            break;
          }
          const photoEl = el.closest('[data-photo-frame="true"]');
          if (photoEl instanceof HTMLElement) {
            const nextTileId = photoEl.getAttribute('data-tile-id');
            if (nextTileId && nextTileId !== closingTileId) {
              const record = photoTileMap.get(nextTileId);
              if (record) {
                openPhotoZoom(
                  nextTileId,
                  record.entry,
                  record.note,
                  photoEl.getBoundingClientRect(),
                );
                return;
              }
            }
            break;
          }
          if (el.closest('[data-testid="photo-wall-empty-shell"]')) {
            break;
          }
        }
      }

      activeZoomRef.current = null;
      setActiveZoom(null);
      clearReleaseBlurTimer();
      // Brief grace beat keeps background blur silky when gliding straight onto another photo
      releaseBlurTimerRef.current = window.setTimeout(() => {
        releaseBlurTimerRef.current = null;
        setWallBlurActive(false);
      }, 140);
    },
    [clearReleaseBlurTimer, hoverEnabled, openPhotoZoom, photoTileMap],
  );

  const dismissImmediately = useCallback(() => {
    clearReleaseBlurTimer();
    activeZoomRef.current = null;
    setActiveZoom(null);
    setWallBlurActive(false);
  }, [clearReleaseBlurTimer]);

  // Immediately release any active zoom if hover becomes disabled during transitions
  useEffect(() => {
    if (!hoverEnabled) {
      dismissImmediately();
    }
  }, [dismissImmediately, hoverEnabled]);

  useEffect(() => () => clearReleaseBlurTimer(), [clearReleaseBlurTimer]);

  // Cleanly release zoom on scroll, touch, Escape, window blur, or viewport resize
  useEffect(() => {
    if (!activeZoom && !wallBlurActive) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissImmediately();
    };

    window.addEventListener('wheel', dismissImmediately, {
      passive: true,
      capture: true,
    });
    window.addEventListener('scroll', dismissImmediately, { passive: true });
    window.addEventListener('touchstart', dismissImmediately, {
      passive: true,
    });
    window.addEventListener('resize', dismissImmediately, { passive: true });
    window.addEventListener('blur', dismissImmediately);
    window.addEventListener('keydown', handleKeyDown);
    document.documentElement.addEventListener('pointerleave', dismissImmediately);

    return () => {
      window.removeEventListener('wheel', dismissImmediately, true);
      window.removeEventListener('scroll', dismissImmediately);
      window.removeEventListener('touchstart', dismissImmediately);
      window.removeEventListener('resize', dismissImmediately);
      window.removeEventListener('blur', dismissImmediately);
      window.removeEventListener('keydown', handleKeyDown);
      document.documentElement.removeEventListener(
        'pointerleave',
        dismissImmediately,
      );
    };
  }, [activeZoom, dismissImmediately, wallBlurActive]);

  const isWallBlurred = activeZoom !== null || wallBlurActive;

  return (
    <>
      <div
        ref={wallRef}
        data-testid="other-world-photo-wall"
        data-row-count={String(grid.rows)}
        data-cols-per-loop={String(grid.colsPerLoop)}
        data-visible-tile-count={String(grid.visibleTileCount)}
        data-photo-count={String(totalPhotos)}
        data-wall-paused="false"
        data-wall-blurred={isWallBlurred ? 'true' : 'false'}
        data-hover-enabled={hoverEnabled ? 'true' : 'false'}
        aria-label="Full-screen moving photo wall"
        style={
          staticMode
            ? undefined
            : {
                opacity: 0,
                visibility: 'hidden',
                pointerEvents: 'none',
                transform: 'scale(0.92)',
              }
        }
        className="absolute -inset-[10%] bg-[#FCFCFB] overflow-hidden flex flex-col items-stretch justify-center select-none will-change-[transform,opacity]"
      >
        <div
          className={[
            'photo-wall-rows flex flex-col shrink-0',
            isWallBlurred ? 'photo-wall-blurred' : '',
          ].join(' ')}
          style={{ rowGap: `${grid.gapPx}px` }}
        >
          {layout.map((rowCells, rowIndex) => {
            const direction =
              PHOTO_WALL_CONFIG.rowDirections[
                rowIndex % PHOTO_WALL_CONFIG.rowDirections.length
              ];
            const isLeft = direction === 'left';
            const durationSec =
              PHOTO_WALL_CONFIG.rowDurationsSec[
                rowIndex % PHOTO_WALL_CONFIG.rowDurationsSec.length
              ];
            // Non-uniform organic phase offset per row so adjacent rows never sync up
            const delaySec = -(
              (rowIndex * 19.7 + (rowIndex % 3) * 11.3 + (rowIndex % 5) * 5.9) %
              durationSec
            );

            return (
              <div
                key={rowIndex}
                data-testid="photo-wall-row"
                data-direction={direction}
                className="w-full shrink-0 overflow-hidden"
              >
                <div
                  className={[
                    'flex w-max',
                    staticMode
                      ? ''
                      : isLeft
                        ? 'photo-wall-track-left'
                        : 'photo-wall-track-right',
                  ].join(' ')}
                  style={
                    staticMode
                      ? {
                          transform: `translate3d(${-(rowIndex % 3) * 38}px, 0, 0)`,
                        }
                      : {
                          animationDuration: `${durationSec}s`,
                          animationDelay: `${delaySec.toFixed(2)}s`,
                        }
                  }
                >
                  {tileIndices.map((tileIdx) => {
                    const cell = rowCells[tileIdx % grid.colsPerLoop];
                    const tileId = `${rowIndex}-${tileIdx}`;

                    if (!cell || cell.kind === 'empty') {
                      return (
                        <EmptyShellFrame
                          key={tileId}
                          tileSizePx={PHOTO_WALL_CONFIG.tileSizePx}
                          gapPx={grid.gapPx}
                          interactive={hoverEnabled}
                          canTriggerHover={canTriggerIntentionalHover}
                        />
                      );
                    }

                    const photoKey = PHOTO_WALL_IMAGES[cell.photoIndex];
                    const entry = photoKey
                      ? getOptimizedImageEntry(photoKey)
                      : undefined;

                    return (
                      <PhotoWallFrame
                        key={tileId}
                        tileId={tileId}
                        entry={entry}
                        note={getPhotoWallNote(cell.photoIndex)}
                        tileSizePx={PHOTO_WALL_CONFIG.tileSizePx}
                        gapPx={grid.gapPx}
                        placeholderColor={PHOTO_WALL_CONFIG.placeholderColor}
                        isZoomed={activeZoom?.tileId === tileId}
                        onHoverPhoto={handleHoverPhoto}
                        dataTestId={
                          rowIndex === 0 && tileIdx === samplePhotoTileCol
                            ? 'photo-wall-sample-tile'
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <PhotoWallZoomOverlay
        activeZoom={activeZoom}
        reducedMotion={prefersReducedMotion}
        onRequestClose={handleCloseZoom}
      />
    </>
  );
});
