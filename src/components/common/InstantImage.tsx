import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributeReferrerPolicy,
  type ReactEventHandler,
  type Ref,
} from 'react';
import { getOptimizedImageEntry } from '../../generated/imageManifest';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { isAssetDecoded, markAssetDecoded } from '../../utils/imagePreloader';

export interface InstantImageProps {
  src: string;
  alt: string;
  sizes?: string;
  priority?: 'high' | 'auto' | 'low';
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  className?: string;
  imgClassName?: string;
  imgStyle?: CSSProperties;
  imgRef?: Ref<HTMLImageElement>;
  draggable?: boolean;
  referrerPolicy?: HTMLAttributeReferrerPolicy;
  dataTestId?: string;
  /** Disable blur-up overlay for special pre-mounted surfaces like the CV printer chute */
  disableBlurUp?: boolean;
  onLoad?: ReactEventHandler<HTMLImageElement>;
  onError?: ReactEventHandler<HTMLImageElement>;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

/**
 * Progressive, zero-CLS responsive image renderer backed by locally generated AVIF + WebP
 * variants and an inline ~400B blurred LQIP micro-placeholder.
 *
 * Fast path: if the image was already pre-decoded in memory or browser cache, it mounts
 * synchronously at opacity: 1 with zero fade animation so it feels truly pre-loaded.
 */
export function InstantImage({
  src,
  alt,
  sizes,
  priority = 'auto',
  loading,
  decoding,
  className,
  imgClassName,
  imgStyle,
  imgRef,
  draggable,
  referrerPolicy,
  dataTestId,
  disableBlurUp = false,
  onLoad,
  onError,
}: InstantImageProps) {
  const entry = getOptimizedImageEntry(src);
  const prefersReducedMotion = usePrefersReducedMotion();
  const internalImgRef = useRef<HTMLImageElement | null>(null);

  const initiallyDecoded = isAssetDecoded(src);
  const [isLoaded, setIsLoaded] = useState<boolean>(initiallyDecoded);
  const [wasInstant, setWasInstant] = useState<boolean>(initiallyDecoded);

  // Sync with src changes and detect already-cached browser bitmaps before paint
  useLayoutEffect(() => {
    const img = internalImgRef.current;
    const alreadyReady =
      isAssetDecoded(src) || Boolean(img && img.complete && img.naturalWidth > 0);

    if (alreadyReady) {
      markAssetDecoded(src, img?.currentSrc);
      setIsLoaded(true);
      setWasInstant(true);
    } else {
      setIsLoaded(false);
      setWasInstant(false);
    }
  }, [src]);

  const setCombinedRef = useCallback(
    (node: HTMLImageElement | null) => {
      internalImgRef.current = node;
      assignRef(imgRef, node);
    },
    [imgRef],
  );

  const handleLoad: ReactEventHandler<HTMLImageElement> = useCallback(
    (event) => {
      const img = event.currentTarget;
      markAssetDecoded(src, img.currentSrc);
      setIsLoaded(true);
      onLoad?.(event);
    },
    [onLoad, src],
  );

  const resolvedLoading =
    loading ?? (priority === 'high' || initiallyDecoded ? 'eager' : 'eager');
  const resolvedDecoding =
    decoding ?? (priority === 'high' ? 'sync' : 'async');
  const resolvedFetchPriority =
    priority === 'high' ? 'high' : priority === 'low' ? 'low' : undefined;

  const showLqip = !disableBlurUp && Boolean(entry?.lqip) && !isLoaded;
  const shouldAnimateFade =
    !disableBlurUp && !wasInstant && !prefersReducedMotion;

  return (
    <div
      className={['relative overflow-hidden', className].filter(Boolean).join(' ')}
      style={
        entry && !isLoaded
          ? { backgroundColor: entry.dominantColor }
          : undefined
      }
    >
      {/* Inline ~400-byte micro LQIP blur-up underlay (only mounted until full image is ready) */}
      {showLqip && entry?.lqip && (
        <img
          src={entry.lqip}
          alt=""
          aria-hidden="true"
          decoding="sync"
          draggable={false}
          className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover scale-[1.08] blur-[14px]"
        />
      )}

      <img
        ref={setCombinedRef}
        src={entry ? (entry.defaultPngSrc ?? entry.defaultSrc) : src}
        srcSet={entry?.pngSrcSet ?? entry?.avifSrcSet}
        sizes={sizes}
        alt={alt}
        width={entry?.width}
        height={entry?.height}
        loading={resolvedLoading}
        decoding={resolvedDecoding}
        fetchPriority={resolvedFetchPriority}
        draggable={draggable}
        referrerPolicy={referrerPolicy}
        data-testid={dataTestId}
        onLoad={handleLoad}
        onError={onError}
        style={{
          ...imgStyle,
          opacity: disableBlurUp || isLoaded ? 1 : 0,
          transition: shouldAnimateFade
            ? 'opacity 180ms cubic-bezier(0.22, 1, 0.36, 1)'
            : undefined,
        }}
        className={imgClassName}
      />
    </div>
  );
}
