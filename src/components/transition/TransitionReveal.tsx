import { createContext, memo, useContext, type ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  getRevealDelaySec,
  PAGE_TRANSITION_EASINGS,
  PAGE_TRANSITION_TIMING,
} from '../../utils/pageTransition';

export interface PageCardContextValue {
  /** 'incoming' triggers Phase 3 staggered blur-in; 'idle' and 'outgoing' stay crisp & settled */
  readonly role: 'idle' | 'incoming' | 'outgoing';
  readonly reducedMotion: boolean;
}

export const PageCardContext = createContext<PageCardContextValue>({
  role: 'idle',
  reducedMotion: false,
});

interface TransitionRevealProps {
  /** Top-to-bottom stagger order (0 = hero/heading, 1..n = body lines, then buttons/icons) */
  index: number;
  /** 'button' starts as a pale washed-out ghost and resolves to solid full contrast */
  variant?: 'default' | 'button';
  className?: string;
  children: ReactNode;
}

/**
 * Phase 3 staggered blur-in reveal wrapper.
 * While an incoming page slides up at 0.80 scale, elements start blurred/washed-out
 * and resolve top-to-bottom (50ms stagger, 450ms duration) from blur(8px)+opacity 0 to crisp.
 */
export const TransitionReveal = memo(function TransitionReveal({
  index,
  variant = 'default',
  className = '',
  children,
}: TransitionRevealProps) {
  const { role, reducedMotion } = useContext(PageCardContext);

  // Only animate on genuinely incoming cards during a full 4-phase transition
  if (role !== 'incoming' || reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const delaySec = getRevealDelaySec(index);
  const durationSec = PAGE_TRANSITION_TIMING.phase3ElementDurationMs / 1000;

  const initialState =
    variant === 'button'
      ? {
          opacity: 0.14,
          filter: 'blur(6px) contrast(0.55) brightness(1.3)',
          y: 9,
        }
      : {
          opacity: 0,
          filter: 'blur(8px)',
          y: 12,
        };

  const resolvedState =
    variant === 'button'
      ? {
          opacity: 1,
          filter: 'blur(0px) contrast(1) brightness(1)',
          y: 0,
        }
      : {
          opacity: 1,
          filter: 'blur(0px)',
          y: 0,
        };

  return (
    <motion.div
      data-transition-reveal={index}
      initial={initialState}
      animate={resolvedState}
      transition={{
        delay: delaySec,
        duration: durationSec,
        ease: PAGE_TRANSITION_EASINGS.blurIn,
      }}
      style={{ willChange: 'transform, opacity, filter' }}
      className={className}
    >
      {children}
    </motion.div>
  );
});
