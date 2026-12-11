// Motor de SERPIENTE (SPEC 09): simulación (World) y bucle sobre canvas.

import type { CreateGame, GameSnapshot } from "../types";

const W = 800;
const H = 600;
/** Franja de indicadores: el tablero empieza debajo. */
const TOP = 40;
const COLS = 40;
const ROWS = 28;
const CELL = 20;

const START_LIVES = 3;
const START_LENGTH = 4;
const START_C = 20;
const START_R = 14;
/** Intervalo entre pasos del nivel 1, en segundos. */
const BASE_STEP = 0.14;
const MAX_TURNS = 2;
/** Segundos de espera tras perder una vida. */
const RESPAWN_TIME = 1;

const MAX_DT = 0.05;
const MAX_STEPS_PER_FRAME = 2;
const MAX_DPR = 2;

const YELLOW = "#f5ff00";

// ── Simulación ───────────────────────────────────────────────────────────

export type Cell = { c: number; r: number };

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  snake: Cell[]; // [0] es la cabeza
  dir: Cell; // dirección actual, p. ej. { c: 0, r: -1 }
  turns: Cell[]; // cola de giros, máximo 2
  grow: number; // segmentos pendientes de añadir
  stepTimer: number; // segundos acumulados hacia el siguiente paso
  respawn: number; // segundos de espera tras perder una vida
  flash: number; // segundos restantes del destello "PEDIDO COMPLETO"
  boost: boolean; // Espacio mantenido
}

const UP: Cell = { c: 0, r: -1 };

function startSnake(): Cell[] {
  const snake: Cell[] = [];
  for (let i = 0; i < START_LENGTH; i++)
    snake.push({ c: START_C, r: START_R + i });
  return snake;
}

/** Vuelve la serpiente a la posición inicial con 4 segmentos. */
function resetSnake(world: World) {
  world.snake = startSnake();
  world.dir = { ...UP };
  world.turns = [];
  world.grow = 0;
  world.stepTimer = 0;
}

export function createWorld(): World {
  const world: World = {
    score: 0,
    lives: START_LIVES,
    level: 1,
    over: false,
    snake: [],
    dir: { ...UP },
    turns: [],
    grow: 0,
    stepTimer: 0,
    respawn: 0,
    flash: 0,
    boost: false,
  };
  resetSnake(world);
  return world;
}

/**
 * Encola un giro. Se valida contra el último giro de la cola (o la dirección
 * actual si está vacía), así dos giros rápidos nunca dan media vuelta.
 */
export function queueTurn(world: World, turn: Cell) {
  if (world.over || world.turns.length >= MAX_TURNS) return;
  const prev = world.turns[world.turns.length - 1] ?? world.dir;
  const same = prev.c === turn.c && prev.r === turn.r;
  const reverse = prev.c === -turn.c && prev.r === -turn.r;
  if (same || reverse) return;
  world.turns.push(turn);
}

function wrap(value: number, size: number) {
  return (value + size) % size;
}

function loseLife(world: World) {
  world.lives -= 1;
  if (world.lives <= 0) {
    world.lives = 0;
    world.over = true;
    return;
  }
  resetSnake(world);
  world.respawn = RESPAWN_TIME;
}

/** Avanza la serpiente una celda y resuelve el choque de ese paso. */
function step(world: World) {
  const turn = world.turns.shift();
  if (turn) world.dir = turn;

  const head = world.snake[0];
  const next: Cell = {
    c: wrap(head.c + world.dir.c, COLS),
    r: wrap(head.r + world.dir.r, ROWS),
  };

  // La cola se libera en este mismo paso salvo que la serpiente crezca.
  const freesTail = world.grow === 0;
  const body = freesTail ? world.snake.length - 1 : world.snake.length;
  for (let i = 0; i < body; i++) {
    const s = world.snake[i];
    if (s.c === next.c && s.r === next.r) {
      loseLife(world);
      return;
    }
  }

  world.snake.unshift(next);
  if (freesTail) world.snake.pop();
  else world.grow -= 1;
}

function stepInterval(world: World) {
  return world.boost ? BASE_STEP / 2 : BASE_STEP;
}

export function updateWorld(world: World, dt: number) {
  if (world.over) return;
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt);

  if (world.respawn > 0) {
    world.respawn = Math.max(0, world.respawn - dt);
    return;
  }

  world.stepTimer += dt;
  let steps = 0;
  while (
    world.stepTimer >= stepInterval(world) &&
    steps < MAX_STEPS_PER_FRAME &&
    !world.over &&
    world.respawn === 0
  ) {
    world.stepTimer -= stepInterval(world);
    step(world);
    steps += 1;
  }
  // Tras el tope de pasos no se acumula retraso.
  if (steps === MAX_STEPS_PER_FRAME)
    world.stepTimer = Math.min(world.stepTimer, stepInterval(world));
}

// ── Dibujo ───────────────────────────────────────────────────────────────

function cellX(c: number) {
  return c * CELL;
}
function cellY(r: number) {
  return TOP + r * CELL;
}

function drawBoard(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#07070d";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#0b0b12";
  ctx.fillRect(0, TOP, W, H - TOP);
  ctx.strokeStyle = "rgba(245, 255, 0, 0.05)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(cellX(c) + 0.5, TOP);
    ctx.lineTo(cellX(c) + 0.5, H);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(0, cellY(r) + 0.5);
    ctx.lineTo(W, cellY(r) + 0.5);
  }
  ctx.stroke();

  // Separación de la franja de indicadores.
  ctx.fillStyle = "rgba(245, 255, 0, 0.25)";
  ctx.fillRect(0, TOP - 1, W, 1);
}

function drawSnake(ctx: CanvasRenderingContext2D, world: World, time: number) {
  // Parpadeo mientras espera a reaparecer.
  if (world.respawn > 0 && Math.floor(time * 8) % 2 === 0) return;

  ctx.save();
  ctx.shadowColor = YELLOW;
  for (let i = world.snake.length - 1; i >= 0; i--) {
    const s = world.snake[i];
    const head = i === 0;
    ctx.shadowBlur = head ? 14 : 6;
    ctx.fillStyle = head ? "#fbffb3" : YELLOW;
    ctx.globalAlpha = head ? 1 : 0.85;
    ctx.fillRect(cellX(s.c) + 2, cellY(s.r) + 2, CELL - 4, CELL - 4);
  }
  ctx.restore();

  // Ojos que miran hacia donde avanza.
  const head = world.snake[0];
  const cx = cellX(head.c) + CELL / 2;
  const cy = cellY(head.r) + CELL / 2;
  const { c: dx, r: dy } = world.dir;
  const fx = cx + dx * 3;
  const fy = cy + dy * 3;
  // Perpendicular a la dirección.
  const px = -dy * 4;
  const py = dx * 4;
  ctx.fillStyle = "#07070d";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(fx + px * side, fy + py * side, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWorld(ctx: CanvasRenderingContext2D, world: World, time: number) {
  drawBoard(ctx);
  drawSnake(ctx, world, time);
}

// ── Bucle y entrada ──────────────────────────────────────────────────────

const TURNS: Record<string, Cell | undefined> = {
  ArrowUp: { c: 0, r: -1 },
  ArrowDown: { c: 0, r: 1 },
  ArrowLeft: { c: -1, r: 0 },
  ArrowRight: { c: 1, r: 0 },
};
const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

export const createSerpiente: CreateGame = (canvas, onChange) => {
  const ctx = canvas.getContext("2d");
  let world = createWorld();
  let started = false;
  let paused = false;
  let destroyed = false;
  let frame = 0;
  let lastTime: number | null = null;
  let last: GameSnapshot | null = null;
  /** Reloj de las animaciones de dibujo; se detiene con la pausa. */
  let clock = 0;

  const running = () => started && !paused && !world.over && !destroyed;

  const clearInput = () => {
    world.boost = false;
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
    drawWorld(ctx, world, clock);
  };

  const loop = (time: number) => {
    frame = 0;
    if (!running()) return;
    const dt =
      lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_DT);
    lastTime = time;
    clock += dt;
    updateWorld(world, dt);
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
    if (!running() || isTyping(e.target) || !GAME_KEYS.has(e.code)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.code === "Space") {
      world.boost = true;
      return;
    }
    const turn = TURNS[e.code];
    if (turn && !e.repeat) queueTurn(world, { ...turn });
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!GAME_KEYS.has(e.code)) return;
    if (e.code === "Space") world.boost = false;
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
      clock = 0;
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
