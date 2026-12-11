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
  {
    id: "rompe-cristales",
    title: "ROMPE CRISTALES",
    short: "Quiebra cristales, atrapa chispas y encadena.",
    long: "Rebota la bola contra un muro de cristales de neón. Los cristales dorados sueltan chispas al romperse: atrápalas con la pala antes de que toquen el suelo para cumplir la cuota de cada nivel. Encadena capturas para multiplicar, y no dejes caer la bola.",
    cat: "ARCADE",
    cover: "cover-rompe-cristales",
    color: "cyan",
  },
  {
    id: "serpiente",
    title: "SERPIENTE",
    short: "Cumple pedidos de fruta sin morderte la cola.",
    long: "Guía una serpiente de neón por un tablero sin bordes y come las frutas que pide cada pedido. Completa el pedido para subir de nivel, atrapa la fruta dorada para acortar la cola y mantén Espacio para correr y doblar los puntos. Cuidado con los bloques y con tu propia estela.",
    cat: "ARCADE",
    cover: "cover-serpiente",
    color: "yellow",
  },
];

export const CATS: ("TODOS" | Category)[] = [
  "TODOS",
  "ARCADE",
  "PUZZLE",
  "SHOOTER",
];
