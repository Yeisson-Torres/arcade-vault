"use client";

import { EmptyRanking } from "@/components/EmptyRanking";
import { LoadError } from "@/components/LoadError";
import { Loading } from "@/components/Loading";
import type { Game } from "@/lib/data";
import { formatDate, formatScore } from "@/lib/format";
import { PLAYABLE } from "@/lib/games";
import type { Route } from "@/lib/router";
import { loadStats, loadTop } from "@/lib/scores";
import { useVaultData } from "@/lib/useVaultData";

interface GameDetailProps {
  game: Game;
  navigate: (route: Route) => void;
}

const TOP_LIMIT = 10;
const PODIUM_CLASS = [" top1", " top2", " top3"];

export function GameDetail({ game, navigate }: GameDetailProps) {
  const top = useVaultData(game.id, () => loadTop(game.id, TOP_LIMIT));
  const stats = useVaultData("stats", loadStats);

  // Hasta conocer las cifras se muestra "—". Un juego sin puntuaciones no está en ellas.
  const known = stats.state.status === "ready";
  const figures = stats.state.status === "ready" ? stats.state.data[game.id] : undefined;
  const best = figures?.best ?? null;

  const retry = () => {
    top.retry();
    if (!known) stats.retry();
  };

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover} />
        </div>
        <div className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Marcas</div>
              <div className="v">{known ? formatScore(figures?.total ?? 0) : "—"}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v magenta">{best === null ? "—" : formatScore(best)}</div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v yellow" aria-label="Dificultad 3 de 5">★ ★ ★ ☆ ☆</div>
            </div>
          </div>
          <div className="detail-actions">
            {PLAYABLE[game.id] ? (
              <button
                type="button"
                className="btn xl pulse"
                onClick={() => navigate({ name: "player", id: game.id })}
              >
                ▶  JUGAR AHORA
              </button>
            ) : (
              <button type="button" className="btn xl" disabled>
                PRÓXIMAMENTE
              </button>
            )}
            <button type="button" className="btn ghost lg" onClick={() => navigate({ name: "biblioteca" })}>
              VOLVER AL VAULT
            </button>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          {top.state.status === "loading" ? (
            <Loading />
          ) : top.state.status === "error" ? (
            <LoadError onRetry={retry} />
          ) : top.state.data.length === 0 ? (
            <EmptyRanking />
          ) : (
            top.state.data.map((r, i) => (
              <div key={r.id} className={"lb-row" + (PODIUM_CLASS[i] ?? "")}>
                <div className="rk">#{String(i + 1).padStart(2, "0")}</div>
                <div className="pl">
                  {r.name}
                  <div className="date">{formatDate(r.createdAt)}</div>
                </div>
                <div className="sc">{formatScore(r.score)}</div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
