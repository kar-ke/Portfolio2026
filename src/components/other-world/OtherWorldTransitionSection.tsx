import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { OTHER_WORLD_COPY } from '../../config/hobbies';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  type ScrollProgressListener,
  type SmoothScrollToOptions,
} from '../../hooks/useSmoothScroll';
import {
  computeOtherWorldZoomFrame,
  computeTriggeredOtherWorldFrame,
  formatSvgViewBox,
  getNextTriggerStep,
  isOtherWorldStageLocked,
  isPhotoWallHoverEnabled,
  OTHER_WORLD_AUTO_TIMING,
  type OtherWorldTriggerStep,
} from '../../utils/otherWorldTimeline';
import { AboutSection } from '../about/AboutSection';
import { OtherWorldDeskSvg } from './OtherWorldDeskSvg';
import { PhotoWallCarousel } from './PhotoWallCarousel';

interface OtherWorldTransitionSectionProps {
  subscribeScrollProgress?: (listener: ScrollProgressListener) => () => void;
  scrollToY?: (targetY: number, options?: SmoothScrollToOptions) => void;
  jumpToY?: (targetY: number) => void;
  notifyScrollIntent?: (direction: 'down' | 'up') => void;
  autoZoomRequestId?: number | null;
  onConsumeAutoZoomRequest?: () => void;
  releaseLockSeq?: number;
}

/**
 * Trigger-driven automatic choreography for #other-world (full viewport):
 *   1. Arriving at "Welcome to my other world", the FIRST downward scroll triggers an automatic,
 *      silky-smooth zoom through the monitor square window while the crisp moving photo wall
 *      emerges AND the centered About me card rises up in sync, locking dead-center.
 *   2. Next downward scroll smoothly glides the About me card up off-screen.
 *   3. Further scrolls work completely normally, scrolling the photo wall upward into Experience.
 */
export const OtherWorldTransitionSection = memo(
  function OtherWorldTransitionSection({
    subscribeScrollProgress,
    scrollToY,
    jumpToY,
    notifyScrollIntent,
    autoZoomRequestId = null,
    onConsumeAutoZoomRequest,
    releaseLockSeq = 0,
  }: OtherWorldTransitionSectionProps) {
    const prefersReducedMotion = usePrefersReducedMotion();
    const sectionRef = useRef<HTMLElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const deskGroupRef = useRef<SVGGElement>(null);
    const sceneTextRef = useRef<SVGGElement>(null);
    const windowVeilRef = useRef<SVGPathElement>(null);
    const photoWallRef = useRef<HTMLDivElement>(null);
    const aboutStageWrapRef = useRef<HTMLDivElement>(null);

    const stepRef = useRef<OtherWorldTriggerStep>('resting');
    const introTRef = useRef(0);
    const exitTRef = useRef(0);
    const animatingRef = useRef(false);
    const animRafRef = useRef<number | null>(null);
    const cooldownUntilRef = useRef(0);
    const touchStartYRef = useRef<number | null>(null);
    const pendingNavZoomRef = useRef(false);
    const navZoomTimerRef = useRef<number | null>(null);
    const lastReleaseLockSeqRef = useRef(releaseLockSeq);
    const hoverEnabledRef = useRef(false);
    const [photoWallHoverEnabled, setPhotoWallHoverEnabled] = useState(false);

    const [viewport, setViewport] = useState(() => ({
      width: typeof window !== 'undefined' ? window.innerWidth : 1440,
      height: typeof window !== 'undefined' ? window.innerHeight : 900,
    }));

    const compactLayout = viewport.width < 768;
    const restingFrame = computeOtherWorldZoomFrame(
      0,
      viewport.width,
      viewport.height,
      compactLayout,
    );
    const restingViewBox = formatSvgViewBox(restingFrame.viewBox);

    const applyFrameToDom = useCallback(() => {
      const sectionEl = sectionRef.current;
      const svgEl = svgRef.current;
      if (!sectionEl || !svgEl) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isCompact = vw < 768;
      const cardEl = aboutStageWrapRef.current?.querySelector<HTMLElement>(
        '[data-testid="about-frosted-card"]',
      );
      const cardHeight = cardEl ? cardEl.offsetHeight : 560;

      const frame = computeTriggeredOtherWorldFrame(
        introTRef.current,
        exitTRef.current,
        vw,
        vh,
        cardHeight,
        isCompact,
      );

      const locked = isOtherWorldStageLocked(
        stepRef.current,
        animatingRef.current,
      );
      const hoverEnabled = isPhotoWallHoverEnabled(
        stepRef.current,
        introTRef.current,
        animatingRef.current,
      );

      if (hoverEnabledRef.current !== hoverEnabled) {
        hoverEnabledRef.current = hoverEnabled;
        setPhotoWallHoverEnabled(hoverEnabled);
      }

      svgEl.setAttribute('viewBox', formatSvgViewBox(frame.zoomFrame.viewBox));
      sectionEl.dataset.triggerStep = stepRef.current;
      sectionEl.dataset.animating = String(animatingRef.current);
      sectionEl.dataset.stageLocked = String(locked);
      sectionEl.dataset.photoWallHoverEnabled = String(hoverEnabled);
      sectionEl.dataset.introT = introTRef.current.toFixed(3);
      sectionEl.dataset.exitT = exitTRef.current.toFixed(3);
      sectionEl.dataset.zoomProgress = frame.zoomFrame.progress.toFixed(3);
      sectionEl.dataset.stagePhase = frame.zoomFrame.phase;

      if (stageRef.current) {
        if (locked) {
          stageRef.current.style.position = 'fixed';
          stageRef.current.style.inset = '0px';
          stageRef.current.style.zIndex = '20';
        } else {
          stageRef.current.style.position = '';
          stageRef.current.style.inset = '';
          stageRef.current.style.zIndex = '';
        }
      }

      if (sceneTextRef.current) {
        sceneTextRef.current.style.opacity = String(
          frame.zoomFrame.sceneTextOpacity,
        );
      }
      if (windowVeilRef.current) {
        windowVeilRef.current.style.opacity = String(
          frame.zoomFrame.windowVeilOpacity,
        );
      }
      if (deskGroupRef.current) {
        deskGroupRef.current.style.opacity = String(
          frame.zoomFrame.deskOpacity,
        );
      }
      svgEl.style.visibility =
        frame.zoomFrame.deskOpacity > 0.001 ? 'visible' : 'hidden';

      if (photoWallRef.current) {
        photoWallRef.current.style.opacity = String(
          frame.zoomFrame.photoWallOpacity,
        );
        photoWallRef.current.style.visibility =
          frame.zoomFrame.photoWallOpacity > 0.001 ? 'visible' : 'hidden';
        photoWallRef.current.style.pointerEvents = hoverEnabled
          ? 'auto'
          : 'none';
        photoWallRef.current.style.transform = `scale(${frame.zoomFrame.photoWallScale})`;
      }

      if (aboutStageWrapRef.current) {
        aboutStageWrapRef.current.style.transform = `translate3d(0, ${frame.cardTranslateYPx}px, 0)`;
        aboutStageWrapRef.current.style.opacity = String(frame.cardOpacity);
        aboutStageWrapRef.current.style.visibility =
          frame.cardOpacity > 0.001 ? 'visible' : 'hidden';
        aboutStageWrapRef.current.dataset.cardInteractive = frame.cardInteractive
          ? 'true'
          : 'false';
      }
    }, []);

    const clearPendingNavZoom = useCallback(() => {
      pendingNavZoomRef.current = false;
      if (navZoomTimerRef.current !== null) {
        window.clearTimeout(navZoomTimerRef.current);
        navZoomTimerRef.current = null;
      }
    }, []);

    const cancelActiveAnimation = useCallback(() => {
      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      animatingRef.current = false;
    }, []);

    const lockViewportToSection = useCallback(() => {
      const sectionEl = sectionRef.current;
      if (!sectionEl) return;
      const sectionDocTop = Math.round(
        sectionEl.getBoundingClientRect().top + window.scrollY,
      );
      if (Math.abs(window.scrollY - sectionDocTop) > 0.5) {
        if (jumpToY) {
          jumpToY(sectionDocTop);
        } else {
          window.scrollTo({
            top: sectionDocTop,
            left: 0,
            behavior: 'instant' as ScrollBehavior,
          });
        }
      }
    }, [jumpToY]);

    const animateScalar = useCallback(
      (
        targetRef: { current: number },
        toValue: number,
        durationMs: number,
        onComplete: () => void,
      ) => {
        cancelActiveAnimation();
        const fromValue = targetRef.current;
        if (Math.abs(toValue - fromValue) < 0.001 || durationMs <= 0) {
          targetRef.current = toValue;
          onComplete();
          applyFrameToDom();
          return;
        }

        animatingRef.current = true;
        applyFrameToDom();
        const startTime = performance.now();

        const tick = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.max(0, Math.min(1, elapsed / durationMs));
          targetRef.current = fromValue + (toValue - fromValue) * progress;
          applyFrameToDom();

          if (progress < 1) {
            animRafRef.current = window.requestAnimationFrame(tick);
          } else {
            animRafRef.current = null;
            animatingRef.current = false;
            targetRef.current = toValue;
            onComplete();
            applyFrameToDom();
          }
        };

        animRafRef.current = window.requestAnimationFrame(tick);
      },
      [applyFrameToDom, cancelActiveAnimation],
    );

    const triggerDirection = useCallback(
      (direction: 'down' | 'up'): boolean => {
        if (prefersReducedMotion) return false;
        const sectionEl = sectionRef.current;
        if (!sectionEl) return false;

        const rect = sectionEl.getBoundingClientRect();
        const vh = window.innerHeight;

        const locked = isOtherWorldStageLocked(
          stepRef.current,
          animatingRef.current,
        );

        // Only check viewport framing when not already locked in the stage
        if (!locked) {
          const inDownZone =
            rect.top <= Math.min(120, vh * 0.16) &&
            rect.top >= -Math.min(140, vh * 0.18);
          const inUpZone =
            rect.top >= -Math.min(120, vh * 0.16) &&
            rect.top <= Math.min(140, vh * 0.18);

          if (direction === 'down' && !inDownZone) return false;
          if (direction === 'up' && !inUpZone) return false;
        }

        // While an automatic animation is running, lock viewport and consume excess scroll input
        if (animatingRef.current) {
          lockViewportToSection();
          notifyScrollIntent?.(direction);
          return true;
        }

        const transition = getNextTriggerStep(stepRef.current, direction);
        if (!transition.shouldIntercept) {
          return false;
        }

        const now = performance.now();
        if (now < cooldownUntilRef.current) {
          lockViewportToSection();
          notifyScrollIntent?.(direction);
          return true;
        }

        lockViewportToSection();
        notifyScrollIntent?.(direction);

        switch (transition.action) {
          case 'animate-intro-forward': {
            exitTRef.current = 0;
            animateScalar(
              introTRef,
              1,
              OTHER_WORLD_AUTO_TIMING.introDurationMs,
              () => {
                stepRef.current = 'story';
                cooldownUntilRef.current =
                  performance.now() + OTHER_WORLD_AUTO_TIMING.stepCooldownMs;
              },
            );
            return true;
          }

          case 'animate-exit-forward': {
            animateScalar(
              exitTRef,
              1,
              OTHER_WORLD_AUTO_TIMING.exitDurationMs,
              () => {
                stepRef.current = 'completed';
                cooldownUntilRef.current =
                  performance.now() + OTHER_WORLD_AUTO_TIMING.stepCooldownMs;
              },
            );
            return true;
          }

          case 'animate-exit-reverse': {
            animateScalar(
              exitTRef,
              0,
              OTHER_WORLD_AUTO_TIMING.reverseExitDurationMs,
              () => {
                stepRef.current = 'story';
                cooldownUntilRef.current =
                  performance.now() + OTHER_WORLD_AUTO_TIMING.stepCooldownMs;
              },
            );
            return true;
          }

          case 'animate-intro-reverse': {
            exitTRef.current = 0;
            animateScalar(
              introTRef,
              0,
              OTHER_WORLD_AUTO_TIMING.reverseIntroDurationMs,
              () => {
                stepRef.current = 'resting';
                cooldownUntilRef.current =
                  performance.now() + OTHER_WORLD_AUTO_TIMING.stepCooldownMs;
              },
            );
            return true;
          }

          default:
            return false;
        }
      },
      [
        animateScalar,
        lockViewportToSection,
        notifyScrollIntent,
        prefersReducedMotion,
      ],
    );

    // Sync state automatically if user jumps above or far below #other-world (e.g. scrollbar or nav)
    const syncScrollBoundaries = useCallback(() => {
      if (prefersReducedMotion) return;
      if (pendingNavZoomRef.current) return;
      const sectionEl = sectionRef.current;
      if (!sectionEl) return;

      const rect = sectionEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const locked = isOtherWorldStageLocked(
        stepRef.current,
        animatingRef.current,
      );

      // While About me is on screen or animating, keep photo wall hard-locked flush at top & bottom
      if (locked) {
        if (Math.abs(rect.top) > 0.5 && Math.abs(rect.top) < vh * 0.75) {
          lockViewportToSection();
          return;
        }
        if (animatingRef.current) return;
      }

      // Completely above #other-world -> reset cleanly to resting state
      if (rect.top >= vh * 0.85 && stepRef.current !== 'resting') {
        cancelActiveAnimation();
        stepRef.current = 'resting';
        introTRef.current = 0;
        exitTRef.current = 0;
        applyFrameToDom();
        return;
      }

      // Completely below #other-world -> ensure completed state (crisp photo wall ready on scroll-up)
      if (rect.bottom <= vh * 0.15 && stepRef.current !== 'completed') {
        cancelActiveAnimation();
        stepRef.current = 'completed';
        introTRef.current = 1;
        exitTRef.current = 1;
        applyFrameToDom();
        return;
      }

      // Flush arrival lock: when scrolling down smoothly into #other-world while resting,
      // prevent inertial scroll from overshooting past #other-world or exposing a sliver at bottom
      if (
        stepRef.current === 'resting' &&
        rect.top < -0.5 &&
        rect.top > -vh * 0.45
      ) {
        lockViewportToSection();
      }
    }, [
      applyFrameToDom,
      cancelActiveAnimation,
      lockViewportToSection,
      prefersReducedMotion,
    ]);

    useEffect(() => {
      applyFrameToDom();

      const handleWheel = (event: WheelEvent) => {
        if (prefersReducedMotion || event.ctrlKey || event.metaKey) return;
        const targetEl = event.target as HTMLElement | null;
        if (targetEl?.closest('[role="dialog"], [data-modal-layer="true"]')) return;
        if (event.deltaY === 0) return;

        if (pendingNavZoomRef.current) {
          clearPendingNavZoom();
        }

        const locked = isOtherWorldStageLocked(
          stepRef.current,
          animatingRef.current,
        );

        // While About me is on screen or animating, block ALL vertical wheel events (including micro trackpad ticks)
        // so the photo wall never shifts top or bottom
        if (locked) {
          event.preventDefault();
          event.stopImmediatePropagation();
          lockViewportToSection();
          if (Math.abs(event.deltaY) < 4) return;
        } else if (Math.abs(event.deltaY) < 4) {
          return;
        }

        const direction = event.deltaY > 0 ? 'down' : 'up';
        if (triggerDirection(direction)) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      };

      const handleKeyDown = (event: KeyboardEvent) => {
        if (prefersReducedMotion) return;
        const target = event.target as HTMLElement | null;
        if (
          target?.closest(
            'input, textarea, select, [contenteditable="true"], [role="application"], [role="dialog"]',
          )
        ) {
          return;
        }

        let direction: 'down' | 'up' | null = null;
        if (
          event.key === 'ArrowDown' ||
          event.key === 'PageDown' ||
          (event.key === ' ' && !event.shiftKey)
        ) {
          direction = 'down';
        } else if (
          event.key === 'ArrowUp' ||
          event.key === 'PageUp' ||
          (event.key === ' ' && event.shiftKey)
        ) {
          direction = 'up';
        }

        if (direction && triggerDirection(direction)) {
          event.preventDefault();
        }
      };

      const handleTouchStart = (event: TouchEvent) => {
        if (event.touches.length === 1) {
          touchStartYRef.current = event.touches[0].clientY;
        }
      };

      const handleTouchMove = (event: TouchEvent) => {
        if (
          prefersReducedMotion ||
          touchStartYRef.current === null ||
          event.touches.length !== 1
        ) {
          return;
        }
        const delta = touchStartYRef.current - event.touches[0].clientY;
        const locked = isOtherWorldStageLocked(
          stepRef.current,
          animatingRef.current,
        );

        if (locked) {
          event.preventDefault();
          lockViewportToSection();
          if (Math.abs(delta) < 22) return;
        } else if (Math.abs(delta) < 22) {
          return;
        }

        const direction = delta > 0 ? 'down' : 'up';
        if (triggerDirection(direction)) {
          event.preventDefault();
          touchStartYRef.current = event.touches[0].clientY;
        }
      };

      const handleTouchEnd = () => {
        touchStartYRef.current = null;
      };

      const handleResize = () => {
        setViewport({
          width: window.innerWidth,
          height: window.innerHeight,
        });
        applyFrameToDom();
      };

      const unsubscribeSmooth = subscribeScrollProgress
        ? subscribeScrollProgress(() => {
            syncScrollBoundaries();
          })
        : undefined;

      // Capture-phase wheel listener runs cleanly ahead of useSmoothScroll
      window.addEventListener('wheel', handleWheel, {
        passive: false,
        capture: true,
      });
      window.addEventListener('keydown', handleKeyDown, { passive: false });
      window.addEventListener('touchstart', handleTouchStart, {
        passive: true,
      });
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleTouchEnd, { passive: true });
      window.addEventListener('scroll', syncScrollBoundaries, {
        passive: true,
      });
      window.addEventListener('resize', handleResize, { passive: true });

      return () => {
        clearPendingNavZoom();
        cancelActiveAnimation();
        unsubscribeSmooth?.();
        window.removeEventListener('wheel', handleWheel, true);
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('touchstart', handleTouchStart);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleTouchEnd);
        window.removeEventListener('scroll', syncScrollBoundaries);
        window.removeEventListener('resize', handleResize);
      };
    }, [
      applyFrameToDom,
      cancelActiveAnimation,
      clearPendingNavZoom,
      lockViewportToSection,
      prefersReducedMotion,
      subscribeScrollProgress,
      syncScrollBoundaries,
      triggerDirection,
    ]);

    // Release fixed stage lock cleanly when another nav action scrolls away (e.g., clicking Work or Brand)
    useEffect(() => {
      if (releaseLockSeq === lastReleaseLockSeqRef.current) return;
      lastReleaseLockSeqRef.current = releaseLockSeq;
      clearPendingNavZoom();
      cancelActiveAnimation();
      if (stepRef.current === 'story') {
        stepRef.current = 'resting';
        introTRef.current = 0;
        exitTRef.current = 0;
        applyFrameToDom();
      }
    }, [
      applyFrameToDom,
      cancelActiveAnimation,
      clearPendingNavZoom,
      releaseLockSeq,
    ]);

    // Programmatic "About" nav trigger: glide smoothly to "Welcome to my other world" and launch the zoom animation
    useEffect(() => {
      if (autoZoomRequestId === null) return;
      onConsumeAutoZoomRequest?.();

      const sectionEl = sectionRef.current;
      if (!sectionEl) return;

      clearPendingNavZoom();
      cancelActiveAnimation();

      // Reset cleanly to the "Welcome to my other world" resting frame before gliding in
      stepRef.current = 'resting';
      introTRef.current = 0;
      exitTRef.current = 0;
      cooldownUntilRef.current = 0;
      applyFrameToDom();

      const sectionDocTop = Math.round(
        sectionEl.getBoundingClientRect().top + window.scrollY,
      );
      const distancePx = Math.abs(window.scrollY - sectionDocTop);

      const launchZoomAfterBeat = (beatDelayMs: number) => {
        clearPendingNavZoom();
        lockViewportToSection();

        if (prefersReducedMotion) {
          return;
        }

        navZoomTimerRef.current = window.setTimeout(() => {
          navZoomTimerRef.current = null;
          lockViewportToSection();
          notifyScrollIntent?.('down');
          exitTRef.current = 0;
          introTRef.current = 0;
          animateScalar(
            introTRef,
            1,
            OTHER_WORLD_AUTO_TIMING.introDurationMs,
            () => {
              stepRef.current = 'story';
              cooldownUntilRef.current =
                performance.now() + OTHER_WORLD_AUTO_TIMING.stepCooldownMs;
            },
          );
        }, beatDelayMs);
      };

      if (distancePx <= 4) {
        launchZoomAfterBeat(180);
        return;
      }

      pendingNavZoomRef.current = true;
      if (scrollToY) {
        scrollToY(sectionDocTop, {
          arriveThresholdPx: 6,
          onArrive: () => launchZoomAfterBeat(140),
        });
      } else {
        window.scrollTo({ top: sectionDocTop, behavior: 'smooth' });
        navZoomTimerRef.current = window.setTimeout(
          () => launchZoomAfterBeat(140),
          550,
        );
      }
    }, [
      animateScalar,
      applyFrameToDom,
      autoZoomRequestId,
      cancelActiveAnimation,
      clearPendingNavZoom,
      lockViewportToSection,
      notifyScrollIntent,
      onConsumeAutoZoomRequest,
      prefersReducedMotion,
      scrollToY,
    ]);

    if (prefersReducedMotion) {
      return (
        <section
          ref={sectionRef}
          id="other-world"
          aria-label="Welcome to my other world"
          data-testid="other-world-section"
          data-trigger-step="story"
          className="relative w-full bg-[#FCFCFB]"
        >
          <div className="sr-only">
            <h2>
              {OTHER_WORLD_COPY.leftLine1} {OTHER_WORLD_COPY.rightLine1}{' '}
              {OTHER_WORLD_COPY.leftLine2} {OTHER_WORLD_COPY.rightLine2}
            </h2>
            <p>
              {OTHER_WORLD_COPY.leftSubtitle} {OTHER_WORLD_COPY.rightSubtitle}
            </p>
          </div>

          <div
            data-testid="other-world-desk-stage"
            className="w-full h-[100dvh] min-h-screen overflow-hidden flex items-center justify-center pointer-events-none select-none"
          >
            <OtherWorldDeskSvg
              svgRef={svgRef}
              deskGroupRef={deskGroupRef}
              sceneTextRef={sceneTextRef}
              showSceneText
              compactLayout={compactLayout}
              viewBox={restingViewBox}
              className="w-full h-full block"
            />
          </div>

          <div className="relative w-full min-h-[100dvh] overflow-hidden flex items-center justify-center py-12">
            <PhotoWallCarousel
              viewportWidth={viewport.width}
              viewportHeight={viewport.height}
              staticMode
            />
            <div className="relative z-20 w-full pointer-events-none">
              <AboutSection
                sectionId="other-world-about"
                variant="frosted-overlay"
              />
            </div>
          </div>
        </section>
      );
    }

    return (
      <section
        ref={sectionRef}
        id="other-world"
        aria-label="Welcome to my other world"
        data-testid="other-world-section"
        data-trigger-step="resting"
        data-animating="false"
        data-stage-locked="false"
        data-intro-t="0.000"
        data-exit-t="0.000"
        data-zoom-progress="0.000"
        data-stage-phase="zoom"
        className="relative w-full h-[100dvh] min-h-screen overflow-hidden bg-[#FCFCFB]"
      >
        <div className="sr-only">
          <h2>
            {OTHER_WORLD_COPY.leftLine1} {OTHER_WORLD_COPY.rightLine1}{' '}
            {OTHER_WORLD_COPY.leftLine2} {OTHER_WORLD_COPY.rightLine2}
          </h2>
          <p>
            {OTHER_WORLD_COPY.leftSubtitle} {OTHER_WORLD_COPY.rightSubtitle}
          </p>
        </div>

        <div
          ref={stageRef}
          data-testid="other-world-desk-stage"
          className="relative w-full h-full overflow-hidden flex items-center justify-center select-none"
        >
          {/* Back layer: Full-screen crisp moving carousel of 100x100 solid grey iOS-squircle photo tiles */}
          <PhotoWallCarousel
            wallRef={photoWallRef}
            viewportWidth={viewport.width}
            viewportHeight={viewport.height}
            hoverEnabled={photoWallHoverEnabled}
          />

          {/* Middle layer: Monochrome desk illustration with transparent window cutout inside monitor square */}
          <OtherWorldDeskSvg
            svgRef={svgRef}
            deskGroupRef={deskGroupRef}
            sceneTextRef={sceneTextRef}
            windowVeilRef={windowVeilRef}
            enableWindowCutout
            showSceneText
            compactLayout={compactLayout}
            viewBox={restingViewBox}
            className="relative z-10 w-full h-full block pointer-events-none"
          />

          {/* Front layer: Centered About me card rising in sync with window zoom -> smooth upward exit */}
          <div
            ref={aboutStageWrapRef}
            data-testid="other-world-about-stage"
            data-card-interactive="false"
            className="absolute inset-0 z-20 flex items-center justify-center will-change-[transform,opacity] select-text pointer-events-none"
            style={{
              opacity: 0,
              visibility: 'hidden',
            }}
          >
            <AboutSection
              sectionId="other-world-about"
              variant="frosted-overlay"
            />
          </div>
        </div>
      </section>
    );
  },
);
