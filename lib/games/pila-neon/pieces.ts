// Piezas de PILA NEÓN (SPEC 07): tabla, giro y bolsa barajada.

export const COLORS = {
  cyan: "#00f5ff",
  green: "#39ff14",
  magenta: "#ff006e",
  yellow: "#f5ff00",
  orange: "#ff8a00",
  violet: "#b04dff",
} as const;

export type PieceColor = keyof typeof COLORS;

export interface PieceDef {
  name: string;
  rows: string[];
  color: PieceColor;
}

/** Dos piezas de 3 celdas y seis de 5. `#` es celda llena. */
export const PIECES: PieceDef[] = [
  { name: "Barra", rows: ["###"], color: "cyan" },
  { name: "Codo", rows: ["#.", "##"], color: "green" },
  { name: "Puente", rows: ["#.#", "###"], color: "magenta" },
  { name: "Escalón", rows: ["#..", "##.", ".##"], color: "yellow" },
  { name: "Cruz", rows: [".#.", "###", ".#."], color: "orange" },
  { name: "Gancho", rows: ["##", "##", "#."], color: "violet" },
  { name: "Esquina", rows: ["#..", "#..", "###"], color: "cyan" },
  { name: "Flecha", rows: ["###", ".#.", ".#."], color: "green" },
];

export type Shape = boolean[][];

/** Probabilidad de que una pieza traiga un núcleo en una de sus celdas. */
export const CORE_CHANCE = 0.3;

/** Núcleos que hay que liberar para completar el nivel: 5, 8, 11… */
export function quotaFor(level: number) {
  return 5 + 3 * (level - 1);
}

/** Segundos entre filas de caída: 0,8 s y 70 ms menos por nivel, mínimo 0,12 s. */
export function dropIntervalFor(level: number) {
  return Math.max(0.12, 0.8 - 0.07 * (level - 1));
}

/** Celda (fila, columna) del núcleo, o null si la pieza no trae. */
export function pickCore(
  shape: Shape,
  random: () => number = Math.random,
): [number, number] | null {
  if (random() >= CORE_CHANCE) return null;
  const cells: [number, number][] = [];
  shape.forEach((row, r) =>
    row.forEach((filled, c) => {
      if (filled) cells.push([r, c]);
    }),
  );
  return cells[Math.floor(random() * cells.length)];
}

export function shapeOf(kind: number): Shape {
  return PIECES[kind].rows.map((row) => [...row].map((ch) => ch === "#"));
}

/** Gira 90° en sentido horario: la fila r pasa a ser la columna (filas − 1 − r). */
export function rotateCW(shape: Shape): Shape {
  const rows = shape.length;
  const cols = shape[0].length;
  return Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => shape[rows - 1 - r][c]),
  );
}

/** Bolsa con las ocho piezas en orden aleatorio (Fisher–Yates). */
export function newBag(random: () => number = Math.random): number[] {
  const bag = PIECES.map((_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}
