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

/** Segundos entre pasos: 0,14 en el nivel 1 y 0,01 menos por nivel, mínimo 0,07. */
export function stepIntervalFor(level: number): number {
  const interval = 0.14 - 0.01 * (Math.max(1, level) - 1);
  return Math.max(0.07, Math.round(interval * 100) / 100);
}
