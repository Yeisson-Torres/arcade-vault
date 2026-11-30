"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { CreateGame, GameEngine, GameSnapshot } from "@/lib/games/types";

export type GameControls = Pick<GameEngine, "restart" | "end">;

interface GameCanvasProps {
  create: CreateGame;
  paused: boolean;
  label: string;
  onChange: (snapshot: GameSnapshot) => void;
  ref?: Ref<GameControls>;
}

export function GameCanvas({
  create,
  paused,
  label,
  onChange,
  ref,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = create(canvasRef.current, onChange);
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [create, onChange]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useImperativeHandle(
    ref,
    () => ({
      restart: () => engineRef.current?.restart(),
      end: () => engineRef.current?.end(),
    }),
    [],
  );

  return (
    <>
      <canvas
        ref={canvasRef}
        className="game-canvas"
        role="img"
        aria-label={label}
      />
      <div className="keyboard-notice">NECESITAS TECLADO PARA JUGAR</div>
    </>
  );
}
