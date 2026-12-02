import { memo, useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { computeCvDrawerWidthPx } from '../../utils/cvDrawer';
import { CvPrinterCanvas } from './CvPrinterCanvas';

interface CvSideDrawerProps {
  open: boolean;
  onClose: () => void;
  reducedMotion: boolean;
  onDownloadTriggered?: () => void;
  autoPrintRequestId?: number | null;
  onConsumeAutoPrint?: () => void;
}

/**
 * Right-opening CV side tab with a 720px default width (50% of the 1440px reference screen,
 * scaling relatively on larger viewports), subtle dotted canvas background, floating 3D
 * resume printer with tear-off paper animation, and a circular dark top-right close button
 * whose X rotates 90 degrees on hover.
 */
export const CvSideDrawer = memo(function CvSideDrawer({
  open,
  onClose,
  reducedMotion,
  onDownloadTriggered,
  autoPrintRequestId = null,
  onConsumeAutoPrint,
}: CvSideDrawerProps) {
  const [drawerWidthPx, setDrawerWidthPx] = useState<number>(() =>
    typeof window !== 'undefined'
      ? computeCvDrawerWidthPx(window.innerWidth)
      : computeCvDrawerWidthPx(1440),
  );
  const [downloadCount, setDownloadCount] = useState(0);

  useEscapeKey(open, onClose);

  useEffect(() => {
    const syncWidth = () => {
      setDrawerWidthPx(computeCvDrawerWidthPx(window.innerWidth));
    };
    syncWidth();
    window.addEventListener('resize', syncWidth, { passive: true });
    return () => window.removeEventListener('resize', syncWidth);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Trigger silent background PDF download immediately upon clicking Print while printing animation plays smoothly
  const handleTriggerDownload = useCallback(() => {
    setDownloadCount((prev) => prev + 1);
    onDownloadTriggered?.();

    if (typeof document === 'undefined') return;
    const link = document.createElement('a');
    link.href = PORTFOLIO_COPY.resumePdfUrl;
    link.download = PORTFOLIO_COPY.resumeDownloadName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [onDownloadTriggered]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex justify-end"
          data-testid="cv-drawer-root"
          data-modal-layer="true"
        >
          {/* Dimmed backdrop over remaining viewport */}
          <motion.div
            aria-hidden="true"
            data-testid="cv-drawer-backdrop"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0.14 : 0.34,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="fixed inset-0 bg-black/38 cursor-pointer"
          />

          {/* Side tab sliding smoothly from the right edge */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="CV printer canvas"
            data-testid="cv-side-drawer"
            data-drawer-width={String(drawerWidthPx)}
            data-download-triggers={String(downloadCount)}
            initial={reducedMotion ? { opacity: 0 } : { x: '100%' }}
            animate={reducedMotion ? { opacity: 1 } : { x: '0%' }}
            exit={reducedMotion ? { opacity: 0 } : { x: '100%' }}
            transition={{
              duration: reducedMotion ? 0.16 : 0.44,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ width: `${drawerWidthPx}px` }}
            className={[
              'relative z-10 h-full max-w-full shrink-0 overflow-hidden',
              'cv-drawer-dotted-canvas cv-pixel-hand-canvas',
              'border-l border-black/[0.06] shadow-[-24px_0_64px_-20px_rgba(17,17,17,0.22)]',
            ].join(' ')}
          >
            {/* Top-right circular dark close button — hovering rotates the X 90deg */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close CV side panel"
              data-testid="cv-drawer-close"
              className={[
                'cv-drawer-close absolute top-6 right-6 z-30',
                'inline-flex items-center justify-center w-11 h-11 rounded-full',
                'bg-[#141414] hover:bg-black text-white cursor-pointer',
                'shadow-[0_10px_24px_-8px_rgba(0,0,0,0.38)]',
                'transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95',
                'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141414]',
              ].join(' ')}
            >
              <X
                data-testid="cv-drawer-close-icon"
                className="cv-drawer-close-icon w-[18px] h-[18px]"
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>

            <CvPrinterCanvas
              open={open}
              reducedMotion={reducedMotion}
              onTriggerDownload={handleTriggerDownload}
              autoPrintRequestId={autoPrintRequestId}
              onConsumeAutoPrint={onConsumeAutoPrint}
            />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
});
