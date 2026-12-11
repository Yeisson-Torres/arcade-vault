// Frutas de SERPIENTE (SPEC 09): tipos e iconos vectoriales de neón,
// dibujados desde cero (trazo luminoso, relleno translúcido y halo).

export type FruitKind = "cherry" | "lemon" | "grape" | "melon" | "orange";

export const FRUIT_KINDS: FruitKind[] = [
  "cherry",
  "lemon",
  "grape",
  "melon",
  "orange",
];

const STEM = "#7dff5a";

type Draw = (ctx: CanvasRenderingContext2D, u: number) => void;

/** Traza el contorno con halo y lo rellena con el mismo color, translúcido. */
function neon(
  ctx: CanvasRenderingContext2D,
  color: string,
  u: number,
  fillAlpha = 0.28,
) {
  ctx.globalAlpha = fillAlpha;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.shadowColor = color;
  ctx.shadowBlur = 7 * u;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function leaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  angle: number,
  u: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len / 2, -len * 0.45, len, 0);
  ctx.quadraticCurveTo(len / 2, len * 0.45, 0, 0);
  neon(ctx, STEM, u, 0.45);
  ctx.restore();
}

/** Cereza: dos círculos unidos por un tallo en V. */
const cherry: Draw = (ctx, u) => {
  const red = "#ff2d55";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-3.6 * u, 2.2 * u);
  ctx.quadraticCurveTo(-2 * u, -4 * u, 1.2 * u, -7 * u);
  ctx.moveTo(4 * u, 3 * u);
  ctx.quadraticCurveTo(3.4 * u, -3 * u, 1.2 * u, -7 * u);
  ctx.shadowColor = STEM;
  ctx.shadowBlur = 5 * u;
  ctx.strokeStyle = STEM;
  ctx.lineWidth = 1.3 * u;
  ctx.stroke();
  ctx.shadowBlur = 0;
  leaf(ctx, 1.2 * u, -7 * u, 4.5 * u, -0.35, u);
  circle(ctx, -3.8 * u, 4.4 * u, 3.6 * u);
  neon(ctx, red, u, 0.4);
  circle(ctx, 4.2 * u, 5 * u, 3.6 * u);
  neon(ctx, red, u, 0.4);
  // Brillo.
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  circle(ctx, -5 * u, 3.2 * u, 0.9 * u);
  ctx.fill();
};

/** Limón: óvalo con puntas en los extremos. */
const lemon: Draw = (ctx, u) => {
  const yellow = "#fff27a";
  ctx.rotate(-0.45);
  ctx.beginPath();
  ctx.moveTo(-8.6 * u, 0);
  ctx.quadraticCurveTo(-7 * u, -0.6 * u, -6 * u, -2.4 * u);
  ctx.bezierCurveTo(-3 * u, -7.4 * u, 3 * u, -7.4 * u, 6 * u, -2.4 * u);
  ctx.quadraticCurveTo(7 * u, -0.6 * u, 8.6 * u, 0);
  ctx.quadraticCurveTo(7 * u, 0.6 * u, 6 * u, 2.4 * u);
  ctx.bezierCurveTo(3 * u, 7.4 * u, -3 * u, 7.4 * u, -6 * u, 2.4 * u);
  ctx.quadraticCurveTo(-7 * u, 0.6 * u, -8.6 * u, 0);
  ctx.closePath();
  neon(ctx, yellow, u, 0.3);
  ctx.strokeStyle = "rgba(255, 242, 122, 0.55)";
  ctx.lineWidth = 1 * u;
  ctx.beginPath();
  ctx.arc(0, 1.6 * u, 3.4 * u, Math.PI * 1.15, Math.PI * 1.65);
  ctx.stroke();
};

/** Uva: racimo triangular de seis círculos. */
const grape: Draw = (ctx, u) => {
  const violet = "#b84dff";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -5.2 * u);
  ctx.quadraticCurveTo(0.6 * u, -7.4 * u, 2.4 * u, -8.4 * u);
  ctx.shadowColor = STEM;
  ctx.shadowBlur = 5 * u;
  ctx.strokeStyle = STEM;
  ctx.lineWidth = 1.3 * u;
  ctx.stroke();
  ctx.shadowBlur = 0;
  const r = 2.5 * u;
  const rows = [
    { y: -3 * u, xs: [-5, 0, 5] },
    { y: 1.4 * u, xs: [-2.5, 2.5] },
    { y: 5.8 * u, xs: [0] },
  ];
  for (const row of rows)
    for (const x of row.xs) {
      circle(ctx, x * u, row.y, r);
      neon(ctx, violet, u, 0.38);
    }
};

/** Sandía: media luna con borde verde y pulpa roja. */
const melon: Draw = (ctx, u) => {
  const green = "#39ff14";
  const pulp = "#ff3b5c";
  const cy = -3 * u;
  // Corteza.
  ctx.beginPath();
  ctx.moveTo(-9 * u, cy);
  ctx.arc(0, cy, 9 * u, Math.PI, 0, true);
  ctx.closePath();
  neon(ctx, green, u, 0.5);
  // Pulpa.
  ctx.beginPath();
  ctx.moveTo(-7 * u, cy);
  ctx.arc(0, cy, 7 * u, Math.PI, 0, true);
  ctx.closePath();
  neon(ctx, pulp, u, 0.55);
  // Pepitas.
  ctx.fillStyle = "#1a0006";
  for (const [x, y] of [
    [-3.4, 0],
    [0, 1.6],
    [3.4, 0],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x * u, y * u, 0.8 * u, 1.2 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** Naranja: círculo con una hoja pequeña arriba. */
const orange: Draw = (ctx, u) => {
  const color = "#ff8c1a";
  circle(ctx, 0, 1 * u, 7 * u);
  neon(ctx, color, u, 0.32);
  // Textura de la piel.
  ctx.fillStyle = "rgba(255, 140, 26, 0.75)";
  for (const [x, y] of [
    [-3, 2],
    [2.6, 3.6],
    [0.6, -1.4],
    [-1, 5],
  ]) {
    circle(ctx, x * u, y * u, 0.6 * u);
    ctx.fill();
  }
  leaf(ctx, 0, -5.8 * u, 5 * u, -0.5, u);
};

const DRAW: Record<FruitKind, Draw> = { cherry, lemon, grape, melon, orange };

/** Dibuja la fruta centrada en (cx, cy) dentro de un cuadrado de lado `size`. */
export function drawFruit(
  ctx: CanvasRenderingContext2D,
  kind: FruitKind,
  cx: number,
  cy: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  DRAW[kind](ctx, size / 20);
  ctx.restore();
}
