const BANNER_ITEMS = Array.from({ length: 12 }, (_, idx) => idx);

export function ConstructionBanner() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none overflow-hidden select-none"
    >
      <style>{`
        @keyframes cb-bob-sway {
          0%, 100% {
            transform: translate3d(0, calc(-50% - 3px), 0) rotate(-3deg);
          }
          50% {
            transform: translate3d(0, calc(-50% + 3px), 0) rotate(-2deg);
          }
        }

        @keyframes cb-breeze-skew {
          0%, 100% {
            transform: skewY(-0.6deg);
          }
          50% {
            transform: skewY(0.6deg);
          }
        }

        @keyframes cb-shadow-bob {
          0%, 100% {
            transform: translate3d(0, calc(-50% + 24px), 0) rotate(-3deg) scaleX(0.995);
            opacity: 0.92;
          }
          50% {
            transform: translate3d(0, calc(-50% + 28px), 0) rotate(-2.4deg) scaleX(1.005);
            opacity: 1;
          }
        }

        @keyframes cb-marquee-ltr {
          0% {
            transform: translate3d(-50%, 0, 0);
          }
          100% {
            transform: translate3d(0%, 0, 0);
          }
        }

        .cb-strip {
          transform: translate3d(0, -50%, 0) rotate(-3deg);
          animation: cb-bob-sway 7s ease-in-out infinite;
          will-change: transform;
        }

        .cb-breeze {
          animation: cb-breeze-skew 5s ease-in-out -1.5s infinite;
          will-change: transform;
        }

        .cb-shadow {
          transform: translate3d(0, calc(-50% + 26px), 0) rotate(-3deg);
          animation: cb-shadow-bob 7s ease-in-out infinite;
          will-change: transform, opacity;
        }

        .cb-marquee {
          animation: cb-marquee-ltr 30s linear infinite;
          will-change: transform;
        }

        @media (prefers-reduced-motion: reduce) {
          .cb-strip,
          .cb-breeze,
          .cb-shadow,
          .cb-marquee {
            animation: none !important;
          }
        }
      `}</style>

      {/* Soft breathing shadow cast below the floating strip */}
      <div
        className="cb-shadow absolute top-1/2 left-[-5vw] w-[110vw] h-[64px] bg-black/[0.18] blur-[14px]"
      />

      {/* Floating yellow crime-scene style strip */}
      <div
        className="cb-strip absolute top-1/2 left-[-5vw] w-[110vw] h-[64px]"
      >
        <div
          className="cb-breeze h-full w-full bg-[#FFD60A] border-y border-black/20 overflow-hidden flex items-center shadow-[0_2px_3px_rgba(0,0,0,0.25),0_12px_18px_-6px_rgba(0,0,0,0.3)]"
        >
          <div className="cb-marquee flex w-max shrink-0">
            <div className="flex shrink-0 items-center gap-[48px] pr-[48px]">
              {BANNER_ITEMS.map((item) => (
                <span
                  key={`a-${item}`}
                  className="font-mono text-[16px] font-bold uppercase tracking-[0.12em] text-black whitespace-nowrap leading-none"
                >
                  BUILDING IN PROGRESS
                </span>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-[48px] pr-[48px]">
              {BANNER_ITEMS.map((item) => (
                <span
                  key={`b-${item}`}
                  className="font-mono text-[16px] font-bold uppercase tracking-[0.12em] text-black whitespace-nowrap leading-none"
                >
                  BUILDING IN PROGRESS
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
