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

/**
 * Lightweight, zero-dependency Web Audio synthesizer for a single tactile water bubble sound
 * on each photo hover. Uses Minnaert bubble resonance (smooth upward sine pitch sweep + soft
 * glassy harmonic shimmer) and unlocks silently on the first user gesture.
 */
export class PhotoWallBubbleSoundEngine {
  private ctx: AudioContext | null = null;
  private hoverCount = 0;
  private lastPlayedAtMs = 0;
  private unlockBound = false;

  private readonly handleUnlockGesture = () => {
    this.unlock();
  };

  public attachUnlockListeners(): void {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.handleUnlockGesture, {
      passive: true,
    });
    window.addEventListener('click', this.handleUnlockGesture, {
      passive: true,
    });
    window.addEventListener('keydown', this.handleUnlockGesture, {
      passive: true,
    });
    window.addEventListener('touchstart', this.handleUnlockGesture, {
      passive: true,
    });
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    return this.ctx;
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

    if (ctx.state === 'suspended') {
      // Attempt silent resume; only fire once running so bubbles never queue up stale
      void ctx
        .resume()
        .then(() => {
          if (this.ctx && this.ctx.state === 'running') {
            this.triggerSingleBubble(this.ctx);
          }
        })
        .catch(() => {});
      return;
    }

    if (ctx.state === 'running') {
      this.triggerSingleBubble(ctx);
    }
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
    if (typeof window !== 'undefined' && this.unlockBound) {
      window.removeEventListener('pointerdown', this.handleUnlockGesture);
      window.removeEventListener('click', this.handleUnlockGesture);
      window.removeEventListener('keydown', this.handleUnlockGesture);
      window.removeEventListener('touchstart', this.handleUnlockGesture);
      this.unlockBound = false;
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
