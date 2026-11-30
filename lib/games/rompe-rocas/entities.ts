// Entidades de ROMPE ROCAS: datos, creación, fragmentación y dibujo.

export const W = 800;
export const H = 600;

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  dead: boolean;
}

export type RockKind = "large" | "medium" | "small" | "unstable";

export interface Rock extends Body {
  kind: RockKind;
  rot: number;
  spin: number;
  verts: [number, number][];
}

export interface Drone extends Body {
  angle: number;
  thrusting: boolean;
  shield: number;
  cooldown: number;
}

export interface Shot extends Body {
  ttl: number;
}

export interface Gem extends Body {
  ttl: number;
}

export interface Spark extends Body {
  ttl: number;
  life: number;
  color: string;
}

export interface Blast {
  x: number;
  y: number;
  ttl: number;
}

export const BLAST_RADIUS = 140;
export const BLAST_TIME = 0.4;
export const GEM_TTL = 6;
export const SHIELD_TIME = 2.5;

// La inestable tiene el tamaño y los puntos de una mediana.
export const ROCKS: Record<
  RockKind,
  { radius: number; points: number; speed: number; color: string; dark: string }
> = {
  large: {
    radius: 54,
    points: 5,
    speed: 28,
    color: "#ff006e",
    dark: "#4d0030",
  },
  medium: {
    radius: 32,
    points: 10,
    speed: 52,
    color: "#f5ff00",
    dark: "#4f4a00",
  },
  small: {
    radius: 18,
    points: 15,
    speed: 78,
    color: "#00ff88",
    dark: "#00492f",
  },
  unstable: {
    radius: 32,
    points: 10,
    speed: 42,
    color: "#ff2a2a",
    dark: "#520000",
  },
};

const TAU = Math.PI * 2;
export const rand = (min: number, max: number) =>
  min + Math.random() * (max - min);
export const wrap = (v: number, max: number) => ((v % max) + max) % max;

/** Vector más corto de `a` a `b` en el espacio toroidal. */
export function delta(
  a: { x: number; y: number },
  b: { x: number; y: number },
) {
  const dx = wrap(b.x - a.x + W / 2, W) - W / 2;
  const dy = wrap(b.y - a.y + H / 2, H) - H / 2;
  return { dx, dy, dist: Math.hypot(dx, dy) };
}

export function move(body: Body, dt: number) {
  body.x = wrap(body.x + body.vx * dt, W);
  body.y = wrap(body.y + body.vy * dt, H);
}

export function createDrone(): Drone {
  return {
    x: W / 2,
    y: H / 2,
    vx: 0,
    vy: 0,
    radius: 14,
    dead: false,
    angle: -Math.PI / 2,
    thrusting: false,
    shield: SHIELD_TIME,
    cooldown: 0,
  };
}

export function createRock(
  kind: RockKind,
  x: number,
  y: number,
  heading: number,
): Rock {
  const { radius, speed } = ROCKS[kind];
  const v = speed * rand(0.85, 1.15);
  const sides = kind === "unstable" ? 10 : kind === "small" ? 6 : 8;
  const verts = Array.from({ length: sides }, (_, i): [number, number] => {
    const a = (i / sides) * TAU;
    // La inestable es una estrella; el resto, gemas en bruto casi convexas.
    const r =
      kind === "unstable"
        ? radius * (i % 2 ? 0.74 : 1)
        : radius * rand(0.88, 1);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  return {
    kind,
    x: wrap(x, W),
    y: wrap(y, H),
    vx: Math.cos(heading) * v,
    vy: Math.sin(heading) * v,
    radius,
    dead: false,
    rot: rand(0, TAU),
    spin: rand(-0.7, 0.7),
    verts,
  };
}

/** Fragmentos de una roca rota: salen en direcciones opuestas. */
export function splitRock(rock: Rock): Rock[] {
  const next =
    rock.kind === "large" ? "medium" : rock.kind === "medium" ? "small" : null;
  if (!next) return [];
  const a = rand(0, TAU);
  const off = ROCKS[next].radius * 0.6;
  return [a, a + Math.PI].map((h) =>
    createRock(next, rock.x + Math.cos(h) * off, rock.y + Math.sin(h) * off, h),
  );
}

export function createGem(x: number, y: number): Gem {
  const a = rand(0, TAU);
  return {
    x,
    y,
    vx: Math.cos(a) * 14,
    vy: Math.sin(a) * 14,
    radius: 10,
    dead: false,
    ttl: GEM_TTL,
  };
}

export function createShot(drone: Drone): Shot {
  const cos = Math.cos(drone.angle);
  const sin = Math.sin(drone.angle);
  return {
    x: wrap(drone.x + cos * 20, W),
    y: wrap(drone.y + sin * 20, H),
    vx: cos * 480,
    vy: sin * 480,
    radius: 3,
    dead: false,
    ttl: 0.9,
  };
}

export function createSparks(
  x: number,
  y: number,
  color: string,
  count: number,
): Spark[] {
  return Array.from({ length: count }, () => {
    const a = rand(0, TAU);
    const v = rand(40, 160);
    const life = rand(0.25, 0.7);
    return {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      radius: 2,
      dead: false,
      ttl: life,
      life,
      color,
    };
  });
}

// ── Dibujo ───────────────────────────────────────────────────────────────

type Ctx = CanvasRenderingContext2D;

/** Dibuja la entidad y, si toca un borde, su continuación en el opuesto. */
export function drawWrapped(
  ctx: Ctx,
  body: { x: number; y: number },
  margin: number,
  draw: () => void,
) {
  const xs = [0];
  const ys = [0];
  if (body.x < margin) xs.push(W);
  if (body.x > W - margin) xs.push(-W);
  if (body.y < margin) ys.push(H);
  if (body.y > H - margin) ys.push(-H);
  for (const ox of xs) {
    for (const oy of ys) {
      ctx.save();
      ctx.translate(body.x + ox, body.y + oy);
      draw();
      ctx.restore();
    }
  }
}

export function drawRock(ctx: Ctx, rock: Rock) {
  const { color, dark } = ROCKS[rock.kind];
  const n = rock.verts.length;
  ctx.rotate(rock.rot);
  ctx.lineJoin = "round";

  // Facetas: triángulos desde el núcleo con distinta luz.
  for (let i = 0; i < n; i++) {
    const [ax, ay] = rock.verts[i];
    const [bx, by] = rock.verts[(i + 1) % n];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fillStyle = dark;
    ctx.fill();
    ctx.globalAlpha = 0.12 + 0.16 * (i % 3);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Vetas.
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < n; i += 2) {
    const [ax, ay] = rock.verts[i];
    const [bx, by] = rock.verts[(i + 1) % n];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax * 0.5, ay * 0.5);
    ctx.lineTo((ax + bx) * 0.36, (ay + by) * 0.36);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Núcleo.
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, rock.radius * 0.2, 0, TAU);
  ctx.fill();
}

export function drawDrone(ctx: Ctx, drone: Drone) {
  ctx.rotate(drone.angle);

  if (drone.thrusting) {
    ctx.fillStyle = "#ff006e";
    ctx.shadowColor = "#ff006e";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(-19, 0, rand(5, 9), 4, 0, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Brazos.
  ctx.strokeStyle = "#8a8fb5";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(2, 11 * s);
    ctx.lineTo(9, 16 * s);
    ctx.lineTo(16, 12 * s);
    ctx.stroke();
  }

  // Casco.
  ctx.fillStyle = "#e6e9ff";
  ctx.beginPath();
  ctx.arc(0, 0, drone.radius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#15151f";
  ctx.beginPath();
  ctx.arc(0, 0, drone.radius - 4, 0, TAU);
  ctx.fill();

  // Faro.
  ctx.fillStyle = "#00f5ff";
  ctx.shadowColor = "#00f5ff";
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(6, 0, 5, 0, TAU);
  ctx.fill();

  if (drone.shield > 0) {
    ctx.globalAlpha = Math.min(1, drone.shield);
    ctx.strokeStyle = "#00f5ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, drone.radius + 12, 0, TAU);
    ctx.stroke();
  }
}

export function drawGem(ctx: Ctx, gem: Gem) {
  const r = gem.radius;
  // Se apaga de forma continua durante los últimos 2 s.
  ctx.globalAlpha = 0.2 + 0.8 * Math.min(1, gem.ttl / 2);
  ctx.fillStyle = "#00f5ff";
  ctx.shadowColor = "#00f5ff";
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.25);
  ctx.lineTo(-r * 0.5, -r * 0.8);
  ctx.lineTo(r * 0.5, -r * 0.8);
  ctx.lineTo(r, -r * 0.25);
  ctx.lineTo(0, r);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e6ffff";
  ctx.beginPath();
  ctx.moveTo(-r * 0.4, -r * 0.2);
  ctx.lineTo(r * 0.4, -r * 0.2);
  ctx.lineTo(0, r * 0.7);
  ctx.closePath();
  ctx.fill();
}

export function drawShot(ctx: Ctx, shot: Shot) {
  ctx.rotate(Math.atan2(shot.vy, shot.vx));
  ctx.fillStyle = "#00f5ff";
  ctx.shadowColor = "#00f5ff";
  ctx.shadowBlur = 8;
  ctx.fillRect(-8, -2, 14, 4);
}

export function drawSpark(ctx: Ctx, spark: Spark) {
  ctx.globalAlpha = Math.max(0, spark.ttl / spark.life);
  ctx.fillStyle = spark.color;
  ctx.fillRect(-2, -2, 4, 4);
}

export function drawBlast(ctx: Ctx, blast: Blast) {
  const t = Math.min(1, Math.max(0, 1 - blast.ttl / BLAST_TIME));
  ctx.globalAlpha = 1 - t;
  ctx.strokeStyle = ROCKS.unstable.color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, BLAST_RADIUS * t, 0, TAU);
  ctx.stroke();
}
