/**
 * Pure route & 4-phase page-as-card transition timing specification.
 * Total sequence duration: ~1.42s (1.3s - 1.5s target).
 */

export type PortfolioRouteId = 'work' | 'workflow';
export type CaseStudyRouteId = `case-study:${string}`;
export type CmsRouteId = 'cms';
export type AppRouteId = PortfolioRouteId | CaseStudyRouteId | CmsRouteId;

export interface RouteDefinition {
  readonly id: PortfolioRouteId;
  readonly label: string;
  readonly path: string;
}

export const PORTFOLIO_ROUTES: readonly RouteDefinition[] = [
  { id: 'work', label: 'Work', path: '/' },
  { id: 'workflow', label: 'Playground', path: '/playground' },
] as const;

export function createCaseStudyRoute(projectId: string): CaseStudyRouteId {
  return `case-study:${projectId}`;
}

export function isCaseStudyRoute(route: AppRouteId): route is CaseStudyRouteId {
  return route.startsWith('case-study:');
}

export function isCmsRoute(route: AppRouteId): route is CmsRouteId {
  return route === 'cms';
}

export function extractCaseStudyId(route: AppRouteId): string | null {
  if (!isCaseStudyRoute(route)) return null;
  return route.slice('case-study:'.length);
}

export type EnterScrollTarget = 'top' | 'work';

export const WORK_SECTION_NAV_OFFSET_PX = 76;

export function computeSectionTargetScrollY(
  sectionOffsetTopPx: number,
  navbarOffsetPx: number = WORK_SECTION_NAV_OFFSET_PX,
): number {
  return Math.max(0, Math.round(sectionOffsetTopPx - navbarOffsetPx));
}

export function resolveDefaultEnterScrollTarget(
  fromRoute: AppRouteId,
  toRoute: AppRouteId,
): EnterScrollTarget {
  if (isCaseStudyRoute(fromRoute) && toRoute === 'work') {
    return 'work';
  }
  return 'top';
}

export const SELECTED_WORK_SCROLL_OFFSET_PX = 76;

/** Returns the top clearance offset for a target section (0px for full-viewport #other-world, 76px for standard sections). */
export function getSectionScrollOffsetPx(sectionId?: string): number {
  if (sectionId === 'other-world') return 0;
  return SELECTED_WORK_SCROLL_OFFSET_PX;
}

export type AboutNavAction =
  | { readonly type: 'scroll-and-zoom-other-world' }
  | {
      readonly type: 'navigate-and-zoom-other-world';
      readonly targetRoute: 'work';
      readonly targetSectionId: 'other-world';
    };

/** Resolves clicking "About" in navigation: moves to #other-world and triggers the zoom animation. */
export function resolveAboutNavAction(currentRoute: AppRouteId): AboutNavAction {
  if (currentRoute === 'work') {
    return { type: 'scroll-and-zoom-other-world' };
  }
  return {
    type: 'navigate-and-zoom-other-world',
    targetRoute: 'work',
    targetSectionId: 'other-world',
  };
}

/** Computes the clamped document scrollY so a section aligns cleanly at its target offset. */
export function computeSectionScrollY(
  sectionTopPx: number,
  headerOffsetPx: number = SELECTED_WORK_SCROLL_OFFSET_PX,
): number {
  if (!Number.isFinite(sectionTopPx) || !Number.isFinite(headerOffsetPx)) {
    return 0;
  }
  return Math.max(0, Math.round(sectionTopPx - headerOffsetPx));
}

export function getRoutePath(route: AppRouteId): string {
  if (route === 'cms') return '/cms';
  const caseId = extractCaseStudyId(route);
  if (caseId) return `/work/${caseId}`;
  const found = PORTFOLIO_ROUTES.find((r) => r.id === route);
  return found ? found.path : '/';
}

export type TransitionPhase =
  | 'idle'
  | 'zoom-out'
  | 'slide-up'
  | 'blur-in'
  | 'zoom-in'
  | 'reduced-crossfade';

export const PAGE_TRANSITION_TIMING = {
  /** Phase 1: current page scales 1 -> 0.80, radius 0 -> 24px (0 -> 0.50s) */
  phase1StartMs: 0,
  phase1DurationMs: 500,

  /** Phase 2: incoming page glides straight up from below viewport at scale 0.80 (0.44s -> 1.08s) */
  phase2StartMs: 440,
  phase2DurationMs: 640,

  /** Phase 3: incoming page content resolves blur(8px)->0 & opacity 0->1, overlapping Phase 2 (0.86s -> ~1.68s) */
  phase3StartMs: 860,
  phase3StaggerMs: 70,
  phase3ElementDurationMs: 680,

  /** Phase 4: incoming page scales 0.80 -> 1.0, radius 24px -> 0 with ultra-soft landing (1.42s -> 2.14s) */
  phase4StartMs: 1420,
  phase4DurationMs: 720,

  /** Total sequence duration (~2.14s) */
  totalDurationMs: 2140,

  /** Reduced motion fallback: simple 200ms crossfade */
  reducedCrossfadeMs: 200,

  /** Card geometry */
  scaledCardScale: 0.8,
  scaledCardRadiusPx: 24,
} as const;

export const PAGE_TRANSITION_EASINGS = {
  zoomOut: [0.45, 0, 0.2, 1] as const,
  slideUp: [0.19, 1, 0.22, 1] as const,
  blurIn: [0.22, 1, 0.36, 1] as const,
  zoomIn: [0.16, 1, 0.3, 1] as const,
} as const;

/** Returns cyclic previous and next routes for edge arrow navigation. */
export function getAdjacentRoutes(
  current: PortfolioRouteId,
): { prev: RouteDefinition; next: RouteDefinition } {
  const index = PORTFOLIO_ROUTES.findIndex((r) => r.id === current);
  const safeIndex = index === -1 ? 0 : index;
  const total = PORTFOLIO_ROUTES.length;
  const prev = PORTFOLIO_ROUTES[(safeIndex - 1 + total) % total];
  const next = PORTFOLIO_ROUTES[(safeIndex + 1) % total];
  return { prev, next };
}

/** Computes Phase 3 reveal delay in seconds for a top-to-bottom staggered element index. */
export function getRevealDelaySec(elementIndex: number): number {
  const clampedIdx = Math.max(0, Math.min(14, elementIndex));
  return (
    (PAGE_TRANSITION_TIMING.phase3StartMs +
      clampedIdx * PAGE_TRANSITION_TIMING.phase3StaggerMs) /
    1000
  );
}

/** Determines whether the pointer is inside the left or right viewport edge affordance zone. */
export function computeEdgeHoverSide(
  clientX: number,
  viewportWidth: number,
  thresholdPx: number = 96,
): 'left' | 'right' | null {
  if (viewportWidth < 640) return null;
  if (clientX <= thresholdPx) return 'left';
  if (clientX >= viewportWidth - thresholdPx) return 'right';
  return null;
}

/** Maps a pathname cleanly to a top-level PortfolioRouteId. */
export function parseRouteFromLocation(pathname: string): PortfolioRouteId {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/playground' || clean === '/workflow') return 'workflow';
  return 'work';
}

/** Maps any pathname (including /cms and /work/:projectId) cleanly to an AppRouteId. */
export function parseAppRouteFromLocation(
  pathname: string,
  validProjectIds?: readonly string[],
): AppRouteId {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/cms') {
    return 'cms';
  }
  if (clean.startsWith('/work/')) {
    const slug = clean.slice('/work/'.length);
    if (slug && (!validProjectIds || validProjectIds.includes(slug))) {
      return createCaseStudyRoute(slug);
    }
  }
  return parseRouteFromLocation(pathname);
}
