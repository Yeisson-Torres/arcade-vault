"use client";

import { useRef, type MouseEvent } from "react";
import type { Game } from "@/lib/data";
import { formatScore } from "@/lib/format";

interface GameCardProps {
  game: Game;
  /** Mejor puntuación global; `null` si no hay o aún no se conoce. */
  best: number | null;
  onSelect: (game: Game) => void;
}

const BUTTON_COLOR: Record<Game["color"], string> = {
  cyan: "",
  green: "",
  magenta: " magenta",
  yellow: " yellow",
};

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function GameCard({ game, best, onSelect }: GameCardProps) {
  const tiltRef = useRef<HTMLDivElement>(null);

  // Tilt 3D siguiendo el cursor; se escribe directo en el DOM para no re-renderizar.
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translateY(-6px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg)`;
  };

  const onLeave = () => {
    const el = tiltRef.current;
    if (el) el.style.transform = "";
  };

  return (
    <div
      ref={tiltRef}
      className="card"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={() => onSelect(game)}
    >
      <div className="cover">
        <div className={"cover-bg " + game.cover} />
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>{best === null ? "—" : formatScore(best)}</b>
          </div>
          <button
            type="button"
            className={"btn" + BUTTON_COLOR[game.color]}
            aria-label={`Jugar ${game.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(game);
            }}
          >
            JUGAR
          </button>
        </div>
      </div>
    </div>
  );
}
