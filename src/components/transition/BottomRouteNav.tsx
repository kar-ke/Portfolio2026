import { memo } from 'react';
import { motion } from 'motion/react';
import {
  PAGE_TRANSITION_EASINGS,
  PORTFOLIO_ROUTES,
  type PortfolioRouteId,
} from '../../utils/pageTransition';

interface BottomRouteNavProps {
  /** Displayed active route (updates to target route as Phase 4 zooms in) */
  activeRoute: PortfolioRouteId;
  /** True during Phases 1-3 so bottom nav dims to opacity ~0.4 & blur(2px) while staying in place */
  isDimmed: boolean;
  /** True while any route transition is in progress */
  isTransitioning: boolean;
  reducedMotion: boolean;
  onSelectRoute: (route: PortfolioRouteId) => void;
}

/**
 * Persistent floating bottom route dock.
 * Stays pinned in place during page transitions: dims (opacity 0.4) and blurs (2px) during
 * Phases 1-3, then smoothly returns to crisp full opacity with updated active pill in Phase 4.
 */
export const BottomRouteNav = memo(function BottomRouteNav({
  activeRoute,
  isDimmed,
  isTransitioning,
  reducedMotion,
  onSelectRoute,
}: BottomRouteNavProps) {
  return (
    <motion.nav
      aria-label="Page routes"
      data-testid="bottom-route-nav"
      data-dimmed={isDimmed ? 'true' : 'false'}
      data-active-route={activeRoute}
      animate={
        reducedMotion
          ? { opacity: 1, filter: 'blur(0px)' }
          : {
              opacity: isDimmed ? 0.4 : 1,
              filter: isDimmed ? 'blur(2px)' : 'blur(0px)',
            }
      }
      transition={{
        duration: isDimmed ? 0.28 : 0.42,
        ease: isDimmed
          ? PAGE_TRANSITION_EASINGS.zoomOut
          : PAGE_TRANSITION_EASINGS.zoomIn,
      }}
      className={[
        'fixed bottom-5 left-1/2 -translate-x-1/2 z-40',
        isTransitioning ? 'pointer-events-none' : 'pointer-events-auto',
      ].join(' ')}
    >
      <div
        className={[
          'inline-flex items-center gap-1 p-1.5 rounded-full select-none',
          'bg-white/94 backdrop-blur-2xl backdrop-saturate-[160%]',
          'border border-black/[0.08]',
          'shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_14px_34px_-10px_rgba(17,17,17,0.16),0_2px_8px_-2px_rgba(17,17,17,0.06)]',
        ].join(' ')}
      >
        {PORTFOLIO_ROUTES.map((route) => {
          const isActive = activeRoute === route.id;
          return (
            <button
              key={route.id}
              type="button"
              onClick={() => onSelectRoute(route.id)}
              aria-current={isActive ? 'page' : undefined}
              data-testid={`bottom-nav-${route.id}`}
              data-active={isActive ? 'true' : 'false'}
              className={[
                'relative inline-flex items-center justify-center h-[36px] px-4 sm:px-5 rounded-full',
                'text-[13px] sm:text-[13.5px] font-semibold tracking-[-0.01em] whitespace-nowrap cursor-pointer',
                'transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066CC]',
                isActive ? 'text-white' : 'text-[#3A3A3C] hover:text-[#111111]',
              ].join(' ')}
            >
              {isActive && (
                <motion.span
                  layoutId="bottom-route-active-pill"
                  transition={
                    reducedMotion
                      ? { duration: 0.15 }
                      : { duration: 0.42, ease: PAGE_TRANSITION_EASINGS.zoomIn }
                  }
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#111111] shadow-[0_2px_8px_rgba(17,17,17,0.2)]"
                />
              )}
              <span className="relative z-10">{route.label}</span>
            </button>
          );
        })}
      </div>
    </motion.nav>
  );
});
