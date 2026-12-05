// Motor de PILA NEÓN (SPEC 07): simulación (World) y bucle sobre canvas.

import type { CreateGame, GameSnapshot } from "../types";
import {
  COLORS,
  dropIntervalFor,
  newBag,
  pickCore,
  PIECES,
  quotaFor,
  rotateCW,
  shapeOf,
  type Shape,
} from "./pieces";

const W = 800;
const H = 600;
export const COLS = 10;
export const ROWS = 20;
const CELL = 26;
const BOARD_X = 270;
const BOARD_Y = 40;

const SOFT_DROP_INTERVAL = 1 / 20;
const LOCK_DELAY = 0.4;
const CORE_POINTS = 75;
const OVERFLOW_ROWS = 6;
const FLASH_TIME = 0.35;
const SHIFT_DELAY = 0.17;
const SHIFT_REPEAT = 0.05;
/** Puntos por filas limpiadas a la vez (índice = número de filas). */
const LINE_POINTS = [0, 40, 120, 250, 400, 600];
const MAX_MULTIPLIER = 5;
const MAX_DT = 0.05;
const MAX_DPR = 2;

// ── Simulación ───────────────────────────────────────────────────────────

export type Cell = { color: number; core: boolean } | null;

export interface Piece {
  kind: number;
  shape: Shape;
  coreAt: [number, number] | null;
  x: number;
  y: number;
}

export interface Input {
  left: boolean;
  right: boolean;
  down: boolean;
}

/** Acciones de un toque: se encolan en `keydown` y las consume `updateWorld`. */
export type InputEvent = "left" | "right" | "rotate" | "drop";

/** Desplazamientos que se prueban, en orden, si el giro choca. */
const KICKS: [number, number][] = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, -1],
];

/** Destello de filas limpiadas (blanco) o vaciadas por desborde (magenta). */
export interface Flash {
  rows: number[];
  kind: "clear" | "overflow";
  ttl: number;
}

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  board: Cell[][];
  piece: Piece;
  next: Piece;
  bag: number[];
  cores: number;
  multiplier: number;
  dropTimer: number;
  lockTimer: number | null;
  shiftDir: -1 | 0 | 1;
  shiftTimer: number;
  time: number;
  flashes: Flash[];
}

function emptyBoard(): Cell[][] {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
}

function createPiece(kind: number): Piece {
  const shape = shapeOf(kind);
  return {
    kind,
    shape,
    coreAt: pickCore(shape),
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0,
  };
}

function takeFromBag(world: Pick<World, "bag">): Piece {
  if (world.bag.length === 0) world.bag = newBag();
  return createPiece(world.bag.shift()!);
}

export function createWorld(): World {
  const holder = { bag: newBag() };
  const piece = takeFromBag(holder);
  const next = takeFromBag(holder);
  return {
    score: 0,
    lives: 3,
    level: 1,
    over: false,
    board: emptyBoard(),
    piece,
    next,
    bag: holder.bag,
    cores: 0,
    multiplier: 1,
    dropTimer: 0,
    lockTimer: null,
    shiftDir: 0,
    shiftTimer: 0,
    time: 0,
    flashes: [],
  };
}

/** ¿La forma choca con paredes, fondo o celdas fijas si se coloca en (x, y)? */
function collides(board: Cell[][], shape: Shape, x: number, y: number) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const bx = x + c;
      const by = y + r;
      if (bx < 0 || bx >= COLS || by >= ROWS) return true;
      if (by >= 0 && board[by][bx]) return true;
    }
  }
  return false;
}

function tryMove(world: World, dx: number, dy: number) {
  const { piece } = world;
  if (collides(world.board, piece.shape, piece.x + dx, piece.y + dy))
    return false;
  piece.x += dx;
  piece.y += dy;
  return true;
}

function grounded(world: World) {
  const { piece } = world;
  return collides(world.board, piece.shape, piece.x, piece.y + 1);
}

/** Gira en sentido horario probando los desplazamientos de `KICKS`. */
function tryRotate(world: World) {
  const { piece } = world;
  const shape = rotateCW(piece.shape);
  for (const [dx, dy] of KICKS) {
    if (collides(world.board, shape, piece.x + dx, piece.y + dy)) continue;
    if (piece.coreAt) {
      const [r, c] = piece.coreAt;
      piece.coreAt = [c, piece.shape.length - 1 - r];
    }
    piece.shape = shape;
    piece.x += dx;
    piece.y += dy;
    return true;
  }
  return false;
}

/** Fila en la que se fijaría la pieza si cayera recta (pieza fantasma). */
export function ghostY(world: World) {
  const { piece } = world;
  let y = piece.y;
  while (!collides(world.board, piece.shape, piece.x, y + 1)) y++;
  return y;
}

/** Suelta la pieza de golpe: 1 punto por fila recorrida y se fija al instante. */
function hardDrop(world: World) {
  const target = ghostY(world);
  world.score += target - world.piece.y;
  world.piece.y = target;
  lockPiece(world);
}

function spawn(world: World) {
  world.piece = world.next;
  world.next = takeFromBag(world);
  world.dropTimer = 0;
  world.lockTimer = null;
  if (collides(world.board, world.piece.shape, world.piece.x, world.piece.y))
    overflow(world);
}

/**
 * La pila desborda: se vacían las filas superiores (sus núcleos se pierden),
 * se pierde una vida y el multiplicador vuelve a x1. Sin vidas, fin.
 */
function overflow(world: World) {
  for (let r = 0; r < OVERFLOW_ROWS; r++)
    world.board[r] = Array<Cell>(COLS).fill(null);
  world.flashes.push({
    rows: Array.from({ length: OVERFLOW_ROWS }, (_, r) => r),
    kind: "overflow",
    ttl: FLASH_TIME,
  });
  world.lives--;
  world.multiplier = 1;
  if (world.lives <= 0) world.over = true;
}

function lockPiece(world: World) {
  const { piece, board } = world;
  piece.shape.forEach((row, r) =>
    row.forEach((filled, c) => {
      const by = piece.y + r;
      if (!filled || by < 0) return;
      const core =
        piece.coreAt !== null && piece.coreAt[0] === r && piece.coreAt[1] === c;
      board[by][piece.x + c] = { color: piece.kind, core };
    }),
  );
  const cleared = clearLines(world);
  if (cleared.rows.length > 0)
    world.flashes.push({ rows: cleared.rows, kind: "clear", ttl: FLASH_TIME });
  scoreLines(world, cleared);
  spawn(world);
}

interface Cleared {
  rows: number[];
  cores: number;
}

/** Quita las filas completas, baja las de encima y cuenta sus núcleos. */
function clearLines(world: World): Cleared {
  const rows: number[] = [];
  let cores = 0;
  world.board.forEach((row, r) => {
    if (!row.every(Boolean)) return;
    rows.push(r);
    cores += row.filter((cell) => cell?.core).length;
  });
  if (rows.length > 0) {
    const kept = world.board.filter((_, r) => !rows.includes(r));
    const fresh = rows.map(() => Array<Cell>(COLS).fill(null));
    world.board = [...fresh, ...kept];
  }
  return { rows, cores };
}

/**
 * Suma filas y núcleos con el multiplicador actual y después lo sube o lo reinicia.
 * Al cumplir la cuota sube de nivel; los núcleos sobrantes no pasan al siguiente.
 */
function scoreLines(world: World, { rows, cores }: Cleared) {
  if (rows.length === 0) {
    world.multiplier = 1;
    return;
  }
  world.score +=
    (LINE_POINTS[rows.length] + cores * CORE_POINTS) * world.multiplier;
  world.multiplier = Math.min(MAX_MULTIPLIER, world.multiplier + 1);
  world.cores += cores;
  if (world.cores >= quotaFor(world.level)) {
    world.level++;
    world.cores = 0;
  }
}

function shift(world: World, input: Input, dt: number) {
  const dir = input.left === input.right ? 0 : input.left ? -1 : 1;
  if (dir !== world.shiftDir) {
    // El primer paso lo da el evento de `keydown`; aquí solo se arma la repetición.
    world.shiftDir = dir;
    world.shiftTimer = SHIFT_DELAY;
    return;
  }
  if (dir === 0) return;
  world.shiftTimer -= dt;
  while (world.shiftTimer <= 0) {
    tryMove(world, dir, 0);
    world.shiftTimer += SHIFT_REPEAT;
  }
}

export function updateWorld(
  world: World,
  input: Input,
  events: InputEvent[],
  dt: number,
) {
  if (world.over) return;
  world.time += dt;
  for (const f of world.flashes) f.ttl -= dt;
  world.flashes = world.flashes.filter((f) => f.ttl > 0);

  for (const event of events) {
    if (event === "left") tryMove(world, -1, 0);
    else if (event === "right") tryMove(world, 1, 0);
    else if (event === "rotate") tryRotate(world);
    else hardDrop(world);
    if (world.over) return;
  }
  shift(world, input, dt);

  const interval = input.down
    ? Math.min(SOFT_DROP_INTERVAL, dropIntervalFor(world.level))
    : dropIntervalFor(world.level);
  world.dropTimer += dt;
  while (world.dropTimer >= interval) {
    world.dropTimer -= interval;
    if (!tryMove(world, 0, 1)) {
      world.dropTimer = 0;
      break;
    }
  }

  // La espera de asentamiento empieza al primer apoyo y no se reinicia.
  if (world.lockTimer === null && grounded(world)) world.lockTimer = LOCK_DELAY;
  if (world.lockTimer !== null) {
    world.lockTimer = Math.max(0, world.lockTimer - dt);
    if (world.lockTimer === 0 && grounded(world)) lockPiece(world);
  }
}

// ── Canvas ───────────────────────────────────────────────────────────────

const WELL_W = COLS * CELL;
const WELL_H = ROWS * CELL;
const LEFT_X = 150; // centro del panel SIGUIENTE
const RIGHT_X = 650; // centro del panel NÚCLEOS
const DIM = "#8a8fb5";
const FAINT = "#3a3f63";

function colorOf(kind: number) {
  return COLORS[PIECES[kind].color];
}

/** Celda neón: borde del color, interior más oscuro y un brillo arriba a la izquierda. */
function drawCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  ctx.fillStyle = "rgba(5, 5, 12, 0.35)";
  ctx.fillRect(x + 4, y + 4, size - 8, size - 8);
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fillRect(x + 2, y + 2, Math.max(2, size * 0.18), 2);
}

/** Núcleo: celda blanca que late, con halo magenta. */
function drawCore(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  time: number,
) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 6);
  const cx = x + size / 2;
  const cy = y + size / 2;
  const halo = ctx.createRadialGradient(cx, cy, size * 0.2, cx, cy, size * 1.3);
  halo.addColorStop(0, `rgba(255, 0, 110, ${0.35 + 0.25 * pulse})`);
  halo.addColorStop(1, "rgba(255, 0, 110, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - size, y - size, size * 3, size * 3);
  ctx.fillStyle = "#ffd6ea";
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  const inset = 3 + (1 - pulse) * 2;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + inset, y + inset, size - inset * 2, size - inset * 2);
}

function forEachCell(
  piece: Piece,
  fn: (r: number, c: number, core: boolean) => void,
) {
  piece.shape.forEach((row, r) =>
    row.forEach((filled, c) => {
      if (!filled) return;
      const core =
        piece.coreAt !== null && piece.coreAt[0] === r && piece.coreAt[1] === c;
      fn(r, c, core);
    }),
  );
}

function drawPiece(
  ctx: CanvasRenderingContext2D,
  piece: Piece,
  originX: number,
  originY: number,
  size: number,
  time: number,
) {
  const color = colorOf(piece.kind);
  forEachCell(piece, (r, c, core) => {
    const x = originX + c * size;
    const y = originY + r * size;
    if (core) drawCore(ctx, x, y, size, time);
    else drawCell(ctx, x, y, size, color);
  });
}

function drawWell(ctx: CanvasRenderingContext2D, world: World) {
  ctx.fillStyle = "rgba(10, 8, 24, 0.92)";
  ctx.fillRect(BOARD_X, BOARD_Y, WELL_W, WELL_H);

  ctx.strokeStyle = "rgba(90, 80, 160, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(BOARD_X + c * CELL + 0.5, BOARD_Y);
    ctx.lineTo(BOARD_X + c * CELL + 0.5, BOARD_Y + WELL_H);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(BOARD_X, BOARD_Y + r * CELL + 0.5);
    ctx.lineTo(BOARD_X + WELL_W, BOARD_Y + r * CELL + 0.5);
  }
  ctx.stroke();

  // Zona que se vacía al desbordar: una marca discreta en el borde.
  ctx.fillStyle = "rgba(255, 0, 110, 0.5)";
  ctx.fillRect(BOARD_X - 8, BOARD_Y, 3, OVERFLOW_ROWS * CELL);

  world.board.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (!cell) return;
      const x = BOARD_X + c * CELL;
      const y = BOARD_Y + r * CELL;
      if (cell.core) drawCore(ctx, x, y, CELL, world.time);
      else drawCell(ctx, x, y, CELL, colorOf(cell.color));
    }),
  );

  if (!world.over) {
    const { piece } = world;
    const gy = ghostY(world);
    ctx.strokeStyle = colorOf(piece.kind);
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.5;
    forEachCell(piece, (r, c) =>
      ctx.strokeRect(
        BOARD_X + (piece.x + c) * CELL + 3.5,
        BOARD_Y + (gy + r) * CELL + 3.5,
        CELL - 7,
        CELL - 7,
      ),
    );
    ctx.globalAlpha = 1;
    drawPiece(
      ctx,
      piece,
      BOARD_X + piece.x * CELL,
      BOARD_Y + piece.y * CELL,
      CELL,
      world.time,
    );
  }

  for (const flash of world.flashes) {
    const alpha = flash.ttl / FLASH_TIME;
    ctx.fillStyle =
      flash.kind === "clear"
        ? `rgba(255, 255, 255, ${0.85 * alpha})`
        : `rgba(255, 0, 110, ${0.7 * alpha})`;
    for (const r of flash.rows)
      ctx.fillRect(BOARD_X, BOARD_Y + r * CELL, WELL_W, CELL);
  }

  ctx.save();
  ctx.shadowColor = "#ff006e";
  ctx.shadowBlur = 14;
  ctx.strokeStyle = "#ff006e";
  ctx.lineWidth = 2;
  ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, WELL_W + 4, WELL_H + 4);
  ctx.restore();
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
) {
  ctx.font = `11px ${font}`;
  ctx.fillStyle = DIM;
  ctx.fillText(text, x, y);
}

function drawNext(ctx: CanvasRenderingContext2D, world: World, font: string) {
  drawLabel(ctx, "SIGUIENTE", LEFT_X, BOARD_Y + 8, font);
  const boxY = BOARD_Y + 32;
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1;
  ctx.strokeRect(LEFT_X - 70.5, boxY + 0.5, 140, 120);
  const size = 22;
  const { next } = world;
  const w = next.shape[0].length * size;
  const h = next.shape.length * size;
  drawPiece(
    ctx,
    next,
    LEFT_X - w / 2,
    boxY + 60 - h / 2,
    size,
    world.time,
  );
}

function drawCores(ctx: CanvasRenderingContext2D, world: World, font: string) {
  const quota = quotaFor(world.level);
  drawLabel(ctx, "NÚCLEOS", RIGHT_X, BOARD_Y + 8, font);
  ctx.font = `22px ${font}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${world.cores}/${quota}`, RIGHT_X, BOARD_Y + 34);

  // Una casilla por núcleo de la cuota, en filas de 6.
  const box = 14;
  const gap = 6;
  const perRow = 6;
  const rowW = perRow * box + (perRow - 1) * gap;
  for (let i = 0; i < quota; i++) {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = RIGHT_X - rowW / 2 + col * (box + gap);
    const y = BOARD_Y + 72 + row * (box + gap);
    if (i < world.cores) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x, y, box, box);
    } else {
      ctx.strokeStyle = FAINT;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, box - 1, box - 1);
    }
  }

  const multiY = BOARD_Y + 72 + Math.ceil(quota / perRow) * (box + gap) + 40;
  drawLabel(ctx, "MULTIPLICADOR", RIGHT_X, multiY, font);
  ctx.font = `28px ${font}`;
  ctx.fillStyle = world.multiplier > 1 ? "#f5ff00" : FAINT;
  ctx.fillText(`x${world.multiplier}`, RIGHT_X, multiY + 26);
}

function drawWorld(ctx: CanvasRenderingContext2D, world: World, font: string) {
  const bg = ctx.createRadialGradient(W / 2, H, 60, W / 2, H / 2, 560);
  bg.addColorStop(0, "#1d0a2a");
  bg.addColorStop(1, "#050509");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawWell(ctx, world);

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  drawNext(ctx, world, font);
  drawCores(ctx, world, font);
}

// ── Bucle y entrada ──────────────────────────────────────────────────────

const HELD: Record<string, keyof Input | undefined> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowDown: "down",
};
const TAPS: Record<string, InputEvent | undefined> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "rotate",
  Space: "drop",
};
const isGameKey = (code: string) => code in HELD || code in TAPS;

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

export const createPilaNeon: CreateGame = (canvas, onChange) => {
  const ctx = canvas.getContext("2d");
  const font = getComputedStyle(canvas).fontFamily;
  const input: Input = { left: false, right: false, down: false };
  let events: InputEvent[] = [];
  let world = createWorld();
  let started = false;
  let paused = false;
  let destroyed = false;
  let frame = 0;
  let lastTime: number | null = null;
  let last: GameSnapshot | null = null;

  const running = () => started && !paused && !world.over && !destroyed;

  const clearInput = () => {
    input.left = input.right = input.down = false;
    events = [];
  };

  const emit = () => {
    const { score, lives, level, over } = world;
    if (
      last &&
      last.score === score &&
      last.lives === lives &&
      last.level === level &&
      last.over === over
    )
      return;
    last = { score, lives, level, over };
    onChange(last);
  };

  const draw = () => {
    if (!ctx || canvas.width === 0) return;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    drawWorld(ctx, world, font);
  };

  const loop = (time: number) => {
    frame = 0;
    if (!running()) return;
    const dt =
      lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_DT);
    lastTime = time;
    const pending = events;
    events = [];
    updateWorld(world, input, pending, dt);
    draw();
    if (world.over) clearInput();
    emit();
    schedule();
  };

  const schedule = () => {
    if (running() && frame === 0) frame = requestAnimationFrame(loop);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = null;
    clearInput();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!running() || isTyping(e.target) || !isGameKey(e.code)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const held = HELD[e.code];
    if (held) input[held] = true;
    const tap = TAPS[e.code];
    if (tap && !e.repeat) events.push(tap);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!isGameKey(e.code)) return;
    const held = HELD[e.code];
    if (held) input[held] = false;
    // Evita que Espacio active el botón que tenga el foco.
    if (running() && !isTyping(e.target)) e.preventDefault();
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    draw();
  };
  const observer = new ResizeObserver(resize);

  return {
    start() {
      if (started || destroyed) return;
      started = true;
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);
      window.addEventListener("blur", clearInput);
      observer.observe(canvas);
      resize();
      emit();
      schedule();
    },
    setPaused(next) {
      if (paused === next) return;
      paused = next;
      if (paused) stop();
      else schedule();
    },
    restart() {
      if (destroyed) return;
      stop();
      world = createWorld();
      draw();
      emit();
      schedule();
    },
    end() {
      if (destroyed || world.over) return;
      world.over = true;
      stop();
      draw();
      emit();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stop();
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInput);
    },
  };
};
