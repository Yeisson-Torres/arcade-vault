# SPEC 05 — Juego ROMPE ROCAS

> **Estado:** Implementada
> **Depende de:** SPEC 01, SPEC 04
> **Fecha:** 2026-11-30
> **Objetivo:** Crear ROMPE ROCAS, un juego original de minería espacial en canvas, y conectarlo al HUD, los controles y el modal de `GamePlayer`.

## Por qué existe esta spec

Desde la SPEC 01 el Reproductor simula la partida.
Esta spec introduce el primer juego jugable y el contrato que seguirán los siguientes.
ROMPE ROCAS usa mecánicas del género (inercia, espacio toroidal, objetos que se fragmentan), con aspecto, reglas y niveles propios.
`references/started-games/02-asteroids` no se porta ni se usa como fuente de código, arte o valores.

## Alcance

**Dentro:**

- Motor en TypeScript sin dependencias, en `lib/games/rompe-rocas/`.
- Contrato genérico `GameEngine` en `lib/games/types.ts`.
- Componente `components/games/GameCanvas.tsx` dentro de `.crt-screen`.
- Entrada `rompe-rocas` al final de `GAMES`, con portada `cover-rompe-rocas`.
- HUD de React con la puntuación, las vidas y el nivel reales.
- PAUSA, FIN, SALIR y JUGAR DE NUEVO sobre la partida real.
- Pausa con la tecla P y pausa automática al perder el foco.
- Guardado con `appendScore` en `av_scores`.
- Aviso "NECESITAS TECLADO PARA JUGAR" en dispositivos con puntero grueso.

**Fuera de alcance (para specs futuras):**

- Puntuaciones y catálogo en Supabase.
- Leaderboards reales.
- Rutas reales del App Router.
- Controles táctiles y mando.
- Sonido.
- Más juegos jugables.
- Tests automatizados.

## Diseño del juego

**Espacio.** Mundo lógico de 800×600. Dron, rocas, gemas y disparos que salen por un borde entran por el opuesto.

**Jugador.** Dron minero redondo, relleno, con dos brazos cortos y un faro cian que indica la dirección.

**Controles.** Flechas izquierda y derecha giran, flecha arriba propulsa, Espacio dispara y P pausa.

**Rocas.** Cuerpos rellenos con facetas de color, vetas y núcleo brillante.

| Tamaño  | Radio | Color    | Puntos | Al romperse     |
| ------- | ----- | -------- | ------ | --------------- |
| Grande  | 54    | Magenta  | 5      | Dos medianas    |
| Mediana | 32    | Amarillo | 10     | Dos pequeñas    |
| Pequeña | 18    | Verde    | 15     | Suelta una gema |

**Rocas inestables.** Son rojas, tienen tamaño mediano y no se parten. Al romperse empujan al dron y a las rocas a menos de 140 px. El empuje no quita vidas.

**Gemas.** Valen 50 puntos por el multiplicador y se apagan a los 6 s.
Recoger otra gema antes de 3 s sube el multiplicador en 1, hasta x5.
Pasados 3 s sin recoger, o al perder una vida, vuelve a x1.

**Niveles.** Cada nivel se completa al recoger su cuota de gemas, aunque queden rocas.

| Nivel          | Disposición        | Cuota           |
| -------------- | ------------------ | --------------- |
| 1              | Anillo             | 6               |
| 2              | Espiral            | 9               |
| 3              | Cinturón doble     | 12              |
| 4 y siguientes | Se repite el ciclo | 3 más por nivel |

Si no quedan rocas ni gemas y falta cuota, entra otra disposición del mismo nivel.

**Vidas.** Tres. Chocar con una roca quita una. El dron reaparece en el centro con un escudo de 2,5 s. Con cero vidas termina la partida.

**Dentro del canvas** solo se muestran la cuota y el multiplicador. Puntuación, vidas y nivel viven en el HUD.

## Modelo de datos

```ts
// lib/games/types.ts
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
  destroy(): void;
}

export type CreateGame = (
  canvas: HTMLCanvasElement,
  onChange: (snapshot: GameSnapshot) => void,
) => GameEngine;
```

```ts
// lib/data.ts — nueva entrada al final de GAMES
{
  id: "rompe-rocas",
  title: "ROMPE ROCAS",
  short: "Rompe rocas, caza gemas y encadena.",
  long: "Pilota un dron minero por un cinturón sin bordes. Parte las rocas hasta liberar sus gemas y recógelas antes de que se apaguen. Encadena para multiplicar, y no te acerques a las rojas.",
  cat: "ARCADE",
  cover: "cover-rompe-rocas",
  color: "green",
  best: 0,
  plays: "0",
}
```

Convenciones:

- Coordenadas con origen arriba a la izquierda, velocidades en px/s.
- `dt` limitado a 50 ms.
- `onChange` solo se llama cuando cambia algún valor del snapshot.
- El registro `PLAYABLE: Record<string, CreateGame>` vive en `lib/games/index.ts`.
- `SavedScore` no cambia: se guarda con `game: "rompe-rocas"`.

## Plan de implementación

1. Crear `lib/games/types.ts` y `lib/games/index.ts` con `PLAYABLE` vacío. Verificación: `npm run build`.
2. Añadir la entrada a `GAMES` y la portada `cover-rompe-rocas` en `app/globals.css`. Verificación: aparece la novena tarjeta y su detalle abre.
3. Crear `lib/games/rompe-rocas/engine.ts` con bucle, dron, entrada y espacio toroidal, y registrarlo en `PLAYABLE`. Crear `GameCanvas.tsx` y montarlo en `GamePlayer` cuando el id esté registrado. Verificación: el dron se mueve en `#/jugar/rompe-rocas`.
4. Crear `lib/games/rompe-rocas/entities.ts` con rocas, disparos y fragmentación. Verificación: una roca grande se divide dos veces.
5. Añadir gemas, multiplicador y rocas inestables. Verificación: encadenar gemas sube el multiplicador.
6. Crear `lib/games/rompe-rocas/levels.ts` con las tres disposiciones y las cuotas. Verificación: completar la cuota cambia de nivel.
7. Añadir vidas, escudo y fin de partida. Verificación: tres choques terminan la partida.
8. Conectar el snapshot al HUD, los botones y el modal. Verificación: PAUSA, FIN, SALIR y JUGAR DE NUEVO.
9. Añadir la pausa automática y el aviso sin teclado.

La interfaz se diseña con la skill `/frontend-design`, como indica `CLAUDE.md`.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] La Biblioteca muestra 9 tarjetas, y la Home sigue mostrando 6.
- [ ] En `#/jugar/rompe-rocas` se ve el juego, sin la arena simulada ni errores en consola.
- [ ] El dron que sale por un borde entra por el opuesto.
- [ ] Una roca grande se parte en dos medianas, y cada mediana en dos pequeñas.
- [ ] Una roca pequeña suelta una gema que desaparece a los 6 s.
- [ ] Recoger dos gemas en menos de 3 s muestra x2.
- [ ] Romper una roca roja empuja a los objetos cercanos sin quitar vidas.
- [ ] Recoger 6 gemas en el nivel 1 cambia el HUD a nivel 02.
- [ ] Chocar resta una vida en el HUD, y a la tercera se abre "FIN DEL JUEGO".
- [ ] PAUSA y P detienen la partida y muestran "EN PAUSA".
- [ ] Cambiar de pestaña pausa la partida.
- [ ] Flechas y Espacio no desplazan la página ni activan botones durante la partida.
- [ ] Escribir el nombre en el modal no controla el juego.
- [ ] Guardar añade a `av_scores` una entrada con `game: "rompe-rocas"` y la puntuación real.
- [ ] JUGAR DE NUEVO reinicia puntuación, vidas y nivel.
- [ ] Salir de la pantalla detiene el bucle y elimina los listeners.
- [ ] Los otros 8 juegos mantienen la simulación.
- [ ] Con puntero grueso aparece "NECESITAS TECLADO PARA JUGAR".

## Decisiones

- **Sí:** nombre ROMPE ROCAS, elegido por el usuario.
- **Sí:** juego original con gemas, multiplicador, cuotas y disposiciones propias.
- **No:** portar o imitar Asteroids. Esta spec no recrea un juego existente, aunque el usuario pidió el mayor parecido posible.
- **Sí:** entrada nueva en el catálogo. **No:** reemplazar ROCAS, que sigue simulado.
- **Sí:** contrato `GameEngine` para que el siguiente juego no cambie `GamePlayer`.
- **Sí:** estado del juego fuera de React. Evita renderizar a 60 Hz.
- **No:** marcador dentro del canvas. Duplicaría el HUD.
- **Sí:** `av_scores`. Las puntuaciones en Supabase van en su propia spec.
- **Pendiente de revisión:** los detalles no discutidos (puntos, radios, tiempos y cuotas) son propuestas que el usuario confirma al aprobar.

## Riesgos

| Riesgo                                       | Mitigación                                              |
| -------------------------------------------- | ------------------------------------------------------- |
| Strict Mode monta el efecto dos veces        | `destroy()` es idempotente y cancela bucle y listeners. |
| Teclas retenidas al pausar o perder el foco  | Se vacía el estado de entrada en ambos casos.           |
| Canvas borroso en pantallas de alta densidad | Se escala por `devicePixelRatio`, con máximo 2.         |
| Una disposición aparece sobre el dron        | Zona libre de 150 px y escudo al empezar cada nivel.    |

## Qué **no** entra en esta spec

- Puntuaciones, catálogo o leaderboards en Supabase.
- Rutas reales del App Router.
- Controles táctiles, mando o sonido.
- Más juegos jugables.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
