// Tipos del catálogo de juegos y su copia local de respaldo (SPEC 06).

export type Category = "ARCADE" | "PUZZLE" | "SHOOTER";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  /** Clase CSS de portada definida en app/globals.css (p. ej. "cover-rompe-rocas"). */
  cover: string;
  color: GameColor;
}

/** Catálogo de respaldo si Supabase no está disponible. Copia del seed de la tabla `games`. */
export const FALLBACK_GAMES: Game[] = [
  {
    id: "rompe-rocas",
    title: "ROMPE ROCAS",
    short: "Rompe rocas, caza gemas y encadena.",
    long: "Pilota un dron minero por un cinturón sin bordes. Parte las rocas hasta liberar sus gemas y recógelas antes de que se apaguen. Encadena para multiplicar, y no te acerques a las rojas.",
    cat: "ARCADE",
    cover: "cover-rompe-rocas",
    color: "green",
  },
  {
    id: "pila-neon",
    title: "PILA NEÓN",
    short: "Apila piezas, libera núcleos y encadena.",
    long: "Encaja piezas de tres y cinco bloques en un pozo de neón. Completa filas para liberar los núcleos de energía que traen dentro y cumplir la cuota de cada nivel. Encadena limpiezas para multiplicar, y no dejes que la pila desborde.",
    cat: "PUZZLE",
    cover: "cover-pila-neon",
    color: "magenta",
  },
];

export const CATS: ("TODOS" | Category)[] = [
  "TODOS",
  "ARCADE",
  "PUZZLE",
  "SHOOTER",
];
