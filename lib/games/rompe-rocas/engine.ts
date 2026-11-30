// Motor de ROMPE ROCAS (SPEC 05): simulación (World) y bucle sobre canvas.

import type { CreateGame, GameSnapshot } from "../types";
import {
  BLAST_RADIUS,
  BLAST_TIME,
  createDrone,
  createGem,
  createShot,
  createSparks,
  delta,
  drawBlast,
  drawDrone,
  drawGem,
  drawRock,
  drawShot,
  drawSpark,
  drawWrapped,
  H,
  move,
  ROCKS,
  splitRock,
  W,
  type Blast,
  type Drone,
  type Gem,
  type Rock,
  type Shot,
  type Spark,
} from "./entities";
import { layoutFor, quotaFor } from "./levels";

const TURN = 3.8;
const THRUST = 300;
const DRAG = 0.55;
const MAX_SPEED = 380;
const COOLDOWN = 0.22;
const GEM_POINTS = 50;
const CHAIN_TIME = 3;
const MAX_MULTIPLIER = 5;
const BLAST_PUSH = 220;
const MAX_DT = 0.05;
const MAX_DPR = 2;

export interface Input {
  left: boolean;
  right: boolean;
  thrust: boolean;
  fire: boolean;
}

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  collected: number;
  multiplier: number;
  chain: number;
  drone: Drone;
  rocks: Rock[];
  shots: Shot[];
  gems: Gem[];
  sparks: Spark[];
  blasts: Blast[];
}

export function createWorld(): World {
  const drone = createDrone();
  return {
    score: 0,
    lives: 3,
    level: 1,
    over: false,
    collected: 0,
    multiplier: 1,
    chain: 0,
    drone,
    rocks: layoutFor(1, drone),
    shots: [],
    gems: [],
    sparks: [],
    blasts: [],
  };
}

function push(
  blast: Blast,
  body: { x: number; y: number; vx: number; vy: number },
) {
  const d = delta(blast, body);
  if (d.dist >= BLAST_RADIUS || d.dist === 0) return;
  const force = BLAST_PUSH * (1 - (d.dist / BLAST_RADIUS) * 0.6);
  body.vx += (d.dx / d.dist) * force;
  body.vy += (d.dy / d.dist) * force;
}

function breakRock(world: World, rock: Rock): Rock[] {
  rock.dead = true;
  world.score += ROCKS[rock.kind].points;
  world.sparks.push(
    ...createSparks(rock.x, rock.y, ROCKS[rock.kind].color, 10),
  );
  if (rock.kind === "small") world.gems.push(createGem(rock.x, rock.y));
  if (rock.kind === "unstable") {
    const blast = { x: rock.x, y: rock.y, ttl: BLAST_TIME };
    world.blasts.push(blast);
    push(blast, world.drone);
    for (const r of world.rocks) if (!r.dead) push(blast, r);
  }
  return splitRock(rock);
}

function moveDrone(world: World, input: Input, dt: number) {
  const { drone } = world;
  if (input.left) drone.angle -= TURN * dt;
  if (input.right) drone.angle += TURN * dt;
  drone.thrusting = input.thrust;
  if (input.thrust) {
    drone.vx += Math.cos(drone.angle) * THRUST * dt;
    drone.vy += Math.sin(drone.angle) * THRUST * dt;
  }
  const drag = Math.exp(-DRAG * dt);
  drone.vx *= drag;
  drone.vy *= drag;
  const speed = Math.hypot(drone.vx, drone.vy);
  if (speed > MAX_SPEED) {
    drone.vx *= MAX_SPEED / speed;
    drone.vy *= MAX_SPEED / speed;
  }
  move(drone, dt);

  drone.shield = Math.max(0, drone.shield - dt);
  drone.cooldown = Math.max(0, drone.cooldown - dt);
  if (input.fire && drone.cooldown === 0) {
    drone.cooldown = COOLDOWN;
    world.shots.push(createShot(drone));
  }
}

function collectGems(world: World) {
  for (const gem of world.gems) {
    if (gem.dead) continue;
    if (delta(world.drone, gem).dist > world.drone.radius + gem.radius + 4)
      continue;
    gem.dead = true;
    if (world.chain > 0)
      world.multiplier = Math.min(MAX_MULTIPLIER, world.multiplier + 1);
    world.chain = CHAIN_TIME;
    world.collected++;
    world.score += GEM_POINTS * world.multiplier;
    world.sparks.push(...createSparks(gem.x, gem.y, "#00f5ff", 6));
  }
}

function resetChain(world: World) {
  world.multiplier = 1;
  world.chain = 0;
}

function loseLife(world: World) {
  world.sparks.push(
    ...createSparks(world.drone.x, world.drone.y, "#e6e9ff", 18),
  );
  world.lives--;
  resetChain(world);
  if (world.lives <= 0) {
    world.over = true;
    return;
  }
  world.drone = createDrone();
}

function nextLevel(world: World) {
  world.level++;
  world.collected = 0;
  world.shots = [];
  world.gems = [];
  world.blasts = [];
  world.drone = createDrone();
  world.rocks = layoutFor(world.level, world.drone);
}

export function updateWorld(world: World, input: Input, dt: number) {
  if (world.over) return;

  moveDrone(world, input, dt);
  if (world.chain > 0) {
    world.chain -= dt;
    if (world.chain <= 0) resetChain(world);
  }

  for (const r of world.rocks) {
    move(r, dt);
    r.rot += r.spin * dt;
  }
  for (const list of [world.shots, world.gems, world.sparks]) {
    for (const e of list) {
      move(e, dt);
      e.ttl -= dt;
      if (e.ttl <= 0) e.dead = true;
    }
  }
  for (const b of world.blasts) b.ttl -= dt;

  const fragments: Rock[] = [];
  for (const shot of world.shots) {
    if (shot.dead) continue;
    const hit = world.rocks.find(
      (r) => !r.dead && delta(shot, r).dist < r.radius + shot.radius,
    );
    if (!hit) continue;
    shot.dead = true;
    fragments.push(...breakRock(world, hit));
  }
  world.rocks = world.rocks.filter((r) => !r.dead).concat(fragments);

  collectGems(world);

  const { drone } = world;
  if (
    drone.shield === 0 &&
    world.rocks.some(
      (r) => delta(drone, r).dist < drone.radius + r.radius * 0.9,
    )
  )
    loseLife(world);

  world.shots = world.shots.filter((e) => !e.dead);
  world.gems = world.gems.filter((e) => !e.dead);
  world.sparks = world.sparks.filter((e) => !e.dead);
  world.blasts = world.blasts.filter((b) => b.ttl > 0);

  if (world.over) return;
  if (world.collected >= quotaFor(world.level)) nextLevel(world);
  else if (world.rocks.length === 0 && world.gems.length === 0)
    world.rocks = layoutFor(world.level, world.drone);
}

// ── Canvas ───────────────────────────────────────────────────────────────

const DUST = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 137.5) % W,
  y: (i * 89.3 + (i % 7) * 41) % H,
  size: i % 9 === 0 ? 2 : 1,
}));

function drawWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  fontFamily: string,
) {
  const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 520);
  bg.addColorStop(0, "#150a2e");
  bg.addColorStop(1, "#050509");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#4a4f70";
  for (const d of DUST) ctx.fillRect(d.x, d.y, d.size, d.size);

  for (const b of world.blasts)
    drawWrapped(ctx, b, BLAST_RADIUS, () => drawBlast(ctx, b));
  for (const r of world.rocks)
    drawWrapped(ctx, r, r.radius + 4, () => drawRock(ctx, r));
  for (const g of world.gems) drawWrapped(ctx, g, 24, () => drawGem(ctx, g));
  for (const s of world.shots) drawWrapped(ctx, s, 12, () => drawShot(ctx, s));
  for (const s of world.sparks) drawWrapped(ctx, s, 4, () => drawSpark(ctx, s));
  if (!world.over)
    drawWrapped(ctx, world.drone, 30, () => drawDrone(ctx, world.drone));

  ctx.font = `14px ${fontFamily}`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#00f5ff";
  ctx.fillText(`GEMAS ${world.collected}/${quotaFor(world.level)}`, 24, 24);
  ctx.textAlign = "right";
  ctx.fillStyle = world.multiplier > 1 ? "#f5ff00" : "#8a8fb5";
  ctx.fillText(`x${world.multiplier}`, W - 24, 24);
  if (world.chain > 0) {
    // Tiempo que queda para encadenar.
    const width = 80 * (world.chain / CHAIN_TIME);
    ctx.fillStyle = "#f5ff00";
    ctx.fillRect(W - 24 - width, 46, width, 4);
  }
}

const KEYS: Record<string, keyof Input | undefined> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "thrust",
  Space: "fire",
};
// ArrowDown no hace nada, pero tampoco debe desplazar la página.
const isGameKey = (code: string) => code in KEYS || code === "ArrowDown";

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

export const createRompeRocas: CreateGame = (canvas, onChange) => {
  const ctx = canvas.getContext("2d");
  const fontFamily = getComputedStyle(canvas).fontFamily;
  const input: Input = {
    left: false,
    right: false,
    thrust: false,
    fire: false,
  };
  let world = createWorld();
  let started = false;
  let paused = false;
  let destroyed = false;
  let frame = 0;
  let lastTime: number | null = null;
  let last: GameSnapshot | null = null;

  const running = () => started && !paused && !world.over && !destroyed;

  const clearInput = () => {
    input.left = input.right = input.thrust = input.fire = false;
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
    drawWorld(ctx, world, fontFamily);
  };

  const loop = (time: number) => {
    frame = 0;
    if (!running()) return;
    const dt =
      lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_DT);
    lastTime = time;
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
    if (!running() || isTyping(e.target) || !isGameKey(e.code)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const action = KEYS[e.code];
    if (action) input[action] = true;
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!isGameKey(e.code)) return;
    const action = KEYS[e.code];
    if (action) input[action] = false;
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
