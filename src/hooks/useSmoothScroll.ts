import { useCallback, useEffect, useMemo, useRef } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import {
  computeSmoothNavbarProgressStep,
  computeSmoothScrollStep,
  computeSyncedNavbarProgress,
  SMOOTH_SCROLL_CONFIG,
  SYNCED_NAVBAR_CONFIG,
  type ScrollIntentDirection,
} from '../utils/navbarState';

export interface ScrollProgressEventMeta {
  readonly programmatic?: boolean;
  readonly intentDirection?: ScrollIntentDirection;
}

export type ScrollProgressListener = (
  progress: number,
  scrollY: number,
  meta?: ScrollProgressEventMeta,
) => void;

export interface SmoothScrollToOptions {
  readonly onArrive?: () => void;
  readonly arriveThresholdPx?: number;
}

export interface SmoothScrollController {
  readonly scrollToY: (targetY: number, options?: SmoothScrollToOptions) => void;
  readonly jumpToY: (targetY: number) => void;
  readonly notifyScrollIntent: (direction: ScrollIntentDirection) => void;
  readonly subscribe: (listener: ScrollProgressListener) => () => void;
}

function getMaxScrollY(): number {
  if (typeof document === 'undefined' || typeof window === 'undefined') return 0;
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

function normalizeWheelDeltaY(event: WheelEvent): number {
  if (event.deltaMode === 1) {
    return event.deltaY * 32;
  }
  if (event.deltaMode === 2) {
    return event.deltaY * window.innerHeight;
  }
  return event.deltaY;
}

/**
 * Unhurried, frame-rate-independent inertial smooth scroll controller with
 * secondary damped navbar shrink synchronization inside one unified rAF loop.
 */
export function useSmoothScroll(disabled = false): SmoothScrollController {
  const prefersReducedMotion = usePrefersReducedMotion();
  const listenersRef = useRef<Set<ScrollProgressListener>>(new Set());

  const currentYRef = useRef(0);
  const targetYRef = useRef(0);
  const prevYRef = useRef(0);
  const targetProgressRef = useRef(0);
  const visualProgressRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const lastProgrammaticYRef = useRef<number | null>(null);
  const pendingArrivalRef = useRef<{
    onArrive: () => void;
    thresholdPx: number;
  } | null>(null);

  const notifyListeners = useCallback(
    (visualProgress: number, scrollY: number, meta?: ScrollProgressEventMeta) => {
      for (const listener of listenersRef.current) {
        listener(visualProgress, scrollY, meta);
      }
    },
    [],
  );

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastFrameTimeRef.current = null;
  }, []);

  const startLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;

    const step = (now: number) => {
      const dt = lastFrameTimeRef.current === null ? 16.667 : now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;

      const maxY = getMaxScrollY();
      targetYRef.current = Math.max(0, Math.min(maxY, targetYRef.current));

      const scrollStep = computeSmoothScrollStep(
        currentYRef.current,
        targetYRef.current,
        dt,
        SMOOTH_SCROLL_CONFIG,
      );

      if (scrollStep.nextY !== currentYRef.current) {
        currentYRef.current = scrollStep.nextY;
        lastProgrammaticYRef.current = scrollStep.nextY;
        window.scrollTo(0, scrollStep.nextY);
      }

      // Update continuous target navbar progress from smooth scroll movement
      targetProgressRef.current = computeSyncedNavbarProgress(
        targetProgressRef.current,
        currentYRef.current,
        prevYRef.current,
        SYNCED_NAVBAR_CONFIG,
      );
      prevYRef.current = currentYRef.current;
      

      // Secondary slower damped glide for the navbar width itself
      const navStep = computeSmoothNavbarProgressStep(
        visualProgressRef.current,
        targetProgressRef.current,
        dt,
        SYNCED_NAVBAR_CONFIG,
      );
      visualProgressRef.current = navStep.nextProgress;

      notifyListeners(visualProgressRef.current, currentYRef.current);

      const pendingArrival = pendingArrivalRef.current;
      if (
        pendingArrival &&
        (scrollStep.settled ||
          Math.abs(targetYRef.current - currentYRef.current) <= pendingArrival.thresholdPx)
      ) {
        if (currentYRef.current !== targetYRef.current) {
          currentYRef.current = targetYRef.current;
          prevYRef.current = targetYRef.current;
          lastProgrammaticYRef.current = targetYRef.current;
          window.scrollTo(0, targetYRef.current);
          notifyListeners(visualProgressRef.current, targetYRef.current, {
            programmatic: true,
          });
        }
        pendingArrivalRef.current = null;
        pendingArrival.onArrive();
      }

      if (scrollStep.settled && navStep.settled) {
        stopLoop();
        return;
      }

      rafIdRef.current = window.requestAnimationFrame(step);
    };

    rafIdRef.current = window.requestAnimationFrame(step);
  }, [notifyListeners, stopLoop]);

  const scrollToY = useCallback(
    (rawTargetY: number, options?: SmoothScrollToOptions) => {
      const maxY = getMaxScrollY();
      const clampedTarget = Math.max(0, Math.min(maxY, rawTargetY));
      pendingArrivalRef.current = options?.onArrive
        ? {
            onArrive: options.onArrive,
            thresholdPx: Math.max(0.5, options.arriveThresholdPx ?? 4),
          }
        : null;

      if (prefersReducedMotion || disabled) {
        stopLoop();
        currentYRef.current = clampedTarget;
        targetYRef.current = clampedTarget;
        lastProgrammaticYRef.current = clampedTarget;
        targetProgressRef.current = computeSyncedNavbarProgress(
          targetProgressRef.current,
          clampedTarget,
          prevYRef.current,
          SYNCED_NAVBAR_CONFIG,
        );
        prevYRef.current = clampedTarget;
        visualProgressRef.current = targetProgressRef.current;
        window.scrollTo(0, clampedTarget);
        notifyListeners(visualProgressRef.current, clampedTarget);
        const arrival = pendingArrivalRef.current;
        pendingArrivalRef.current = null;
        arrival?.onArrive();
        return;
      }

      if (rafIdRef.current === null) {
        currentYRef.current = window.scrollY;
      }
      targetYRef.current = clampedTarget;
      startLoop();
    },
    [disabled, notifyListeners, prefersReducedMotion, startLoop, stopLoop],
  );

  const jumpToY = useCallback(
    (rawTargetY: number) => {
      pendingArrivalRef.current = null;
      stopLoop();
      const maxY = getMaxScrollY();
      const clampedTarget = Math.max(0, Math.min(maxY, rawTargetY));
      currentYRef.current = clampedTarget;
      targetYRef.current = clampedTarget;
      prevYRef.current = clampedTarget;
      lastProgrammaticYRef.current = clampedTarget;
      targetProgressRef.current = computeSyncedNavbarProgress(
        clampedTarget <= SYNCED_NAVBAR_CONFIG.topExpandedPx
          ? 0
          : targetProgressRef.current,
        clampedTarget,
        clampedTarget,
        SYNCED_NAVBAR_CONFIG,
      );
      visualProgressRef.current = targetProgressRef.current;
      window.scrollTo({
        top: clampedTarget,
        left: 0,
        behavior: 'instant' as ScrollBehavior,
      });
      notifyListeners(visualProgressRef.current, clampedTarget, {
        programmatic: true,
      });
    },
    [notifyListeners, stopLoop],
  );

  const notifyScrollIntent = useCallback(
    (direction: ScrollIntentDirection) => {
      const liveY = typeof window !== 'undefined' ? window.scrollY : currentYRef.current;
      notifyListeners(visualProgressRef.current, liveY, {
        intentDirection: direction,
      });
    },
    [notifyListeners],
  );

  const subscribe = useCallback((listener: ScrollProgressListener) => {
    listenersRef.current.add(listener);
    listener(visualProgressRef.current, currentYRef.current, {
      programmatic: true,
    });
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    const initialY = window.scrollY;
    currentYRef.current = initialY;
    targetYRef.current = initialY;
    prevYRef.current = initialY;
    targetProgressRef.current = computeSyncedNavbarProgress(
      0,
      initialY,
      initialY,
      SYNCED_NAVBAR_CONFIG,
    );
    visualProgressRef.current = targetProgressRef.current;
    notifyListeners(visualProgressRef.current, initialY);

    const handleWheel = (event: WheelEvent) => {
      if (disabled || prefersReducedMotion || event.ctrlKey || event.metaKey) {
        return;
      }

      const targetEl = event.target as HTMLElement | null;
      if (targetEl?.closest('[role="dialog"]')) {
        return;
      }

      const maxY = getMaxScrollY();
      if (maxY <= 0) return;

      event.preventDefault();
      pendingArrivalRef.current = null;
      if (rafIdRef.current === null) {
        const liveY = window.scrollY;
        currentYRef.current = liveY;
        targetYRef.current = liveY;
      }
      const deltaY = normalizeWheelDeltaY(event) * SMOOTH_SCROLL_CONFIG.wheelMultiplier;
      targetYRef.current = Math.max(0, Math.min(maxY, targetYRef.current + deltaY));
      startLoop();
    };

    const handleNativeScroll = () => {
      const nativeY = window.scrollY;
      if (
        lastProgrammaticYRef.current !== null &&
        Math.abs(nativeY - lastProgrammaticYRef.current) <= 2
      ) {
        if (rafIdRef.current === null) {
          lastProgrammaticYRef.current = null;
        }
        return;
      }
      lastProgrammaticYRef.current = null;

      currentYRef.current = nativeY;
      targetYRef.current = nativeY;
      targetProgressRef.current = computeSyncedNavbarProgress(
        targetProgressRef.current,
        nativeY,
        prevYRef.current,
        SYNCED_NAVBAR_CONFIG,
      );
      prevYRef.current = nativeY;

      if (prefersReducedMotion) {
        visualProgressRef.current = targetProgressRef.current;
        notifyListeners(visualProgressRef.current, nativeY);
      } else {
        notifyListeners(visualProgressRef.current, nativeY);
        if (rafIdRef.current === null) {
          // Even external scrollbar/touch scrolls get the silky damped navbar glide
          startLoop();
        }
      }
    };

    const handleResize = () => {
      const maxY = getMaxScrollY();
      targetYRef.current = Math.min(targetYRef.current, maxY);
      currentYRef.current = Math.min(currentYRef.current, maxY);
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('scroll', handleNativeScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      stopLoop();
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleNativeScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, [disabled, notifyListeners, prefersReducedMotion, startLoop, stopLoop]);

  return useMemo(
    () => ({ scrollToY, jumpToY, notifyScrollIntent, subscribe }),
    [scrollToY, jumpToY, notifyScrollIntent, subscribe],
  );
}
