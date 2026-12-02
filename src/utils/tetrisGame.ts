/**
 * Pure, deterministic state machine for the monochromatic panoramic footer Tetris game.
 * Zero DOM or Canvas dependencies so every rule is fast and unit-testable.
 */

export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export type TetrisGameStatus = 'ready' | 'playing' | 'paused';

export interface CellOffset {
  readonly x: number;
  readonly y: number;
}

export interface ActiveTetromino {
  readonly type: TetrominoType;
  readonly rotation: number; // 0, 1, 2, 3
  readonly x: number;
  readonly y: number;
}

export interface TetrisGameConfig {
  readonly cols: number;
  readonly rows: number;
  readonly initialTickMs: number;
  readonly minTickMs: number;
  readonly tickStepReductionMs: number;
}

export interface TetrisGameState {
  readonly status: TetrisGameStatus;
  /** Row-major board [rows][cols]; null = empty, TetrominoType = locked block */
  readonly board: readonly (readonly (TetrominoType | null)[])[];
  readonly activePiece: ActiveTetromino;
  readonly nextPiece: TetrominoType;
  readonly bag: readonly TetrominoType[];
  readonly score: number;
  readonly lines: number;
  readonly bestScore: number;
  readonly tickMs: number;
  readonly lastClearedRows: readonly number[];
  readonly justLocked: boolean;
  readonly justReset: boolean;
}

/**
 * Panoramic 22×10 well proportions match the chunky rounded-square T-block scale
 * in the footer reference while remaining genuinely enjoyable to clear rows.
 */
export const TETRIS_GAME_CONFIG: TetrisGameConfig = {
  cols: 22,
  rows: 10,
  initialTickMs: 560,
  minTickMs: 170,
  tickStepReductionMs: 28,
};

export const ALL_TETROMINO_TYPES: readonly TetrominoType[] = [
  'I',
  'O',
  'T',
  'S',
  'Z',
  'J',
  'L',
] as const;

/**
 * 4 rotation states per tetromino expressed as local (x, y) offsets.
 * T rotation 0 has the crown pointing UP (matching the resting reference silhouette).
 */
const TETROMINO_SHAPES: Record<TetrominoType, readonly (readonly CellOffset[])[]> = {
  T: [
    [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
    ],
    [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
    ],
    [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ],
  ],
  I: [
    [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
    ],
    [
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 2, y: 3 },
    ],
    [
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 1, y: 3 },
    ],
  ],
  O: [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
  ],
  S: [
    [
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
    ],
    [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
    ],
    [
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ],
  ],
  Z: [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    [
      { x: 2, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
    ],
    [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ],
    [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
    ],
  ],
  J: [
    [
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    [
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ],
    [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
    ],
  ],
  L: [
    [
      { x: 2, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ],
    [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 0, y: 2 },
    ],
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ],
  ],
};

export function createEmptyTetrisBoard(
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
): (TetrominoType | null)[][] {
  return Array.from({ length: config.rows }, () =>
    Array.from({ length: config.cols }, () => null),
  );
}

export function getTetrominoLocalCells(
  type: TetrominoType,
  rotation = 0,
): readonly CellOffset[] {
  const states = TETROMINO_SHAPES[type];
  const idx = ((rotation % states.length) + states.length) % states.length;
  return states[idx];
}

export function getActivePieceCells(piece: ActiveTetromino): CellOffset[] {
  return getTetrominoLocalCells(piece.type, piece.rotation).map((offset) => ({
    x: piece.x + offset.x,
    y: piece.y + offset.y,
  }));
}

export function computeTetrisTickMs(
  linesCleared: number,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
): number {
  const safeLines = Math.max(0, Math.floor(linesCleared));
  return Math.max(
    config.minTickMs,
    Math.round(config.initialTickMs - safeLines * config.tickStepReductionMs),
  );
}

export function shuffleBag(rng: () => number = Math.random): TetrominoType[] {
  const bag: TetrominoType[] = [...ALL_TETROMINO_TYPES];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag;
}

function drawFromBag(
  currentBag: readonly TetrominoType[],
  rng: () => number = Math.random,
): { readonly piece: TetrominoType; readonly nextBag: TetrominoType[] } {
  const working = currentBag.length > 0 ? [...currentBag] : shuffleBag(rng);
  const piece = working.shift() ?? 'T';
  if (working.length === 0) {
    working.push(...shuffleBag(rng));
  }
  return { piece, nextBag: working };
}

export function canPlacePiece(
  board: readonly (readonly (TetrominoType | null)[])[],
  piece: ActiveTetromino,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
): boolean {
  const cells = getActivePieceCells(piece);
  for (const cell of cells) {
    if (cell.x < 0 || cell.x >= config.cols || cell.y >= config.rows) {
      return false;
    }
    if (cell.y >= 0 && board[cell.y]?.[cell.x] !== null) {
      return false;
    }
  }
  return true;
}

export function createSpawnPiece(
  type: TetrominoType,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
): ActiveTetromino {
  const local = getTetrominoLocalCells(type, 0);
  const minX = Math.min(...local.map((c) => c.x));
  const maxX = Math.max(...local.map((c) => c.x));
  const minY = Math.min(...local.map((c) => c.y));
  const pieceWidth = maxX - minX + 1;
  return {
    type,
    rotation: 0,
    x: Math.floor((config.cols - pieceWidth) / 2) - minX,
    y: -minY,
  };
}

/**
 * Creates the exact resting silhouette matching the footer reference:
 * an empty obsidian chamber with a single pearl-white T-tetromino resting on the bottom floor
 * roughly 27% from the left edge.
 */
export function createInitialTetrisState(
  bestScore = 0,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
  rng: () => number = Math.random,
): TetrisGameState {
  const board = createEmptyTetrisBoard(config);
  const restCol = Math.max(1, Math.min(config.cols - 4, Math.floor(config.cols * 0.25)));
  const restRow = Math.max(0, config.rows - 2);
  const restingPiece: ActiveTetromino = {
    type: 'T',
    rotation: 0,
    x: restCol,
    y: restRow,
  };

  const bag = shuffleBag(rng);
  const { piece: nextPiece, nextBag } = drawFromBag(bag, rng);

  return {
    status: 'ready',
    board,
    activePiece: restingPiece,
    nextPiece,
    bag: nextBag,
    score: 0,
    lines: 0,
    bestScore: Math.max(0, Math.floor(bestScore)),
    tickMs: config.initialTickMs,
    lastClearedRows: [],
    justLocked: false,
    justReset: false,
  };
}

/**
 * Transitions from the resting reference silhouette into live play:
 * keeps the resting T-tetromino anchored on the floor as the first piece on the board
 * and drops the next piece cleanly from the top!
 */
export function startTetrisGame(
  state: TetrisGameState,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
  rng: () => number = Math.random,
): TetrisGameState {
  if (state.status === 'playing') return state;
  if (state.status === 'paused') {
    return {
      ...state,
      status: 'playing',
      lastClearedRows: [],
      justLocked: false,
      justReset: false,
    };
  }

  // Anchor the resting T-piece onto the board so the transition feels seamless and physical
  const board = state.board.map((row) => [...row]);
  for (const cell of getActivePieceCells(state.activePiece)) {
    if (cell.y >= 0 && cell.y < config.rows && cell.x >= 0 && cell.x < config.cols) {
      board[cell.y][cell.x] = state.activePiece.type;
    }
  }

  const spawned = createSpawnPiece(state.nextPiece, config);
  const { piece: upcoming, nextBag } = drawFromBag(state.bag, rng);

  return {
    ...state,
    status: 'playing',
    board,
    activePiece: spawned,
    nextPiece: upcoming,
    bag: nextBag,
    lastClearedRows: [],
    justLocked: false,
    justReset: false,
  };
}

export function moveTetrisPiece(
  state: TetrisGameState,
  dx: number,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
): TetrisGameState {
  if (state.status !== 'playing') return state;
  const candidate: ActiveTetromino = {
    ...state.activePiece,
    x: state.activePiece.x + dx,
  };
  if (!canPlacePiece(state.board, candidate, config)) {
    return state;
  }
  return {
    ...state,
    activePiece: candidate,
    lastClearedRows: [],
    justLocked: false,
    justReset: false,
  };
}

export function rotateTetrisPiece(
  state: TetrisGameState,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
): TetrisGameState {
  if (state.status !== 'playing') return state;
  const nextRotation = (state.activePiece.rotation + 1) % 4;
  // Standard wall-kick offsets so rotating near edges or floor feels crisp and forgiving
  const kicks: readonly CellOffset[] = [
    { x: 0, y: 0 },
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: -2, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: -1 },
  ];

  for (const kick of kicks) {
    const candidate: ActiveTetromino = {
      ...state.activePiece,
      rotation: nextRotation,
      x: state.activePiece.x + kick.x,
      y: state.activePiece.y + kick.y,
    };
    if (canPlacePiece(state.board, candidate, config)) {
      return {
        ...state,
        activePiece: candidate,
        lastClearedRows: [],
        justLocked: false,
        justReset: false,
      };
    }
  }

  return state;
}

export function computeGhostPieceY(
  board: readonly (readonly (TetrominoType | null)[])[],
  piece: ActiveTetromino,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
): number {
  let y = piece.y;
  while (canPlacePiece(board, { ...piece, y: y + 1 }, config)) {
    y += 1;
  }
  return y;
}

function lockPieceAndAdvance(
  state: TetrisGameState,
  lockedPiece: ActiveTetromino,
  bonusPoints: number,
  config: TetrisGameConfig,
  rng: () => number,
): TetrisGameState {
  const nextBoard = state.board.map((row) => [...row]);
  for (const cell of getActivePieceCells(lockedPiece)) {
    if (cell.y >= 0 && cell.y < config.rows && cell.x >= 0 && cell.x < config.cols) {
      nextBoard[cell.y][cell.x] = lockedPiece.type;
    }
  }

  // Detect and clear full rows
  const clearedRowIndices: number[] = [];
  const survivingRows: (TetrominoType | null)[][] = [];
  for (let r = 0; r < config.rows; r += 1) {
    const isFull = nextBoard[r].every((cell) => cell !== null);
    if (isFull) {
      clearedRowIndices.push(r);
    } else {
      survivingRows.push(nextBoard[r]);
    }
  }

  while (survivingRows.length < config.rows) {
    survivingRows.unshift(Array.from({ length: config.cols }, () => null));
  }

  const lineBonusTable = [0, 100, 300, 500, 800];
  const linePoints = lineBonusTable[Math.min(4, clearedRowIndices.length)] ?? 0;
  const lockBasePoints = 10;
  const nextScore = state.score + lockBasePoints + bonusPoints + linePoints;
  const nextLines = state.lines + clearedRowIndices.length;
  const nextBest = Math.max(state.bestScore, nextScore);

  const spawned = createSpawnPiece(state.nextPiece, config);
  const { piece: upcoming, nextBag } = drawFromBag(state.bag, rng);

  // If the new piece cannot spawn cleanly, reset directly to the clean resting state (preserving bestScore)
  if (!canPlacePiece(survivingRows, spawned, config)) {
    return {
      ...createInitialTetrisState(nextBest, config, rng),
      justReset: true,
    };
  }

  return {
    ...state,
    board: survivingRows,
    activePiece: spawned,
    nextPiece: upcoming,
    bag: nextBag,
    score: nextScore,
    lines: nextLines,
    bestScore: nextBest,
    tickMs: computeTetrisTickMs(nextLines, config),
    lastClearedRows: clearedRowIndices,
    justLocked: true,
    justReset: false,
  };
}

/**
 * Advances the active tetromino downward by one row; locks it if blocked below.
 */
export function stepTetrisState(
  state: TetrisGameState,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
  rng: () => number = Math.random,
  softDropBonus = 0,
): TetrisGameState {
  if (state.status !== 'playing') {
    return state.justLocked || state.justReset || state.lastClearedRows.length > 0
      ? { ...state, lastClearedRows: [], justLocked: false, justReset: false }
      : state;
  }

  const downCandidate: ActiveTetromino = {
    ...state.activePiece,
    y: state.activePiece.y + 1,
  };

  if (canPlacePiece(state.board, downCandidate, config)) {
    const nextScore = state.score + softDropBonus;
    return {
      ...state,
      activePiece: downCandidate,
      score: nextScore,
      bestScore: Math.max(state.bestScore, nextScore),
      lastClearedRows: [],
      justLocked: false,
      justReset: false,
    };
  }

  return lockPieceAndAdvance(state, state.activePiece, 0, config, rng);
}

/**
 * Hard-drops the active piece straight to its ghost landing position and locks it immediately.
 */
export function hardDropTetrisPiece(
  state: TetrisGameState,
  config: TetrisGameConfig = TETRIS_GAME_CONFIG,
  rng: () => number = Math.random,
): TetrisGameState {
  if (state.status !== 'playing') return state;
  const landingY = computeGhostPieceY(state.board, state.activePiece, config);
  const droppedRows = Math.max(0, landingY - state.activePiece.y);
  const landedPiece: ActiveTetromino = {
    ...state.activePiece,
    y: landingY,
  };
  return lockPieceAndAdvance(state, landedPiece, droppedRows * 2, config, rng);
}
