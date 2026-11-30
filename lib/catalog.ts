// Catálogo de juegos (SPEC 06): se lee de Supabase desde el navegador. Si no hay
// configuración, falla o tarda demasiado, se usa el catálogo local de respaldo.

import {
  FALLBACK_GAMES,
  type Category,
  type Game,
  type GameColor,
} from "@/lib/data";
import { createClient } from "@/lib/supabase/client";

const TIMEOUT_MS = 5000;

async function fetchGames(signal: AbortSignal): Promise<Game[] | null> {
  const supabase = createClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("games")
    .select("id, title, short, long, cat, cover, color")
    .order("created_at")
    .order("id")
    .abortSignal(signal);
  if (error) throw error;

  // Los `check` de la tabla garantizan los valores de `cat` y `color`.
  return data.map((row) => ({
    ...row,
    cat: row.cat as Category,
    color: row.color as GameColor,
  }));
}

/** Nunca rechaza. Un catálogo vacío pero leído correctamente se devuelve vacío. */
export async function loadGames(): Promise<Game[]> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Además de abortar hay que competir con el reloj: el cliente puede quedarse
  // refrescando el token antes de llegar a lanzar la petición que se aborta.
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`Sin respuesta en ${TIMEOUT_MS} ms`));
    }, TIMEOUT_MS);
  });

  try {
    const games = await Promise.race([fetchGames(controller.signal), timeout]);
    return games ?? FALLBACK_GAMES;
  } catch (err) {
    console.error("[catalog] Se usa el catálogo de respaldo:", err);
    return FALLBACK_GAMES;
  } finally {
    clearTimeout(timer);
  }
}
