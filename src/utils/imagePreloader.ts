import {
  getOptimizedImageEntry,
  type OptimizedImageVariant,
} from '../generated/imageManifest';

export type PreferredImageFormat = 'thumb' | 'webp' | 'avif' | 'png' | 'fallback';

export interface PreloadImageOptions {
  /** Approximate rendered CSS width in px so preloading picks the exact responsive variant */
  targetWidthPx?: number;
  /** Optional preferred format override (e.g. 'thumb' for Photo Wall WebP tiles) */
  format?: PreferredImageFormat;
  /** High-priority intent preload (hover/focus/route) vs background idle preload */
  priority?: 'high' | 'low';
}

export interface IdlePreloadItem {
  readonly sourceUrl: string;
  readonly targetWidthPx?: number;
  readonly format?: PreferredImageFormat;
}

interface NetworkInfoLike {
  readonly saveData?: boolean;
  readonly effectiveType?: string;
}

const decodedKeys = new Set<string>();
const inflightPreloads = new Map<string, Promise<void>>();

/**
 * Pure helper: selects the smallest generated width variant that satisfies
 * `targetCssWidthPx * devicePixelRatio` without over-fetching.
 */
export function selectCandidateVariant(
  variants: readonly OptimizedImageVariant[],
  targetCssWidthPx?: number,
  devicePixelRatio = 1,
): OptimizedImageVariant | undefined {
  if (variants.length === 0) return undefined;
  const sorted = [...variants].sort((a, b) => a.width - b.width);
  if (!targetCssWidthPx || targetCssWidthPx <= 0) {
    return sorted[sorted.length - 1];
  }
  const safeDpr = Math.max(1, Math.min(3, devicePixelRatio || 1));
  const neededPx = Math.ceil(targetCssWidthPx * safeDpr);
  return sorted.find((v) => v.width >= neededPx) ?? sorted[sorted.length - 1];
}

/**
 * Pure helper: resolves the optimal WebP thumbnail, AVIF hover, or PNG URL for a given asset key.
 * For small Photo Wall tile widths (<= 160 CSS px), always returns `entry.thumbSrc` even on 3x DPR
 * screens so initial wall load stays well below 1 MB and never eagerly fetches 600w AVIF hover copies.
 */
export function resolveOptimalImageUrl(
  sourceUrl: string,
  options: {
    format?: PreferredImageFormat;
    targetWidthPx?: number;
    dpr?: number;
  } = {},
): string {
  const entry = getOptimizedImageEntry(sourceUrl);
  if (!entry) return sourceUrl;

  if (options.format === 'fallback') {
    return entry.fallbackSrc;
  }

  if (options.format === 'thumb' && entry.thumbSrc) {
    return entry.thumbSrc;
  }

  if (
    options.targetWidthPx !== undefined &&
    options.targetWidthPx > 0 &&
    options.targetWidthPx <= 160 &&
    entry.thumbSrc &&
    options.format !== 'avif'
  ) {
    return entry.thumbSrc;
  }

  if (options.format === 'avif') {
    if (entry.hoverSrc) return entry.hoverSrc;
    const avifVariant = selectCandidateVariant(
      entry.variants,
      options.targetWidthPx,
      options.dpr,
    );
    return avifVariant?.avif ?? entry.defaultAvifSrc ?? entry.fallbackSrc;
  }

  const variant = selectCandidateVariant(
    entry.variants,
    options.targetWidthPx,
    options.dpr,
  );
  if (!variant) return entry.thumbSrc ?? entry.defaultSrc ?? entry.fallbackSrc;

  if (options.format === 'webp') {
    return entry.thumbSrc ?? variant.webp ?? variant.avif ?? variant.png ?? entry.fallbackSrc;
  }
  if (options.format === 'png') {
    return variant.png ?? variant.webp ?? variant.jpg ?? variant.avif ?? entry.fallbackSrc;
  }
  return variant.webp ?? variant.jpg ?? variant.avif ?? variant.png ?? entry.fallbackSrc;
}

/**
 * Pure helper: returns true when the visitor has explicitly enabled Data Saver
 * or is on an ultra-constrained 2G cellular link where idle preloading should back off.
 */
export function isSaveDataEnabled(connection?: NetworkInfoLike | null): boolean {
  if (!connection) return false;
  if (connection.saveData === true) return true;
  return (
    connection.effectiveType === 'slow-2g' ||
    connection.effectiveType === '2g'
  );
}

function getBrowserConnection(): NetworkInfoLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as Navigator & { connection?: NetworkInfoLike }).connection;
}

/** All browsers support PNG natively; always resolves to 'png'. */
export function detectPreferredImageFormat(): Promise<PreferredImageFormat> {
  return Promise.resolve('png');
}

/** Marks an image source (and optional resolved URL) as decoded and ready in GPU memory. */
export function markAssetDecoded(sourceUrl: string, resolvedUrl?: string): void {
  decodedKeys.add(sourceUrl);
  if (resolvedUrl) {
    decodedKeys.add(resolvedUrl);
  }
}

/** Synchronous check used by <InstantImage /> on mount to skip blur-up when already ready. */
export function isAssetDecoded(sourceUrl: string): boolean {
  return decodedKeys.has(sourceUrl);
}

/**
 * Fetches and off-thread GPU-decodes (`img.decode()`) the crisp PNG asset.
 * Deduplicates concurrent calls cleanly.
 */
export function preloadImageAsset(
  sourceUrl: string,
  options: PreloadImageOptions = {},
): Promise<void> {
  if (typeof window === 'undefined' || !sourceUrl) {
    return Promise.resolve();
  }

  const cacheKey = `${sourceUrl}::${options.targetWidthPx ?? 'max'}::${options.format ?? 'auto'}`;
  const existing = inflightPreloads.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    const resolvedUrl = resolveOptimalImageUrl(sourceUrl, {
      format: options.format,
      targetWidthPx: options.targetWidthPx,
      dpr: window.devicePixelRatio || 1,
    });

    if (decodedKeys.has(resolvedUrl)) {
      markAssetDecoded(sourceUrl, resolvedUrl);
      return;
    }

    await new Promise<void>((resolve) => {
      const img = new Image();
      img.decoding = options.priority === 'high' ? 'sync' : 'async';
      if ('fetchPriority' in img) {
        (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority =
          options.priority === 'high' ? 'high' : 'low';
      }
      img.src = resolvedUrl;

      const finish = (ok: boolean) => {
        if (ok) {
          markAssetDecoded(sourceUrl, resolvedUrl);
        }
        resolve();
      };

      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => {
            if (img.complete && img.naturalWidth > 0) {
              finish(true);
            } else {
              finish(false);
            }
          });
      } else {
        img.onload = () => finish(true);
        img.onerror = () => finish(false);
      }
    });
  })();

  inflightPreloads.set(cacheKey, task);
  return task;
}

/**
 * Silently preloads & GPU-decodes below-the-fold and drawer assets during browser idle time
 * after the first fold settles, respecting Save-Data network preferences.
 */
export function scheduleIdleImagePreload(
  items: readonly IdlePreloadItem[],
): () => void {
  if (typeof window === 'undefined' || items.length === 0) {
    return () => {};
  }
  if (isSaveDataEnabled(getBrowserConnection())) {
    return () => {};
  }

  let cancelled = false;
  let idleHandle: number | null = null;
  let timerHandle: number | null = null;

  const startQueue = async () => {
    for (const item of items) {
      if (cancelled) return;
      await preloadImageAsset(item.sourceUrl, {
        targetWidthPx: item.targetWidthPx,
        format: item.format,
        priority: 'low',
      });
    }
  };

  const scheduleRun = () => {
    if (cancelled) return;
    const win = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleHandle = win.requestIdleCallback(() => void startQueue(), {
        timeout: 1200,
      });
    } else {
      timerHandle = window.setTimeout(() => void startQueue(), 260);
    }
  };

  if (document.readyState === 'complete') {
    scheduleRun();
  } else {
    const onLoad = () => scheduleRun();
    window.addEventListener('load', onLoad, { once: true });
    timerHandle = window.setTimeout(() => {
      window.removeEventListener('load', onLoad);
      scheduleRun();
    }, 650);

    return () => {
      cancelled = true;
      window.removeEventListener('load', onLoad);
      if (timerHandle !== null) window.clearTimeout(timerHandle);
      const win = window as Window & {
        cancelIdleCallback?: (id: number) => void;
      };
      if (idleHandle !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleHandle);
      }
    };
  }

  return () => {
    cancelled = true;
    if (timerHandle !== null) window.clearTimeout(timerHandle);
    const win = window as Window & {
      cancelIdleCallback?: (id: number) => void;
    };
    if (idleHandle !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleHandle);
    }
  };
}
