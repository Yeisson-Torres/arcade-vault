// Motor de SERPIENTE (SPEC 09): simulación (World) y bucle sobre canvas.

import type { CreateGame, GameSnapshot } from "../types";
import { drawFruit, FRUIT_KINDS, type FruitKind } from "./fruits";
import {
  obstaclesFor,
  orderFor,
  stepIntervalFor,
  type Cell,
  type OrderItem,
} from "./levels";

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
const MAX_TURNS = 2;
/** Segundos de espera tras perder una vida. */
const RESPAWN_TIME = 1;
/** Frutas normales que hay siempre en el tablero. */
const FRUIT_COUNT = 3;
const ORDER_POINTS = 20;
const EXTRA_POINTS = 5;
/** Puntos del pedido completo, multiplicados por el nivel. */
const ORDER_BONUS = 100;
/** Segundos que dura el destello "PEDIDO COMPLETO". */
const FLASH_TIME = 1.5;

const GOLDEN_POINTS = 150;
const GOLDEN_CHANCE = 0.1;
/** Longitud mínima de la serpiente para que pueda aparecer la dorada. */
const GOLDEN_MIN_LENGTH = 8;
/** Segundos que dura la dorada; parpadea en los últimos GOLDEN_BLINK. */
const GOLDEN_TTL = 6;
const GOLDEN_BLINK = 2;

const MAX_DT = 0.05;
const MAX_STEPS_PER_FRAME = 2;
const MAX_DPR = 2;

const YELLOW = "#f5ff00";
const DIM = "rgba(255, 255, 255, 0.45)";

// ── Simulación ───────────────────────────────────────────────────────────

export interface Fruit {
  c: number;
  r: number;
  kind: FruitKind;
}

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  snake: Cell[]; // [0] es la cabeza
  dir: Cell; // dirección actual, p. ej. { c: 0, r: -1 }
  turns: Cell[]; // cola de giros, máximo 2
  grow: number; // segmentos pendientes de añadir
  fruits: Fruit[]; // siempre 3
  golden: { c: number; r: number; ttl: number } | null;
  obstacles: Cell[];
  order: OrderItem[];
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

export function createWorld(rng: () => number = Math.random): World {
  const world: World = {
    score: 0,
    lives: START_LIVES,
    level: 1,
    over: false,
    snake: [],
    dir: { ...UP },
    turns: [],
    grow: 0,
    fruits: [],
    golden: null,
    obstacles: obstaclesFor(1),
    order: orderFor(1, rng),
    stepTimer: 0,
    respawn: 0,
    flash: 0,
    boost: false,
  };
  resetSnake(world);
  fillFruits(world, rng);
  return world;
}

// ── Frutas y pedido ──────────────────────────────────────────────────────

function sameCell(a: Cell, b: Cell) {
  return a.c === b.c && a.r === b.r;
}

/** Celdas sin serpiente, obstáculo ni fruta. */
function freeCells(world: World): Cell[] {
  const taken = new Set<number>();
  const key = (cell: Cell) => cell.r * COLS + cell.c;
  for (const s of world.snake) taken.add(key(s));
  for (const o of world.obstacles) taken.add(key(o));
  for (const f of world.fruits) taken.add(key(f));
  if (world.golden) taken.add(key(world.golden));
  const free: Cell[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if (!taken.has(r * COLS + c)) free.push({ c, r });
  return free;
}

function randomFreeCell(world: World, rng: () => number): Cell | null {
  const free = freeCells(world);
  if (free.length === 0) return null;
  return free[Math.floor(rng() * free.length)];
}

/** Tipos que el pedido todavía necesita. */
function missingKinds(world: World): FruitKind[] {
  return world.order.filter((o) => o.got < o.need).map((o) => o.kind);
}

/**
 * Añade una fruta normal de tipo al azar en una celda libre. Si con ella el
 * tablero queda completo y ninguna de las otras sirve para el pedido, la nueva
 * es de un tipo que todavía falta.
 */
function spawnFruit(world: World, rng: () => number) {
  const cell = randomFreeCell(world, rng);
  if (!cell) return;
  const missing = missingKinds(world);
  const serves = world.fruits.some((f) => missing.includes(f.kind));
  const last = world.fruits.length === FRUIT_COUNT - 1;
  const pool = last && !serves && missing.length > 0 ? missing : FRUIT_KINDS;
  const kind = pool[Math.floor(rng() * pool.length)];
  world.fruits.push({ ...cell, kind });
}

function fillFruits(world: World, rng: () => number) {
  while (world.fruits.length < FRUIT_COUNT) {
    const before = world.fruits.length;
    spawnFruit(world, rng);
    if (world.fruits.length === before) return; // sin sitio
  }
}

/** Recoloca las frutas (también la dorada) que han quedado bajo la serpiente. */
function relocateFruits(world: World, rng: () => number) {
  const items: Cell[] = [...world.fruits];
  if (world.golden) items.push(world.golden);
  for (const item of items) {
    if (!world.snake.some((s) => sameCell(s, item))) continue;
    const cell = randomFreeCell(world, rng);
    if (cell) {
      item.c = cell.c;
      item.r = cell.r;
    }
  }
}

/** Tras comer una fruta normal: 10 % de dorada con 8 segmentos o más. */
function maybeSpawnGolden(world: World, rng: () => number) {
  if (world.golden || world.snake.length < GOLDEN_MIN_LENGTH) return;
  if (rng() >= GOLDEN_CHANCE) return;
  const cell = randomFreeCell(world, rng);
  if (cell) world.golden = { ...cell, ttl: GOLDEN_TTL };
}

/** Dorada: quita la mitad de la cola (hacia abajo), mínimo 4 segmentos. */
function eatGolden(world: World) {
  world.golden = null;
  world.score += GOLDEN_POINTS;
  const len = world.snake.length;
  const keep = Math.max(START_LENGTH, len - Math.floor(len / 2));
  world.snake.length = Math.min(len, keep);
  world.grow = 0;
}

/** Pedido cumplido: puntos del pedido, destello y nivel siguiente. */
function completeOrder(world: World, rng: () => number) {
  world.score += ORDER_BONUS * world.level;
  world.level += 1;
  world.order = orderFor(world.level, rng);
  world.flash = FLASH_TIME;
  world.obstacles = obstaclesFor(world.level);
  world.golden = null;
  resetSnake(world);
  world.fruits = [];
  fillFruits(world, rng);
}

function eatFruit(world: World, index: number, rng: () => number) {
  const [fruit] = world.fruits.splice(index, 1);
  world.grow += 1;
  const mult = world.boost ? 2 : 1;
  const item = world.order.find((o) => o.kind === fruit.kind);
  if (item && item.got < item.need) {
    item.got += 1;
    world.score += ORDER_POINTS * mult;
    if (missingKinds(world).length === 0) {
      completeOrder(world, rng);
      return;
    }
  } else {
    world.score += EXTRA_POINTS * mult;
  }
  spawnFruit(world, rng);
  maybeSpawnGolden(world, rng);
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

function loseLife(world: World, rng: () => number) {
  world.lives -= 1;
  if (world.lives <= 0) {
    world.lives = 0;
    world.over = true;
    return;
  }
  resetSnake(world);
  relocateFruits(world, rng);
  world.respawn = RESPAWN_TIME;
}

/** Avanza la serpiente una celda y resuelve el choque de ese paso. */
function step(world: World, rng: () => number) {
  const turn = world.turns.shift();
  if (turn) world.dir = turn;

  const head = world.snake[0];
  const next: Cell = {
    c: wrap(head.c + world.dir.c, COLS),
    r: wrap(head.r + world.dir.r, ROWS),
  };

  // La cola se libera en este mismo paso salvo que la serpiente crezca.
  const freesTail = world.grow === 0;
  if (world.obstacles.some((o) => sameCell(o, next))) {
    loseLife(world, rng);
    return;
  }
  const body = freesTail ? world.snake.length - 1 : world.snake.length;
  for (let i = 0; i < body; i++) {
    const s = world.snake[i];
    if (s.c === next.c && s.r === next.r) {
      loseLife(world, rng);
      return;
    }
  }

  world.snake.unshift(next);
  if (freesTail) world.snake.pop();
  else world.grow -= 1;

  if (world.golden && sameCell(world.golden, next)) {
    eatGolden(world);
    return;
  }
  const eaten = world.fruits.findIndex((f) => sameCell(f, next));
  if (eaten >= 0) eatFruit(world, eaten, rng);
}

function stepInterval(world: World) {
  const base = stepIntervalFor(world.level);
  return world.boost ? base / 2 : base;
}

export function updateWorld(
  world: World,
  dt: number,
  rng: () => number = Math.random,
) {
  if (world.over) return;
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt);
  if (world.golden) {
    world.golden.ttl -= dt;
    if (world.golden.ttl <= 0) world.golden = null;
  }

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
    step(world, rng);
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

function drawObstacles(ctx: CanvasRenderingContext2D, world: World) {
  ctx.save();
  ctx.shadowColor = "rgba(245, 255, 0, 0.5)";
  ctx.shadowBlur = 6;
  ctx.fillStyle = "#5c6000";
  ctx.strokeStyle = "rgba(245, 255, 0, 0.55)";
  ctx.lineWidth = 1;
  for (const o of world.obstacles) {
    ctx.fillRect(cellX(o.c) + 1, cellY(o.r) + 1, CELL - 2, CELL - 2);
    ctx.strokeRect(cellX(o.c) + 1.5, cellY(o.r) + 1.5, CELL - 3, CELL - 3);
  }
  ctx.restore();
}

/** Dorada: estrella que late y parpadea en sus 2 últimos segundos. */
function drawGolden(
  ctx: CanvasRenderingContext2D,
  world: World,
  time: number,
) {
  const g = world.golden;
  if (!g) return;
  if (g.ttl < GOLDEN_BLINK && Math.floor(time * 8) % 2 === 0) return;
  const cx = cellX(g.c) + CELL / 2;
  const cy = cellY(g.r) + CELL / 2;
  const pulse = 1 + 0.12 * Math.sin(time * 8);
  const outer = CELL * 0.55 * pulse;
  const inner = outer * 0.45;
  ctx.save();
  ctx.shadowColor = "#ffd000";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#ffd000";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFruits(ctx: CanvasRenderingContext2D, world: World) {
  for (const f of world.fruits)
    drawFruit(ctx, f.kind, cellX(f.c) + CELL / 2, cellY(f.r) + CELL / 2, CELL);
}

/** Franja del pedido: icono de cada fruta con su progreso, gris al completarse. */
function drawOrder(ctx: CanvasRenderingContext2D, world: World, font: string) {
  const mid = TOP / 2;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `12px ${font}`;
  ctx.fillStyle = DIM;
  ctx.fillText("PEDIDO", 18, mid);
  let x = 18 + ctx.measureText("PEDIDO").width + 22;
  ctx.font = `16px ${font}`;
  for (const item of world.order) {
    const done = item.got >= item.need;
    ctx.save();
    if (done) {
      ctx.globalAlpha = 0.35;
      ctx.filter = "grayscale(1)";
    }
    drawFruit(ctx, item.kind, x + 10, mid, 22);
    ctx.restore();
    ctx.fillStyle = done ? DIM : "#ffffff";
    const text = `${item.got}/${item.need}`;
    ctx.fillText(text, x + 26, mid + 1);
    x += 26 + ctx.measureText(text).width + 24;
  }
}

/** Destello "PEDIDO COMPLETO" al cambiar de nivel. */
function drawFlash(ctx: CanvasRenderingContext2D, world: World, font: string) {
  if (world.flash <= 0) return;
  const p = world.flash / FLASH_TIME; // 1 → 0
  ctx.fillStyle = `rgba(245, 255, 0, ${0.14 * p * p * p})`;
  ctx.fillRect(0, TOP, W, H - TOP);
  ctx.save();
  ctx.globalAlpha = Math.min(1, world.flash / 0.4);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `30px ${font}`;
  ctx.shadowColor = YELLOW;
  ctx.shadowBlur = 22;
  ctx.fillStyle = YELLOW;
  ctx.fillText("PEDIDO COMPLETO", W / 2, 200);
  ctx.restore();
}

function drawWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  font: string,
  time: number,
) {
  drawBoard(ctx);
  drawObstacles(ctx, world);
  drawFruits(ctx, world);
  drawGolden(ctx, world, time);
  drawSnake(ctx, world, time);
  drawOrder(ctx, world, font);
  drawFlash(ctx, world, font);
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
  const font = getComputedStyle(canvas).fontFamily;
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
    drawWorld(ctx, world, font, clock);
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
