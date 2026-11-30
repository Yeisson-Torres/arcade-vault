// Contrato común de los juegos jugables (SPEC 05).

export interface GameSnapshot {
  score: number;
  lives: number;
  level: number;
  over: boolean;
}

export interface GameEngine {
  start(): void;
  setPaused(paused: boolean): void;
  restart(): void;
  end(): void;
  /** Idempotente: cancela el bucle y elimina los listeners. */
  destroy(): void;
}

export type CreateGame = (
  canvas: HTMLCanvasElement,
  onChange: (snapshot: GameSnapshot) => void,
) => GameEngine;
