import { memo, useCallback } from 'react';
import type { OptimizedImageEntry } from '../../generated/imageManifest';

export interface PhotoWallFrameProps {
  /** Unique identifier for this tile instance inside the wall */
  tileId: string;
  /** Crisp PNG image manifest entry + inline LQIP */
  entry?: OptimizedImageEntry;
  /** Short personal note about this photo displayed on hover */
  note: string;
  /** Square tile dimension in CSS px (default 100) */
  tileSizePx: number;
  /** Horizontal gap between adjacent frames in CSS px */
  gapPx: number;
  /** Neutral fallback tone before image loads */
  placeholderColor: string;
  /** True while this specific tile is active in the 3x liquid-glass zoom overlay */
  isZoomed?: boolean;
  /** Notifies carousel on intentional cursor placement to launch 3x liquid-glass zoom */
  onHoverPhoto?: (
    tileId: string,
    entry: OptimizedImageEntry,
    note: string,
    element: HTMLDivElement,
    clientX: number,
    clientY: number,
  ) => void;
  /** Optional test identifier for automated verification */
  dataTestId?: string;
}

/**
 * Reusable 100x100 iOS-squircle photo frame for the Other World photo wall.
 * Renders its crisp PNG photo with a pure desaturation black-and-white filter
 * (no darkening, shadow crush, or contrast shift) and smoothly reveals full color
 * over 400ms when intentionally hovered.
 */
export const PhotoWallFrame = memo(function PhotoWallFrame({
  tileId,
  entry,
  note,
  tileSizePx,
  gapPx,
  placeholderColor,
  isZoomed = false,
  onHoverPhoto,
  dataTestId,
}: PhotoWallFrameProps) {
  const handlePointerInteract = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (isZoomed || !entry || !onHoverPhoto) return;
      onHoverPhoto(
        tileId,
        entry,
        note,
        event.currentTarget,
        event.clientX,
        event.clientY,
      );
    },
    [entry, isZoomed, note, onHoverPhoto, tileId],
  );

  return (
    <div
      aria-hidden="true"
      data-testid={dataTestId}
      data-photo-frame="true"
      data-tile-id={tileId}
      data-zoomed={isZoomed ? 'true' : 'false'}
      onPointerEnter={handlePointerInteract}
      onPointerMove={handlePointerInteract}
      className="photo-wall-tile photo-wall-photo-tile"
      style={{ marginRight: `${gapPx}px` }}
    >
      <div
        className="photo-wall-frame-media"
        style={{
          backgroundColor: entry?.dominantColor ?? placeholderColor,
          backgroundImage: entry?.lqip ? `url("${entry.lqip}")` : undefined,
        }}
      >
        {entry && (
          <img
            src={entry.defaultAvifSrc ?? entry.defaultSrc}
            alt=""
            width={tileSizePx}
            height={tileSizePx}
            loading="eager"
            decoding="async"
            draggable={false}
            className="block h-full w-full object-cover select-none pointer-events-none"
          />
        )}
      </div>
    </div>
  );
});
