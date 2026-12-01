import { memo, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  computeSectionScrollY,
  getSectionScrollOffsetPx,
  isCaseStudyRoute,
  PAGE_TRANSITION_EASINGS,
  PAGE_TRANSITION_TIMING,
  type AppRouteId,
  type TransitionPhase,
} from '../../utils/pageTransition';
import { TransitionBackdrop } from './TransitionBackdrop';
import { PageCardContext } from './TransitionReveal';

export interface ActiveTransitionState {
  readonly id: number;
  readonly fromRoute: AppRouteId;
  readonly toRoute: AppRouteId;
  readonly exitScrollY: number;
  readonly targetSectionId?: string;
  readonly phase: TransitionPhase;
}

/** Walks offsetParent chain to compute unscaled CSS pixel top relative to container (immune to scale transforms). */
function getUnscaledOffsetTop(el: HTMLElement, container: HTMLElement): number {
  let top = 0;
  let current: HTMLElement | null = el;
  while (current && current !== container) {
    top += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }
  return top;
}

interface PageTransitionStageProps {
  currentRoute: AppRouteId;
  transition: ActiveTransitionState | null;
  reducedMotion: boolean;
  renderPage: (route: AppRouteId) => ReactNode;
}

/**
 * Full-page-as-card 4-phase transition orchestrator:
 * - At rest (transition === null): renders the active page in normal full-bleed document flow
 *   so native scrolling & position: sticky sections work seamlessly.
 * - During transition:
 *   - Phase 1 (0 -> 0.30s): outgoing page zooms out 1 -> 0.80, radius 0 -> 24px over mixed-pixel backdrop.
 *   - Phase 2 (0.30 -> 0.62s): incoming page (already 0.80 scale, 24px radius) slides straight up
 *     from translateY(100%) to cover the stationary outgoing page.
 *   - Phase 3 (0.50 -> 1.00s): incoming page content resolves top-to-bottom via TransitionReveal.
 *   - Phase 4 (0.92 -> 1.42s): incoming page zooms 0.80 -> 1.0 and radius 24px -> 0 to full-bleed.
 * - Respects prefers-reduced-motion with a simple 200ms crossfade.
 */
export const PageTransitionStage = memo(function PageTransitionStage({
  currentRoute,
  transition,
  reducedMotion,
  renderPage,
}: PageTransitionStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const incomingContentRef = useRef<HTMLDivElement>(null);

  // Lock body scroll during active fixed card transition so page doesn't jump underneath
  useEffect(() => {
    if (!transition) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [transition]);

  // Pre-position incoming card content to targetSectionId (e.g. #work) before first paint
  // so returning from a case study smoothly reveals Selected Work instead of Hero
  useLayoutEffect(() => {
    const contentEl = incomingContentRef.current;
    if (!contentEl) return;

    if (!transition?.targetSectionId) {
      contentEl.style.top = '0px';
      return;
    }

    const sectionEl = contentEl.querySelector<HTMLElement>(
      `#${CSS.escape(transition.targetSectionId)}`,
    );
    if (!sectionEl) {
      contentEl.style.top = '0px';
      return;
    }

    const unscaledTop = getUnscaledOffsetTop(sectionEl, contentEl);
    const maxOffset = Math.max(0, contentEl.scrollHeight - window.innerHeight);
    const sectionOffset = getSectionScrollOffsetPx(transition.targetSectionId);
    const targetOffset = Math.min(
      maxOffset,
      computeSectionScrollY(unscaledTop, sectionOffset),
    );
    contentEl.style.top = `${-targetOffset}px`;
  }, [transition?.id, transition?.targetSectionId]);

  // Resting full-bleed state — normal document flow, zero transform wrapper
  if (!transition) {
    return (
      <PageCardContext.Provider value={{ role: 'idle', reducedMotion }}>
        <div
          data-testid="page-card-active"
          data-route={currentRoute}
          data-transition-phase="idle"
          className={[
            'relative w-full min-h-screen',
            isCaseStudyRoute(currentRoute) ? 'bg-white' : 'bg-[#FCFCFB]',
          ].join(' ')}
        >
          {renderPage(currentRoute)}
        </div>
      </PageCardContext.Provider>
    );
  }

  // Reduced motion fallback: simple 200ms crossfade
  if (reducedMotion || transition.phase === 'reduced-crossfade') {
    const crossfadeSec = PAGE_TRANSITION_TIMING.reducedCrossfadeMs / 1000;
    return (
      <div
        ref={stageRef}
        data-testid="page-transition-stage"
        data-transition-phase="reduced-crossfade"
        className="fixed inset-0 z-20 overflow-hidden bg-[#FCFCFB]"
      >
        <PageCardContext.Provider value={{ role: 'outgoing', reducedMotion: true }}>
          <motion.div
            key={`out-${transition.id}`}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: crossfadeSec, ease: 'easeOut' }}
            className={[
              'absolute inset-0 overflow-hidden',
              isCaseStudyRoute(transition.fromRoute) ? 'bg-white' : 'bg-[#FCFCFB]',
            ].join(' ')}
          >
            <div
              className="relative w-full min-h-screen"
              style={{ top: -transition.exitScrollY }}
            >
              {renderPage(transition.fromRoute)}
            </div>
          </motion.div>
        </PageCardContext.Provider>

        <PageCardContext.Provider value={{ role: 'incoming', reducedMotion: true }}>
          <motion.div
            key={`in-${transition.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: crossfadeSec, ease: 'easeOut' }}
            className={[
              'absolute inset-0 overflow-hidden',
              isCaseStudyRoute(transition.toRoute) ? 'bg-white' : 'bg-[#FCFCFB]',
            ].join(' ')}
          >
            <div ref={incomingContentRef} className="relative w-full min-h-screen">
              {renderPage(transition.toRoute)}
            </div>
          </motion.div>
        </PageCardContext.Provider>
      </div>
    );
  }

  const {
    scaledCardScale,
    scaledCardRadiusPx,
    phase1DurationMs,
    phase2StartMs,
    phase2DurationMs,
    phase4StartMs,
    phase4DurationMs,
    totalDurationMs,
  } = PAGE_TRANSITION_TIMING;

  // Normalized keyframe timestamps [0..1] for the incoming card's unified 4-phase GPU timeline
  const t2Start = phase2StartMs / totalDurationMs;
  const t2End = (phase2StartMs + phase2DurationMs) / totalDurationMs;
  const t4Start = phase4StartMs / totalDurationMs;
  const t4End = (phase4StartMs + phase4DurationMs) / totalDurationMs;

  return (
    <div
      ref={stageRef}
      data-testid="page-transition-stage"
      data-transition-phase={transition.phase}
      data-from-route={transition.fromRoute}
      data-to-route={transition.toRoute}
      className="fixed inset-0 z-20 overflow-hidden"
    >
      {/* Persistent soft grey, white, and black mixed-pixels + halftone + cloud backdrop */}
      <TransitionBackdrop />

      {/* Outgoing Page Card — Phase 1: zooms out 1 -> 0.80, radius 0 -> 24px, then holds still underneath */}
      <PageCardContext.Provider value={{ role: 'outgoing', reducedMotion: false }}>
        <motion.div
          key={`outgoing-${transition.id}`}
          data-testid="page-card-outgoing"
          initial={{
            scale: 1,
            borderRadius: 0,
            opacity: 1,
          }}
          animate={{
            scale: scaledCardScale,
            borderRadius: scaledCardRadiusPx,
            opacity: 0.92,
          }}
          transition={{
            duration: phase1DurationMs / 1000,
            ease: PAGE_TRANSITION_EASINGS.zoomOut,
          }}
          style={{
            transformOrigin: '50% 50%',
            willChange: 'transform, border-radius, opacity',
            boxShadow:
              '0 32px 90px -24px rgba(17,17,17,0.20), 0 0 0 1px rgba(17,17,17,0.06)',
          }}
          className={[
            'pointer-events-none absolute inset-0 z-20 overflow-hidden',
            isCaseStudyRoute(transition.fromRoute) ? 'bg-white' : 'bg-[#FCFCFB]',
          ].join(' ')}
        >
          <div
            className="relative w-full min-h-screen"
            style={{ top: -transition.exitScrollY }}
          >
            {renderPage(transition.fromRoute)}
          </div>
        </motion.div>
      </PageCardContext.Provider>

      {/* Incoming Page Card — Phase 2: glides straight up at 0.80 scale; Phase 3: content blurs in; Phase 4: zooms 0.80 -> 1.0 */}
      <PageCardContext.Provider value={{ role: 'incoming', reducedMotion: false }}>
        <motion.div
          key={`incoming-${transition.id}`}
          data-testid="page-card-incoming"
          initial={{
            y: '104%',
            scale: scaledCardScale,
            borderRadius: scaledCardRadiusPx,
          }}
          animate={{
            y: ['104%', '104%', '0%', '0%', '0%'],
            scale: [
              scaledCardScale,
              scaledCardScale,
              scaledCardScale,
              scaledCardScale,
              1,
            ],
            borderRadius: [
              scaledCardRadiusPx,
              scaledCardRadiusPx,
              scaledCardRadiusPx,
              scaledCardRadiusPx,
              0,
            ],
          }}
          transition={{
            duration: totalDurationMs / 1000,
            times: [0, t2Start, t2End, t4Start, t4End],
            ease: [
              'linear',
              PAGE_TRANSITION_EASINGS.slideUp,
              'linear',
              PAGE_TRANSITION_EASINGS.zoomIn,
            ],
          }}
          style={{
            transformOrigin: '50% 50%',
            willChange: 'transform, border-radius',
          }}
          className={[
            'pointer-events-none absolute inset-0 z-30 overflow-hidden',
            isCaseStudyRoute(transition.toRoute) ? 'bg-white' : 'bg-[#FCFCFB]',
          ].join(' ')}
        >
          {/* GPU-composited card elevation hairline that melts seamlessly to 0 as card reaches full-bleed */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 1 }}
            animate={{ opacity: [1, 1, 1, 1, 0] }}
            transition={{
              duration: totalDurationMs / 1000,
              times: [0, t2Start, t2End, t4Start, t4End],
              ease: [
                'linear',
                'linear',
                'linear',
                PAGE_TRANSITION_EASINGS.zoomIn,
              ],
            }}
            style={{
              borderRadius: 'inherit',
              boxShadow:
                'inset 0 0 0 1px rgba(17,17,17,0.08), 0 36px 96px -22px rgba(17,17,17,0.26)',
              willChange: 'opacity',
            }}
            className="pointer-events-none absolute inset-0 z-50"
          />

          <div ref={incomingContentRef} className="relative w-full min-h-screen">
            {renderPage(transition.toRoute)}
          </div>
        </motion.div>
      </PageCardContext.Provider>
    </div>
  );
});
