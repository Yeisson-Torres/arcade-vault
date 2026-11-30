"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { GameCanvas, type GameControls } from "@/components/games/GameCanvas";
import { normalizeUsername } from "@/lib/auth";
import type { Game } from "@/lib/data";
import { PLAYABLE } from "@/lib/games";
import type { GameSnapshot } from "@/lib/games/types";
import type { Route } from "@/lib/router";
import { saveScore, type SaveScoreError } from "@/lib/scores";
import { loadPlayerName, savePlayerName, type User } from "@/lib/storage";

interface GamePlayerProps {
  game: Game;
  user: User | null;
  navigate: (route: Route) => void;
}

const SAVE_ERRORS: Record<SaveScoreError, string> = {
  invalid_name: "> NOMBRE: 3–10 CARACTERES, A-Z, 0-9 O _.",
  name_taken: "> ESE NOMBRE TIENE DUEÑO. INICIA SESIÓN.",
  unavailable: "> SIN CONEXIÓN CON EL VAULT. INTÉNTALO DE NUEVO.",
};

type SaveState = { status: "idle" | "saving" | "saved" } | { status: "error"; error: SaveScoreError };

const IDLE: SaveState = { status: "idle" };

interface SimState {
  score: number;
  lives: number;
  level: number;
  paused: boolean;
  over: boolean;
}

type SimAction =
  | { type: "tick"; points: number }
  | { type: "sync"; snapshot: GameSnapshot }
  | { type: "pause" }
  | { type: "togglePause" }
  | { type: "end" }
  | { type: "restart" };

const INITIAL: SimState = { score: 0, lives: 3, level: 1, paused: false, over: false };

// Simulación igual que la plantilla: la puntuación sube sola y, al caer en la
// ventana [0, 100) de cada múltiplo de 2500, se sube de nivel.
function simReducer(state: SimState, action: SimAction): SimState {
  switch (action.type) {
    case "tick": {
      if (state.paused || state.over) return state;
      const score = state.score + action.points;
      const levelUp = score > 0 && score % 2500 < 100;
      return { ...state, score, level: levelUp ? state.level + 1 : state.level };
    }
    case "sync":
      return { ...state, ...action.snapshot };
    case "pause":
      return state.over ? state : { ...state, paused: true };
    case "togglePause":
      return state.over ? state : { ...state, paused: !state.paused };
    case "end":
      return { ...state, over: true };
    case "restart":
      return INITIAL;
  }
}

const TICK_MS = 220;

export function GamePlayer({ game, user, navigate }: GamePlayerProps) {
  const createGame = PLAYABLE[game.id];
  const playable = createGame !== undefined;
  const controls = useRef<GameControls>(null);
  const [sim, dispatch] = useReducer(simReducer, INITIAL);
  const { score, lives, level, paused, over } = sim;
  const running = !paused && !over;
  // Nombre del invitado. Esta pantalla solo se monta en el navegador, con el catálogo ya
  // cargado: leer aquí localStorage no afecta a la hidratación.
  const [guestName, setGuestName] = useState(() => loadPlayerName() ?? "INVITADO");
  const [save, setSave] = useState<SaveState>(IDLE);
  const saving = save.status === "saving";
  // El estado llega tarde para frenar un doble clic.
  const savingRef = useRef(false);

  useEffect(() => {
    if (!running || playable) return;
    // Math.random solo en el cliente, dentro del intervalo.
    const t = setInterval(() => dispatch({ type: "tick", points: Math.floor(10 + Math.random() * 90) }), TICK_MS);
    return () => clearInterval(t);
  }, [running, playable]);

  const syncGame = useCallback((snapshot: GameSnapshot) => dispatch({ type: "sync", snapshot }), []);

  // Tecla P y pausa automática: solo en juegos reales.
  useEffect(() => {
    if (!playable) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "KeyP" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement) return;
      dispatch({ type: "togglePause" });
    };
    const pause = () => dispatch({ type: "pause" });
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [playable]);

  // Con sesión manda el nombre del perfil.
  const playerName = user ? user.name : guestName;

  const submitScore = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSave({ status: "saving" });
    const result = await saveScore({ gameId: game.id, name: playerName, score });
    savingRef.current = false;
    if (!result.ok) {
      setSave({ status: "error", error: result.error });
      return;
    }
    if (!user) savePlayerName(normalizeUsername(playerName));
    setSave({ status: "saved" });
  };

  // Como en la plantilla, se conserva el nombre escrito entre partidas.
  const restart = () => {
    dispatch({ type: "restart" });
    controls.current?.restart();
    setSave(IDLE);
  };

  const endGame = () => {
    if (playable) controls.current?.end();
    else dispatch({ type: "end" });
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="hud-stats">
          <div className="hud-stat player">
            <div className="l">Jugador</div>
            <div className="v">{playerName}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v" aria-label={`${lives} vidas`}>
              {"♥ ".repeat(lives).trim() || "—"}
            </div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button type="button" className="btn yellow" onClick={() => dispatch({ type: "togglePause" })}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={endGame}>
            FIN
          </button>
          <button type="button" className="btn ghost" onClick={() => navigate({ name: "detalle", id: game.id })}>
            SALIR
          </button>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {createGame ? (
            <GameCanvas
              ref={controls}
              create={createGame}
              paused={paused}
              label={`${game.title}: flechas para girar y propulsar, Espacio para disparar, P para pausar`}
              onChange={syncGame}
            />
          ) : (
            <div className="game-arena" aria-hidden="true">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {paused && (
            <div className="crt-content paused" role="status">
              <div>
                <div className="pixel neon-yellow pause-title">EN PAUSA</div>
                <div className="mono pause-hint">PULSA REANUDAR PARA CONTINUAR</div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {save.status !== "saved" ? (
              <>
                <div className="input-row">
                  <input
                    value={playerName}
                    onChange={(e) => {
                      setGuestName(e.target.value.toUpperCase().slice(0, 10));
                      setSave(IDLE);
                    }}
                    placeholder="TUS INICIALES"
                    aria-label="Tus iniciales"
                    aria-invalid={save.status === "error" && save.error !== "unavailable"}
                    maxLength={10}
                    readOnly={user !== null}
                    disabled={saving}
                  />
                  <button type="button" className="btn yellow" onClick={submitScore} disabled={saving}>
                    {saving ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {save.status === "error" && (
                  <div className="save-error" role="alert">
                    {SAVE_ERRORS[save.error]}
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved" role="status">
                ▸ PUNTUACIÓN GUARDADA_
              </div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart} disabled={saving}>
                JUGAR DE NUEVO
              </button>
              <button
                type="button"
                className="btn magenta"
                onClick={() => navigate({ name: "biblioteca" })}
                disabled={saving}
              >
                VOLVER AL VAULT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
