"use client";

import { useState } from "react";
import { EmptyRanking } from "@/components/EmptyRanking";
import { LoadError } from "@/components/LoadError";
import { Loading } from "@/components/Loading";
import type { Game } from "@/lib/data";
import { formatDate, formatScore } from "@/lib/format";
import type { Route } from "@/lib/router";
import { loadOwnBest, loadTop } from "@/lib/scores";
import type { User } from "@/lib/storage";
import { useVaultData } from "@/lib/useVaultData";

interface HallOfFameProps {
  games: Game[] | null;
  user: User | null;
  navigate: (route: Route) => void;
}

const TOP_LIMIT = 12;
const PODIUM_CLASS = [" top1", " top2", " top3"];
// Orden en pantalla: plata, oro, bronce. `i` es el puesto en el ranking.
const PODIUM = [
  { i: 1, metal: "silver" },
  { i: 0, metal: "gold" },
  { i: 2, metal: "bronze" },
];

const pad = (rank: number) => String(rank).padStart(2, "0");

export function HallOfFame({ games, user, navigate }: HallOfFameProps) {
  // null = primer juego del catálogo.
  const [selected, setSelected] = useState<string | null>(null);
  const game = games?.find((g) => g.id === selected) ?? games?.[0];

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel tagline">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs" role="group" aria-label="Juego">
        {games?.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"chip" + (g.id === game?.id ? " active" : "")}
            aria-pressed={g.id === game?.id}
            onClick={() => setSelected(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      {game ? (
        <HallRanking game={game} user={user} />
      ) : games ? (
        <EmptyRanking />
      ) : (
        <Loading />
      )}

      <div className="hall-back">
        <button
          type="button"
          className="btn lg"
          onClick={() => navigate({ name: "biblioteca" })}
        >
          VOLVER A LA BIBLIOTECA
        </button>
      </div>
    </div>
  );
}

interface HallRankingProps {
  game: Game;
  user: User | null;
}

function HallRanking({ game, user }: HallRankingProps) {
  const top = useVaultData(game.id, () => loadTop(game.id, TOP_LIMIT));
  // La sesión puede llegar, cambiar o cerrarse después: forma parte de la clave.
  const own = useVaultData(`${game.id}/${user?.name ?? ""}`, async () =>
    user ? loadOwnBest(game.id) : null,
  );

  if (top.state.status === "loading") return <Loading />;
  if (top.state.status === "error") {
    const retry = () => {
      top.retry();
      if (own.state.status === "error") own.retry();
    };
    return <LoadError onRetry={retry} />;
  }

  const rows = top.state.data;
  if (rows.length === 0) return <EmptyRanking />;

  const best = own.state.status === "ready" ? own.state.data : null;

  return (
    <>
      <div className="podium">
        {PODIUM.map(({ i, metal }) => {
          const row = rows[i];
          return (
            row && (
              <div key={metal} className={"podium-slot " + metal}>
                {metal === "gold" && <div className="pixel champ">CAMPEÓN</div>}
                <div className="rank-num">{pad(i + 1)}</div>
                <div className="name">{row.name}</div>
                <div className="score">{formatScore(row.score)}</div>
                <div className="date">{formatDate(row.createdAt)}</div>
              </div>
            )
          );
        })}
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.map((r, i) => (
          <div key={r.id} className={"tr" + (PODIUM_CLASS[i] ?? "")}>
            <div className="rk">#{pad(i + 1)}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{formatScore(r.score)}</div>
            <div className="dt">{formatDate(r.createdAt)}</div>
          </div>
        ))}
        {user && best && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div className="tr you">
              <div className="rk">#{pad(best.rank)}</div>
              <div className="pl">{user.name}</div>
              <div className="sc">{formatScore(best.score)}</div>
              <div className="dt">{formatDate(best.createdAt)}</div>
            </div>
          </>
        )}
      </div>
      {own.state.status === "error" && <LoadError onRetry={own.retry} />}
    </>
  );
}
