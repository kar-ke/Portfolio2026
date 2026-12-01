import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  createInitialSnakeState,
  queueSnakeDirection,
  SNAKE_GAME_CONFIG,
  stepSnakeState,
  type GridPoint,
  type SnakeDirection,
  type SnakeGameState,
  type SnakeGameStatus,
} from '../../utils/snakeGame';

const BEST_SCORE_STORAGE_KEY = 'karke_footer_snake_best_v1';

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

const PARTICLE_POOL_SIZE = 16;

function readStoredBestScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredBestScore(score: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.max(0, score)));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function playSubtleTone(
  audioCtxRef: { current: AudioContext | null },
  kind: 'eat' | 'gameover',
): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'eat') {
      osc.type = 'triangle';
      const jitter = 0.96 + Math.random() * 0.08;
      osc.frequency.setValueAtTime(520 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(760 * jitter, now + 0.07);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.2);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

/**
 * Panoramic rounded obsidian Snake arena matching the exact reference box geometry:
 * - At rest: pure dark recessed rounded container showing the 3 crisp rounded white
 *   snake squares and the vibrant blue rotated diamond food ahead of them.
 * - Starts immediately when pressing any Arrow key while the footer is in view
 *   (no cursor click required).
 * - Hitting outer walls wraps cleanly to the opposite edge; self-collision resets
 *   directly back to the resting state with no Game Over modal.
 */
export const FooterSnakeGame = memo(function FooterSnakeGame() {
  const initialBest = readStoredBestScore();
  const stateRef = useRef<SnakeGameState>(createInitialSnakeState(initialBest));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const kickRenderRef = useRef<() => void>(() => {});

  const particlesRef = useRef<BurstParticle[]>(
    Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.3,
      size: 2,
    })),
  );

  const [hud, setHud] = useState<{
    status: SnakeGameStatus;
    score: number;
    bestScore: number;
  }>(() => ({
    status: stateRef.current.status,
    score: stateRef.current.score,
    bestScore: stateRef.current.bestScore,
  }));

  const syncHud = useCallback((next: SnakeGameState) => {
    setHud((prev) =>
      prev.status === next.status &&
      prev.score === next.score &&
      prev.bestScore === next.bestScore
        ? prev
        : {
            status: next.status,
            score: next.score,
            bestScore: next.bestScore,
          },
    );
  }, []);

  const clearParticles = useCallback(() => {
    const pool = particlesRef.current;
    for (let i = 0; i < pool.length; i++) {
      pool[i].active = false;
    }
  }, []);

  const spawnEatParticles = useCallback((cell: GridPoint) => {
    const pool = particlesRef.current;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < 8; i++) {
      const p = pool[i];
      if (!p.active) {
        const angle = (Math.PI * 2 * spawned) / 8 + (Math.random() - 0.5) * 0.35;
        const speed = 2.4 + Math.random() * 2.2;
        p.active = true;
        p.x = cell.x + 0.5;
        p.y = cell.y + 0.5;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 0;
        p.maxLife = 0.28 + Math.random() * 0.14;
        p.size = 2 + (spawned % 2);
        spawned++;
      }
    }
  }, []);

  const resetToReady = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      event?.stopPropagation();
      event?.currentTarget.blur();
      clearParticles();
      const fresh = createInitialSnakeState(stateRef.current.bestScore);
      stateRef.current = fresh;
      syncHud(fresh);
      kickRenderRef.current();
    },
    [clearParticles, syncHud],
  );

  const togglePause = useCallback(
    (event?: React.MouseEvent<HTMLButtonElement>) => {
      event?.stopPropagation();
      event?.currentTarget.blur();
      const cur = stateRef.current;
      if (cur.status === 'playing') {
        const paused: SnakeGameState = { ...cur, status: 'paused' };
        stateRef.current = paused;
        syncHud(paused);
        kickRenderRef.current();
      } else if (cur.status === 'paused') {
        const resumed: SnakeGameState = { ...cur, status: 'playing' };
        stateRef.current = resumed;
        syncHud(resumed);
        kickRenderRef.current();
      }
    },
    [syncHud],
  );

  const steer = useCallback(
    (dir: SnakeDirection) => {
      const cur = stateRef.current;
      if (cur.status === 'ready' || cur.status === 'paused') {
        const active: SnakeGameState = { ...cur, status: 'playing' };
        const started = queueSnakeDirection(active, dir, SNAKE_GAME_CONFIG);
        stateRef.current = started;
        syncHud(started);
        kickRenderRef.current();
        return;
      }
      const next = queueSnakeDirection(cur, dir, SNAKE_GAME_CONFIG);
      if (next !== cur) {
        stateRef.current = next;
      }
    },
    [syncHud],
  );

  // Keyboard steering — pressing any Arrow key when the footer box is visible starts the game directly
  useEffect(() => {
    const isStageVisibleInViewport = (): boolean => {
      const el = stageRef.current;
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return rect.height > 0 && rect.top < window.innerHeight - 60 && rect.bottom > 60;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const cur = stateRef.current;
      const visible = isStageVisibleInViewport();
      const stageFocused =
        stageRef.current !== null &&
        (document.activeElement === stageRef.current ||
          stageRef.current.contains(document.activeElement));

      const key = event.key;
      const arrowDir: SnakeDirection | null =
        key === 'ArrowUp'
          ? 'up'
          : key === 'ArrowDown'
            ? 'down'
            : key === 'ArrowLeft'
              ? 'left'
              : key === 'ArrowRight'
                ? 'right'
                : null;

      // Arrow keys start from ready (or resume from paused) whenever the footer arena is in view
      if (arrowDir) {
        if (visible || stageFocused) {
          event.preventDefault();
          steer(arrowDir);
        }
        return;
      }

      // WASD / Pause / Reset only while already active and visible
      const isActive = cur.status === 'playing' || cur.status === 'paused';
      if (!isActive || !visible) return;

      if (key === 'w' || key === 'W') {
        event.preventDefault();
        steer('up');
      } else if (key === 's' || key === 'S') {
        event.preventDefault();
        steer('down');
      } else if (key === 'a' || key === 'A') {
        event.preventDefault();
        steer('left');
      } else if (key === 'd' || key === 'D') {
        event.preventDefault();
        steer('right');
      } else if (key === ' ' || key === 'p' || key === 'P' || key === 'Escape') {
        event.preventDefault();
        togglePause();
      } else if (key === 'r' || key === 'R') {
        event.preventDefault();
        resetToReady();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resetToReady, steer, togglePause]);

  // Demand-driven Canvas2D render & simulation loop (0 idle CPU burn, crisp 60fps when playing)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let isLoopRunning = false;
    let lastTime = performance.now();
    let tickAccumMs = 0;
    let widthCss = 1200;
    let heightCss = 400;
    let cachedBgGrad: CanvasGradient | null = null;

    const rebuildBgGradient = () => {
      const grad = ctx.createRadialGradient(
        widthCss * 0.45,
        heightCss * 0.5,
        Math.min(widthCss, heightCss) * 0.1,
        widthCss * 0.5,
        heightCss * 0.5,
        Math.max(widthCss, heightCss) * 0.72,
      );
      grad.addColorStop(0, '#121215');
      grad.addColorStop(0.65, '#0D0D10');
      grad.addColorStop(1, '#09090B');
      cachedBgGrad = grad;
    };

    const hasActiveParticles = (): boolean => {
      const pool = particlesRef.current;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].active) return true;
      }
      return false;
    };

    const paintCanvas = (now: number, clampedDtSec: number) => {
      const { cols, rows } = SNAKE_GAME_CONFIG;
      const padX = Math.max(14, Math.round(widthCss * 0.02));
      const padY = Math.max(12, Math.round(heightCss * 0.055));
      const availW = Math.max(120, widthCss - padX * 2);
      const availH = Math.max(80, heightCss - padY * 2);
      const cellSize = Math.floor(Math.min(availW / cols, availH / rows));
      const boardW = cellSize * cols;
      const boardH = cellSize * rows;
      const offsetX = Math.floor((widthCss - boardW) / 2);
      const offsetY = Math.floor((heightCss - boardH) / 2);

      // Deep velvety recessed monochrome interior matching reference
      ctx.fillStyle = cachedBgGrad ?? '#0D0D10';
      ctx.fillRect(0, 0, widthCss, heightCss);

      const snapshot = stateRef.current;

      // Vibrant blue rotated rounded diamond food with lightweight multi-pass halo
      const foodCx = offsetX + snapshot.food.x * cellSize + cellSize / 2;
      const foodCy = offsetY + snapshot.food.y * cellSize + cellSize / 2;
      const diamondSide = Math.max(10, Math.round(cellSize * 0.66));
      const diamondRadius = Math.max(2.5, Math.round(diamondSide * 0.22));
      const pulse =
        snapshot.status === 'playing' ? 0.5 + 0.5 * Math.sin(now * 0.005) : 0.45;

      ctx.save();
      ctx.translate(foodCx, foodCy);
      ctx.rotate(Math.PI / 4);

      // Soft outer cobalt halo (fast vector pass, zero expensive shadowBlur)
      const outerSide = diamondSide + 8 + pulse * 3;
      ctx.fillStyle = `rgba(29, 107, 255, ${(0.12 + pulse * 0.08).toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(-outerSide / 2, -outerSide / 2, outerSide, outerSide, diamondRadius + 3);
      ctx.fill();

      const midSide = diamondSide + 3.5;
      ctx.fillStyle = `rgba(37, 99, 235, ${(0.22 + pulse * 0.1).toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(-midSide / 2, -midSide / 2, midSide, midSide, diamondRadius + 1.5);
      ctx.fill();

      // Crisp electric blue diamond core
      ctx.fillStyle = '#1D6BFF';
      ctx.beginPath();
      ctx.roundRect(-diamondSide / 2, -diamondSide / 2, diamondSide, diamondSide, diamondRadius);
      ctx.fill();

      // Subtle inner highlight glint
      const innerSide = Math.max(4, diamondSide * 0.54);
      ctx.fillStyle = 'rgba(147, 197, 253, 0.28)';
      ctx.beginPath();
      ctx.roundRect(-innerSide / 2, -innerSide / 2, innerSide, innerSide, Math.max(1.5, diamondRadius * 0.6));
      ctx.fill();
      ctx.restore();

      // Chunky crisp rounded square monochrome snake segments
      const segCount = snapshot.snake.length;
      const gap = Math.max(2, Math.round(cellSize * 0.12));
      const segSize = Math.max(8, cellSize - gap * 2);
      const segRadius = Math.max(2.5, Math.round(segSize * 0.2));

      for (let i = segCount - 1; i >= 0; i--) {
        const seg = snapshot.snake[i];
        const sx = offsetX + seg.x * cellSize + gap;
        const sy = offsetY + seg.y * cellSize + gap;

        if (i === 0) {
          ctx.fillStyle = '#EAEAEF';
        } else if (segCount <= 4) {
          ctx.fillStyle = '#E2E2E7';
        } else {
          const t = i / Math.max(1, segCount - 1);
          const lum = Math.round(230 - t * 88);
          ctx.fillStyle = `rgb(${lum}, ${lum}, ${Math.min(255, lum + 3)})`;
        }

        ctx.beginPath();
        ctx.roundRect(sx, sy, segSize, segSize, segRadius);
        ctx.fill();
      }

      // Pooled blue-tinted eat burst particles
      const pool = particlesRef.current;
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += clampedDtSec;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * clampedDtSec;
        p.y += p.vy * clampedDtSec;
        const alpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = `rgba(96, 165, 250, ${(alpha * 0.85).toFixed(3)})`;
        ctx.fillRect(
          Math.round(offsetX + p.x * cellSize - p.size / 2),
          Math.round(offsetY + p.y * cellSize - p.size / 2),
          p.size,
          p.size,
        );
      }
    };

    const tickLoop = (now: number) => {
      const rawDtMs = now - lastTime;
      lastTime = now;
      const clampedDtSec = Math.min(Math.max(rawDtMs, 0) / 1000, 0.05);

      const cur = stateRef.current;
      if (cur.status === 'playing') {
        tickAccumMs += Math.min(Math.max(rawDtMs, 0), 50);
        while (tickAccumMs >= stateRef.current.tickMs && stateRef.current.status === 'playing') {
          tickAccumMs -= stateRef.current.tickMs;
          const next = stepSnakeState(stateRef.current, SNAKE_GAME_CONFIG);
          stateRef.current = next;

          if (next.justAte && next.lastEatenAt) {
            spawnEatParticles(next.lastEatenAt);
            playSubtleTone(audioCtxRef, 'eat');
            if (next.bestScore > readStoredBestScore()) {
              writeStoredBestScore(next.bestScore);
            }
          }
          if (next.justReset) {
            clearParticles();
            playSubtleTone(audioCtxRef, 'gameover');
            writeStoredBestScore(next.bestScore);
            tickAccumMs = 0;
          }
          syncHud(next);
        }
      } else {
        tickAccumMs = 0;
      }

      paintCanvas(now, clampedDtSec);

      if (stateRef.current.status === 'playing' || hasActiveParticles()) {
        rafId = window.requestAnimationFrame(tickLoop);
      } else {
        isLoopRunning = false;
      }
    };

    const kickRender = () => {
      const now = performance.now();
      lastTime = now;
      paintCanvas(now, 0);
      if (!isLoopRunning && (stateRef.current.status === 'playing' || hasActiveParticles())) {
        isLoopRunning = true;
        rafId = window.requestAnimationFrame(tickLoop);
      }
    };

    kickRenderRef.current = kickRender;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      widthCss = rect.width;
      heightCss = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildBgGradient();
      paintCanvas(performance.now(), 0);
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(canvas);

    return () => {
      window.cancelAnimationFrame(rafId);
      isLoopRunning = false;
      ro.disconnect();
    };
  }, [clearParticles, spawnEatParticles, syncHud]);

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      steer(dx > 0 ? 'right' : 'left');
    } else {
      steer(dy > 0 ? 'down' : 'up');
    }
  };

  return (
    <div
      ref={stageRef}
      tabIndex={0}
      role="application"
      aria-label="Playable Snake game. Press arrow keys to start and steer."
      data-testid="footer-snake-box"
      data-game-status={hud.status}
      data-game-score={hud.score}
      data-game-best={hud.bestScore}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={[
        'group relative w-full h-[260px] sm:h-[340px] lg:h-[416px]',
        'rounded-[22px] overflow-hidden bg-[#0D0D10]',
        'border border-white/[0.12] focus:outline-none focus-visible:border-white/30',
        'shadow-[inset_0_26px_64px_rgba(0,0,0,0.48),inset_0_-18px_42px_rgba(0,0,0,0.34)]',
        'transition-colors duration-200 select-none',
      ].join(' ')}
    >
      <canvas
        ref={canvasRef}
        data-testid="snake-canvas"
        className="block w-full h-full"
      />

      {/* Minimal whisper-quiet corner HUD — invisible while resting, crisp live score when active */}
      {hud.status !== 'ready' && (
        <div className="pointer-events-none absolute top-4 right-5 flex items-center gap-3">
          <div className="font-mono text-[11.5px] tabular-nums text-white/45 flex items-center gap-2.5">
            <span data-testid="snake-score">
              Score <span className="text-white/85">{String(hud.score).padStart(2, '0')}</span>
            </span>
            {hud.bestScore > 0 && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span data-testid="snake-best">
                  Best <span className="text-white/75">{String(hud.bestScore).padStart(2, '0')}</span>
                </span>
              </>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={togglePause}
              aria-label={hud.status === 'playing' ? 'Pause Snake' : 'Resume Snake'}
              data-testid="snake-pause-btn"
              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white/50 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              {hud.status === 'playing' ? (
                <Pause className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={resetToReady}
              aria-label="Reset Snake"
              data-testid="snake-restart-btn"
              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white/50 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Paused Overlay */}
      {hud.status === 'paused' && (
        <div className="absolute inset-0 bg-[#09090B]/70 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-white/65">
            Paused
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center justify-center h-9 px-5 rounded-full bg-white/[0.14] hover:bg-white/[0.22] border border-white/[0.22] text-white text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={resetToReady}
              className="inline-flex items-center justify-center h-9 px-4 rounded-full border border-white/[0.14] hover:border-white/[0.28] text-white/75 hover:text-white text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
