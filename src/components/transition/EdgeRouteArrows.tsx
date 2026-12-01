import { memo, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import {
  computeEdgeHoverSide,
  getAdjacentRoutes,
  type PortfolioRouteId,
} from '../../utils/pageTransition';

interface EdgeRouteArrowsProps {
  currentRoute: PortfolioRouteId;
  disabled: boolean;
  reducedMotion: boolean;
  onSelectRoute: (route: PortfolioRouteId) => void;
}

/**
 * Separate edge hover affordance: while the pointer moves near the left or right viewport edge,
 * a crisp dark circular arrow button appears for navigating to the previous or next route.
 */
export const EdgeRouteArrows = memo(function EdgeRouteArrows({
  currentRoute,
  disabled,
  reducedMotion,
  onSelectRoute,
}: EdgeRouteArrowsProps) {
  const [hoverSide, setHoverSide] = useState<'left' | 'right' | null>(null);
  const [focusedSide, setFocusedSide] = useState<'left' | 'right' | null>(null);

  useEffect(() => {
    if (disabled) {
      setHoverSide(null);
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const targetEl = event.target as HTMLElement | null;
      if (targetEl?.closest('[data-testid="floating-cv-peek"]')) {
        setHoverSide((prev) => (prev === null ? prev : null));
        return;
      }
      const side = computeEdgeHoverSide(event.clientX, window.innerWidth, 96);
      setHoverSide((prev) => (prev === side ? prev : side));
    };

    const handlePointerLeave = () => {
      setHoverSide(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
    };
  }, [disabled]);

  const { prev, next } = getAdjacentRoutes(currentRoute);
  const showLeft = !disabled && (hoverSide === 'left' || focusedSide === 'left');
  const showRight = !disabled && (hoverSide === 'right' || focusedSide === 'right');

  return (
    <>
      <motion.button
        type="button"
        data-testid="edge-arrow-prev"
        data-visible={showLeft ? 'true' : 'false'}
        aria-label={`Previous page: ${prev.label}`}
        title={`Previous: ${prev.label}`}
        onClick={() => {
          setHoverSide(null);
          onSelectRoute(prev.id);
        }}
        onFocus={() => setFocusedSide('left')}
        onBlur={() => setFocusedSide(null)}
        initial={false}
        animate={{
          opacity: showLeft ? 1 : 0,
          x: showLeft ? 0 : -16,
          scale: showLeft ? 1 : 0.9,
        }}
        transition={
          reducedMotion
            ? { duration: 0.14 }
            : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
        }
        style={{ willChange: 'transform, opacity' }}
        className={[
          'fixed left-5 top-1/2 -translate-y-1/2 z-40 hidden sm:inline-flex items-center justify-center',
          'h-11 w-11 rounded-full bg-[#111111] text-white cursor-pointer',
          'shadow-[0_12px_28px_-8px_rgba(17,17,17,0.42)] ring-1 ring-white/15',
          'hover:bg-black active:scale-95',
          'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC]',
          showLeft ? 'pointer-events-auto' : 'pointer-events-none',
        ].join(' ')}
      >
        <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
      </motion.button>

      <motion.button
        type="button"
        data-testid="edge-arrow-next"
        data-visible={showRight ? 'true' : 'false'}
        aria-label={`Next page: ${next.label}`}
        title={`Next: ${next.label}`}
        onClick={() => {
          setHoverSide(null);
          onSelectRoute(next.id);
        }}
        onFocus={() => setFocusedSide('right')}
        onBlur={() => setFocusedSide(null)}
        initial={false}
        animate={{
          opacity: showRight ? 1 : 0,
          x: showRight ? 0 : 16,
          scale: showRight ? 1 : 0.9,
        }}
        transition={
          reducedMotion
            ? { duration: 0.14 }
            : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
        }
        style={{ willChange: 'transform, opacity' }}
        className={[
          'fixed right-5 top-1/2 -translate-y-1/2 z-40 hidden sm:inline-flex items-center justify-center',
          'h-11 w-11 rounded-full bg-[#111111] text-white cursor-pointer',
          'shadow-[0_12px_28px_-8px_rgba(17,17,17,0.42)] ring-1 ring-white/15',
          'hover:bg-black active:scale-95',
          'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC]',
          showRight ? 'pointer-events-auto' : 'pointer-events-none',
        ].join(' ')}
      >
        <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
      </motion.button>
    </>
  );
});
