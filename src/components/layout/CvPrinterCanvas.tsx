import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Printer, Volume2, VolumeX } from 'lucide-react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import {
  canTriggerCvPrint,
  CV_PRINTER_TIMING,
  CV_PRINTER_TOTAL_DURATION_MS,
  evaluateCvPrinterFrame,
  shouldTriggerCvDownload,
  type CvPrinterFrame,
} from '../../utils/cvPrinter';
import { CvPrinterSoundEngine } from '../../utils/cvPrinterAudio';
import { preloadImageAsset } from '../../utils/imagePreloader';
import { InstantImage } from '../common/InstantImage';

interface CvPrinterCanvasProps {
  open: boolean;
  reducedMotion: boolean;
  onTriggerDownload: () => void;
  autoPrintRequestId?: number | null;
  onConsumeAutoPrint?: () => void;
}

const INITIAL_FRAME: CvPrinterFrame = evaluateCvPrinterFrame(-1);

// Decode the optimized AVIF/WebP resume sheet via the unified preload manager
// (warmed on idle from App, on FloatingCvPeek hover, and immediately on drawer open)
function warmResumeBitmapCache(): Promise<void> {
  return preloadImageAsset(PORTFOLIO_COPY.resumePreviewImageUrl, {
    priority: 'high',
    targetWidthPx: 464,
  });
}

/**
 * Original Karthikeyan Ramesh PDF resume rendered as a crisp high-resolution physical sheet
 * with a serrated perforation tear edge and realistic roller-exit crease shading.
 * Kept eagerly mounted & GPU-decoded inside the printer chute for zero-lag optimistic printing.
 */
function OriginalResumeSheet({ showTornTop }: { showTornTop: boolean }) {
  return (
    <div className="relative w-full bg-white select-none">
      {/* Crisp serrated perforation edge revealed cleanly as the sheet detaches */}
      {showTornTop && (
        <svg
          aria-hidden="true"
          viewBox="0 0 360 8"
          preserveAspectRatio="none"
          className="block w-full h-[7px] -mt-[6px] drop-shadow-[0_-1px_1px_rgba(17,17,17,0.08)]"
        >
          <path
            d="M0,8 L0,5 L5,1 L10,5 L15,1 L20,5 L25,1 L30,5 L35,1 L40,5 L45,1 L50,5 L55,1 L60,5 L65,1 L70,5 L75,1 L80,5 L85,1 L90,5 L95,1 L100,5 L105,1 L110,5 L115,1 L120,5 L125,1 L130,5 L135,1 L140,5 L145,1 L150,5 L155,1 L160,5 L165,1 L170,5 L175,1 L180,5 L185,1 L190,5 L195,1 L200,5 L205,1 L210,5 L215,1 L220,5 L225,1 L230,5 L235,1 L240,5 L245,1 L250,5 L255,1 L260,5 L265,1 L270,5 L275,1 L280,5 L285,1 L290,5 L295,1 L300,5 L305,1 L310,5 L315,1 L320,5 L325,1 L330,5 L335,1 L340,5 L345,1 L350,5 L355,1 L360,5 L360,8 Z"
            fill="#FFFFFF"
          />
        </svg>
      )}

      {/* Subtle ambient shadow cast along the top paper edge right under the printer rollers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-black/[0.06] via-black/[0.02] to-transparent"
      />

      {/* Exact original Karthikeyan Ramesh resume rendered as crisp optimized AVIF/WebP */}
      <InstantImage
        src={PORTFOLIO_COPY.resumePreviewImageUrl}
        alt="Karthikeyan Ramesh original resume"
        dataTestId="cv-original-resume-img"
        sizes="(max-width: 640px) 80vw, 380px"
        priority="high"
        loading="eager"
        decoding="sync"
        draggable={false}
        disableBlurUp
        className="block w-full aspect-[1240/1754] bg-white"
        imgClassName="block h-full w-full object-contain bg-white"
      />

      {/* Subtle matte paper edge sheen for physical depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-b-[4px] ring-1 ring-inset ring-black/[0.05]"
      />
    </div>
  );
}

/**
 * Interactive slim machined-aluminum 3D floating desktop printer matched proportionally to
 * the original A4 resume sheet, with optimistic pre-decoded instant paper feed, perforation
 * tear, floating printed sheet, synchronized mechanical audio + bottom-right mute button,
 * immediate background PDF download, and bottom status footer.
 */
export const CvPrinterCanvas = memo(function CvPrinterCanvas({
  open,
  reducedMotion,
  onTriggerDownload,
  autoPrintRequestId = null,
  onConsumeAutoPrint,
}: CvPrinterCanvasProps) {
  const [frame, setFrame] = useState<CvPrinterFrame>(INITIAL_FRAME);
  const [printCount, setPrintCount] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const downloadTriggeredForRunRef = useRef(false);
  const lastAutoPrintIdRef = useRef<number | null>(null);
  const phaseRef = useRef(frame.phase);
  phaseRef.current = frame.phase;

  const soundEngineRef = useRef<CvPrinterSoundEngine | null>(null);
  if (soundEngineRef.current === null && typeof window !== 'undefined') {
    soundEngineRef.current = new CvPrinterSoundEngine();
  }

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
  }, []);

  // Keep Web Audio master gain synchronized immediately when toggling mute
  useEffect(() => {
    soundEngineRef.current?.setMuted(isMuted);
  }, [isMuted]);

  // Dispose Web Audio context cleanly on unmount
  useEffect(() => {
    return () => {
      soundEngineRef.current?.dispose();
    };
  }, []);

  // Ensure resume bitmap is decoded as soon as the drawer opens, and reset cleanly on close
  useEffect(() => {
    if (open) {
      void warmResumeBitmapCache();
    } else {
      stopAnimation();
      soundEngineRef.current?.stop();
      setFrame(INITIAL_FRAME);
    }
    return () => {
      stopAnimation();
      soundEngineRef.current?.stop();
    };
  }, [open, stopAnimation]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundEngineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleStartPrint = useCallback(() => {
    if (!canTriggerCvPrint(phaseRef.current)) return;

    setPrintCount((prev) => prev + 1);
    downloadTriggeredForRunRef.current = false;

    // Start synchronized mechanical printing sound (honors current mute state in real time)
    soundEngineRef.current?.setMuted(isMuted);
    soundEngineRef.current?.playPrintSequence(reducedMotion);

    stopAnimation();
    const totalDuration = reducedMotion
      ? CV_PRINTER_TIMING.reducedMotionTotalMs
      : CV_PRINTER_TOTAL_DURATION_MS;

    const startTime = performance.now();
    startTimeRef.current = startTime;
    let lastPhase = phaseRef.current;
    const firstFrame = evaluateCvPrinterFrame(0, reducedMotion);
    lastPhase = firstFrame.phase;
    setFrame(firstFrame);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const nextFrame = evaluateCvPrinterFrame(elapsed, reducedMotion);

      // Delay PDF download trigger until the exact moment paper tearing begins
      if (
        !downloadTriggeredForRunRef.current &&
        shouldTriggerCvDownload(lastPhase, nextFrame.phase)
      ) {
        downloadTriggeredForRunRef.current = true;
        onTriggerDownload();
      }
      lastPhase = nextFrame.phase;
      setFrame(nextFrame);

      if (elapsed < totalDuration) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        const finalFrame = evaluateCvPrinterFrame(totalDuration + 10, reducedMotion);
        if (
          !downloadTriggeredForRunRef.current &&
          shouldTriggerCvDownload(lastPhase, finalFrame.phase)
        ) {
          downloadTriggeredForRunRef.current = true;
          onTriggerDownload();
        }
        setFrame(finalFrame);
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [isMuted, onTriggerDownload, reducedMotion, stopAnimation]);

  // Automatically start printing once the side drawer finishes sliding in when triggered from the hero Resume button
  useEffect(() => {
    if (!open || autoPrintRequestId == null) return;
    if (lastAutoPrintIdRef.current === autoPrintRequestId) return;

    const delayMs = reducedMotion ? 60 : 320;
    const timerId = window.setTimeout(() => {
      lastAutoPrintIdRef.current = autoPrintRequestId;
      onConsumeAutoPrint?.();
      handleStartPrint();
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    autoPrintRequestId,
    handleStartPrint,
    onConsumeAutoPrint,
    open,
    reducedMotion,
  ]);

  const isBusy =
    frame.phase === 'warming' ||
    frame.phase === 'printing' ||
    frame.phase === 'tearing';
  const showPaper =
    frame.phase === 'printing' ||
    frame.phase === 'tearing' ||
    frame.phase === 'printed';
  const isTearing = frame.phase === 'tearing';
  const isPrinted = frame.phase === 'printed';

  // Compute realistic tear-off rotation & vertical separation offset
  const tearDropPx = isTearing
    ? Math.round(frame.tearProgress * 22)
    : isPrinted
      ? 22
      : 0;
  const tearRotateDeg = isTearing
    ? frame.tearProgress < 0.45
      ? -1.6 * (frame.tearProgress / 0.45)
      : -1.6 + 2.65 * ((frame.tearProgress - 0.45) / 0.55)
    : isPrinted
      ? -1.05
      : 0;

  return (
    <div
      data-testid="cv-printer-canvas"
      data-printer-phase={frame.phase}
      data-feed-progress={frame.feedProgress.toFixed(3)}
      data-tear-progress={frame.tearProgress.toFixed(3)}
      data-print-count={String(printCount)}
      data-sound-muted={String(isMuted)}
      className="relative flex flex-col justify-between h-full w-full px-6 sm:px-9 pt-12 sm:pt-14 pb-6 overflow-hidden"
    >
      {/* Unified stage matching printer width tightly to paper slot width */}
      <div className="relative flex-1 flex flex-col items-center justify-start pt-1 sm:pt-2 min-h-0">
        <div className="relative w-full max-w-[464px] flex flex-col items-center">
          {/* Sleek Floating 3D Printer Assembly */}
          <div
            className={[
              'relative z-20 flex flex-col items-center w-full',
              frame.phase === 'idle' && !reducedMotion
                ? 'cv-printer-float'
                : '',
            ].join(' ')}
            style={{
              transform:
                frame.vibrationOffsetPx !== 0
                  ? `translate3d(${frame.vibrationOffsetPx}px, 0, 0)`
                  : undefined,
            }}
          >
            {/* Main clickable machined-aluminum 3D cylindrical printer barrel (sleeker reduced height) */}
            <div
              data-testid="cv-printer-housing"
              onClick={handleStartPrint}
              className={[
                'relative w-full h-[68px] sm:h-[74px] rounded-[34px] sm:rounded-[37px] select-none overflow-hidden',
                'cv-printer-shell',
                'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                !isBusy ? 'hover:-translate-y-0.5 active:translate-y-[1px]' : '',
              ].join(' ')}
            >
              {/* Subtle horizontal CNC brushed-metal micro-grain */}
              <div
                aria-hidden="true"
                className="cv-printer-brushed-grain pointer-events-none absolute inset-0 opacity-45"
              />

              {/* Overhead studio specular highlight ribbon along the curved upper shoulder */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[22px] top-[3.5px] h-[8px] rounded-full bg-gradient-to-b from-white/95 via-white/55 to-transparent blur-[0.5px]"
              />

              {/* Curved vertical end-cap specular arcs + machined parting grooves (left & right) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[8px] top-[9px] bottom-[10px] w-[11px] rounded-full bg-gradient-to-r from-white/55 via-white/15 to-transparent blur-[1px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-[8px] top-[9px] bottom-[10px] w-[11px] rounded-full bg-gradient-to-l from-white/55 via-white/15 to-transparent blur-[1px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[38px] top-[6px] bottom-[9px] w-[1px] bg-gradient-to-b from-black/14 via-black/22 to-black/38 opacity-45"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-[38px] top-[6px] bottom-[9px] w-[1px] bg-gradient-to-b from-black/14 via-black/22 to-black/38 opacity-45"
              />

              {/* Precision upper horizontal machined groove */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[28px] top-[9px] h-[1px] bg-black/14 shadow-[0_1px_0_rgba(255,255,255,0.65)]"
              />

              {/* Front face controls: dark KR badge + wide recessed satin fascia w/ Print button + standalone blue LED */}
              <div className="relative z-10 flex items-center gap-2.5 sm:gap-3 h-[40px] sm:h-[44px] px-[16px] sm:px-[19px] pt-[9px] sm:pt-[10px]">
                {/* Left matte dark graphite monogram badge (KR) matching reference */}
                <span
                  aria-hidden="true"
                  className="inline-flex shrink-0 items-center justify-center h-[22px] sm:h-[24px] min-w-[34px] sm:min-w-[38px] rounded-[6px] bg-gradient-to-b from-[#3E4046] via-[#313339] to-[#24262B] px-2 text-[10.5px] sm:text-[11px] font-bold tracking-[0.03em] text-white leading-none shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1.5px_2px_rgba(0,0,0,0.45),0_1px_2px_rgba(0,0,0,0.24)]"
                >
                  KR
                </span>

                {/* Wide recessed frosted fascia panel matching reference slot */}
                <div className="cv-printer-fascia relative flex-1 h-[22px] sm:h-[24px] rounded-[3px] flex items-center justify-end pr-1 pl-2.5">
                  {/* Subtle machined recess micro-lines on left side of fascia */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none mr-auto hidden sm:inline-flex items-center gap-[4px] opacity-30"
                  >
                    <span className="w-[15px] h-[1.5px] rounded-full bg-[#71717A]" />
                    <span className="w-[7px] h-[1.5px] rounded-full bg-[#71717A]" />
                  </span>

                  {/* Tactile machined Print button integrated neatly into the right edge of the recessed fascia */}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleStartPrint();
                    }}
                    aria-label={
                      isBusy
                        ? 'Printing resume'
                        : isPrinted
                          ? 'Print resume again'
                          : 'Print resume'
                    }
                    data-testid="cv-print-button"
                    className={[
                      'inline-flex items-center gap-1 h-[17px] sm:h-[18px] px-2 rounded-[3.5px]',
                      'bg-gradient-to-b from-[#FFFFFF] to-[#EAEAEA] hover:from-[#FFFFFF] hover:to-[#E2E2E2]',
                      'border border-black/[0.11] shadow-[0_1px_2px_rgba(17,17,17,0.10),inset_0_1px_0_rgba(255,255,255,0.9)]',
                      'active:translate-y-[0.5px] active:shadow-[inset_0_1px_2px_rgba(17,17,17,0.16)]',
                      'text-[9.5px] sm:text-[10px] font-semibold tracking-[-0.01em] text-[#1D1D1F]',
                      'transition-[background,transform,opacity,box-shadow] duration-200',
                      isBusy ? 'opacity-75' : '',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]',
                    ].join(' ')}
                  >
                    <Printer
                      className="w-[9.5px] h-[9.5px] text-[#3A3A3C]"
                      strokeWidth={2.1}
                      aria-hidden="true"
                    />
                    <span>
                      {isBusy ? 'Printing' : isPrinted ? 'Reprint' : 'Print'}
                    </span>
                  </button>
                </div>

                {/* Standalone 3D glossy sapphire LED orb set into the brushed-aluminum right shoulder */}
                <span
                  aria-hidden="true"
                  data-testid="cv-printer-led"
                  className="relative inline-flex shrink-0 items-center justify-center w-[12.5px] h-[12.5px] rounded-full bg-black/15 p-[1.25px] shadow-[inset_0_1px_1.5px_rgba(0,0,0,0.38),0_1px_0_rgba(255,255,255,0.75)]"
                >
                  <span
                    className={[
                      'block w-full h-full rounded-full transition-shadow duration-300',
                      isBusy
                        ? 'bg-[radial-gradient(circle_at_34%_28%,#DBEAFE_0%,#60A5FA_32%,#2563EB_68%,#1E3A8A_100%)] shadow-[0_0_10px_rgba(59,130,246,0.95)] animate-pulse'
                        : isPrinted
                          ? 'bg-[radial-gradient(circle_at_34%_28%,#BFDBFE_0%,#3B82F6_42%,#2563EB_72%,#1D4ED8_100%)] shadow-[0_0_7px_rgba(37,99,235,0.78)]'
                          : 'bg-[radial-gradient(circle_at_34%_28%,#DCE8FF_0%,#6088FF_38%,#3B66F5_72%,#2040B8_100%)] shadow-[0_0_6px_rgba(59,102,245,0.68)]',
                    ].join(' ')}
                  />
                </span>
              </div>

              {/* Precision mid-lower machined body groove along the metallic cylinder curve */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[18px] bottom-[19px] h-[1px] bg-black/38 shadow-[0_1px_0_rgba(255,255,255,0.14)]"
              />

              {/* Lower deep groove right above the stepped mechanical underside chute */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[24px] bottom-[6px] h-[1.5px] rounded-full bg-black/65 shadow-[0_1px_0_rgba(255,255,255,0.16)]"
              />
            </div>

            {/* Stepped dark gunmetal mechanical paper-exit assembly sized directly to the paper width */}
            <div className="relative z-10 w-[87%] -mt-[6px] flex flex-col items-center">
              {/* Outer wide dark anodized bezel lip with crisp horizontal groove */}
              <div
                aria-hidden="true"
                className="cv-printer-chute-outer relative w-full h-[8px] rounded-b-[2.5px]"
              >
                <div className="absolute inset-x-[5px] top-[3px] h-[1px] bg-black/75 shadow-[0_1px_0_rgba(255,255,255,0.10)]" />
              </div>

              {/* Narrower stepped inner roller throat housing + neon blue printing strip light */}
              <div
                aria-hidden="true"
                data-testid="cv-printer-slot"
                data-slot-light-active={frame.slotLightIntensity > 0.05 ? 'true' : 'false'}
                className="cv-printer-chute-inner relative w-[93%] h-[6px] rounded-b-[2.5px] overflow-visible"
              >
                {/* Neon blue LED strip right where the resume paper emerges while printing */}
                <span
                  data-testid="cv-printer-neon-strip"
                  className="cv-printer-neon-strip pointer-events-none absolute inset-x-[3%] -bottom-[0.5px] h-[2.5px] rounded-full transition-opacity duration-200"
                  style={{ opacity: frame.slotLightIntensity }}
                />
                {/* Soft downward neon blue light wash falling onto the emerging resume paper */}
                <span
                  className="pointer-events-none absolute inset-x-[2%] top-full h-[18px] bg-gradient-to-b from-[#38BDF8]/40 via-[#2563EB]/16 to-transparent blur-[4px] transition-opacity duration-200"
                  style={{ opacity: frame.slotLightIntensity }}
                />
              </div>

              {/* Crisp white peeking paper lip resting neatly in the exit slot (exact paper width: 89.6% of 87% ≈ 78%) */}
              <div
                aria-hidden="true"
                className={[
                  'relative w-[89.6%] h-[4.5px] bg-white rounded-b-[1px]',
                  'shadow-[inset_0_2px_3px_rgba(17,17,17,0.20),0_3px_7px_rgba(17,17,17,0.10)]',
                  'transition-opacity duration-150',
                  showPaper ? 'opacity-0' : 'opacity-100',
                ].join(' ')}
              />
            </div>

            {/* Realistic multi-layered diffused floating shadow beneath the sleek 3D printer */}
            <div
              aria-hidden="true"
              className={[
                'pointer-events-none relative w-[86%] h-[22px] mt-3.5 transition-opacity duration-500',
                showPaper ? 'opacity-20' : 'opacity-100',
              ].join(' ')}
            >
              <div className="absolute inset-x-[6%] top-0 h-[14px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(17,17,17,0.20)_0%,rgba(17,17,17,0.08)_50%,transparent_78%)] blur-[6px]" />
              <div className="absolute inset-x-0 top-[3px] h-[20px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(17,17,17,0.11)_0%,rgba(17,17,17,0.04)_58%,transparent_80%)] blur-[10px]" />
            </div>
          </div>

          {/* Paper Exit Chute & Optimistically Pre-Mounted Original Resume Sheet (exact 78% slot width) */}
          <div
            className={[
              'relative z-10 w-[min(78%,calc((100vh-244px)*0.707))] -mt-[39px]',
              isPrinted ? 'overflow-visible' : 'overflow-hidden pt-[2px]',
            ].join(' ')}
          >
            {/* Perforated tear glint sweeping cleanly across the top seam during tearing */}
            {isTearing && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-[2px] z-30 h-[2px] overflow-hidden"
              >
                <div
                  className="h-full w-full bg-gradient-to-r from-transparent via-[#3B82F6] to-transparent opacity-90"
                  style={{
                    transform: `translate3d(${(frame.tearProgress * 200 - 100).toFixed(1)}%, 0, 0)`,
                  }}
                />
              </div>
            )}

            {/* Always mounted inside the clipped chute so the resume image is pre-decoded & zero-blank from frame 0 */}
            <div
              data-testid="cv-resume-sheet-wrap"
              aria-hidden={!showPaper}
              className={
                isPrinted && !reducedMotion
                  ? 'cv-sheet-float will-change-transform'
                  : 'will-change-transform'
              }
              style={{
                opacity: showPaper ? 1 : 0,
                pointerEvents: isPrinted ? 'auto' : 'none',
                transform: !showPaper
                  ? 'translate3d(0, -100%, 0)'
                  : isPrinted
                    ? `translate3d(0, ${tearDropPx}px, 0) rotate(${tearRotateDeg}deg)`
                    : `translate3d(0, calc(${((frame.feedProgress - 1) * 100).toFixed(2)}% + ${tearDropPx}px), 0) rotate(${tearRotateDeg.toFixed(2)}deg)`,
                transition: isPrinted
                  ? 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
              }}
            >
              <a
                href={PORTFOLIO_COPY.resumePdfUrl}
                download={PORTFOLIO_COPY.resumeDownloadName}
                tabIndex={isPrinted ? 0 : -1}
                aria-label="Download printed Karthikeyan Ramesh resume PDF"
                data-testid="cv-resume-sheet"
                className={[
                  'block w-full rounded-b-[4px] border border-black/[0.09] bg-white',
                  isPrinted ? 'rounded-t-[1px]' : 'border-t-0',
                  isPrinted
                    ? 'shadow-[0_28px_56px_-18px_rgba(17,17,17,0.24),0_10px_22px_-8px_rgba(17,17,17,0.11)] hover:shadow-[0_34px_66px_-18px_rgba(17,17,17,0.28),0_12px_26px_-8px_rgba(17,17,17,0.13)] hover:scale-[1.015]'
                    : 'shadow-[0_14px_30px_-14px_rgba(17,17,17,0.16)]',
                  'transition-[transform,box-shadow] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]',
                ].join(' ')}
              >
                <OriginalResumeSheet showTornTop={isTearing || isPrinted} />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom footer bar: live printing status (left) + subtle sound mute icon (bottom-right) */}
      <div className="relative z-20 pt-4 flex items-center justify-between gap-4">
        <div
          role="status"
          aria-live="polite"
          data-testid="cv-printer-status"
          className="text-left text-[13px] sm:text-[13.5px] font-normal tracking-[-0.008em] text-[#3A3A3C]"
        >
          <span>{frame.statusMessage}</span>
          {frame.showGrabLink && (
            <>
              {' '}
              <a
                href={PORTFOLIO_COPY.resumePdfUrl}
                download={PORTFOLIO_COPY.resumeDownloadName}
                data-testid="cv-grab-pdf-link"
                className="font-medium text-[#111111] underline underline-offset-[3px] decoration-black/35 hover:decoration-black transition-colors"
              >
                Grab the PDF
              </a>
            </>
          )}
        </div>

        {/* Subtle bottom-right sound mute toggle button */}
        <button
          type="button"
          onClick={handleToggleMute}
          aria-pressed={isMuted}
          aria-label={isMuted ? 'Unmute printing sound' : 'Mute printing sound'}
          title={isMuted ? 'Unmute printing sound' : 'Mute printing sound'}
          data-testid="cv-sound-toggle"
          className={[
            'inline-flex shrink-0 items-center justify-center w-8 h-8 rounded-full',
            'border transition-[background-color,color,border-color,transform] duration-200 active:scale-95',
            isMuted
              ? 'bg-black/[0.08] border-black/[0.12] text-[#6E6E73] hover:bg-black/[0.12] hover:text-[#111111]'
              : 'bg-white/75 border-black/[0.08] text-[#1D1D1F] shadow-[0_2px_8px_-2px_rgba(17,17,17,0.12)] hover:bg-white hover:border-black/[0.16]',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]',
          ].join(' ')}
        >
          {isMuted ? (
            <VolumeX className="w-[15px] h-[15px]" strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <Volume2 className="w-[15px] h-[15px]" strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
});
