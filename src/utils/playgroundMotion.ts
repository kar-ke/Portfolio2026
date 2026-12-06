export interface PlaygroundHeroAnchorSpec {
  /** Normalized horizontal center inside hero section (0..1) */
  readonly xPct: number;
  /** Normalized vertical center inside hero section (0..1) */
  readonly yPct: number;
  /** Target rendered width in px on desktop while orbiting in hero */
  readonly heroWidthPx: number;
  /** Resting editorial tilt in degrees while floating in hero */
  readonly tiltDeg: number;
  /** Horizontal elliptical orbit radius in px */
  readonly orbitRx: number;
  /** Vertical elliptical orbit radius in px */
  readonly orbitRy: number;
  /** Angular velocity in radians/sec */
  readonly orbitSpeed: number;
  /** Initial phase offset in radians */
  readonly orbitPhase: number;
  /** Scroll progress [0..1] when this card starts gliding down */
  readonly staggerStart: number;
  /** Scroll progress [0..1] when this card locks into its grid slot */
  readonly staggerEnd: number;
  /** Subtle horizontal arc deflection (px) midway through flight */
  readonly arcX: number;
  /** Layer ordering in hero so some prints gently frame behind/around the title */
  readonly heroLayer: 'front' | 'back';
}

export interface RectBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface PlaygroundCardTransformFrame {
  readonly translateX: number;
  readonly translateY: number;
  readonly scale: number;
  readonly rotateDeg: number;
  readonly localProgress: number;
  readonly isSettled: boolean;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function computePlaygroundScrollProgress(
  scrollY: number,
  transitionDistancePx: number,
): number {
  if (!Number.isFinite(scrollY) || !Number.isFinite(transitionDistancePx)) {
    return 0;
  }
  if (transitionDistancePx <= 0) return 1;
  return clamp01(scrollY / transitionDistancePx);
}

export function computeOrbitOffset(
  spec: Pick<
    PlaygroundHeroAnchorSpec,
    'orbitRx' | 'orbitRy' | 'orbitSpeed' | 'orbitPhase'
  >,
  elapsedSec: number,
): { orbitX: number; orbitY: number; orbitTiltDeg: number } {
  const t = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const angle = t * spec.orbitSpeed + spec.orbitPhase;
  return {
    orbitX:
      Math.cos(angle) * spec.orbitRx +
      Math.sin(angle * 0.52) * (spec.orbitRx * 0.28),
    orbitY:
      Math.sin(angle) * spec.orbitRy +
      Math.cos(angle * 0.64) * (spec.orbitRy * 0.22),
    orbitTiltDeg: Math.sin(angle * 0.72) * 1.65,
  };
}

/**
 * Computes the GPU transform that moves a gallery card from its orbiting position
 * around the centered Playground hero headline directly into its exact masonry slot.
 */
export function computeFloatingCardTransform(params: {
  rawProgress: number;
  elapsedSec: number;
  spec: PlaygroundHeroAnchorSpec;
  heroRect: RectBox;
  slotRect: RectBox;
  reducedMotion: boolean;
}): PlaygroundCardTransformFrame {
  const { rawProgress, elapsedSec, spec, heroRect, slotRect, reducedMotion } =
    params;

  if (reducedMotion || slotRect.width <= 0 || heroRect.width <= 0) {
    return {
      translateX: 0,
      translateY: 0,
      scale: 1,
      rotateDeg: 0,
      localProgress: 1,
      isSettled: true,
    };
  }

  const span = Math.max(0.05, spec.staggerEnd - spec.staggerStart);
  const localRaw = clamp01((rawProgress - spec.staggerStart) / span);
  const eased = easeInOutCubic(localRaw);
  const inv = 1 - eased;

  if (inv <= 0.001) {
    return {
      translateX: 0,
      translateY: 0,
      scale: 1,
      rotateDeg: 0,
      localProgress: 1,
      isSettled: true,
    };
  }

  const isCompactMobile = heroRect.width < 640;
  const isTablet = heroRect.width >= 640 && heroRect.width < 1024;

  const targetHeroWidth = isCompactMobile
    ? Math.min(spec.heroWidthPx * 0.54, heroRect.width * 0.24)
    : isTablet
      ? Math.min(spec.heroWidthPx * 0.78, heroRect.width * 0.2)
      : spec.heroWidthPx;

  const heroScale = Math.min(
    0.92,
    Math.max(0.28, targetHeroWidth / slotRect.width),
  );

  // Pull outer x anchors gently inward on compact screens so nothing clips off-edge
  const adjustedXPct = isCompactMobile
    ? 0.5 + (spec.xPct - 0.5) * 0.86
    : spec.xPct;

  const heroCenterX = heroRect.left + adjustedXPct * heroRect.width;
  const heroCenterY = heroRect.top + spec.yPct * heroRect.height;
  const slotCenterX = slotRect.left + slotRect.width * 0.5;
  const slotCenterY = slotRect.top + slotRect.height * 0.5;

  const orbitScale = isCompactMobile ? 0.55 : 1;
  const orbit = computeOrbitOffset(spec, elapsedSec);
  const arcOffsetX =
    Math.sin(Math.PI * eased) * spec.arcX * (isCompactMobile ? 0.35 : 1);

  return {
    translateX:
      (heroCenterX - slotCenterX) * inv +
      arcOffsetX +
      orbit.orbitX * orbitScale * inv,
    translateY:
      (heroCenterY - slotCenterY) * inv + orbit.orbitY * orbitScale * inv,
    scale: heroScale + (1 - heroScale) * eased,
    rotateDeg: (spec.tiltDeg + orbit.orbitTiltDeg) * inv,
    localProgress: eased,
    isSettled: false,
  };
}

/**
 * Computes opacity & subtle rise for non-floating gallery cards as the user scrolls
 * from the hero into the second fold 4-column masonry grid.
 */
export function computeSecondaryCardReveal(
  rawProgress: number,
  reducedMotion: boolean,
): { opacity: number; translateY: number } {
  if (reducedMotion) {
    return { opacity: 1, translateY: 0 };
  }
  const t = easeInOutCubic(clamp01((rawProgress - 0.28) / 0.56));
  return {
    opacity: 0.22 + 0.78 * t,
    translateY: 26 * (1 - t),
  };
}
