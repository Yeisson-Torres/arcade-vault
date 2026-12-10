// Muros de ROMPE CRISTALES (SPEC 08): tres disposiciones propias en ciclo.

export type CrystalKind = "normal" | "hard" | "spark";

export const COLS = 12;
export const ROWS = 7;
export const CELL_W = 60;
export const CELL_H = 22;
export const GAP = 4;
export const WALL_X = 18;
export const WALL_Y = 80;

/** Golpes para romperse y puntos al romperse, por tipo. */
export const CRYSTALS: Record<CrystalKind, { hits: number; points: number }> = {
  normal: { hits: 1, points: 10 },
  hard: { hits: 2, points: 25 },
  spark: { hits: 1, points: 15 },
};

const LETTERS: Record<string, CrystalKind | undefined> = {
  N: "normal",
  D: "hard",
  S: "spark",
};

/** Diamante, Ondas y Colmena: 7 filas × 12 letras (N, D, S, `.` vacía). */
export const WALLS: string[][] = [
  [
    ".....SS.....",
    "....NDDN....",
    "...NNSSNN...",
    "..NDNNNNDN..",
    "...NNSSNN...",
    "....NDDN....",
    ".....SS.....",
  ],
  [
    "S..NNNNNN..S",
    "NN..DDDD..NN",
    ".NN......NN.",
    "..NNSNNSNN..",
    ".NN......NN.",
    "NN..DDDD..NN",
    "S..NNNNNN..S",
  ],
  [
    "D.NN.SS.NN.D",
    "D.NN.NN.NN.D",
    "D.SN.NN.NS.D",
    "D.NN.DD.NN.D",
    "D.NS.NN.SN.D",
    "D.NN.NN.NN.D",
    "D.NN.SS.NN.D",
  ],
];

export interface Crystal {
  x: number; // esquina superior izquierda
  y: number;
  kind: CrystalKind;
  hits: number; // golpes restantes
}

/** Cristales de la disposición `index` (en ciclo), colocados en el mundo. */
export function buildWall(index: number): Crystal[] {
  const crystals: Crystal[] = [];
  WALLS[index % WALLS.length].forEach((row, r) =>
    [...row].forEach((letter, c) => {
      const kind = LETTERS[letter];
      if (!kind) return;
      crystals.push({
        x: WALL_X + c * (CELL_W + GAP),
        y: WALL_Y + r * (CELL_H + GAP),
        kind,
        hits: CRYSTALS[kind].hits,
      });
    }),
  );
  return crystals;
}
