// Motor de ROMPE CRISTALES (SPEC 08): simulación (World) y bucle sobre canvas.

import type { CreateGame, GameSnapshot } from "../types";
import {
  buildWall,
  WALLS,
  CELL_H,
  CELL_W,
  CRYSTALS,
  type Crystal,
  type CrystalKind,
} from "./walls";

const W = 800;
const H = 600;
/** Techo de juego: por encima está la franja de indicadores. */
const TOP = 44;

const PADDLE_W = 110;
const PADDLE_H = 14;
/** Borde superior de la pala. */
const PADDLE_Y = 560;
const PADDLE_SPEED = 560;

const BALL_R = 7;
const BASE_SPEED = 340;
const SPEED_STEP = 20;
const MAX_SPEED = 520;
const LAUNCH_ANGLE = (15 * Math.PI) / 180;
const MAX_BOUNCE_ANGLE = (60 * Math.PI) / 180;
/** La componente vertical nunca baja de esta fracción de la velocidad. */
const MIN_VERTICAL = 0.3;
/** Avance máximo de la bola en cada subpaso, para no atravesar nada. */
const MAX_STEP = 8;

const SPARK_R = 6;
const SPARK_SPEED = 160;
const SPARK_POINTS = 50;
const LEVEL_BONUS = 100;
const MAX_MULTIPLIER = 5;
const BASE_QUOTA = 5;
const QUOTA_STEP = 2;
/** Segundos que dura el destello "CUOTA COMPLETA". */
const FLASH_TIME = 1.5;

const MAX_DT = 0.05;
const MAX_DPR = 2;

// ── Simulación ───────────────────────────────────────────────────────────

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stuck: boolean;
}

export interface Spark {
  x: number; // centro
  y: number;
}

export interface Input {
  left: boolean;
  right: boolean;
}

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  paddleX: number; // centro de la pala
  ball: Ball;
  crystals: Crystal[];
  sparks: Spark[];
  wall: number; // índice en WALLS
  caught: number; // chispas atrapadas en el nivel actual
  multiplier: number; // 1–5
  flash: number; // segundos restantes del destello "CUOTA COMPLETA"
  launch: boolean; // evento puntual de Espacio, lo consume updateWorld
}

export function speedFor(level: number) {
  return Math.min(MAX_SPEED, BASE_SPEED + SPEED_STEP * (level - 1));
}

export function quotaFor(level: number) {
  return BASE_QUOTA + QUOTA_STEP * (level - 1);
}

/** Muro inicial de cada nivel: Diamante, Ondas, Colmena y vuelta a empezar. */
function wallFor(level: number) {
  return (level - 1) % WALLS.length;
}

function stickBall(world: World) {
  world.ball = {
    x: world.paddleX,
    y: PADDLE_Y - BALL_R,
    vx: 0,
    vy: 0,
    stuck: true,
  };
}

export function createWorld(): World {
  const world: World = {
    score: 0,
    lives: 3,
    level: 1,
    over: false,
    paddleX: W / 2,
    ball: { x: 0, y: 0, vx: 0, vy: 0, stuck: true },
    crystals: buildWall(0),
    sparks: [],
    wall: 0,
    caught: 0,
    multiplier: 1,
    flash: 0,
    launch: false,
  };
  stickBall(world);
  return world;
}

/** Fija la velocidad de la bola con un ángulo respecto a la vertical (hacia arriba). */
function aim(ball: Ball, angle: number, speed: number) {
  ball.vx = speed * Math.sin(angle);
  ball.vy = -speed * Math.cos(angle);
}

/** Mantiene la velocidad y obliga a que la componente vertical sea al menos el 30 %. */
export function clampVertical(ball: Ball, speed: number) {
  const minVy = speed * MIN_VERTICAL;
  if (Math.abs(ball.vy) >= minVy) return;
  const sy = ball.vy < 0 ? -1 : 1;
  const sx = ball.vx < 0 ? -1 : 1;
  ball.vy = sy * minVy;
  ball.vx = sx * Math.sqrt(speed * speed - minVy * minVy);
}

function movePaddle(world: World, input: Input, dt: number) {
  const dir = input.left === input.right ? 0 : input.left ? -1 : 1;
  const half = PADDLE_W / 2;
  world.paddleX = Math.min(
    W - half,
    Math.max(half, world.paddleX + dir * PADDLE_SPEED * dt),
  );
}

/** Rebote en la pala: el centro devuelve vertical, los extremos a 60°. */
function hitPaddle(world: World) {
  const { ball } = world;
  if (ball.vy <= 0) return;
  const half = PADDLE_W / 2;
  if (ball.y + BALL_R < PADDLE_Y || ball.y - BALL_R > PADDLE_Y + PADDLE_H)
    return;
  if (Math.abs(ball.x - world.paddleX) > half + BALL_R) return;
  const offset = Math.max(-1, Math.min(1, (ball.x - world.paddleX) / half));
  aim(ball, offset * MAX_BOUNCE_ANGLE, speedFor(world.level));
  ball.y = PADDLE_Y - BALL_R;
}

function hitWalls(ball: Ball) {
  if (ball.x < BALL_R) {
    ball.x = BALL_R;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x > W - BALL_R) {
    ball.x = W - BALL_R;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y < TOP + BALL_R) {
    ball.y = TOP + BALL_R;
    ball.vy = Math.abs(ball.vy);
  }
}

/**
 * Choque con un cristal: la bola rebota por el lado de menor solape y el cristal
 * pierde un golpe; al romperse suma sus puntos. Devuelve si hubo choque.
 */
function hitCrystal(world: World) {
  const { ball } = world;
  const index = world.crystals.findIndex((c) => {
    const nx = Math.max(c.x, Math.min(ball.x, c.x + CELL_W));
    const ny = Math.max(c.y, Math.min(ball.y, c.y + CELL_H));
    return (ball.x - nx) ** 2 + (ball.y - ny) ** 2 < BALL_R * BALL_R;
  });
  if (index < 0) return false;
  const crystal = world.crystals[index];

  const overlapX = Math.min(
    ball.x + BALL_R - crystal.x,
    crystal.x + CELL_W - (ball.x - BALL_R),
  );
  const overlapY = Math.min(
    ball.y + BALL_R - crystal.y,
    crystal.y + CELL_H - (ball.y - BALL_R),
  );
  if (overlapX < overlapY) {
    const away = ball.x < crystal.x + CELL_W / 2 ? -1 : 1;
    ball.vx = away * Math.abs(ball.vx);
  } else {
    const away = ball.y < crystal.y + CELL_H / 2 ? -1 : 1;
    ball.vy = away * Math.abs(ball.vy);
  }
  clampVertical(ball, speedFor(world.level));

  crystal.hits--;
  if (crystal.hits <= 0) {
    world.crystals.splice(index, 1);
    world.score += CRYSTALS[crystal.kind].points;
    // Solo los cristales de chispa la sueltan, siempre.
    if (crystal.kind === "spark")
      world.sparks.push({
        x: crystal.x + CELL_W / 2,
        y: crystal.y + CELL_H / 2,
      });
  }
  return true;
}

/** El muro se vació sin cumplir la cuota: entra la siguiente disposición del ciclo. */
function nextWall(world: World) {
  world.wall = (world.wall + 1) % WALLS.length;
  world.crystals = buildWall(world.wall);
  stickBall(world);
}

/**
 * Cuota cumplida: bonus de nivel, entra el muro del nivel siguiente, la bola vuelve
 * a la pala y las chispas en caída desaparecen. Las sobrantes no pasan de nivel.
 */
function completeLevel(world: World) {
  world.score += LEVEL_BONUS;
  world.level++;
  world.caught = 0;
  world.wall = wallFor(world.level);
  world.crystals = buildWall(world.wall);
  world.sparks = [];
  world.flash = FLASH_TIME;
  stickBall(world);
}

/** Chispas: caen, se atrapan con la pala o se pierden por abajo. */
function moveSparks(world: World, dt: number) {
  const half = PADDLE_W / 2;
  const falling: Spark[] = [];
  for (const spark of world.sparks) {
    spark.y += SPARK_SPEED * dt;
    const caught =
      spark.y + SPARK_R >= PADDLE_Y &&
      spark.y - SPARK_R <= PADDLE_Y + PADDLE_H &&
      Math.abs(spark.x - world.paddleX) <= half + SPARK_R;
    if (caught) {
      world.score += SPARK_POINTS * world.multiplier;
      world.multiplier = Math.min(MAX_MULTIPLIER, world.multiplier + 1);
      world.caught++;
    } else if (spark.y - SPARK_R > H) {
      world.multiplier = 1;
    } else {
      falling.push(spark);
    }
  }
  world.sparks = falling;
  if (world.caught >= quotaFor(world.level)) completeLevel(world);
}

/**
 * Bola perdida: una vida menos, multiplicador a x1 y la bola vuelve a la pala.
 * Las chispas en caída siguen cayendo. Sin vidas, fin.
 */
function loseBall(world: World) {
  world.lives--;
  world.multiplier = 1;
  if (world.lives <= 0) {
    world.over = true;
    return;
  }
  stickBall(world);
}

function moveBall(world: World, dt: number) {
  const { ball } = world;
  const dist = Math.hypot(ball.vx, ball.vy) * dt;
  const steps = Math.max(1, Math.ceil(dist / MAX_STEP));
  const sdt = dt / steps;
  // La bola rebota en un cristal como máximo por frame.
  let crystalHit = false;
  for (let i = 0; i < steps; i++) {
    ball.x += ball.vx * sdt;
    ball.y += ball.vy * sdt;
    hitWalls(ball);
    if (!crystalHit) crystalHit = hitCrystal(world);
    if (world.crystals.length === 0) {
      nextWall(world);
      return;
    }
    hitPaddle(world);
    if (ball.y - BALL_R > H) {
      loseBall(world);
      return;
    }
  }
}

export function updateWorld(world: World, input: Input, dt: number) {
  if (world.over) return;
  world.flash = Math.max(0, world.flash - dt);
  movePaddle(world, input, dt);
  moveSparks(world, dt);

  const { ball } = world;
  if (world.launch && ball.stuck) {
    ball.stuck = false;
    aim(ball, LAUNCH_ANGLE, speedFor(world.level));
  }
  world.launch = false;

  if (ball.stuck) {
    ball.x = world.paddleX;
    ball.y = PADDLE_Y - BALL_R;
    return;
  }
  moveBall(world, dt);
}

// ── Canvas ───────────────────────────────────────────────────────────────

const CYAN = "#00f5ff";
const YELLOW = "#f5ff00";
const DIM = "#8a8fb5";
const FAINT = "#2c3a52";

/** Tonos de cada cristal: canto iluminado, cara, sombra y fondo del corte. */
const GEM: Record<
  CrystalKind,
  { light: string; base: string; dark: string; deep: string }
> = {
  normal: { light: "#c8feff", base: CYAN, dark: "#00737d", deep: "#012a30" },
  hard: { light: "#ead0ff", base: "#b026ff", dark: "#52108a", deep: "#1c0533" },
  spark: { light: "#fdffd0", base: YELLOW, dark: "#7d8200", deep: "#2a2b00" },
};

const BEVEL = 5;
const CHAMFER = 3;

function polygon(ctx: CanvasRenderingContext2D, points: number[]) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2)
    ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
}

/** Estrella de cuatro puntas: el núcleo de una chispa. */
function star(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rotation: number,
) {
  const points: number[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = rotation + (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? r : r * 0.32;
    points.push(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  polygon(ctx, points);
}

/** Cristal tallado: cara central, cuatro facetas, un brillo diagonal y su estado. */
function drawCrystal(ctx: CanvasRenderingContext2D, c: Crystal, time: number) {
  const g = GEM[c.kind];
  const { x, y } = c;
  const r = x + CELL_W;
  const b = y + CELL_H;
  const cracked = c.hits < CRYSTALS[c.kind].hits;

  // Silueta con las esquinas talladas y su resplandor.
  ctx.save();
  ctx.shadowColor = g.base;
  ctx.shadowBlur = cracked ? 4 : 9;
  ctx.fillStyle = g.deep;
  polygon(ctx, [
    x + CHAMFER,
    y,
    r - CHAMFER,
    y,
    r,
    y + CHAMFER,
    r,
    b - CHAMFER,
    r - CHAMFER,
    b,
    x + CHAMFER,
    b,
    x,
    b - CHAMFER,
    x,
    y + CHAMFER,
  ]);
  ctx.fill();
  ctx.restore();

  // Cara central.
  const face = ctx.createLinearGradient(x, y + BEVEL, x, b - BEVEL);
  face.addColorStop(0, g.base);
  face.addColorStop(1, g.dark);
  ctx.fillStyle = face;
  ctx.fillRect(x + BEVEL, y + BEVEL, CELL_W - BEVEL * 2, CELL_H - BEVEL * 2);

  // Facetas: la luz llega desde arriba a la izquierda.
  ctx.fillStyle = g.light;
  polygon(ctx, [
    x + CHAMFER,
    y,
    r - CHAMFER,
    y,
    r - BEVEL,
    y + BEVEL,
    x + BEVEL,
    y + BEVEL,
  ]);
  ctx.fill();
  ctx.fillStyle = g.base;
  polygon(ctx, [
    x,
    y + CHAMFER,
    x + BEVEL,
    y + BEVEL,
    x + BEVEL,
    b - BEVEL,
    x,
    b - CHAMFER,
  ]);
  ctx.fill();
  ctx.fillStyle = g.dark;
  polygon(ctx, [
    r,
    y + CHAMFER,
    r,
    b - CHAMFER,
    r - BEVEL,
    b - BEVEL,
    r - BEVEL,
    y + BEVEL,
  ]);
  ctx.fill();
  ctx.fillStyle = g.deep;
  polygon(ctx, [
    x + BEVEL,
    b - BEVEL,
    r - BEVEL,
    b - BEVEL,
    r - CHAMFER,
    b,
    x + CHAMFER,
    b,
  ]);
  ctx.fill();

  // Brillo diagonal sobre la cara.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + BEVEL + 6, b - BEVEL - 1);
  ctx.lineTo(x + BEVEL + 14, y + BEVEL + 1);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + BEVEL + 13, b - BEVEL - 1);
  ctx.lineTo(x + BEVEL + 18, y + BEVEL + 1);
  ctx.stroke();

  if (c.kind === "spark") {
    // La chispa que lleva dentro late.
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + x * 0.05);
    ctx.save();
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 6 + 6 * pulse;
    ctx.fillStyle = "#ffffff";
    star(ctx, x + CELL_W / 2, y + CELL_H / 2, 6 + 2 * pulse, Math.PI / 4);
    ctx.fill();
    ctx.restore();
  }

  if (cracked) {
    // Cristal duro tras el primer golpe: se apaga, se astilla y se agrieta.
    ctx.fillStyle = "rgba(5, 5, 12, 0.4)";
    ctx.fillRect(x + BEVEL, y + BEVEL, CELL_W - BEVEL * 2, CELL_H - BEVEL * 2);
    const flip = (Math.round(x / 64) + Math.round(y / 26)) % 2 === 0;
    const fx = (dx: number) => (flip ? r - dx : x + dx);
    ctx.fillStyle = "#050509";
    polygon(ctx, [fx(CELL_W - 12), y, fx(CELL_W), y, fx(CELL_W), y + 9]);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(fx(CELL_W - 8), y + 2);
    ctx.lineTo(fx(36), y + 10);
    ctx.lineTo(fx(24), y + 8);
    ctx.lineTo(fx(12), y + CELL_H - 3);
    ctx.moveTo(fx(36), y + 10);
    ctx.lineTo(fx(30), y + CELL_H - 2);
    ctx.moveTo(fx(24), y + 8);
    ctx.lineTo(fx(16), y + 3);
    ctx.stroke();
  }
}

/** Chispa en caída: estrella que gira con una estela corta encima. */
function drawSpark(ctx: CanvasRenderingContext2D, spark: Spark, time: number) {
  const trail = ctx.createLinearGradient(0, spark.y - 30, 0, spark.y);
  trail.addColorStop(0, "rgba(245, 255, 0, 0)");
  trail.addColorStop(1, "rgba(245, 255, 0, 0.55)");
  ctx.fillStyle = trail;
  ctx.fillRect(spark.x - 1.5, spark.y - 30, 3, 30);

  ctx.save();
  ctx.shadowColor = YELLOW;
  ctx.shadowBlur = 14;
  ctx.fillStyle = YELLOW;
  star(ctx, spark.x, spark.y, SPARK_R + 3, time * 4);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(spark.x, spark.y, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

/** Pala: cápsula oscura con borde cian y un núcleo de energía blanco. */
function drawPaddle(ctx: CanvasRenderingContext2D, world: World) {
  const x = world.paddleX - PADDLE_W / 2;
  ctx.save();
  ctx.shadowColor = CYAN;
  ctx.shadowBlur = 18;
  const body = ctx.createLinearGradient(0, PADDLE_Y, 0, PADDLE_Y + PADDLE_H);
  body.addColorStop(0, "#0d4652");
  body.addColorStop(1, "#021216");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(x, PADDLE_Y, PADDLE_W, PADDLE_H, PADDLE_H / 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(
    x + 1,
    PADDLE_Y + 1,
    PADDLE_W - 2,
    PADDLE_H - 2,
    PADDLE_H / 2 - 1,
  );
  ctx.stroke();

  ctx.save();
  ctx.shadowColor = CYAN;
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x + 14, PADDLE_Y + PADDLE_H / 2 - 1.5, PADDLE_W - 28, 3, 1.5);
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, ball: Ball) {
  const halo = ctx.createRadialGradient(
    ball.x,
    ball.y,
    BALL_R * 0.5,
    ball.x,
    ball.y,
    BALL_R * 3,
  );
  halo.addColorStop(0, "rgba(0, 245, 255, 0.5)");
  halo.addColorStop(1, "rgba(0, 245, 255, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(0, 245, 255, 0.35)";
  ctx.beginPath();
  ctx.arc(ball.x + 1.5, ball.y + 1.5, BALL_R * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

/** Franja superior: cuota de chispas a la izquierda y multiplicador a la derecha. */
function drawIndicators(
  ctx: CanvasRenderingContext2D,
  world: World,
  font: string,
) {
  ctx.fillStyle = "rgba(0, 245, 255, 0.04)";
  ctx.fillRect(0, 0, W, TOP);
  const rule = ctx.createLinearGradient(0, 0, W, 0);
  rule.addColorStop(0, "rgba(0, 245, 255, 0)");
  rule.addColorStop(0.5, "rgba(0, 245, 255, 0.45)");
  rule.addColorStop(1, "rgba(0, 245, 255, 0)");
  ctx.fillStyle = rule;
  ctx.fillRect(0, TOP - 1, W, 1);

  const quota = quotaFor(world.level);
  const mid = TOP / 2;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `12px ${font}`;
  ctx.fillStyle = DIM;
  ctx.fillText("CHISPAS", 18, mid);
  let cursor = 18 + ctx.measureText("CHISPAS ").width;
  ctx.font = `16px ${font}`;
  ctx.fillStyle = "#ffffff";
  const count = `${world.caught}/${quota}`;
  ctx.fillText(count, cursor, mid);
  cursor += ctx.measureText(count).width + 16;

  // Una casilla por chispa de la cuota, mientras quepan en la mitad izquierda.
  const pip = 8;
  const step = pip + 5;
  if (cursor + quota * step < W / 2 + 120) {
    for (let i = 0; i < quota; i++) {
      const px = cursor + i * step;
      if (i < world.caught) {
        ctx.save();
        ctx.shadowColor = YELLOW;
        ctx.shadowBlur = 6;
        ctx.fillStyle = YELLOW;
        polygon(ctx, [
          px + pip / 2,
          mid - pip / 2 - 1,
          px + pip + 1,
          mid,
          px + pip / 2,
          mid + pip / 2 + 1,
          px - 1,
          mid,
        ]);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = FAINT;
        ctx.lineWidth = 1;
        polygon(ctx, [
          px + pip / 2,
          mid - pip / 2,
          px + pip,
          mid,
          px + pip / 2,
          mid + pip / 2,
          px,
          mid,
        ]);
        ctx.stroke();
      }
    }
  }

  ctx.textAlign = "right";
  ctx.font = `20px ${font}`;
  if (world.multiplier > 1) {
    ctx.save();
    ctx.shadowColor = YELLOW;
    ctx.shadowBlur = 10;
    ctx.fillStyle = YELLOW;
    ctx.fillText(`x${world.multiplier}`, W - 18, mid + 1);
    ctx.restore();
  } else {
    ctx.fillStyle = FAINT;
    ctx.fillText("x1", W - 18, mid + 1);
  }
}

/** Destello "CUOTA COMPLETA": un barrido amarillo por la franja y el rótulo. */
function drawFlash(ctx: CanvasRenderingContext2D, world: World, font: string) {
  if (world.flash <= 0) return;
  const p = world.flash / FLASH_TIME; // 1 → 0
  ctx.fillStyle = `rgba(245, 255, 0, ${0.14 * p * p * p})`;
  ctx.fillRect(0, TOP, W, H - TOP);

  const sweepX = (1 - p) * (W + 240) - 120;
  const sweep = ctx.createLinearGradient(sweepX - 120, 0, sweepX + 120, 0);
  sweep.addColorStop(0, "rgba(245, 255, 0, 0)");
  sweep.addColorStop(0.5, "rgba(245, 255, 0, 0.55)");
  sweep.addColorStop(1, "rgba(245, 255, 0, 0)");
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, W, TOP);

  ctx.save();
  ctx.globalAlpha = Math.min(1, world.flash / 0.4);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `30px ${font}`;
  ctx.shadowColor = YELLOW;
  ctx.shadowBlur = 22;
  ctx.fillStyle = YELLOW;
  ctx.fillText("CUOTA COMPLETA", W / 2, 360);
  ctx.restore();
}

function drawWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  font: string,
  time: number,
) {
  const bg = ctx.createRadialGradient(W / 2, H + 40, 40, W / 2, H / 2, 620);
  bg.addColorStop(0, "#06323b");
  bg.addColorStop(0.55, "#03141a");
  bg.addColorStop(1, "#050509");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Paredes que rebotan y borde inferior abierto.
  ctx.fillStyle = "rgba(0, 245, 255, 0.22)";
  ctx.fillRect(0, TOP, 1, H - TOP);
  ctx.fillRect(W - 1, TOP, 1, H - TOP);
  const floor = ctx.createLinearGradient(0, H - 24, 0, H);
  floor.addColorStop(0, "rgba(255, 0, 110, 0)");
  floor.addColorStop(1, "rgba(255, 0, 110, 0.16)");
  ctx.fillStyle = floor;
  ctx.fillRect(0, H - 24, W, 24);

  for (const crystal of world.crystals) drawCrystal(ctx, crystal, time);
  for (const spark of world.sparks) drawSpark(ctx, spark, time);
  drawPaddle(ctx, world);
  if (!world.over) drawBall(ctx, world.ball);
  drawIndicators(ctx, world, font);
  drawFlash(ctx, world, font);
}

// ── Bucle y entrada ──────────────────────────────────────────────────────

const HELD: Record<string, keyof Input | undefined> = {
  ArrowLeft: "left",
  ArrowRight: "right",
};
/** Flecha arriba y abajo son teclas del juego sin acción: no desplazan la página. */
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

export const createRompeCristales: CreateGame = (canvas, onChange) => {
  const ctx = canvas.getContext("2d");
  const font = getComputedStyle(canvas).fontFamily;
  const input: Input = { left: false, right: false };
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
    input.left = input.right = false;
    world.launch = false;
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
    updateWorld(world, input, dt);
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
    const held = HELD[e.code];
    if (held) input[held] = true;
    if (e.code === "Space" && !e.repeat) world.launch = true;
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!GAME_KEYS.has(e.code)) return;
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
