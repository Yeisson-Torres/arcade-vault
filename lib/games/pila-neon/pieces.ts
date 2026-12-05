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
