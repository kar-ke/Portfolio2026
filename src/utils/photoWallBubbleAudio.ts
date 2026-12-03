export interface WaterBubbleParams {
  /** Starting Minnaert resonance frequency (Hz) */
  readonly startFreqHz: number;
  /** Peak upward-swept bubble pop frequency (Hz) */
  readonly endFreqHz: number;
  /** Subtle glassy overtone multiplier */
  readonly harmonicRatio: number;
  /** Total single-bubble envelope duration (ms) */
  readonly durationMs: number;
  /** Gentle, non-intrusive peak output gain (0..1) */
  readonly peakGain: number;
}

export const WATER_BUBBLE_AUDIO_CONFIG = {
  baseStartFreqHz: 390,
  baseEndFreqHz: 1040,
  harmonicRatio: 2.02,
  durationMs: 88,
  peakGain: 0.22,
  minTriggerIntervalMs: 55,
} as const;

/**
 * Pure deterministic synthesizer parameters for a single organic water bubble pop.
 * Applies a subtle natural pitch nuance per hover so consecutive hovers feel like real droplets.
 */
export function buildWaterBubbleParams(hoverSequence = 0): WaterBubbleParams {
  // Subtle organic +/-6% pitch variation using a smooth deterministic cycle
  const variationSteps = [0, 0.04, -0.03, 0.06, -0.05, 0.02, -0.02];
  const idx =
    ((Math.floor(hoverSequence) % variationSteps.length) +
      variationSteps.length) %
    variationSteps.length;
  const pitchFactor = 1 + variationSteps[idx];

  return {
    startFreqHz: Math.round(
      WATER_BUBBLE_AUDIO_CONFIG.baseStartFreqHz * pitchFactor,
    ),
    endFreqHz: Math.round(
      WATER_BUBBLE_AUDIO_CONFIG.baseEndFreqHz * pitchFactor,
    ),
    harmonicRatio: WATER_BUBBLE_AUDIO_CONFIG.harmonicRatio,
    durationMs: WATER_BUBBLE_AUDIO_CONFIG.durationMs,
    peakGain: WATER_BUBBLE_AUDIO_CONFIG.peakGain,
  };
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

const GLOBAL_UNLOCK_EVENTS = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'keydown',
  'touchstart',
  'touchend',
  'wheel',
  'pointermove',
] as const;

let sharedAudioCtx: AudioContext | null = null;
let sharedListenersBound = false;
let sharedSilentPrimed = false;

function getOrCreateSharedAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new Ctor();
      sharedSilentPrimed = false;
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

function primeSilentAudioBuffer(ctx: AudioContext): void {
  if (sharedSilentPrimed) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    sharedSilentPrimed = true;
  } catch {
    // Ignore priming failures before browser unlocks audio output
  }
}

function attemptUnlockSharedAudioContext(): void {
  const ctx = getOrCreateSharedAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    primeSilentAudioBuffer(ctx);
    detachGlobalUnlockListeners();
    return;
  }

  // Handle both 'suspended' and iOS/WebKit 'interrupted' states
  void ctx
    .resume()
    .then(() => {
      if (sharedAudioCtx && sharedAudioCtx.state === 'running') {
        primeSilentAudioBuffer(sharedAudioCtx);
        detachGlobalUnlockListeners();
      }
    })
    .catch(() => {});
}

function detachGlobalUnlockListeners(): void {
  if (typeof window === 'undefined' || !sharedListenersBound) return;
  sharedListenersBound = false;
  for (const eventName of GLOBAL_UNLOCK_EVENTS) {
    window.removeEventListener(eventName, attemptUnlockSharedAudioContext, true);
  }
}

/**
 * Eagerly initializes the shared Web Audio context and binds capture-phase unlock
 * listeners from app startup so hover sound is ready immediately whenever the
 * browser permits audio playback, and stays unlocked across route transitions.
 */
export function initPhotoWallBubbleAudioUnlock(): void {
  if (typeof window === 'undefined') return;
  attemptUnlockSharedAudioContext();
  if (sharedAudioCtx?.state === 'running' || sharedListenersBound) return;
  sharedListenersBound = true;
  for (const eventName of GLOBAL_UNLOCK_EVENTS) {
    window.addEventListener(eventName, attemptUnlockSharedAudioContext, {
      capture: true,
      passive: true,
    });
  }
}

/**
 * Lightweight, zero-dependency Web Audio synthesizer for a single tactile water bubble sound
 * on each photo hover. Uses Minnaert bubble resonance (smooth upward sine pitch sweep + soft
 * glassy harmonic shimmer) backed by a persistent session-wide AudioContext.
 */
export class PhotoWallBubbleSoundEngine {
  private hoverCount = 0;
  private lastPlayedAtMs = 0;

  public attachUnlockListeners(): void {
    initPhotoWallBubbleAudioUnlock();
  }

  public unlock(): void {
    attemptUnlockSharedAudioContext();
  }

  private ensureContext(): AudioContext | null {
    return getOrCreateSharedAudioContext();
  }

  /**
   * Plays a single crisp water bubble pop for a photo hover.
   * Debounced so rapid boundary transitions never double-fire.
   */
  public playBubble(): void {
    const nowMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastPlayedAtMs < WATER_BUBBLE_AUDIO_CONFIG.minTriggerIntervalMs) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'running') {
      this.triggerSingleBubble(ctx);
      return;
    }

    // Attempt immediate resume; only play if the browser resumes right away so bubbles never queue up stale
    const requestedAtMs = nowMs;
    void ctx
      .resume()
      .then(() => {
        const elapsedMs =
          (typeof performance !== 'undefined' ? performance.now() : Date.now()) -
          requestedAtMs;
        if (
          sharedAudioCtx &&
          sharedAudioCtx.state === 'running' &&
          elapsedMs < 250
        ) {
          primeSilentAudioBuffer(sharedAudioCtx);
          detachGlobalUnlockListeners();
          this.triggerSingleBubble(sharedAudioCtx);
        }
      })
      .catch(() => {});
  }

  private triggerSingleBubble(ctx: AudioContext): void {
    const nowMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastPlayedAtMs < WATER_BUBBLE_AUDIO_CONFIG.minTriggerIntervalMs) {
      return;
    }
    this.lastPlayedAtMs = nowMs;

    const params = buildWaterBubbleParams(this.hoverCount++);
    const t0 = ctx.currentTime + 0.004;
    const durSec = params.durationMs / 1000;

    try {
      // Soft low-pass filter keeps the droplet warm and round with zero harshness
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, t0);
      filter.Q.setValueAtTime(1.4, t0);
      filter.connect(ctx.destination);

      // 1. Primary water bubble body (exponential upward Minnaert pitch sweep)
      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(params.startFreqHz, t0);
      bodyOsc.frequency.exponentialRampToValueAtTime(
        params.endFreqHz,
        t0 + durSec * 0.78,
      );

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, t0);
      bodyGain.gain.linearRampToValueAtTime(params.peakGain, t0 + 0.007);
      bodyGain.gain.exponentialRampToValueAtTime(
        params.peakGain * 0.42,
        t0 + durSec * 0.52,
      );
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(filter);

      // 2. Subtle liquid-glass harmonic glint
      const glintOsc = ctx.createOscillator();
      glintOsc.type = 'sine';
      glintOsc.frequency.setValueAtTime(
        params.startFreqHz * params.harmonicRatio,
        t0 + 0.006,
      );
      glintOsc.frequency.exponentialRampToValueAtTime(
        params.endFreqHz * params.harmonicRatio,
        t0 + durSec * 0.64,
      );

      const glintGain = ctx.createGain();
      glintGain.gain.setValueAtTime(0.0001, t0 + 0.006);
      glintGain.gain.linearRampToValueAtTime(
        params.peakGain * 0.16,
        t0 + 0.014,
      );
      glintGain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec * 0.68);

      glintOsc.connect(glintGain);
      glintGain.connect(filter);

      bodyOsc.start(t0);
      bodyOsc.stop(t0 + durSec + 0.012);
      glintOsc.start(t0 + 0.006);
      glintOsc.stop(t0 + durSec * 0.72 + 0.012);

      bodyOsc.onended = () => {
        try {
          bodyOsc.disconnect();
          bodyGain.disconnect();
          glintOsc.disconnect();
          glintGain.disconnect();
          filter.disconnect();
        } catch {
          // Ignore cleanup errors
        }
      };
    } catch {
      // Ignore Web Audio scheduling errors in restricted browser contexts
    }
  }

  public dispose(): void {
    // Keep the shared AudioContext alive across route/component mounts so
    // an already-unlocked session never drops back to a suspended state.
  }
}
