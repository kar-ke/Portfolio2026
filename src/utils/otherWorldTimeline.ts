/**
 * Pure scroll-to-zoom window portal & full-screen photo wall timeline math
 * for the "Welcome to my other world" section (#other-world).
 *
 * Unified choreography across normalized progress [0..1]:
 *   1. [0.00..0.14] Readable hold on "Welcome to my other world" + desk sketch
 *   2. [0.04..0.78] Pure projective optical zoom straight into & through the monitor's rounded square window
 *   3. [0.14..0.40] Paper veil inside the square window lifts, revealing the live moving photo wall behind it
 *   4. [0.74..0.84] Window border exits all 4 screen edges and desk layer dissolves cleanly
 *   5. [0.80..1.00] Full-screen 100x100 iOS-squircle photo wall carousel fills the viewport before scrolling to About me
 */

export interface DeskViewBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type OtherWorldStagePhase = 'zoom' | 'portal' | 'wall';

export interface OtherWorldZoomFrame {
  readonly progress: number;
  readonly phase: OtherWorldStagePhase;
  readonly viewBox: DeskViewBox;
  readonly sceneTextOpacity: number;
  readonly windowVeilOpacity: number;
  readonly deskOpacity: number;
  readonly photoWallOpacity: number;
  readonly photoWallScale: number;
}

export interface PhotoWallGridMetrics {
  readonly tileSizePx: number;
  readonly gapPx: number;
  readonly pitchPx: number;
  readonly rows: number;
  readonly colsPerLoop: number;
  readonly visibleTileCount: number;
}

export const DESK_SVG_METRICS = {
  fullWidth: 360,
  fullHeight: 250,
  deskCenterX: 180,
  deskCenterY: 125,
  illustrationScale: 1.1,
  // Rounded square inside the laptop monitor (unscaled center 136.22, 70.35; size 39.24 × 36.38)
  // transformed by scale(1.1) around (180, 125) -> scaled bounds ~ 43.16 × 40.02
  screenCenterX: 180 + (136.22 - 180) * 1.1, // 131.842
  screenCenterY: 125 + (70.35 - 125) * 1.1, // 64.885
  // Safe inscribed interior rectangle well inside the square's rounded corners so all 4 viewport corners clear the stroke
  portalClearMaxWidth: 30,
  portalClearMaxHeight: 27,
  compactRestingBox: {
    x: 0,
    y: -125,
    width: 360,
    height: 420,
  },
} as const;

export const OTHER_WORLD_TIMELINE = {
  zoomHoldEnd: 0.04,
  zoomEnd: 0.78,
  textFadeStart: 0.14,
  textFadeEnd: 0.38,
  veilFadeStart: 0.14,
  veilFadeEnd: 0.4,
  deskFadeStart: 0.74,
  deskFadeEnd: 0.84,
  wallScaleStart: 0.2,
  wallScaleEnd: 0.82,
} as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Returns the desired resting pixel width of the central desk illustration
 * balanced for the unified desktop flanking lockup and compact mobile layout.
 */
export function getRestingDeskWidthPx(viewportWidth: number): number {
  if (viewportWidth >= 1280) return 374;
  if (viewportWidth >= 1024) return 330;
  if (viewportWidth >= 768) return 268;
  return 296;
}

/**
 * Computes the resting SVG viewBox for the "Welcome to my other world" stage.
 */
export function computeRestingDeskViewBox(
  viewportWidth: number,
  viewportHeight: number,
): DeskViewBox {
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const aspect = safeW / safeH;
  const restingDeskPx = getRestingDeskWidthPx(safeW);

  const width = DESK_SVG_METRICS.fullWidth * (safeW / restingDeskPx);
  const height = width / aspect;

  return {
    x: DESK_SVG_METRICS.deskCenterX - width / 2,
    y: DESK_SVG_METRICS.deskCenterY - height / 2,
    width,
    height,
  };
}

/**
 * Computes the final zoomed viewBox width that passes completely INSIDE the monitor's
 * rounded square window so all four corners of the viewport clear the window border
 * on every aspect ratio (ultrawide desktop, 16:10 laptop, or tall mobile).
 */
export function computePortalExitWidth(
  viewportWidth: number,
  viewportHeight: number,
): number {
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const aspect = safeW / safeH;
  return Math.min(
    DESK_SVG_METRICS.portalClearMaxWidth,
    DESK_SVG_METRICS.portalClearMaxHeight * aspect,
  );
}

/**
 * Computes the full-viewport grid metrics for the 100x100 iOS-squircle photo wall carousel.
 */
export function computePhotoWallGrid(
  viewportWidth: number,
  viewportHeight: number,
  tileSizePx = 100,
  gapPx = 12,
): PhotoWallGridMetrics {
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const pitchPx = tileSizePx + gapPx;

  // Generous buffer rows/cols guarantee edge-to-edge full-screen coverage even with -10% bleed & portal scale
  const rows = Math.max(8, Math.ceil((safeH * 1.26) / pitchPx) + 2);
  const visibleCols = Math.ceil(safeW / pitchPx) + 1;
  const colsPerLoop = Math.max(16, Math.ceil((safeW * 1.3) / pitchPx) + 2);

  return {
    tileSizePx,
    gapPx,
    pitchPx,
    rows,
    colsPerLoop,
    visibleTileCount: rows * visibleCols,
  };
}

/**
 * Computes normalized sticky runway scroll progress [0..1] for #other-world.
 */
export function computeOtherWorldScrollProgress(
  sectionRectTop: number,
  sectionHeight: number,
  viewportHeight: number,
): number {
  const runwayPx = Math.max(1, sectionHeight - viewportHeight);
  if (!Number.isFinite(sectionRectTop)) return 0;
  return clamp01(-sectionRectTop / runwayPx);
}

/**
 * Computes normalized zoom progress [0..1] over the dedicated zoom runway before
 * the pinned photo wall hosts the scrolling About me overlay.
 */
export function computePhotoWallZoomProgress(
  sectionRectTop: number,
  zoomRunwayPx: number,
): number {
  const safeRunway = Math.max(1, zoomRunwayPx);
  if (!Number.isFinite(sectionRectTop)) return 0;
  return clamp01(-sectionRectTop / safeRunway);
}

export interface PhotoWallFrostState {
  readonly frostOpacity: number;
  readonly active: boolean;
}

/**
 * Computes the frosted-glass blur/frost backdrop opacity over the pinned photo wall
 * as the right-side About me story scrolls up through the viewport, easing smoothly
 * back down once About me clears the top so the crisp photo wall glides up into Experience.
 */
export function computePhotoWallFrostState(
  aboutRectTop: number,
  aboutRectBottom: number,
  viewportHeight: number,
): PhotoWallFrostState {
  const vh = Math.max(320, viewportHeight);
  if (!Number.isFinite(aboutRectTop) || !Number.isFinite(aboutRectBottom)) {
    return { frostOpacity: 0, active: false };
  }

  // Ramp frost smoothly 0 -> 1 as About me rises from the bottom edge [0.96vh -> 0.42vh]
  const enterT = clamp01((vh * 0.96 - aboutRectTop) / (vh * 0.54));
  // Ease frost gently back down 1 -> 0 as the bottom of About me exits past the top [0.28vh -> -0.06vh]
  const exitKeepT = clamp01((aboutRectBottom + vh * 0.06) / (vh * 0.34));

  const frostOpacity = Number((easeOutCubic(enterT) * easeInOutCubic(exitKeepT)).toFixed(3));
  return {
    frostOpacity,
    active: frostOpacity > 0.02,
  };
}

export const OTHER_WORLD_STAGE_TIMELINE = {
  /** Zoom from desk sketch through monitor window finishes at 0.36 of total runway */
  zoomEnd: 0.36,
  /** Card glides up from just below bottom edge to 30% top-peek right as photo wall is revealed */
  peekEnterStart: 0.3,
  peekEnterEnd: 0.39,
  /** One comfortable scroll moves card from 30% peek to dead-center */
  centerMoveStart: 0.44,
  centerMoveEnd: 0.56,
  /** Next scroll switches About me toggle smoothly to TL;DR while card remains centered */
  tldrSwitchAt: 0.65,
  /** Next further scroll moves card up and off-screen at natural 1:1 pace before photo wall unsticks */
  exitScrollStart: 0.8,
  exitScrollEnd: 1.0,
  /** Exact fraction of card height peeking above the bottom viewport edge */
  peekVisibleFraction: 0.3,
} as const;

export type AboutCardStagePhase =
  | 'hidden'
  | 'peek'
  | 'entering-center'
  | 'story'
  | 'tldr'
  | 'exiting';

export interface AboutCardStageFrame {
  readonly totalProgress: number;
  readonly zoomProgress: number;
  readonly cardTranslateYPx: number;
  readonly cardOpacity: number;
  readonly cardInteractive: boolean;
  readonly recommendedMode: 'story' | 'tldr';
  readonly cardPhase: AboutCardStagePhase;
}

/**
 * Pure choreography for the unified #other-world sticky stage:
 *   1. [0.00..0.36] Zoom through monitor square window to reveal full-screen crisp moving photo wall
 *   2. [0.30..0.39] About me card rises to peek exactly 30% from the bottom edge
 *   3. [0.44..0.56] One scroll glides the card smoothly to viewport center (Story mode)
 *   4. [0.65..0.80] Next scroll automatically switches to TL;DR while centered
 *   5. [0.80..1.00] Further scroll glides the card upward off-screen at natural pace before photo wall scrolls up
 */
export function computeAboutCardStageFrame(
  totalProgress: number,
  viewportHeight: number,
  cardHeight: number,
): AboutCardStageFrame {
  const p = clamp01(totalProgress);
  const vh = Math.max(320, viewportHeight);
  const cardH = Math.max(240, cardHeight);

  const zoomProgress = clamp01(p / OTHER_WORLD_STAGE_TIMELINE.zoomEnd);

  // Relative to a flex-centered card (translateY = 0 -> top = (vh - cardH) / 2):
  //   top = vh - cardH * 0.30  =>  translateY = vh / 2 + cardH * (0.5 - 0.30) = vh / 2 + cardH * 0.20
  const peekTranslateY =
    vh / 2 + cardH * (0.5 - OTHER_WORLD_STAGE_TIMELINE.peekVisibleFraction);
  const hiddenBottomY = vh / 2 + cardH / 2 + 48;
  const exitTopY = -(vh / 2 + cardH / 2 + 48);

  let cardTranslateYPx = hiddenBottomY;
  let cardOpacity = 0;
  let cardPhase: AboutCardStagePhase = 'hidden';

  if (p < OTHER_WORLD_STAGE_TIMELINE.peekEnterStart) {
    cardTranslateYPx = hiddenBottomY;
    cardOpacity = 0;
    cardPhase = 'hidden';
  } else if (p < OTHER_WORLD_STAGE_TIMELINE.peekEnterEnd) {
    const enterT = clamp01(
      (p - OTHER_WORLD_STAGE_TIMELINE.peekEnterStart) /
        (OTHER_WORLD_STAGE_TIMELINE.peekEnterEnd -
          OTHER_WORLD_STAGE_TIMELINE.peekEnterStart),
    );
    const eased = easeOutCubic(enterT);
    cardTranslateYPx = hiddenBottomY + (peekTranslateY - hiddenBottomY) * eased;
    cardOpacity = Number(clamp01(enterT * 2.5).toFixed(3));
    cardPhase = 'peek';
  } else if (p < OTHER_WORLD_STAGE_TIMELINE.centerMoveStart) {
    cardTranslateYPx = peekTranslateY;
    cardOpacity = 1;
    cardPhase = 'peek';
  } else if (p < OTHER_WORLD_STAGE_TIMELINE.centerMoveEnd) {
    const moveT = clamp01(
      (p - OTHER_WORLD_STAGE_TIMELINE.centerMoveStart) /
        (OTHER_WORLD_STAGE_TIMELINE.centerMoveEnd -
          OTHER_WORLD_STAGE_TIMELINE.centerMoveStart),
    );
    const eased = easeInOutCubic(moveT);
    cardTranslateYPx = peekTranslateY * (1 - eased);
    cardOpacity = 1;
    cardPhase = 'entering-center';
  } else if (p < OTHER_WORLD_STAGE_TIMELINE.exitScrollStart) {
    cardTranslateYPx = 0;
    cardOpacity = 1;
    cardPhase = p < OTHER_WORLD_STAGE_TIMELINE.tldrSwitchAt ? 'story' : 'tldr';
  } else {
    // Linear 1:1 scroll-up exit so continuing to scroll feels completely natural ("scroll as usual")
    const exitT = clamp01(
      (p - OTHER_WORLD_STAGE_TIMELINE.exitScrollStart) /
        (OTHER_WORLD_STAGE_TIMELINE.exitScrollEnd -
          OTHER_WORLD_STAGE_TIMELINE.exitScrollStart),
    );
    cardTranslateYPx = exitTopY * exitT;
    cardOpacity = 1;
    cardPhase = 'exiting';
  }

  const recommendedMode: 'story' | 'tldr' =
    p >= OTHER_WORLD_STAGE_TIMELINE.tldrSwitchAt ? 'tldr' : 'story';

  return {
    totalProgress: p,
    zoomProgress,
    cardTranslateYPx: Number(cardTranslateYPx.toFixed(2)),
    cardOpacity,
    cardInteractive: p >= OTHER_WORLD_STAGE_TIMELINE.peekEnterStart && p < 0.98,
    recommendedMode,
    cardPhase,
  };
}

export type OtherWorldTriggerStep = 'resting' | 'story' | 'completed';

export type OtherWorldTriggerAction =
  | 'animate-intro-forward'
  | 'animate-intro-reverse'
  | 'animate-exit-forward'
  | 'animate-exit-reverse'
  | 'pass-through';

export const OTHER_WORLD_AUTO_TIMING = {
  /** Automatic window-zoom + simultaneous photo wall reveal & About me rise to center */
  introDurationMs: 1800,
  /** Reverse flight back out of monitor window when scrolling back up from Story */
  reverseIntroDurationMs: 1050,
  /** Automatic smooth upward slide of About me card on next downward scroll */
  exitDurationMs: 680,
  /** Bringing About me card back down when scrolling up from Experience */
  reverseExitDurationMs: 620,
  /** Cooldown between discrete scroll triggers so trackpad inertia never skips a beat */
  stepCooldownMs: 520,
  /** Normalized introT [0..1] when camera finishes zooming through the monitor square */
  zoomFinishT: 0.78,
  /** Normalized introT [0..1] when About me begins rising simultaneously with photo wall emergence */
  cardRiseStartT: 0.44,
} as const;

export interface TriggerStepTransition {
  readonly nextStep: OtherWorldTriggerStep;
  readonly action: OtherWorldTriggerAction;
  readonly shouldIntercept: boolean;
}

/**
 * Returns true whenever the photo wall stage must remain strictly fixed/locked
 * in the viewport (zero vertical movement top or bottom):
 * - While the automatic zoom/rise or card-exit animation is playing
 * - While the About me card is visible on screen ('story')
 */
export function isOtherWorldStageLocked(
  step: OtherWorldTriggerStep,
  animating: boolean,
): boolean {
  return animating || step === 'story';
}

/**
 * Returns true only after the About me card has completely finished revealing to the screen
 * (introT >= 1, no transition animation in progress, and stage settled in 'story' or 'completed').
 */
export function isPhotoWallHoverEnabled(
  step: OtherWorldTriggerStep,
  introT: number,
  animating: boolean,
): boolean {
  if (animating) return false;
  if (!Number.isFinite(introT) || introT < 0.999) return false;
  return step === 'story' || step === 'completed';
}

/**
 * Pure discrete scroll-trigger transition table for #other-world:
 *   - Down from resting   -> automatic zoom + photo wall + About me rise to center
 *   - Down from story     -> smoothly glides About me card up off-screen -> completed
 *   - Down from completed -> passes through to normal document scroll (revealing Experience)
 *   - Up reverses each step cleanly and passes through above resting to Selected Work
 */
export function getNextTriggerStep(
  currentStep: OtherWorldTriggerStep,
  direction: 'down' | 'up',
): TriggerStepTransition {
  if (direction === 'down') {
    if (currentStep === 'resting') {
      return {
        nextStep: 'story',
        action: 'animate-intro-forward',
        shouldIntercept: true,
      };
    }
    if (currentStep === 'story') {
      return {
        nextStep: 'completed',
        action: 'animate-exit-forward',
        shouldIntercept: true,
      };
    }
    return {
      nextStep: 'completed',
      action: 'pass-through',
      shouldIntercept: false,
    };
  }

  // direction === 'up'
  if (currentStep === 'completed') {
    return {
      nextStep: 'story',
      action: 'animate-exit-reverse',
      shouldIntercept: true,
    };
  }
  if (currentStep === 'story') {
    return {
      nextStep: 'resting',
      action: 'animate-intro-reverse',
      shouldIntercept: true,
    };
  }
  return {
    nextStep: 'resting',
    action: 'pass-through',
    shouldIntercept: false,
  };
}

export interface TriggeredOtherWorldFrame {
  readonly zoomFrame: OtherWorldZoomFrame;
  readonly cardTranslateYPx: number;
  readonly cardOpacity: number;
  readonly cardInteractive: boolean;
}

/**
 * Computes simultaneous visual state for the automatic trigger-driven #other-world sequence:
 *   - introT [0..1]: smooth optical zoom through monitor window while photo wall emerges AND
 *     About me card rises in sync from below to lock dead-center (translateY = 0)
 *   - exitT [0..1]: smooth upward glide of the About me card off the top of the screen
 */
export function computeTriggeredOtherWorldFrame(
  introT: number,
  exitT: number,
  viewportWidth: number,
  viewportHeight: number,
  cardHeight: number,
  compactLayout = false,
): TriggeredOtherWorldFrame {
  const safeIntro = clamp01(introT);
  const safeExit = clamp01(exitT);
  const vh = Math.max(320, viewportHeight);
  const cardH = Math.max(240, cardHeight);

  const zoomProgress = clamp01(safeIntro / OTHER_WORLD_AUTO_TIMING.zoomFinishT);
  const zoomFrame = computeOtherWorldZoomFrame(
    zoomProgress,
    viewportWidth,
    viewportHeight,
    compactLayout,
  );

  const hiddenBottomY = vh / 2 + cardH / 2 + 56;
  const exitTopY = -(vh / 2 + cardH / 2 + 56);

  // Rise simultaneously as the photo wall appears out of the monitor square window
  const riseRaw = clamp01(
    (safeIntro - OTHER_WORLD_AUTO_TIMING.cardRiseStartT) /
      (1 - OTHER_WORLD_AUTO_TIMING.cardRiseStartT),
  );
  const riseEased = easeOutCubic(riseRaw);
  const introY = hiddenBottomY * (1 - riseEased);

  // Smooth upward exit after TL;DR
  const exitEased = easeInOutCubic(safeExit);
  const cardTranslateYPx = introY + exitTopY * exitEased;

  const enterOpacity = clamp01(riseRaw * 2.2);
  const cardOpacity = Number((enterOpacity * (1 - clamp01((safeExit - 0.85) / 0.15))).toFixed(3));

  return {
    zoomFrame,
    cardTranslateYPx: Number(cardTranslateYPx.toFixed(2)),
    cardOpacity,
    cardInteractive: safeIntro > 0.92 && safeExit < 0.08,
  };
}

export function computeOtherWorldStagePhase(progress: number): OtherWorldStagePhase {
  const p = clamp01(progress);
  if (p < OTHER_WORLD_TIMELINE.veilFadeStart) return 'zoom';
  if (p < OTHER_WORLD_TIMELINE.deskFadeEnd) return 'portal';
  return 'wall';
}

/**
 * Computes the exact SVG viewBox, window veil opacity, desk opacity, and photo wall depth
 * for any normalized scroll progress [0..1].
 *
 * Uses pure projective optical zoom math: camera center (cx, cy) tracks linearly with
 * viewBox width W(t), eliminating any sideways pan glitch and flying cleanly straight
 * through the monitor's rounded square window out to the full-screen moving photo wall.
 */
export function computeOtherWorldZoomFrame(
  progress: number,
  viewportWidth: number,
  viewportHeight: number,
  compactLayout = false,
): OtherWorldZoomFrame {
  const p = clamp01(progress);
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const aspect = safeW / safeH;

  const startBox: DeskViewBox = compactLayout
    ? DESK_SVG_METRICS.compactRestingBox
    : computeRestingDeskViewBox(safeW, safeH);

  const startCenterX = startBox.x + startBox.width / 2;
  const startCenterY = startBox.y + startBox.height / 2;
  const startAspect = startBox.width / startBox.height;

  const targetWidth = computePortalExitWidth(safeW, safeH);

  // Brief reading hold [0..0.04], then smooth projective optical zoom through the window [0.04..0.78]
  const zoomDuration = OTHER_WORLD_TIMELINE.zoomEnd - OTHER_WORLD_TIMELINE.zoomHoldEnd;
  const zoomT = easeInOutCubic(
    clamp01((p - OTHER_WORLD_TIMELINE.zoomHoldEnd) / zoomDuration),
  );
  const width = startBox.width * Math.pow(targetWidth / startBox.width, zoomT);

  // Exact projective center interpolation: zero sideways drift at any zoom level
  const scaleFraction =
    startBox.width > targetWidth
      ? clamp01((startBox.width - width) / (startBox.width - targetWidth))
      : zoomT;

  const blendedAspect = startAspect + (aspect - startAspect) * scaleFraction;
  const height = width / Math.max(0.35, blendedAspect);

  const cx =
    startCenterX + (DESK_SVG_METRICS.screenCenterX - startCenterX) * scaleFraction;
  const cy =
    startCenterY + (DESK_SVG_METRICS.screenCenterY - startCenterY) * scaleFraction;

  // Keep "Welcome to my other world" fully readable through p=0.14, then fade smoothly [0.14..0.38]
  const textFadeT = clamp01(
    (p - OTHER_WORLD_TIMELINE.textFadeStart) /
      (OTHER_WORLD_TIMELINE.textFadeEnd - OTHER_WORLD_TIMELINE.textFadeStart),
  );
  const sceneTextOpacity = Number((1 - easeInOutCubic(textFadeT)).toFixed(3));

  // Lift the paper veil inside the monitor's rounded square [0.14..0.40] so the live photo wall appears inside the window
  const veilFadeT = clamp01(
    (p - OTHER_WORLD_TIMELINE.veilFadeStart) /
      (OTHER_WORLD_TIMELINE.veilFadeEnd - OTHER_WORLD_TIMELINE.veilFadeStart),
  );
  const windowVeilOpacity = Number((1 - easeOutCubic(veilFadeT)).toFixed(3));

  // After the window border expands past all 4 edges, fade the SVG mask layer out cleanly [0.74..0.84]
  const deskFadeT = clamp01(
    (p - OTHER_WORLD_TIMELINE.deskFadeStart) /
      (OTHER_WORLD_TIMELINE.deskFadeEnd - OTHER_WORLD_TIMELINE.deskFadeStart),
  );
  const deskOpacity = Number((1 - easeInOutCubic(deskFadeT)).toFixed(3));

  // Photo wall is revealed as soon as the window veil starts lifting, scaling gently [0.92 -> 1.00] for portal depth
  const photoWallOpacity = p >= 0.12 ? 1 : 0;
  const wallDepthT = easeOutCubic(
    clamp01(
      (p - OTHER_WORLD_TIMELINE.wallScaleStart) /
        (OTHER_WORLD_TIMELINE.wallScaleEnd - OTHER_WORLD_TIMELINE.wallScaleStart),
    ),
  );
  const photoWallScale = Number((0.92 + 0.08 * wallDepthT).toFixed(4));

  return {
    progress: p,
    phase: computeOtherWorldStagePhase(p),
    viewBox: {
      x: cx - width / 2,
      y: cy - height / 2,
      width,
      height,
    },
    sceneTextOpacity,
    windowVeilOpacity,
    deskOpacity,
    photoWallOpacity,
    photoWallScale,
  };
}

export function formatSvgViewBox(box: DeskViewBox): string {
  return `${box.x.toFixed(2)} ${box.y.toFixed(2)} ${box.width.toFixed(2)} ${box.height.toFixed(2)}`;
}
