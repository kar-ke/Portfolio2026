/**
 * Pure, deterministic state machine for the monochromatic footer Snake game.
 * Zero DOM or Canvas dependencies so every rule is fast and unit-testable.
 */

export type SnakeDirection = 'up' | 'down' | 'left' | 'right';
export type SnakeGameStatus = 'ready' | 'playing' | 'paused';

export interface GridPoint {
  readonly x: number;
  readonly y: number;
}

export interface SnakeGameConfig {
  readonly cols: number;
  readonly rows: number;
  readonly initialTickMs: number;
  readonly minTickMs: number;
  readonly tickStepReductionMs: number;
  readonly maxQueuedTurns: number;
}

export interface SnakeGameState {
  readonly status: SnakeGameStatus;
  readonly snake: readonly GridPoint[];
  readonly direction: SnakeDirection;
  readonly directionQueue: readonly SnakeDirection[];
  readonly food: GridPoint;
  readonly score: number;
  readonly bestScore: number;
  readonly tickMs: number;
  readonly justAte: boolean;
  readonly lastEatenAt: GridPoint | null;
  readonly justReset: boolean;
}

export const SNAKE_GAME_CONFIG: SnakeGameConfig = {
  cols: 34,
  rows: 11,
  initialTickMs: 120,
  minTickMs: 68,
  tickStepReductionMs: 2.5,
  maxQueuedTurns: 2,
};

const OPPOSITE_DIRECTION: Record<SnakeDirection, SnakeDirection> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const DIRECTION_DELTA: Record<SnakeDirection, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function pointsEqual(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

export function isOppositeDirection(a: SnakeDirection, b: SnakeDirection): boolean {
  return OPPOSITE_DIRECTION[a] === b;
}

export function computeSnakeTickMs(
  score: number,
  config: SnakeGameConfig = SNAKE_GAME_CONFIG,
): number {
  const safeScore = Math.max(0, Math.floor(score));
  return Math.max(
    config.minTickMs,
    Math.round(config.initialTickMs - safeScore * config.tickStepReductionMs),
  );
}

/**
 * Picks an unoccupied cell on the grid for the next food pellet.
 * Returns null only if the snake completely fills the entire board.
 */
export function spawnSnakeFood(
  snake: readonly GridPoint[],
  config: SnakeGameConfig = SNAKE_GAME_CONFIG,
  rng: () => number = Math.random,
): GridPoint | null {
  const occupied = new Set<string>();
  for (const seg of snake) {
    occupied.add(`${seg.x},${seg.y}`);
  }

  const freeCells: GridPoint[] = [];
  for (let y = 0; y < config.rows; y++) {
    for (let x = 0; x < config.cols; x++) {
      if (!occupied.has(`${x},${y}`)) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) return null;
  const idx = Math.min(
    freeCells.length - 1,
    Math.max(0, Math.floor(rng() * freeCells.length)),
  );
  return freeCells[idx];
}

export function createInitialSnakeState(
  bestScore = 0,
  config: SnakeGameConfig = SNAKE_GAME_CONFIG,
  rng?: () => number,
): SnakeGameState {
  const midY = Math.max(2, Math.floor(config.rows * 0.44));
  const startHeadX = 3;

  // 3 crisp horizontal segments on the left-center matching the reference layout
  const snake: GridPoint[] = [
    { x: startHeadX, y: midY },
    { x: startHeadX - 1, y: midY },
    { x: startHeadX - 2, y: midY },
  ];

  // Resting diamond sits ahead on the same row (~27% across the panoramic arena)
  const defaultFood: GridPoint = {
    x: Math.min(config.cols - 3, Math.max(startHeadX + 5, Math.floor(config.cols * 0.27))),
    y: midY,
  };

  const food = rng
    ? (spawnSnakeFood(snake, config, rng) ?? defaultFood)
    : defaultFood;

  return {
    status: 'ready',
    snake,
    direction: 'right',
    directionQueue: [],
    food,
    score: 0,
    bestScore: Math.max(0, Math.floor(bestScore)),
    tickMs: config.initialTickMs,
    justAte: false,
    lastEatenAt: null,
    justReset: false,
  };
}

/**
 * Buffers a direction change cleanly against the last planned heading so
 * fast two-key corner turns never reverse into the neck or drop inputs.
 */
export function queueSnakeDirection(
  state: SnakeGameState,
  nextDir: SnakeDirection,
  config: SnakeGameConfig = SNAKE_GAME_CONFIG,
): SnakeGameState {
  if (state.status !== 'playing') return state;
  if (state.directionQueue.length >= config.maxQueuedTurns) return state;

  const lastPlanned =
    state.directionQueue.length > 0
      ? state.directionQueue[state.directionQueue.length - 1]
      : state.direction;

  if (nextDir === lastPlanned || isOppositeDirection(lastPlanned, nextDir)) {
    return state;
  }

  return {
    ...state,
    directionQueue: [...state.directionQueue, nextDir],
  };
}

/**
 * Advances the Snake simulation by exactly one grid tick.
 * - Crossing any outer wall wraps seamlessly to the opposite side.
 * - Self-collision (or full-board completion) resets directly to the resting state.
 */
export function stepSnakeState(
  state: SnakeGameState,
  config: SnakeGameConfig = SNAKE_GAME_CONFIG,
  rng: () => number = Math.random,
): SnakeGameState {
  if (state.status !== 'playing') {
    return state.justAte || state.justReset
      ? { ...state, justAte: false, lastEatenAt: null, justReset: false }
      : state;
  }

  let activeDir = state.direction;
  let remainingQueue = state.directionQueue;

  if (remainingQueue.length > 0) {
    const candidate = remainingQueue[0];
    remainingQueue = remainingQueue.slice(1);
    if (!isOppositeDirection(state.direction, candidate)) {
      activeDir = candidate;
    }
  }

  const head = state.snake[0];
  const delta = DIRECTION_DELTA[activeDir];

  // Toroidal wrap-around across all 4 walls
  const nextHead: GridPoint = {
    x: (head.x + delta.x + config.cols) % config.cols,
    y: (head.y + delta.y + config.rows) % config.rows,
  };

  const willEat = pointsEqual(nextHead, state.food);

  // Moving into the vacating tail cell is legal when not growing
  const bodyToCheck = willEat
    ? state.snake
    : state.snake.slice(0, state.snake.length - 1);

  // Self-collision resets directly back to the clean resting state (preserving bestScore)
  if (bodyToCheck.some((seg) => pointsEqual(seg, nextHead))) {
    const preservedBest = Math.max(state.bestScore, state.score);
    return {
      ...createInitialSnakeState(preservedBest, config),
      justReset: true,
    };
  }

  const nextSnake = willEat
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, state.snake.length - 1)];

  if (!willEat) {
    return {
      ...state,
      snake: nextSnake,
      direction: activeDir,
      directionQueue: remainingQueue,
      justAte: false,
      lastEatenAt: null,
      justReset: false,
    };
  }

  const nextScore = state.score + 1;
  const nextBest = Math.max(state.bestScore, nextScore);
  const nextFood = spawnSnakeFood(nextSnake, config, rng);

  // Full board victory resets directly with preserved high score
  if (!nextFood) {
    return {
      ...createInitialSnakeState(nextBest, config),
      justReset: true,
    };
  }

  return {
    ...state,
    snake: nextSnake,
    direction: activeDir,
    directionQueue: remainingQueue,
    food: nextFood,
    score: nextScore,
    bestScore: nextBest,
    tickMs: computeSnakeTickMs(nextScore, config),
    justAte: true,
    lastEatenAt: nextHead,
    justReset: false,
  };
}
