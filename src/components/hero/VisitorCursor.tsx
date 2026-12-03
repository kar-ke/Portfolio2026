import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface VisitorCursorProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

/**
 * Independent Cursor B ("you") following the real visitor's mouse inside
 * the hero viewport. Desktop fine-pointer only; completely decoupled from
 * the scripted "karke" cursor and never intercepts real clicks or scrolling.
 */
const CURSOR_SE_OFFSET_PX = 20;
const ELASTIC_STIFFNESS = 165;
const ELASTIC_DAMPING = 16;

export function VisitorCursor({ containerRef }: VisitorCursorProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const cursorRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  const visibleRef = useRef(false);
  const initializedRef = useRef(false);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef({ vx: 0, vy: 0 });
  const lastFrameTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setEnabled(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!enabled || !container) return;

    const applyDom = () => {
      const el = cursorRef.current;
      if (!el) return;
      el.style.transform = `translate3d(${currentRef.current.x.toFixed(1)}px, ${currentRef.current.y.toFixed(1)}px, 0)`;
      el.style.opacity = visibleRef.current ? '1' : '0';
      el.dataset.visible = visibleRef.current ? 'true' : 'false';
    };

    const stopLoop = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameTimeRef.current = null;
    };

    const startLoop = () => {
      if (rafRef.current !== null) return;
      lastFrameTimeRef.current = null;
      const tick = (now: number) => {
        if (prefersReducedMotion) {
          currentRef.current.x = targetRef.current.x;
          currentRef.current.y = targetRef.current.y;
          velocityRef.current.vx = 0;
          velocityRef.current.vy = 0;
          applyDom();
          rafRef.current = null;
          lastFrameTimeRef.current = null;
          return;
        }

        const prevTime = lastFrameTimeRef.current;
        lastFrameTimeRef.current = now;
        const dt =
          prevTime === null
            ? 1 / 60
            : Math.min(0.032, Math.max(0.001, (now - prevTime) / 1000));

        const dx = targetRef.current.x - currentRef.current.x;
        const dy = targetRef.current.y - currentRef.current.y;

        const ax = dx * ELASTIC_STIFFNESS - velocityRef.current.vx * ELASTIC_DAMPING;
        const ay = dy * ELASTIC_STIFFNESS - velocityRef.current.vy * ELASTIC_DAMPING;

        velocityRef.current.vx += ax * dt;
        velocityRef.current.vy += ay * dt;
        currentRef.current.x += velocityRef.current.vx * dt;
        currentRef.current.y += velocityRef.current.vy * dt;
        applyDom();

        const dist = Math.hypot(
          targetRef.current.x - currentRef.current.x,
          targetRef.current.y - currentRef.current.y,
        );
        const speed = Math.hypot(velocityRef.current.vx, velocityRef.current.vy);

        if (dist < 0.15 && speed < 1.5) {
          currentRef.current.x = targetRef.current.x;
          currentRef.current.y = targetRef.current.y;
          velocityRef.current.vx = 0;
          velocityRef.current.vy = 0;
          applyDom();
          rafRef.current = null;
          lastFrameTimeRef.current = null;
          return;
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        visibleRef.current = false;
        applyDom();
        return;
      }

      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left + CURSOR_SE_OFFSET_PX;
      const y = event.clientY - rect.top + CURSOR_SE_OFFSET_PX;

      targetRef.current = { x, y };
      if (!initializedRef.current || !visibleRef.current) {
        currentRef.current = { x, y };
        velocityRef.current = { vx: 0, vy: 0 };
        initializedRef.current = true;
      }
      visibleRef.current = true;
      applyDom();
      startLoop();
    };

    const handlePointerLeave = () => {
      visibleRef.current = false;
      velocityRef.current = { vx: 0, vy: 0 };
      applyDom();
      stopLoop();
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    return () => {
      stopLoop();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [containerRef, enabled, prefersReducedMotion]);

  if (!enabled) {
    return null;
  }

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      data-testid="visitor-cursor"
      data-visible="false"
      style={{ opacity: 0, transform: 'translate3d(0px, 0px, 0)' }}
      className="pointer-events-none select-none absolute left-0 top-0 z-30 will-change-transform transition-opacity duration-200"
    >
      {/* Subtle, smaller Figma multiplayer pointer for the visitor ("you") */}
      <svg
        width="16.8"
        height="19.2"
        viewBox="0 0 17 19"
        fill="none"
        className="block drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.2)]"
      >
        <path
          d="M1.2 1.2L15.4 9.2L8.9 10.9L6.1 17.4L1.2 1.2Z"
          fill="#7C3AED"
          stroke="#FFFFFF"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>
      <span className="ml-[10.8px] -mt-[2.4px] inline-flex items-center rounded-[2.4px] rounded-tr-[6px] rounded-br-[6px] rounded-bl-[6px] bg-[#7C3AED] px-[8.4px] py-[1.8px] text-[12px] font-medium leading-[16.8px] tracking-[0.005em] text-white shadow-[0_2px_5px_rgba(0,0,0,0.16),0_1px_1.5px_rgba(0,0,0,0.08)]">
        you
      </span>
    </div>
  );
}
