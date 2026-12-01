import { CV_PRINTER_TIMING, CV_PRINTER_TOTAL_DURATION_MS } from './cvPrinter';

export interface PrinterSoundCue {
  readonly kind: 'relay-click' | 'warmup-hum' | 'feed-step' | 'paper-tear';
  readonly startMs: number;
  readonly durationMs: number;
}

export interface PrinterSoundSchedule {
  readonly cues: readonly PrinterSoundCue[];
  readonly totalDurationMs: number;
}

export const CV_PRINTER_AUDIO_GAIN = {
  unmuted: 0.55,
  muted: 0,
} as const;

/** Maps boolean muted flag to Web Audio master gain value. */
export function computeSoundMasterGain(muted: boolean): number {
  return muted ? CV_PRINTER_AUDIO_GAIN.muted : CV_PRINTER_AUDIO_GAIN.unmuted;
}

/**
 * Pure deterministic cue timeline synchronized to the visual 3D printer phases:
 *   - Warm-up: relay click + gentle stepper hum + head home click
 *   - Printing: 14 stepped mechanical paper-feed passes matching computeThermalFeedProgress
 *   - Tearing: serrated perforation tear + paper settle
 */
export function buildPrinterSoundSchedule(
  reducedMotion = false,
): PrinterSoundSchedule {
  if (reducedMotion) {
    return {
      cues: [
        { kind: 'relay-click', startMs: 10, durationMs: 24 },
        { kind: 'paper-tear', startMs: 140, durationMs: 220 },
      ],
      totalDurationMs: CV_PRINTER_TIMING.reducedMotionTotalMs,
    };
  }

  const cues: PrinterSoundCue[] = [];
  const warmMs = CV_PRINTER_TIMING.warmingDurationMs;
  const printMs = CV_PRINTER_TIMING.printingDurationMs;
  const tearMs = CV_PRINTER_TIMING.tearingDurationMs;

  // Warm-up phase cues
  cues.push({ kind: 'relay-click', startMs: 12, durationMs: 22 });
  cues.push({ kind: 'warmup-hum', startMs: 36, durationMs: warmMs - 80 });
  cues.push({ kind: 'relay-click', startMs: Math.round(warmMs * 0.68), durationMs: 20 });

  // Stepped line-feed printing cues (14 passes matching visual feedLines & 0.72 duty cycle)
  const lineCount = CV_PRINTER_TIMING.feedLines;
  const lineStepMs = printMs / lineCount;
  const activePassMs = Math.round(lineStepMs * 0.68);
  for (let i = 0; i < lineCount; i++) {
    cues.push({
      kind: 'feed-step',
      startMs: Math.round(warmMs + i * lineStepMs),
      durationMs: activePassMs,
    });
  }

  // Perforation tear cue
  cues.push({
    kind: 'paper-tear',
    startMs: warmMs + printMs + 20,
    durationMs: Math.round(tearMs * 0.72),
  });

  return {
    cues,
    totalDurationMs: CV_PRINTER_TOTAL_DURATION_MS,
  };
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Self-contained procedural Web Audio synthesizer for realistic desktop thermal/roller
 * printer mechanics (stepper spin-up, stepped paper-feed passes, and serrated tear-off).
 * Supports real-time muting without interrupting an active print sequence.
 */
export class CvPrinterSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private activeNodes: AudioScheduledSourceNode[] = [];
  private muted = false;

  private ensureContext(): AudioContext | null {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      try {
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(
          computeSoundMasterGain(this.muted),
          this.ctx.currentTime,
        );
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createPaperNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createPaperNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buffer.getChannelData(0);

    // Subtle pink-tinted white noise sounds much more like real matte paper friction than harsh raw noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      channel[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.34) * 0.9));
    }
    return buffer;
  }

  private trackNode(node: AudioScheduledSourceNode): void {
    this.activeNodes.push(node);
    node.onended = () => {
      const idx = this.activeNodes.indexOf(node);
      if (idx !== -1) this.activeNodes.splice(idx, 1);
    };
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(
        computeSoundMasterGain(muted),
        now + 0.028,
      );
    } catch {
      // Ignore audio scheduling errors in restricted environments
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stop(): void {
    const nodes = this.activeNodes.splice(0);
    for (const node of nodes) {
      try {
        node.stop();
      } catch {
        // Node may already have stopped
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
  }

  public playPrintSequence(reducedMotion = false): void {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const schedule = buildPrinterSoundSchedule(reducedMotion);
    const t0 = ctx.currentTime + 0.015;
    let feedIndex = 0;

    for (const cue of schedule.cues) {
      const start = t0 + cue.startMs / 1000;
      const dur = Math.max(0.015, cue.durationMs / 1000);

      if (cue.kind === 'relay-click') {
        this.scheduleRelayClick(ctx, start, dur);
      } else if (cue.kind === 'warmup-hum') {
        this.scheduleWarmupHum(ctx, start, dur);
      } else if (cue.kind === 'feed-step') {
        this.scheduleFeedStep(ctx, start, dur, feedIndex);
        feedIndex += 1;
      } else if (cue.kind === 'paper-tear') {
        this.schedulePaperTear(ctx, start, dur);
      }
    }
  }

  private scheduleRelayClick(
    ctx: AudioContext,
    start: number,
    duration: number,
  ): void {
    if (!this.masterGain || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, start);
    filter.Q.setValueAtTime(3.2, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.28, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    this.trackNode(src);
    src.start(start, 0.05, duration + 0.01);
    src.stop(start + duration + 0.015);
  }

  private scheduleWarmupHum(
    ctx: AudioContext,
    start: number,
    duration: number,
  ): void {
    if (!this.masterGain) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';

    osc1.frequency.setValueAtTime(92, start);
    osc1.frequency.exponentialRampToValueAtTime(164, start + duration * 0.45);
    osc1.frequency.exponentialRampToValueAtTime(132, start + duration);

    osc2.frequency.setValueAtTime(184, start);
    osc2.frequency.exponentialRampToValueAtTime(328, start + duration * 0.45);
    osc2.frequency.exponentialRampToValueAtTime(264, start + duration);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(420, start);
    lowpass.Q.setValueAtTime(1.1, start);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.22, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.16, start + 0.09);
    env.gain.setValueAtTime(0.14, start + duration - 0.12);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc1.connect(lowpass);
    osc2.connect(osc2Gain);
    osc2Gain.connect(lowpass);
    lowpass.connect(env);
    env.connect(this.masterGain);

    this.trackNode(osc1);
    this.trackNode(osc2);
    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + duration + 0.02);
    osc2.stop(start + duration + 0.02);
  }

  private scheduleFeedStep(
    ctx: AudioContext,
    start: number,
    duration: number,
    stepIndex: number,
  ): void {
    if (!this.masterGain || !this.noiseBuffer) return;

    // 1. Tactile stepper-motor micro-whir (slight organic pitch variation per pass)
    const pitchJitter = ((stepIndex * 37) % 11) - 5;
    const baseFreq = 228 + pitchJitter * 3.2;

    const motor = ctx.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(baseFreq, start);
    motor.frequency.linearRampToValueAtTime(baseFreq * 1.18, start + duration * 0.55);
    motor.frequency.linearRampToValueAtTime(baseFreq * 0.94, start + duration);

    const motorFilter = ctx.createBiquadFilter();
    motorFilter.type = 'bandpass';
    motorFilter.frequency.setValueAtTime(640 + pitchJitter * 14, start);
    motorFilter.Q.setValueAtTime(2.6, start);

    const motorGain = ctx.createGain();
    motorGain.gain.setValueAtTime(0.0001, start);
    motorGain.gain.linearRampToValueAtTime(0.11, start + 0.012);
    motorGain.gain.setValueAtTime(0.09, start + duration * 0.72);
    motorGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    motor.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(this.masterGain);

    this.trackNode(motor);
    motor.start(start);
    motor.stop(start + duration + 0.015);

    // 2. Crisp paper roller friction rustle
    const paper = ctx.createBufferSource();
    paper.buffer = this.noiseBuffer;
    const offset = ((stepIndex * 0.13) % 0.85) + 0.02;

    const paperFilter = ctx.createBiquadFilter();
    paperFilter.type = 'bandpass';
    paperFilter.frequency.setValueAtTime(2800 + pitchJitter * 45, start);
    paperFilter.Q.setValueAtTime(1.4, start);

    const paperGain = ctx.createGain();
    paperGain.gain.setValueAtTime(0.0001, start);
    paperGain.gain.linearRampToValueAtTime(0.16, start + 0.016);
    paperGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    paper.connect(paperFilter);
    paperFilter.connect(paperGain);
    paperGain.connect(this.masterGain);

    this.trackNode(paper);
    paper.start(start, offset, duration + 0.02);
    paper.stop(start + duration + 0.02);
  }

  private schedulePaperTear(
    ctx: AudioContext,
    start: number,
    duration: number,
  ): void {
    if (!this.masterGain || !this.noiseBuffer) return;

    // Serrated perforation rip: filtered noise swept upward with rapid micro-tooth flutter
    const rip = ctx.createBufferSource();
    rip.buffer = this.noiseBuffer;

    const ripFilter = ctx.createBiquadFilter();
    ripFilter.type = 'bandpass';
    ripFilter.frequency.setValueAtTime(1350, start);
    ripFilter.frequency.exponentialRampToValueAtTime(3600, start + duration * 0.78);
    ripFilter.frequency.exponentialRampToValueAtTime(1900, start + duration);
    ripFilter.Q.setValueAtTime(1.5, start);

    const ripGain = ctx.createGain();
    ripGain.gain.setValueAtTime(0.0001, start);
    ripGain.gain.linearRampToValueAtTime(0.32, start + 0.025);
    ripGain.gain.setValueAtTime(0.28, start + duration * 0.68);
    ripGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    // Fast flutter LFO simulates perforation teeth snapping cleanly across the roll
    const flutter = ctx.createOscillator();
    flutter.type = 'sine';
    flutter.frequency.setValueAtTime(42, start);
    const flutterDepth = ctx.createGain();
    flutterDepth.gain.setValueAtTime(0.09, start);
    flutter.connect(flutterDepth);
    flutterDepth.connect(ripGain.gain);

    rip.connect(ripFilter);
    ripFilter.connect(ripGain);
    ripGain.connect(this.masterGain);

    this.trackNode(rip);
    this.trackNode(flutter);
    rip.start(start, 0.18, duration + 0.04);
    flutter.start(start);
    rip.stop(start + duration + 0.04);
    flutter.stop(start + duration + 0.04);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
  }
}
