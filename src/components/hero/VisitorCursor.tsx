import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface VisitorCursorProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

/**
 * Custom purple visitor cursor replacing the default OS cursor inside the
 * hero viewport, with the existing "you" tag smoothly trailing behind it.
 * Desktop fine-pointer only; completely decoupled from the scripted "karke"
 * cursor and never intercepts real clicks or scrolling.
 */
const ARROW_TIP_OFFSET_X = 1.3;
const ARROW_TIP_OFFSET_Y = 1.33;
const TAG_REST_OFFSET_X = 10.6;
const TAG_REST_OFFSET_Y = 17.2;
const ELASTIC_STIFFNESS = 165;
const ELASTIC_DAMPING = 16;
const CUSTOM_CURSOR_CLASS = 'hero-custom-cursor-active';

export function VisitorCursor({ containerRef }: VisitorCursorProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const arrowRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLSpanElement>(null);
  const [enabled, setEnabled] = useState(false);

  const visibleRef = useRef(false);
  const initializedRef = useRef(false);
  const lastClientRef = useRef<{ x: number; y: number } | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const tagTargetRef = useRef({ x: 0, y: 0 });
  const tagCurrentRef = useRef({ x: 0, y: 0 });
  const tagVelocityRef = useRef({ vx: 0, vy: 0 });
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

    const syncNativeCursorHidden = (hidden: boolean) => {
      container.classList.toggle(CUSTOM_CURSOR_CLASS, hidden);
    };

    const applyArrowDom = () => {
      const arrowEl = arrowRef.current;
      if (!arrowEl) return;
      const x = pointerRef.current.x - ARROW_TIP_OFFSET_X;
      const y = pointerRef.current.y - ARROW_TIP_OFFSET_Y;
      arrowEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      arrowEl.style.opacity = visibleRef.current ? '1' : '0';
      arrowEl.dataset.visible = visibleRef.current ? 'true' : 'false';
    };

    const applyTagDom = () => {
      const tagEl = tagRef.current;
      if (!tagEl) return;
      tagEl.style.transform = `translate3d(${tagCurrentRef.current.x.toFixed(1)}px, ${tagCurrentRef.current.y.toFixed(1)}px, 0)`;
      tagEl.style.opacity = visibleRef.current ? '1' : '0';
      tagEl.dataset.visible = visibleRef.current ? 'true' : 'false';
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
          tagCurrentRef.current.x = tagTargetRef.current.x;
          tagCurrentRef.current.y = tagTargetRef.current.y;
          tagVelocityRef.current.vx = 0;
          tagVelocityRef.current.vy = 0;
          applyTagDom();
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

        const dx = tagTargetRef.current.x - tagCurrentRef.current.x;
        const dy = tagTargetRef.current.y - tagCurrentRef.current.y;

        const ax = dx * ELASTIC_STIFFNESS - tagVelocityRef.current.vx * ELASTIC_DAMPING;
        const ay = dy * ELASTIC_STIFFNESS - tagVelocityRef.current.vy * ELASTIC_DAMPING;

        tagVelocityRef.current.vx += ax * dt;
        tagVelocityRef.current.vy += ay * dt;
        tagCurrentRef.current.x += tagVelocityRef.current.vx * dt;
        tagCurrentRef.current.y += tagVelocityRef.current.vy * dt;
        applyTagDom();

        const dist = Math.hypot(
          tagTargetRef.current.x - tagCurrentRef.current.x,
          tagTargetRef.current.y - tagCurrentRef.current.y,
        );
        const speed = Math.hypot(tagVelocityRef.current.vx, tagVelocityRef.current.vy);

        if (dist < 0.15 && speed < 1.5) {
          tagCurrentRef.current.x = tagTargetRef.current.x;
          tagCurrentRef.current.y = tagTargetRef.current.y;
          tagVelocityRef.current.vx = 0;
          tagVelocityRef.current.vy = 0;
          applyTagDom();
          rafRef.current = null;
          lastFrameTimeRef.current = null;
          return;
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const hideCursor = () => {
      visibleRef.current = false;
      tagVelocityRef.current = { vx: 0, vy: 0 };
      syncNativeCursorHidden(false);
      applyArrowDom();
      applyTagDom();
      stopLoop();
    };

    const updateFromClient = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      pointerRef.current = { x, y };
      const nextTagTarget = {
        x: x + TAG_REST_OFFSET_X,
        y: y + TAG_REST_OFFSET_Y,
      };
      tagTargetRef.current = nextTagTarget;

      if (!initializedRef.current || !visibleRef.current) {
        tagCurrentRef.current = { ...nextTagTarget };
        tagVelocityRef.current = { vx: 0, vy: 0 };
        initializedRef.current = true;
      }

      visibleRef.current = true;
      syncNativeCursorHidden(true);
      applyArrowDom();
      applyTagDom();
      startLoop();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        lastClientRef.current = null;
        hideCursor();
        return;
      }

      lastClientRef.current = { x: event.clientX, y: event.clientY };
      updateFromClient(event.clientX, event.clientY);
    };

    const handlePointerLeave = () => {
      lastClientRef.current = null;
      hideCursor();
    };

    const handleScroll = () => {
      if (!visibleRef.current || !lastClientRef.current) return;
      const { x: clientX, y: clientY } = lastClientRef.current;
      const rect = container.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        hideCursor();
        return;
      }
      updateFromClient(clientX, clientY);
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      stopLoop();
      syncNativeCursorHidden(false);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [containerRef, enabled, prefersReducedMotion]);

  if (!enabled) {
    return null;
  }

  return (
    <>
      {/* Trailing "you" tag smoothly following the custom purple cursor */}
      <span
        ref={tagRef}
        aria-hidden="true"
        data-testid="visitor-cursor-tag"
        data-visible="false"
        style={{ opacity: 0, transform: 'translate3d(0px, 0px, 0)' }}
        className="pointer-events-none select-none absolute left-0 top-0 z-30 will-change-transform transition-opacity duration-200 inline-flex items-center rounded-[2.64px] rounded-tr-[6.6px] rounded-br-[6.6px] rounded-bl-[6.6px] bg-[#7C3AED] px-[9.24px] py-[1.98px] text-[13.2px] font-medium leading-[18.48px] tracking-[0.005em] text-white shadow-[0_2px_5px_rgba(0,0,0,0.16),0_1px_1.5px_rgba(0,0,0,0.08)]"
      >
        you
      </span>

      {/* Primary purple Figma multiplayer pointer replacing the default OS cursor */}
      <div
        ref={arrowRef}
        aria-hidden="true"
        data-testid="visitor-cursor"
        data-visible="false"
        style={{ opacity: 0, transform: 'translate3d(0px, 0px, 0)' }}
        className="pointer-events-none select-none absolute left-0 top-0 z-30 will-change-transform transition-opacity duration-200"
      >
        <svg
          width="18.48"
          height="21.12"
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
      </div>
    </>
  );
}
