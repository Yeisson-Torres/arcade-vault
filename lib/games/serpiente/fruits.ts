// Frutas de SERPIENTE (SPEC 09): tipos y dibujo.
// Dibujo provisional; el arte vectorial final llega en el paso 5.

export type FruitKind = "cherry" | "lemon" | "grape" | "melon" | "orange";

export const FRUIT_KINDS: FruitKind[] = [
  "cherry",
  "lemon",
  "grape",
  "melon",
  "orange",
];

const COLORS: Record<FruitKind, string> = {
  cherry: "#ff2a4d",
  lemon: "#f5ff00",
  grape: "#b026ff",
  melon: "#39ff14",
  orange: "#ff8a00",
};

export function drawFruit(
  ctx: CanvasRenderingContext2D,
  kind: FruitKind,
  cx: number,
  cy: number,
  size: number,
): void {
  const color = COLORS[kind];
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 0.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
