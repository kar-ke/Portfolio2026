import { memo, useCallback } from 'react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import { preloadImageAsset } from '../../utils/imagePreloader';

interface FloatingCvPeekProps {
  isDimmed?: boolean;
  isDrawerOpen?: boolean;
  onOpenCvDrawer: () => void;
}

/**
 * Compact, persistent right-edge tilted CV card tucked cleanly outside the viewport.
 * Uses a stationary outer hover hit-target so the inner card glides smoothly inward
 * via unified GPU-composited transform transitions with zero edge-hover flicker.
 */
export const FloatingCvPeek = memo(function FloatingCvPeek({
  isDimmed = false,
  isDrawerOpen = false,
  onOpenCvDrawer,
}: FloatingCvPeekProps) {
  const warmResumeSheet = useCallback(() => {
    void preloadImageAsset(PORTFOLIO_COPY.resumePreviewImageUrl, {
      priority: 'high',
      targetWidthPx: 464,
    });
  }, []);

  return (
    <button
      type="button"
      onClick={onOpenCvDrawer}
      onPointerEnter={warmResumeSheet}
      onFocus={warmResumeSheet}
      aria-label="Open CV side panel"
      aria-haspopup="dialog"
      aria-expanded={isDrawerOpen}
      data-testid="floating-cv-peek"
      className={[
        'floating-cv-peek-trigger fixed z-30 right-0 cursor-pointer',
        'bottom-[35%] pl-5 pr-0 py-2',
        'sm:bottom-auto sm:top-[148px] sm:pl-6 sm:pr-0 sm:py-2',
        'transition-[opacity,filter] duration-300 ease-out',
        'focus-visible:outline-none',
        isDimmed || isDrawerOpen
          ? 'pointer-events-none opacity-40 blur-[2px]'
          : 'pointer-events-auto opacity-100 blur-0',
      ].join(' ')}
    >
      <span
        data-testid="floating-cv-peek-card"
        className={[
          'floating-cv-peek-card flex flex-col justify-between text-left',
          '-mr-[22px] w-[52px] h-[66px] p-1.5',
          'sm:-mr-[26px] sm:w-[64px] sm:h-[82px] sm:p-2',
          'rounded-[3px] bg-white/98 border border-black/[0.08]',
          'group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-[#1D1D1F]',
        ].join(' ')}
      >
        <span className="block space-y-0.5 sm:space-y-1">
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center rounded-[2px] bg-[#2563EB] px-1 py-[2px] text-[7px] sm:text-[7.5px] font-bold tracking-[0.02em] text-white leading-none"
          >
            KR
          </span>
          <span className="block text-[11.5px] sm:text-[13px] font-bold tracking-[-0.03em] text-[#111111] leading-none">
            CV
          </span>
        </span>

        <span aria-hidden="true" className="block space-y-1">
          <span className="block h-[2px] w-full rounded-full bg-black/[0.12]" />
          <span className="block h-[2px] w-[80%] rounded-full bg-black/[0.10]" />
          <span className="block h-[2px] w-[62%] rounded-full bg-black/[0.08]" />
        </span>
      </span>
    </button>
  );
});
