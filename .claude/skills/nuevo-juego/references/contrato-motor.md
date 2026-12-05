# Contrato del motor

Referencia viva: `lib/games/rompe-rocas/engine.ts`. Si este documento y el código
difieren, manda el código; léelo antes de escribir un motor nuevo.

## Contrato (`lib/games/types.ts`, no se modifica)

```ts
export interface GameSnapshot { score: number; lives: number; level: number; over: boolean }
export interface GameEngine {
  start(): void;
  setPaused(paused: boolean): void;
  restart(): void;
  end(): void;
  destroy(): void; // idempotente
}
export type CreateGame = (canvas: HTMLCanvasElement, onChange: (s: GameSnapshot) => void) => GameEngine;
```

`GameCanvas` llama a `create` en un efecto, después a `start()`, propaga `paused` con
`setPaused` y llama a `destroy()` al desmontar (Strict Mode lo hace dos veces).
`GamePlayer` gestiona la tecla P, la pausa por `blur`/`visibilitychange`, el HUD, el
modal de fin y el guardado con `saveScore`. **El motor no guarda puntuaciones.**

## Reglas obligatorias

- TypeScript sin dependencias. Estado del juego fuera de React.
- Mundo lógico fijo (800×600 salvo que la spec diga otra cosa), coordenadas con origen
  arriba a la izquierda, velocidades en px/s.
- `dt` en segundos, limitado a 0,05. El primer frame tras reanudar usa `dt = 0`.
- Canvas escalado por `devicePixelRatio` con máximo 2, vía `ResizeObserver`.
- `onChange` solo se llama si cambia algún campo del snapshot.
- Dentro del canvas **no** se pintan puntuación, vidas ni nivel (viven en el HUD). Solo
  indicadores propios del juego (cuota, multiplicador, siguiente pieza…).
- Teclado: `preventDefault` solo para las teclas del juego, solo mientras corre, nunca
  si el foco está en un campo de texto ni con Ctrl/Meta/Alt. Incluye en las teclas
  "del juego" las flechas que no uses, para que no desplacen la página. No uses P.
- Al pausar, al terminar y en `blur` se vacía el estado de entrada.
- `restart()` recrea el mundo y emite el snapshot inicial; `end()` pone `over = true`.
- `destroy()` cancela el `requestAnimationFrame`, desconecta el observer y elimina
  todos los listeners. Después, cualquier método es un no-op.
- Separa simulación pura (`createWorld`, `updateWorld(world, input, dt)`) del dibujo
  (`drawWorld`) para poder razonar y probar la lógica sin canvas.

## Esqueleto

```ts
// lib/games/<id>/engine.ts — Motor de <TÍTULO> (SPEC NN).
import type { CreateGame, GameSnapshot } from "../types";

const W = 800;
const H = 600;
const MAX_DT = 0.05;
const MAX_DPR = 2;

interface Input { /* acciones booleanas, p. ej. left, right, action */ }
export interface World { score: number; lives: number; level: number; over: boolean; /* … */ }

export function createWorld(): World { /* … */ }
export function updateWorld(world: World, input: Input, dt: number) { /* … */ }
function drawWorld(ctx: CanvasRenderingContext2D, world: World, font: string) { /* … */ }

const KEYS: Record<string, keyof Input | undefined> = { /* ArrowLeft: "left", … */ };
const isGameKey = (code: string) => code in KEYS /* || code === "ArrowDown" … */;

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

export const create<Nombre>: CreateGame = (canvas, onChange) => {
  const ctx = canvas.getContext("2d");
  const font = getComputedStyle(canvas).fontFamily;
  const input: Input = { /* todo a false */ };
  let world = createWorld();
  let started = false, paused = false, destroyed = false;
  let frame = 0;
  let lastTime: number | null = null;
  let last: GameSnapshot | null = null;

  const running = () => started && !paused && !world.over && !destroyed;
  const clearInput = () => { /* todo a false */ };

  const emit = () => {
    const { score, lives, level, over } = world;
    if (last && last.score === score && last.lives === lives &&
        last.level === level && last.over === over) return;
    last = { score, lives, level, over };
    onChange(last);
  };

  const draw = () => {
    if (!ctx || canvas.width === 0) return;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    drawWorld(ctx, world, font);
  };

  const loop = (time: number) => {
    frame = 0;
    if (!running()) return;
    const dt = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_DT);
    lastTime = time;
    updateWorld(world, input, dt);
    draw();
    if (world.over) clearInput();
    emit();
    schedule();
  };
  const schedule = () => { if (running() && frame === 0) frame = requestAnimationFrame(loop); };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; lastTime = null; clearInput(); };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!running() || isTyping(e.target) || !isGameKey(e.code)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const action = KEYS[e.code];
    if (action) input[action] = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (!isGameKey(e.code)) return;
    const action = KEYS[e.code];
    if (action) input[action] = false;
    if (running() && !isTyping(e.target)) e.preventDefault(); // Espacio no pulsa botones
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    draw();
  };
  const observer = new ResizeObserver(resize);

  return {
    start() {
      if (started || destroyed) return;
      started = true;
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);
      window.addEventListener("blur", clearInput);
      observer.observe(canvas);
      resize(); emit(); schedule();
    },
    setPaused(next) {
      if (paused === next) return;
      paused = next;
      if (paused) stop(); else schedule();
    },
    restart() {
      if (destroyed) return;
      stop(); world = createWorld(); draw(); emit(); schedule();
    },
    end() {
      if (destroyed || world.over) return;
      world.over = true; stop(); draw(); emit();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true; stop(); observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInput);
    },
  };
};
```

## Juegos con ritmo por pasos (puzzle, caída de piezas)

Usa igualmente `dt`: acumula tiempo y avanza un paso cuando supere el intervalo del
nivel. Para acciones de un toque (rotar, soltar) registra el `keydown` sin `e.repeat`
como evento puntual en una cola que consume `updateWorld`, en vez de un booleano.
