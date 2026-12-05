import { createPilaNeon } from "./pila-neon/engine";
import { createRompeRocas } from "./rompe-rocas/engine";
import type { CreateGame } from "./types";

/** Juegos con motor propio. Los demás muestran "PRÓXIMAMENTE". */
export const PLAYABLE: Record<string, CreateGame | undefined> = {
  "rompe-rocas": createRompeRocas,
  "pila-neon": createPilaNeon,
};

/** Texto de controles de cada juego, para el `aria-label` del canvas (SPEC 07). */
export const CONTROLS: Record<string, string | undefined> = {
  "rompe-rocas":
    "flechas para girar y propulsar, Espacio para disparar, P para pausar",
  "pila-neon":
    "flechas para mover, girar y bajar, Espacio para soltar, P para pausar",
};
