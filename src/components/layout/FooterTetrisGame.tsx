import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  computeGhostPieceY,
  createInitialTetrisState,
  getActivePieceCells,
  getTetrominoLocalCells,
  hardDropTetrisPiece,
  moveTetrisPiece,
  rotateTetrisPiece,
  startTetrisGame,
  stepTetrisState,
  TETRIS_GAME_CONFIG,
  type TetrisGameState,
  type TetrisGameStatus,
  type TetrominoType,
} from '../../utils/tetrisGame';

const BEST_SCORE_STORAGE_KEY = 'karke_footer_tetris_best_v1';

interface RowFlashEffect {
  row: number;
  life: number;
  maxLife: number;
}

interface LockParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

const PARTICLE_POOL_SIZE = 28;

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
  kind: 'lock' | 'clear' | 'reset',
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

    if (kind === 'lock') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.055);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (kind === 'clear') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(82, now + 0.18);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

/**
 * Draws a single soft-lit rounded pearl-white Tetris block matching the reference silhouette.
 */
function drawPearlBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
  variant: 'active' | 'locked' | 'ghost',
): void {
  if (variant === 'ghost') {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.06)';
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, size - 1, size - 1, radius);
    ctx.fill();
    ctx.stroke();
    return;
  }

  // Subtle vertical pearl gradient (bright satin silver-white top to cool alabaster base)
  const grad = ctx.createLinearGradient(x, y, x, y + size);
  if (variant === 'active') {
    grad.addColorStop(0, '#F3F4F6');
    grad.addColorStop(0.55, '#E4E6EB');
    grad.addColorStop(1, '#D3D6DD');
  } else {
    grad.addColorStop(0, '#E2E5EC');
    grad.addColorStop(0.55, '#D2D6DF');
    grad.addColorStop(1, '#C1C6D1');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, radius);
  ctx.fill();

  // Crisp 1px inner top sheen for tactile keycap depth
  ctx.strokeStyle =
    variant === 'active'
      ? 'rgba(255, 255, 255, 0.55)'
      : 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, size - 1, size - 1, radius);
  ctx.stroke();
}

/**
 * Panoramic dark midnight recessed Tetris arena matching the exact reference visual:
 * - At rest: pure dark recessed chamber with a crisp 4-block pearl-white T-tetromino
 *   resting on the floor (~27% from left).
 * - Press any Arrow key, Space, or click the arena to begin dropping tetrominoes.
 * - Arrow Left/Right move, Arrow Up rotates, Arrow Down soft-drops, Space hard-drops.
 */
export const FooterTetrisGame = memo(function FooterTetrisGame() {
  const initialBest = readStoredBestScore();
  const stateRef = useRef<TetrisGameState>(createInitialTetrisState(initialBest));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const kickRenderRef = useRef<() => void>(() => {});
  const flashesRef = useRef<RowFlashEffect[]>([]);

  const particlesRef = useRef<LockParticle[]>(
    Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.32,
      size: 2,
    })),
  );

  const [hud, setHud] = useState<{
    status: TetrisGameStatus;
    score: number;
    lines: number;
    bestScore: number;
    nextPiece: TetrominoType;
  }>(() => ({
    status: stateRef.current.status,
    score: stateRef.current.score,
    lines: stateRef.current.lines,
    bestScore: stateRef.current.bestScore,
    nextPiece: stateRef.current.nextPiece,
  }));

  const syncHud = useCallback((next: TetrisGameState) => {
    setHud((prev) =>
      prev.status === next.status &&
      prev.score === next.score &&
      prev.lines === next.lines &&
      prev.bestScore === next.bestScore &&
      prev.nextPiece === next.nextPiece
        ? prev
        : {
            status: next.status,
            score: next.score,
            lines: next.lines,
            bestScore: next.bestScore,
            nextPiece: next.nextPiece,
          },
    );
  }, []);

  const clearEffects = useCallback(() => {
    flashesRef.current = [];
    const pool = particlesRef.current;
    for (let i = 0; i < pool.length; i += 1) {
      pool[i].active = false;
    }
  }, []);

  const spawnClearParticles = useCallback((rows: readonly number[]) => {
    const pool = particlesRef.current;
    for (const row of rows) {
      flashesRef.current.push({ row, life: 0, maxLife: 0.28 });
      let spawned = 0;
      for (let i = 0; i < pool.length && spawned < 12; i += 1) {
        const p = pool[i];
        if (!p.active) {
          p.active = true;
          p.x = (spawned / 12) * TETRIS_GAME_CONFIG.cols + Math.random() * 1.5;
          p.y = row + 0.5;
          p.vx = (Math.random() - 0.5) * 3.4;
          p.vy = -1.6 - Math.random() * 2.4;
          p.life = 0;
          p.maxLife = 0.28 + Math.random() * 0.16;
          p.size = 2 + (spawned % 2);
          spawned += 1;
        }
      }
    }
  }, []);

  const handleStateSideEffects = useCallback(
    (next: TetrisGameState) => {
      if (next.bestScore > readStoredBestScore()) {
        writeStoredBestScore(next.bestScore);
      }
      if (next.lastClearedRows.length > 0) {
        spawnClearParticles(next.lastClearedRows);
        playSubtleTone(audioCtxRef, 'clear');
      } else if (next.justLocked) {
        playSubtleTone(audioCtxRef, 'lock');
      }
      if (next.justReset) {
        clearEffects();
        playSubtleTone(audioCtxRef, 'reset');
        writeStoredBestScore(next.bestScore);
      }
    },
    [clearEffects, spawnClearParticles],
  );

  const resetToReady = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      event?.stopPropagation();
      event?.currentTarget.blur();
      clearEffects();
      const fresh = createInitialTetrisState(stateRef.current.bestScore);
      stateRef.current = fresh;
      syncHud(fresh);
      kickRenderRef.current();
    },
    [clearEffects, syncHud],
  );

  const togglePause = useCallback(
    (event?: React.MouseEvent<HTMLButtonElement>) => {
      event?.stopPropagation();
      event?.currentTarget.blur();
      const cur = stateRef.current;
      if (cur.status === 'playing') {
        const paused: TetrisGameState = { ...cur, status: 'paused' };
        stateRef.current = paused;
        syncHud(paused);
        kickRenderRef.current();
      } else if (cur.status === 'paused') {
        const resumed: TetrisGameState = { ...cur, status: 'playing' };
        stateRef.current = resumed;
        syncHud(resumed);
        kickRenderRef.current();
      }
    },
    [syncHud],
  );

  const applyAction = useCallback(
    (action: 'start' | 'left' | 'right' | 'rotate' | 'down' | 'drop') => {
      let cur = stateRef.current;
      if (cur.status === 'ready') {
        cur = startTetrisGame(cur, TETRIS_GAME_CONFIG);
        stateRef.current = cur;
        syncHud(cur);
        kickRenderRef.current();
        if (action === 'start') return;
      } else if (cur.status === 'paused') {
        cur = startTetrisGame(cur, TETRIS_GAME_CONFIG);
        stateRef.current = cur;
        syncHud(cur);
        kickRenderRef.current();
        if (action === 'start') return;
      }

      let next = cur;
      if (action === 'left') {
        next = moveTetrisPiece(cur, -1, TETRIS_GAME_CONFIG);
      } else if (action === 'right') {
        next = moveTetrisPiece(cur, 1, TETRIS_GAME_CONFIG);
      } else if (action === 'rotate') {
        next = rotateTetrisPiece(cur, TETRIS_GAME_CONFIG);
      } else if (action === 'down') {
        next = stepTetrisState(cur, TETRIS_GAME_CONFIG, Math.random, 1);
      } else if (action === 'drop') {
        next = hardDropTetrisPiece(cur, TETRIS_GAME_CONFIG);
      }

      if (next !== cur) {
        stateRef.current = next;
        handleStateSideEffects(next);
        syncHud(next);
        kickRenderRef.current();
      }
    },
    [handleStateSideEffects, syncHud],
  );

  // Keyboard controls: pressing any Arrow key when the footer is visible starts & controls Tetris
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
      if (
        key === 'ArrowLeft' ||
        key === 'ArrowRight' ||
        key === 'ArrowUp' ||
        key === 'ArrowDown'
      ) {
        if (visible || stageFocused) {
          event.preventDefault();
          if (key === 'ArrowLeft') applyAction('left');
          else if (key === 'ArrowRight') applyAction('right');
          else if (key === 'ArrowUp') applyAction('rotate');
          else applyAction('down');
        }
        return;
      }

      const isActive = cur.status === 'playing' || cur.status === 'paused';
      if (!isActive && !stageFocused) return;
      if (!visible && !stageFocused) return;

      if (key === ' ') {
        event.preventDefault();
        applyAction('drop');
      } else if (key === 'a' || key === 'A') {
        event.preventDefault();
        applyAction('left');
      } else if (key === 'd' || key === 'D') {
        event.preventDefault();
        applyAction('right');
      } else if (key === 'w' || key === 'W') {
        event.preventDefault();
        applyAction('rotate');
      } else if (key === 's' || key === 'S') {
        event.preventDefault();
        applyAction('down');
      } else if (key === 'p' || key === 'P' || key === 'Escape') {
        if (isActive) {
          event.preventDefault();
          togglePause();
        }
      } else if (key === 'r' || key === 'R') {
        if (isActive) {
          event.preventDefault();
          resetToReady();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [applyAction, resetToReady, togglePause]);

  // Demand-driven Canvas2D render & gravity loop (0 idle CPU burn, crisp 60fps when active)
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
    let heightCss = 416;
    let cachedBgGrad: CanvasGradient | null = null;

    const rebuildBgGradient = () => {
      const grad = ctx.createRadialGradient(
        widthCss * 0.48,
        heightCss * 0.5,
        Math.min(widthCss, heightCss) * 0.08,
        widthCss * 0.5,
        heightCss * 0.5,
        Math.max(widthCss, heightCss) * 0.72,
      );
      grad.addColorStop(0, '#101522');
      grad.addColorStop(0.62, '#0C111D');
      grad.addColorStop(1, '#090D18');
      cachedBgGrad = grad;
    };

    const hasActiveEffects = (): boolean => {
      if (flashesRef.current.length > 0) return true;
      const pool = particlesRef.current;
      for (let i = 0; i < pool.length; i += 1) {
        if (pool[i].active) return true;
      }
      return false;
    };

    const paintCanvas = (clampedDtSec: number) => {
      const { cols, rows } = TETRIS_GAME_CONFIG;
      const padX = Math.max(16, Math.round(widthCss * 0.025));
      const padBottom = Math.max(12, Math.round(heightCss * 0.035));
      const padTop = Math.max(12, Math.round(heightCss * 0.035));
      const availW = Math.max(120, widthCss - padX * 2);
      const availH = Math.max(80, heightCss - padTop - padBottom);
      const cellSize = Math.floor(Math.min(availW / cols, availH / rows));
      const boardW = cellSize * cols;
      const boardH = cellSize * rows;
      const offsetX = Math.floor((widthCss - boardW) / 2);
      // Anchor board flush near the bottom floor exactly like the reference resting T-piece
      const offsetY = Math.floor(heightCss - padBottom - boardH);

      // Deep midnight obsidian recessed well matching the reference image
      ctx.fillStyle = cachedBgGrad ?? '#0C111D';
      ctx.fillRect(0, 0, widthCss, heightCss);

      const snapshot = stateRef.current;
      const gap = Math.max(2, Math.round(cellSize * 0.085));
      const blockSize = Math.max(10, cellSize - gap * 2);
      const blockRadius = Math.max(3, Math.round(blockSize * 0.22));

      // Subtle grid floor dots only while actively playing to aid alignment
      if (snapshot.status !== 'ready') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.06)';
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            ctx.fillRect(
              offsetX + c * cellSize + Math.floor(cellSize / 2),
              offsetY + r * cellSize + Math.floor(cellSize / 2),
              1.5,
              1.5,
            );
          }
        }
      }

      // Draw locked blocks on board
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (snapshot.board[r][c] !== null) {
            drawPearlBlock(
              ctx,
              offsetX + c * cellSize + gap,
              offsetY + r * cellSize + gap,
              blockSize,
              blockRadius,
              'locked',
            );
          }
        }
      }

      // Ghost drop silhouette while playing
      if (snapshot.status === 'playing') {
        const ghostY = computeGhostPieceY(
          snapshot.board,
          snapshot.activePiece,
          TETRIS_GAME_CONFIG,
        );
        if (ghostY > snapshot.activePiece.y) {
          const ghostCells = getActivePieceCells({
            ...snapshot.activePiece,
            y: ghostY,
          });
          for (const cell of ghostCells) {
            if (cell.y >= 0 && cell.y < rows) {
              drawPearlBlock(
                ctx,
                offsetX + cell.x * cellSize + gap,
                offsetY + cell.y * cellSize + gap,
                blockSize,
                blockRadius,
                'ghost',
              );
            }
          }
        }
      }

      // Draw active piece (or resting T-tetromino at rest)
      const activeCells = getActivePieceCells(snapshot.activePiece);
      for (const cell of activeCells) {
        if (cell.y >= 0 && cell.y < rows) {
          drawPearlBlock(
            ctx,
            offsetX + cell.x * cellSize + gap,
            offsetY + cell.y * cellSize + gap,
            blockSize,
            blockRadius,
            'active',
          );
        }
      }

      // Line clear luminous flash sweeps
      if (flashesRef.current.length > 0) {
        const remaining: RowFlashEffect[] = [];
        for (const flash of flashesRef.current) {
          flash.life += clampedDtSec;
          if (flash.life < flash.maxLife) {
            const alpha = (1 - flash.life / flash.maxLife) * 0.45;
            ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
            ctx.fillRect(
              offsetX,
              offsetY + flash.row * cellSize,
              boardW,
              cellSize,
            );
            remaining.push(flash);
          }
        }
        flashesRef.current = remaining;
      }

      // Pooled crisp silver clear particles
      const pool = particlesRef.current;
      for (let i = 0; i < pool.length; i += 1) {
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
        ctx.fillStyle = `rgba(226, 232, 240, ${(alpha * 0.85).toFixed(3)})`;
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
        tickAccumMs += Math.min(Math.max(rawDtMs, 0), 80);
        while (
          tickAccumMs >= stateRef.current.tickMs &&
          stateRef.current.status === 'playing'
        ) {
          tickAccumMs -= stateRef.current.tickMs;
          const next = stepTetrisState(stateRef.current, TETRIS_GAME_CONFIG);
          stateRef.current = next;
          handleStateSideEffects(next);
          if (next.justReset) {
            tickAccumMs = 0;
          }
          syncHud(next);
        }
      } else {
        tickAccumMs = 0;
      }

      paintCanvas(clampedDtSec);

      if (stateRef.current.status === 'playing' || hasActiveEffects()) {
        rafId = window.requestAnimationFrame(tickLoop);
      } else {
        isLoopRunning = false;
      }
    };

    const kickRender = () => {
      const now = performance.now();
      lastTime = now;
      paintCanvas(0);
      if (!isLoopRunning && (stateRef.current.status === 'playing' || hasActiveEffects())) {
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
      paintCanvas(0);
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(canvas);

    return () => {
      window.cancelAnimationFrame(rafId);
      isLoopRunning = false;
      ro.disconnect();
    };
  }, [handleStateSideEffects, syncHud]);

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, at: Date.now() };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 16) {
      applyAction(stateRef.current.status === 'ready' ? 'start' : 'rotate');
      return;
    }

    if (absX > absY) {
      applyAction(dx > 0 ? 'right' : 'left');
    } else if (dy > 44 && Date.now() - start.at < 260) {
      applyAction('drop');
    } else if (dy > 0) {
      applyAction('down');
    } else {
      applyAction('rotate');
    }
  };

  const nextCells = getTetrominoLocalCells(hud.nextPiece, 0);

  return (
    <div
      ref={stageRef}
      tabIndex={0}
      role="application"
      aria-label="Playable Tetris game. Press arrow keys to move and rotate, or space to drop."
      data-testid="footer-tetris-box"
      data-game-status={hud.status}
      data-game-score={hud.score}
      data-game-lines={hud.lines}
      data-game-best={hud.bestScore}
      onClick={() => {
        stageRef.current?.focus({ preventScroll: true });
        if (stateRef.current.status === 'ready') {
          applyAction('start');
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={[
        'group relative w-full h-[260px] sm:h-[340px] lg:h-[420px]',
        'rounded-[22px] overflow-hidden bg-[#0C111D]',
        'border border-white/[0.11] focus:outline-none focus-visible:border-white/30',
        'shadow-[inset_0_28px_68px_rgba(3,6,14,0.62),inset_0_-22px_48px_rgba(3,6,14,0.44)]',
        'transition-colors duration-200 select-none cursor-pointer',
      ].join(' ')}
    >
      <canvas
        ref={canvasRef}
        data-testid="tetris-canvas"
        className="block w-full h-full"
      />

      {/* Quiet Next-Piece Silhouette (top-left, visible only while actively playing) */}
      {hud.status !== 'ready' && (
        <div className="pointer-events-none absolute top-4 left-5 flex items-center gap-2.5">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/35">
            Next
          </span>
          <svg
            width="36"
            height="20"
            viewBox="0 0 40 24"
            aria-hidden="true"
            className="overflow-visible"
          >
            {nextCells.map((c, idx) => (
              <rect
                key={idx}
                x={c.x * 9 + 2}
                y={c.y * 9 + 2}
                width={7.5}
                height={7.5}
                rx={1.8}
                fill="rgba(229, 231, 235, 0.78)"
              />
            ))}
          </svg>
        </div>
      )}

      {/* Minimal whisper-quiet corner HUD — invisible at rest, crisp live score when active */}
      {hud.status !== 'ready' && (
        <div className="pointer-events-none absolute top-4 right-5 flex items-center gap-3">
          <div className="font-mono text-[11.5px] tabular-nums text-white/45 flex items-center gap-2.5">
            <span data-testid="tetris-score">
              Score{' '}
              <span className="text-white/85">
                {String(hud.score).padStart(3, '0')}
              </span>
            </span>
            <span aria-hidden="true" className="text-white/20">
              ·
            </span>
            <span data-testid="tetris-lines">
              Lines <span className="text-white/80">{hud.lines}</span>
            </span>
            {hud.bestScore > 0 && (
              <>
                <span aria-hidden="true" className="text-white/20">
                  ·
                </span>
                <span data-testid="tetris-best">
                  Best{' '}
                  <span className="text-white/75">
                    {String(hud.bestScore).padStart(3, '0')}
                  </span>
                </span>
              </>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={togglePause}
              aria-label={hud.status === 'playing' ? 'Pause Tetris' : 'Resume Tetris'}
              data-testid="tetris-pause-btn"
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
              aria-label="Reset Tetris"
              data-testid="tetris-restart-btn"
              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white/50 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Paused Overlay */}
      {hud.status === 'paused' && (
        <div className="absolute inset-0 bg-[#090D18]/72 flex flex-col items-center justify-center gap-3 px-4 text-center">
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
