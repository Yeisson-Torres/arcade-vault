import { createRompeRocas } from "./rompe-rocas/engine";
import type { CreateGame } from "./types";

/** Juegos con motor propio. Los demás usan la simulación de GamePlayer. */
export const PLAYABLE: Record<string, CreateGame | undefined> = {
  "rompe-rocas": createRompeRocas,
};
