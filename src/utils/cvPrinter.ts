/**
 * Pure state machine & stepped mechanical roller-feed math for the floating 3D CV printer.
 *
 * Choreography timeline:
 *   - idle     : Resting floating 3D printer ready for click.
 *   - warming  : [0 .. 850ms] Immediate background PDF download starts at 0ms while printer warms up.
 *   - printing : [850 .. 3850ms] Stepped line-by-line thermal roller feed emerges resume from slot.
 *   - tearing  : [3850 .. 4450ms] Perforation glint & asymmetric tear-off detachment from printer slit.
 *   - printed  : [>= 4450ms] Freshly torn resume floats freely on the dotted canvas with download status.
 */

export type CvPrinterPhase =
  | 'idle'
  | 'warming'
  | 'printing'
  | 'tearing'
  | 'printed';

export const CV_PRINTER_TIMING = {
  warmingDurationMs: 850,
  printingDurationMs: 3000,
  tearingDurationMs: 600,
  feedLines: 14,
  reducedMotionTotalMs: 420,
} as const;

export const CV_PRINTER_TOTAL_DURATION_MS =
  CV_PRINTER_TIMING.warmingDurationMs +
  CV_PRINTER_TIMING.printingDurationMs +
  CV_PRINTER_TIMING.tearingDurationMs;

export interface CvPrinterFrame {
  readonly phase: CvPrinterPhase;
  /** Paper emergence out of the printer slot [0 = hidden inside printer, 1 = fully emerged]. */
  readonly feedProgress: number;
  /** Tear progress [0 = attached to printer slot, 1 = cleanly detached & floating]. */
  readonly tearProgress: number;
  /** Neon blue strip light intensity [0 = off, 1 = peak active printing glow] at paper exit slot. */
  readonly slotLightIntensity: number;
  /** Subtle mechanical vibration offset (px) applied to printer housing while warming/feeding. */
  readonly vibrationOffsetPx: number;
  /** Bottom canvas status copy (without the trailing "Grab the PDF" link shown in printed state). */
  readonly statusMessage: string;
  /** True when the trailing "Grab the PDF" fallback link should be rendered. */
  readonly showGrabLink: boolean;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Simulates discrete mechanical roller line-feed passes so the resume paper advances
 * in tactile micro-pulses rather than a flat linear slide.
 */
export function computeThermalFeedProgress(
  normalizedTime: number,
  lines: number = CV_PRINTER_TIMING.feedLines,
): number {
  const t = clamp01(normalizedTime);
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const safeLines = Math.max(1, Math.round(lines));
  const scaled = t * safeLines;
  const lineIndex = Math.floor(scaled);
  const localT = scaled - lineIndex;

  // Each line feeds rapidly in the first 72% of its cycle, then pauses briefly for the next pass
  const impulse = easeOutCubic(clamp01(localT / 0.72));
  return clamp01((lineIndex + impulse) / safeLines);
}

/**
 * Evaluates the exact CV printer phase, paper feed progress, tear progress, neon slot
 * strip intensity, vibration, and status message at any elapsed millisecond timestamp.
 */
export function evaluateCvPrinterFrame(
  elapsedMs: number,
  reducedMotion = false,
): CvPrinterFrame {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return {
      phase: 'idle',
      feedProgress: 0,
      tearProgress: 0,
      slotLightIntensity: 0,
      vibrationOffsetPx: 0,
      statusMessage: 'Click the printer to print my resume.',
      showGrabLink: false,
    };
  }

  if (reducedMotion) {
    if (elapsedMs < CV_PRINTER_TIMING.reducedMotionTotalMs) {
      return {
        phase: 'warming',
        feedProgress: 0,
        tearProgress: 0,
        slotLightIntensity: 0.85,
        vibrationOffsetPx: 0,
        statusMessage: 'Warming up the printer…',
        showGrabLink: false,
      };
    }
    return {
      phase: 'printed',
      feedProgress: 1,
      tearProgress: 1,
      slotLightIntensity: 0,
      vibrationOffsetPx: 0,
      statusMessage: 'Printed. Check your downloads. Nothing there?',
      showGrabLink: true,
    };
  }

  const warmEnd = CV_PRINTER_TIMING.warmingDurationMs;
  const printEnd = warmEnd + CV_PRINTER_TIMING.printingDurationMs;
  const tearEnd = printEnd + CV_PRINTER_TIMING.tearingDurationMs;

  if (elapsedMs < warmEnd) {
    const warmT = clamp01(elapsedMs / warmEnd);
    const hum = Math.sin(warmT * Math.PI * 14) * 0.55;
    const glowRamp = 0.3 + easeOutCubic(warmT) * 0.55;
    return {
      phase: 'warming',
      feedProgress: 0,
      tearProgress: 0,
      slotLightIntensity: Number(glowRamp.toFixed(3)),
      vibrationOffsetPx: Number(hum.toFixed(2)),
      statusMessage: 'Warming up the printer…',
      showGrabLink: false,
    };
  }

  if (elapsedMs < printEnd) {
    const printT = (elapsedMs - warmEnd) / CV_PRINTER_TIMING.printingDurationMs;
    const feedProgress = computeThermalFeedProgress(printT);
    const localCycle = (printT * CV_PRINTER_TIMING.feedLines) % 1;
    const pulseShake =
      localCycle < 0.72 ? Math.sin(localCycle * Math.PI * 4) * 0.45 : 0;
    const pulseLight = 0.88 + 0.12 * Math.sin(printT * Math.PI * CV_PRINTER_TIMING.feedLines * 2);

    return {
      phase: 'printing',
      feedProgress: Number(feedProgress.toFixed(4)),
      tearProgress: 0,
      slotLightIntensity: Number(clamp01(pulseLight).toFixed(3)),
      vibrationOffsetPx: Number(pulseShake.toFixed(2)),
      statusMessage:
        printT < 0.55
          ? 'Printing your resume…'
          : 'Feeding paper & finishing details…',
      showGrabLink: false,
    };
  }

  if (elapsedMs < tearEnd) {
    const tearT = clamp01((elapsedMs - printEnd) / CV_PRINTER_TIMING.tearingDurationMs);
    const fadeOutLight = clamp01((1 - tearT) * 0.85);
    return {
      phase: 'tearing',
      feedProgress: 1,
      tearProgress: Number(tearT.toFixed(4)),
      slotLightIntensity: Number(fadeOutLight.toFixed(3)),
      vibrationOffsetPx: 0,
      statusMessage: 'Tearing cleanly off the roll…',
      showGrabLink: false,
    };
  }

  return {
    phase: 'printed',
    feedProgress: 1,
    tearProgress: 1,
    slotLightIntensity: 0,
    vibrationOffsetPx: 0,
    statusMessage: 'Printed. Check your downloads. Nothing there?',
    showGrabLink: true,
  };
}

/** Returns true when a new print click should be accepted (idle or already printed). */
export function canTriggerCvPrint(phase: CvPrinterPhase): boolean {
  return phase === 'idle' || phase === 'printed';
}

/**
 * Returns true at the exact phase boundary when the delayed PDF download should fire:
 * as soon as the sheet starts tearing off the printer roll (or upon reaching printed
 * when reduced-motion skips the tearing phase).
 */
export function shouldTriggerCvDownload(
  prevPhase: CvPrinterPhase,
  nextPhase: CvPrinterPhase,
): boolean {
  if (nextPhase === 'tearing' && prevPhase !== 'tearing') return true;
  if (nextPhase === 'printed' && prevPhase !== 'tearing' && prevPhase !== 'printed') {
    return true;
  }
  return false;
}
