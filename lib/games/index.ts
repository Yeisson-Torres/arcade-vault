import { createPilaNeon } from "./pila-neon/engine";
import { createRompeCristales } from "./rompe-cristales/engine";
import { createRompeRocas } from "./rompe-rocas/engine";
import { createSerpiente } from "./serpiente/engine";
import type { CreateGame } from "./types";

/** Juegos con motor propio. Los demás muestran "PRÓXIMAMENTE". */
export const PLAYABLE: Record<string, CreateGame | undefined> = {
  "rompe-rocas": createRompeRocas,
  "pila-neon": createPilaNeon,
  "rompe-cristales": createRompeCristales,
  serpiente: createSerpiente,
};

/** Texto de controles de cada juego, para el `aria-label` del canvas (SPEC 07). */
export const CONTROLS: Record<string, string | undefined> = {
  "rompe-rocas":
    "flechas para girar y propulsar, Espacio para disparar, P para pausar",
  "pila-neon":
    "flechas para mover, girar y bajar, Espacio para soltar, P para pausar",
  "rompe-cristales":
    "flechas para mover la pala, Espacio para lanzar la bola, P para pausar",
  serpiente:
    "flechas para girar, mantén Espacio para acelerar, P para pausar",
};
