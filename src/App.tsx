/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { PHOTO_WALL_IMAGES } from './components/home/PhotoWall';
import { SELECTED_WORK_PROJECTS } from './components/home/SelectedWork';
import { DynamicNavbar } from './components/layout/DynamicNavbar';
import { CvSideDrawer } from './components/layout/CvSideDrawer';
import { FloatingCvPeek } from './components/layout/FloatingCvPeek';
import { SiteFooter } from './components/layout/SiteFooter';
import { EdgeRouteArrows } from './components/transition/EdgeRouteArrows';
import {
  PageTransitionStage,
  type ActiveTransitionState,
} from './components/transition/PageTransitionStage';
import { PORTFOLIO_COPY, type NavLinkItem } from './config/portfolio';
import {
  CASE_STUDY_REDIRECTS,
  CASE_STUDY_SLUGS,
  getCaseStudyEntry,
} from './pages/case-studies';
import { Home } from './pages/Home';
import { Playground } from './pages/Playground';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { scheduleIdleImagePreload } from './utils/imagePreloader';
import {
  computeSectionScrollY,
  createCaseStudyRoute,
  extractCaseStudyId,
  getRoutePath,
  getSectionScrollOffsetPx,
  isCaseStudyRoute,
  PAGE_TRANSITION_TIMING,
  parseAppRouteFromLocation,
  resolveAboutNavAction,
  type AppRouteId,
  type PortfolioRouteId,
} from './utils/pageTransition';

// Loaded on demand when the visitor opens the contact modal
const ContactSheet = lazy(() => import('./components/layout/ContactSheet'));

const VALID_PROJECT_IDS = CASE_STUDY_SLUGS;

export default function App() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [currentRoute, setCurrentRoute] = useState<AppRouteId>(() =>
    typeof window !== 'undefined'
      ? parseAppRouteFromLocation(
          window.location.pathname,
          VALID_PROJECT_IDS,
          CASE_STUDY_REDIRECTS,
        )
      : 'work',
  );
  const [transition, setTransition] = useState<ActiveTransitionState | null>(null);
  const [contactOpen, setContactOpen] = useState(false);
  const [cvDrawerOpen, setCvDrawerOpen] = useState(false);
  const [cvAutoPrintRequestId, setCvAutoPrintRequestId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [aboutZoomRequestId, setAboutZoomRequestId] = useState<number | null>(null);
  const [releaseOtherWorldLockSeq, setReleaseOtherWorldLockSeq] = useState(0);

  const noticeTimerRef = useRef<number | null>(null);
  const transitionTimersRef = useRef<number[]>([]);
  const transitionSeqRef = useRef(0);
  const aboutZoomSeqRef = useRef(0);
  const cvAutoPrintSeqRef = useRef(0);
  const pendingAboutZoomAfterRouteRef = useRef(false);
  const currentRouteRef = useRef<AppRouteId>(currentRoute);
  const transitionRef = useRef<ActiveTransitionState | null>(transition);
  const pendingScrollTargetRef = useRef<string | null>(null);

  currentRouteRef.current = currentRoute;
  transitionRef.current = transition;

  const requestOtherWorldAutoZoom = useCallback(() => {
    aboutZoomSeqRef.current += 1;
    setAboutZoomRequestId(aboutZoomSeqRef.current);
  }, []);

  const consumeOtherWorldAutoZoom = useCallback(() => {
    setAboutZoomRequestId(null);
  }, []);

  const releaseOtherWorldLock = useCallback(() => {
    setReleaseOtherWorldLockSeq((prev) => prev + 1);
  }, []);

  const clearTransitionTimers = useCallback(() => {
    for (const id of transitionTimersRef.current) {
      window.clearTimeout(id);
    }
    transitionTimersRef.current = [];
  }, []);

  // Pause inertial wheel capture whenever any modal/dialog or page transition is active
  const smoothScroll = useSmoothScroll(
    contactOpen || cvDrawerOpen || transition !== null,
  );

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 2800);
  }, []);

  // Silently preload & GPU-decode below-the-fold work thumbnails, CV sheet, and all 40 photo wall tiles during idle time
  useEffect(() => {
    return scheduleIdleImagePreload([
      ...SELECTED_WORK_PROJECTS.map((project) => ({
        sourceUrl: project.thumbnailSrc,
        targetWidthPx: 560,
      })),
      {
        sourceUrl: PORTFOLIO_COPY.resumePreviewImageUrl,
        targetWidthPx: 464,
      },
      ...PHOTO_WALL_IMAGES.map((photoUrl) => ({
        sourceUrl: photoUrl,
        targetWidthPx: 100,
        format: 'thumb' as const,
      })),
    ]);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
      clearTransitionTimers();
    };
  }, [clearTransitionTimers]);

  const navigateToRoute = useCallback(
    (
      targetRoute: AppRouteId,
      options?: { skipPushState?: boolean; targetSectionId?: string },
    ) => {
      if (transitionRef.current !== null) return;
      const fromRoute = currentRouteRef.current;
      if (fromRoute === targetRoute) return;

      setContactOpen(false);
      setCvDrawerOpen(false);

      if (!options?.skipPushState && typeof window !== 'undefined') {
        const nextPath = getRoutePath(targetRoute);
        if (window.location.pathname !== nextPath) {
          window.history.pushState({ route: targetRoute }, '', nextPath);
        }
      }

      clearTransitionTimers();
      transitionSeqRef.current += 1;
      const seqId = transitionSeqRef.current;
      const exitScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
      const targetSectionId = options?.targetSectionId;

      if (prefersReducedMotion) {
        setTransition({
          id: seqId,
          fromRoute,
          toRoute: targetRoute,
          exitScrollY,
          targetSectionId,
          phase: 'reduced-crossfade',
        });

        const finishId = window.setTimeout(() => {
          pendingScrollTargetRef.current = targetSectionId ?? '__top__';
          setCurrentRoute(targetRoute);
          setTransition(null);
        }, PAGE_TRANSITION_TIMING.reducedCrossfadeMs);

        transitionTimersRef.current = [finishId];
        return;
      }

      // Phase 1: Zoom out current page
      setTransition({
        id: seqId,
        fromRoute,
        toRoute: targetRoute,
        exitScrollY,
        targetSectionId,
        phase: 'zoom-out',
      });

      // Phase 2: Incoming page glides straight up at 0.80 scale
      const phase2Timer = window.setTimeout(() => {
        setTransition((prev) =>
          prev && prev.id === seqId ? { ...prev, phase: 'slide-up' } : prev,
        );
      }, PAGE_TRANSITION_TIMING.phase2StartMs);

      // Phase 3: Incoming page content resolves top-to-bottom blur-in
      const phase3Timer = window.setTimeout(() => {
        setTransition((prev) =>
          prev && prev.id === seqId ? { ...prev, phase: 'blur-in' } : prev,
        );
      }, PAGE_TRANSITION_TIMING.phase3StartMs);

      // Phase 4: Incoming page zooms 0.80 -> 1.0, radius 24px -> 0, nav settles & updates
      const phase4Timer = window.setTimeout(() => {
        setTransition((prev) =>
          prev && prev.id === seqId ? { ...prev, phase: 'zoom-in' } : prev,
        );
      }, PAGE_TRANSITION_TIMING.phase4StartMs);

      // Transition settles into full-bleed normal document flow
      const completeTimer = window.setTimeout(() => {
        pendingScrollTargetRef.current = targetSectionId ?? '__top__';
        setCurrentRoute(targetRoute);
        setTransition(null);
      }, PAGE_TRANSITION_TIMING.totalDurationMs);

      transitionTimersRef.current = [
        phase2Timer,
        phase3Timer,
        phase4Timer,
        completeTimer,
      ];
    },
    [clearTransitionTimers, prefersReducedMotion],
  );

  // Immediately sync scroll position before paint once a route transition settles into document flow
  useLayoutEffect(() => {
    if (transition !== null) return;
    const pendingTarget = pendingScrollTargetRef.current;
    const shouldTriggerAboutZoom = pendingAboutZoomAfterRouteRef.current;
    if (!pendingTarget && !shouldTriggerAboutZoom) return;
    pendingScrollTargetRef.current = null;
    pendingAboutZoomAfterRouteRef.current = false;

    if (pendingTarget === '__top__' || !pendingTarget) {
      smoothScroll.jumpToY(0);
    } else {
      const sectionEl = document.getElementById(pendingTarget);
      if (sectionEl) {
        const sectionDocTop = sectionEl.getBoundingClientRect().top + window.scrollY;
        smoothScroll.jumpToY(
          computeSectionScrollY(sectionDocTop, getSectionScrollOffsetPx(pendingTarget)),
        );
      } else {
        smoothScroll.jumpToY(0);
      }
    }

    if (shouldTriggerAboutZoom) {
      requestOtherWorldAutoZoom();
    }
  }, [currentRoute, requestOtherWorldAutoZoom, smoothScroll, transition]);

  // Redirect legacy /work/<old-slug> URLs to their canonical /work/<new-slug> path on initial load
  useEffect(() => {
    const expectedPath = getRoutePath(currentRouteRef.current);
    const cleanCurrentPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (cleanCurrentPath.startsWith('/work/') && cleanCurrentPath !== expectedPath) {
      window.history.replaceState(null, '', expectedPath);
    }
  }, []);

  // Sync browser Back/Forward with the same 4-phase page-as-card transition
  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = parseAppRouteFromLocation(
        window.location.pathname,
        VALID_PROJECT_IDS,
        CASE_STUDY_REDIRECTS,
      );
      const expectedPath = getRoutePath(nextRoute);
      const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (cleanPath.startsWith('/work/') && cleanPath !== expectedPath) {
        window.history.replaceState(null, '', expectedPath);
      }
      const returningFromCaseStudyToWork =
        isCaseStudyRoute(currentRouteRef.current) && nextRoute === 'work';
      navigateToRoute(nextRoute, {
        skipPushState: true,
        targetSectionId: returningFromCaseStudyToWork ? 'work' : undefined,
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [navigateToRoute]);

  const handleOpenContact = useCallback(() => setContactOpen(true), []);
  const handleCloseContact = useCallback(() => setContactOpen(false), []);
  const handleOpenCvDrawer = useCallback(() => {
    setCvAutoPrintRequestId(null);
    setCvDrawerOpen(true);
  }, []);
  const handleCloseCvDrawer = useCallback(() => {
    setCvDrawerOpen(false);
    setCvAutoPrintRequestId(null);
  }, []);
  const handleConsumeCvAutoPrint = useCallback(() => {
    setCvAutoPrintRequestId(null);
  }, []);

  const handleOpenCaseStudy = useCallback(
    (projectId: string) => {
      navigateToRoute(createCaseStudyRoute(projectId));
    },
    [navigateToRoute],
  );

  const handleSelectNavLink = useCallback(
    (item: NavLinkItem) => {
      if (item.id === 'work') {
        if (currentRouteRef.current === 'work') {
          releaseOtherWorldLock();
          const sectionEl = document.getElementById('work');
          if (sectionEl) {
            const targetY = Math.max(
              0,
              sectionEl.getBoundingClientRect().top + window.scrollY - 76,
            );
            smoothScroll.scrollToY(targetY);
            return;
          }
        }
        navigateToRoute('work');
        return;
      }

      if (item.id === 'about') {
        const action = resolveAboutNavAction(currentRouteRef.current);
        if (action.type === 'scroll-and-zoom-other-world') {
          requestOtherWorldAutoZoom();
          return;
        }
        pendingAboutZoomAfterRouteRef.current = true;
        navigateToRoute(action.targetRoute, {
          targetSectionId: action.targetSectionId,
        });
        return;
      }

      if (item.id === 'workflow') {
        navigateToRoute('workflow');
      }
    },
    [
      navigateToRoute,
      releaseOtherWorldLock,
      requestOtherWorldAutoZoom,
      smoothScroll,
    ],
  );

  const handleBrandClick = useCallback(() => {
    if (currentRouteRef.current !== 'work') {
      navigateToRoute('work');
      return;
    }
    releaseOtherWorldLock();
    smoothScroll.scrollToY(0);
  }, [navigateToRoute, releaseOtherWorldLock, smoothScroll]);

  const handleResumeClick = useCallback(() => {
    cvAutoPrintSeqRef.current += 1;
    setCvAutoPrintRequestId(cvAutoPrintSeqRef.current);
    setCvDrawerOpen(true);
  }, []);

  // Nav pills update to target route during Phase 4 (zoom-in) or reduced-crossfade; dim+blur during Phases 1-3
  const navDimmed =
    transition !== null &&
    transition.phase !== 'zoom-in' &&
    transition.phase !== 'reduced-crossfade';

  const displayedAppRoute: AppRouteId =
    transition &&
    (transition.phase === 'zoom-in' || transition.phase === 'reduced-crossfade')
      ? transition.toRoute
      : currentRoute;

  const isViewingCaseStudy = isCaseStudyRoute(displayedAppRoute);
  const topLevelNavRoute: PortfolioRouteId = isCaseStudyRoute(displayedAppRoute)
    ? 'work'
    : displayedAppRoute;

  // Hide global top/bottom nav & edge arrows on case study pages
  const hideGlobalChrome =
    isViewingCaseStudy ||
    (transition !== null &&
      isCaseStudyRoute(transition.toRoute) &&
      transition.phase === 'zoom-in');

  const renderFooter = useCallback(
    () => <SiteFooter onCopyNotice={showNotice} />,
    [showNotice],
  );

  const renderPage = useCallback(
    (route: AppRouteId) => {
      const caseStudyId = extractCaseStudyId(route);
      if (caseStudyId) {
        const { Component: CaseStudyComponent } = getCaseStudyEntry(caseStudyId);
        return (
          <CaseStudyComponent
            onBackToWork={() => navigateToRoute('work', { targetSectionId: 'work' })}
            onOpenNextProject={handleOpenCaseStudy}
            onScrollToY={smoothScroll.scrollToY}
          />
        );
      }

      if (route === 'workflow') {
        return (
          <>
            <Playground
              onSayHi={handleOpenContact}
              onGoToWork={() => navigateToRoute('work')}
              subscribeScrollProgress={smoothScroll.subscribe}
              scrollToY={smoothScroll.scrollToY}
            />
            {renderFooter()}
          </>
        );
      }

      return (
        <Home
          onSayHi={handleOpenContact}
          onResumeClick={handleResumeClick}
          onOpenCaseStudy={handleOpenCaseStudy}
          onCopyNotice={showNotice}
          subscribeScrollProgress={smoothScroll.subscribe}
          scrollToY={smoothScroll.scrollToY}
          jumpToY={smoothScroll.jumpToY}
          notifyScrollIntent={smoothScroll.notifyScrollIntent}
          autoZoomRequestId={transition === null ? aboutZoomRequestId : null}
          onConsumeAutoZoomRequest={consumeOtherWorldAutoZoom}
          releaseLockSeq={releaseOtherWorldLockSeq}
        />
      );
    },
    [
      aboutZoomRequestId,
      consumeOtherWorldAutoZoom,
      handleOpenCaseStudy,
      handleOpenContact,
      handleResumeClick,
      navigateToRoute,
      releaseOtherWorldLockSeq,
      renderFooter,
      showNotice,
      smoothScroll.jumpToY,
      smoothScroll.notifyScrollIntent,
      smoothScroll.scrollToY,
      smoothScroll.subscribe,
      transition,
    ],
  );

  return (
    <div
      className={[
        'min-h-screen text-[#111111] flex flex-col',
        isViewingCaseStudy ? 'bg-white' : 'bg-[#FCFCFB]',
      ].join(' ')}
    >
      {!hideGlobalChrome && (
        <DynamicNavbar
          activeLink={topLevelNavRoute}
          isDimmed={navDimmed}
          onSelectNavLink={handleSelectNavLink}
          onOpenContact={handleOpenContact}
          onBrandClick={handleBrandClick}
          subscribeScrollProgress={smoothScroll.subscribe}
        />
      )}

      <main className="flex-1">
        <PageTransitionStage
          currentRoute={currentRoute}
          transition={transition}
          reducedMotion={prefersReducedMotion}
          renderPage={renderPage}
        />
      </main>

      {!hideGlobalChrome && (
        <FloatingCvPeek
          isDimmed={navDimmed}
          isDrawerOpen={cvDrawerOpen}
          onOpenCvDrawer={handleOpenCvDrawer}
        />
      )}

      {!hideGlobalChrome && (
        <EdgeRouteArrows
          currentRoute={topLevelNavRoute}
          disabled={transition !== null || contactOpen || cvDrawerOpen}
          reducedMotion={prefersReducedMotion}
          onSelectRoute={(route) => navigateToRoute(route)}
        />
      )}

      <CvSideDrawer
        open={cvDrawerOpen}
        onClose={handleCloseCvDrawer}
        reducedMotion={prefersReducedMotion}
        autoPrintRequestId={cvAutoPrintRequestId}
        onConsumeAutoPrint={handleConsumeCvAutoPrint}
      />

      {contactOpen && (
        <Suspense fallback={null}>
          <ContactSheet open={contactOpen} onClose={handleCloseContact} />
        </Suspense>
      )}

      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4"
      >
        {notice && (
          <div className="pointer-events-auto rounded-full bg-[#1D1D1F]/92 backdrop-blur-md text-white text-s font-medium px-4 py-2.5 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.28)] animate-sheet-reveal">
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}
