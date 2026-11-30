// Puntuaciones (SPEC 06): se leen y guardan en Supabase desde el navegador.
// Las lecturas rechazan si fallan o falta la configuración; `saveScore` nunca rechaza.

import { isUsername, normalizeUsername } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";

export interface ScoreRow {
  id: string;
  name: string;
  score: number;
  createdAt: string;
}

export interface GameStats {
  best: number | null;
  total: number;
}

export interface OwnBest {
  rank: number;
  score: number;
  createdAt: string;
}

export interface RecentScore extends ScoreRow {
  gameId: string;
}

export interface TopPlayer {
  name: string;
  score: number;
}

export type SaveScoreError = "invalid_name" | "name_taken" | "unavailable";
export type SaveScoreResult =
  { ok: true } | { ok: false; error: SaveScoreError };

const RECENT_LIMIT = 7;

// Códigos de Postgres.
const RLS_VIOLATION = "42501";
const CHECK_VIOLATION = "23514";

function requireClient() {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase no está configurado");
  return supabase;
}

/** Registra el detalle técnico y deja que la pantalla muestre su error. */
async function logged<T>(what: string, load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (err) {
    console.error(`[scores] ${what}:`, err);
    throw err;
  }
}

/** Mejores puntuaciones de un juego; a igualdad, la más antigua va antes. */
export function loadTop(gameId: string, limit: number): Promise<ScoreRow[]> {
  return logged("No se pudo leer el ranking", async () => {
    const { data, error } = await requireClient()
      .from("scores")
      .select("id, player_name, score, created_at")
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .order("created_at")
      .limit(limit);
    if (error) throw error;
    return data.map((r) => ({
      id: r.id,
      name: r.player_name,
      score: r.score,
      createdAt: r.created_at,
    }));
  });
}

/** Cifras por id de juego. Los juegos sin puntuaciones no aparecen. */
export function loadStats(): Promise<Record<string, GameStats>> {
  return logged("No se pudieron leer las cifras", async () => {
    const { data, error } = await requireClient()
      .from("game_stats")
      .select("game_id, best, total");
    if (error) throw error;
    const stats: Record<string, GameStats> = {};
    for (const r of data) {
      if (r.game_id) stats[r.game_id] = { best: r.best, total: r.total ?? 0 };
    }
    return stats;
  });
}

/** Mejor marca de quien tiene la sesión, o `null` sin sesión o sin marcas. */
export function loadOwnBest(gameId: string): Promise<OwnBest | null> {
  return logged("No se pudo leer la mejor marca", async () => {
    const supabase = requireClient();
    const { data: auth, error: authError } = await supabase.auth.getClaims();
    if (authError) throw authError;
    if (!auth) return null;

    const { data: best, error } = await supabase
      .from("scores")
      .select("score, created_at")
      .eq("game_id", gameId)
      .eq("user_id", auth.claims.sub)
      .order("score", { ascending: false })
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!best) return null;

    const { count, error: rankError } = await supabase
      .from("scores")
      .select("id", { count: "exact", head: true })
      .eq("game_id", gameId)
      .or(
        `score.gt.${best.score},and(score.eq.${best.score},created_at.lt."${best.created_at}")`,
      );
    if (rankError) throw rankError;
    if (count === null) throw new Error("Recuento sin resultado");
    return { rank: count + 1, score: best.score, createdAt: best.created_at };
  });
}

/** Últimas puntuaciones guardadas, de cualquier juego. */
export function loadRecent(): Promise<RecentScore[]> {
  return logged("No se pudo leer la actividad", async () => {
    const { data, error } = await requireClient()
      .from("scores")
      .select("id, game_id, player_name, score, created_at")
      .order("created_at", { ascending: false })
      .limit(RECENT_LIMIT);
    if (error) throw error;
    return data.map((r) => ({
      id: r.id,
      gameId: r.game_id,
      name: r.player_name,
      score: r.score,
      createdAt: r.created_at,
    }));
  });
}

/** Mejor marca de cada jugador desde la medianoche local (la base limita a 5). */
export function loadTopPlayersToday(): Promise<TopPlayer[]> {
  return logged("No se pudo leer el top del día", async () => {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const { data, error } = await requireClient().rpc("top_players", {
      since: midnight.toISOString(),
    });
    if (error) throw error;
    return data.map((r) => ({ name: r.player_name, score: r.score }));
  });
}

/** La base de datos pone `user_id` y decide si el nombre se puede usar. */
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult> {
  const name = normalizeUsername(input.name);
  if (!isUsername(name)) return { ok: false, error: "invalid_name" };

  try {
    // Sin `.select()`: no hace falta que devuelva la fila creada.
    const { error } = await requireClient().from("scores").insert({
      game_id: input.gameId,
      player_name: name,
      score: input.score,
    });
    if (!error) return { ok: true };

    console.error("[scores] No se pudo guardar:", error);
    if (error.code === RLS_VIOLATION) return { ok: false, error: "name_taken" };
    if (error.code === CHECK_VIOLATION)
      return { ok: false, error: "invalid_name" };
  } catch (err) {
    console.error("[scores] No se pudo guardar:", err);
  }
  return { ok: false, error: "unavailable" };
}
