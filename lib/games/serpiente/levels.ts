// Niveles de SERPIENTE (SPEC 09): pedidos e intervalos entre pasos.

import { FRUIT_KINDS, type FruitKind } from "./fruits";

export type Cell = { c: number; r: number };

export interface OrderItem {
  kind: FruitKind;
  need: number;
  got: number;
}

/** Tipos distintos y total de frutas del pedido de cada nivel. */
function orderSize(level: number) {
  if (level <= 1) return { types: 2, total: 4 };
  if (level === 2) return { types: 3, total: 5 };
  if (level === 3) return { types: 3, total: 6 };
  return { types: 4, total: Math.min(10, 7 + (level - 4)) };
}

/**
 * Pedido del nivel: tipos al azar y el total repartido entre ellos lo más
 * igualado posible (los primeros tipos reciben el resto).
 */
export function orderFor(level: number, rng: () => number): OrderItem[] {
  const { types, total } = orderSize(level);
  const kinds = [...FRUIT_KINDS];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const base = Math.floor(total / types);
  const extra = total % types;
  return kinds.slice(0, types).map((kind, i) => ({
    kind,
    need: base + (i < extra ? 1 : 0),
    got: 0,
  }));
}

function hBar(r: number, c0: number, c1: number): Cell[] {
  const cells: Cell[] = [];
  for (let c = c0; c <= c1; c++) cells.push({ c, r });
  return cells;
}

function vBar(c: number, r0: number, r1: number): Cell[] {
  const cells: Cell[] = [];
  for (let r = r0; r <= r1; r++) cells.push({ c, r });
  return cells;
}

/** Cuatro barras: horizontales en las filas 7 y 20, columnas 6–13 y 26–33. */
function fourBars(): Cell[] {
  return [7, 20].flatMap((r) => [...hBar(r, 6, 13), ...hBar(r, 26, 33)]);
}

/** Pasillos: barras verticales en las columnas 13 y 26, filas 8–19. */
function corridors(): Cell[] {
  return [...vBar(13, 8, 19), ...vBar(26, 8, 19)];
}

/**
 * Anillo: perímetro de las columnas 12–27 y filas 6–21, con huecos en las
 * columnas 18–21 (arriba y abajo) y en las filas 12–15 (izquierda y derecha).
 */
function ring(): Cell[] {
  const cells: Cell[] = [];
  const gapC = (c: number) => c >= 18 && c <= 21;
  const gapR = (r: number) => r >= 12 && r <= 15;
  for (let c = 12; c <= 27; c++) {
    if (gapC(c)) continue;
    cells.push({ c, r: 6 }, { c, r: 21 });
  }
  for (let r = 7; r <= 20; r++) {
    if (gapR(r)) continue;
    cells.push({ c: 12, r }, { c: 27, r });
  }
  return cells;
}

const LAYOUTS = [fourBars, corridors, ring];

/** Obstáculos del nivel: ninguno en el 1; desde el 2, las tres disposiciones en ciclo. */
export function obstaclesFor(level: number): Cell[] {
  if (level <= 1) return [];
  return LAYOUTS[(level - 2) % LAYOUTS.length]();
}

/** Segundos entre pasos: 0,14 en el nivel 1 y 0,01 menos por nivel, mínimo 0,07. */
export function stepIntervalFor(level: number): number {
  const interval = 0.14 - 0.01 * (Math.max(1, level) - 1);
  return Math.max(0.07, Math.round(interval * 100) / 100);
}
