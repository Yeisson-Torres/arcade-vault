"use client";

import { useMemo, useState } from "react";
import { GameCard } from "@/components/GameCard";
import { Loading } from "@/components/Loading";
import { CATS, type Game } from "@/lib/data";
import type { Route } from "@/lib/router";
import { loadStats } from "@/lib/scores";
import { useVaultData } from "@/lib/useVaultData";

interface LibraryProps {
  games: Game[] | null;
  navigate: (route: Route) => void;
}

export function Library({ games, navigate }: LibraryProps) {
  const { state: stats } = useVaultData("stats", loadStats);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<(typeof CATS)[number]>("TODOS");

  const filtered = useMemo(() => {
    const needle = q.toLowerCase();
    return games?.filter(
      (g) => (cat === "TODOS" || g.cat === cat) && g.title.toLowerCase().includes(needle),
    );
  }, [games, q, cat]);

  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>

      <div className="av-filters">
        <div className="av-search">
          <span className="ico" aria-hidden="true">⌕</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar un juego por nombre…"
            aria-label="Buscar un juego por nombre"
          />
        </div>
        <div className="av-chips" role="group" aria-label="Categorías">
          {CATS.map((c) => (
            <button
              key={c}
              type="button"
              className={"chip" + (cat === c ? " active" : "")}
              aria-pressed={cat === c}
              onClick={() => setCat(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {!filtered && <Loading />}
      <div className="av-grid">
        {filtered?.map((g) => (
          <GameCard
            key={g.id}
            game={g}
            best={stats.status === "ready" ? (stats.data[g.id]?.best ?? null) : null}
            onSelect={(game) => navigate({ name: "detalle", id: game.id })}
          />
        ))}
        {filtered?.length === 0 && (
          <div className="av-empty">
            <div className="pixel">NO HAY RESULTADOS</div>
            <div>Intenta otra búsqueda o categoría.</div>
          </div>
        )}
      </div>
    </div>
  );
}
