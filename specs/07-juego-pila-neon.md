# SPEC 07 — Juego PILA NEÓN

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-05
> **Objetivo:** Crear PILA NEÓN, un juego original de puzle de piezas que caen en canvas, añadirlo al catálogo de Supabase y conectarlo al Reproductor y al leaderboard.

## Por qué existe esta spec

El Vault solo tiene un juego jugable, ROMPE ROCAS, y el chip PUZZLE está vacío.
PILA NEÓN es el segundo juego y el primero que se integra con el catálogo y el leaderboard de la SPEC 06 desde el principio.
Usa mecánicas del género (cuadrícula, piezas que caen, giro, filas completas que desaparecen), con piezas, reglas y niveles propios.
`references/started-games/03-tetris` no se porta ni se usa como fuente de código, arte o valores.

## Alcance

**Dentro:**

- Motor en TypeScript sin dependencias, en `lib/games/pila-neon/`, con el contrato `GameEngine`.
- Fila `pila-neon` en `public.games` mediante la migración `add_game_pila_neon`.
- Copia idéntica en `FALLBACK_GAMES` de `lib/data.ts`.
- Portada `cover-pila-neon` en `app/globals.css`.
- Registro en `PLAYABLE` de `lib/games/index.ts`.
- Mapa `CONTROLS` en `lib/games/index.ts` para el texto de controles, usado por `GamePlayer` en vez del texto fijo de ROMPE ROCAS.
- Puntuaciones en `scores` con el leaderboard existente.

**Fuera de alcance (para specs futuras):**

- Sonido, controles táctiles y mando.
- Giro antihorario y reserva de pieza.
- Cambios en el contrato `GameEngine` o en el esquema de `scores`.
- Tests automatizados.

## Diseño del juego

**Espacio.** Mundo lógico de 800×600.
El pozo tiene 10 columnas por 20 filas de celdas de 26 px (260×520), centrado en x = 270 y y = 40.
Las paredes y el fondo del pozo son sólidos; no hay espacio toroidal.

**Piezas.** Ocho piezas propias: dos de 3 celdas y seis de 5 celdas.

| Pieza   | Celdas | Forma (filas)         | Color    |
| ------- | ------ | --------------------- | -------- |
| Barra   | 3      | `###`                 | Cian     |
| Codo    | 3      | `#.` / `##`           | Verde    |
| Puente  | 5      | `#.#` / `###`         | Magenta  |
| Escalón | 5      | `#..` / `##.` / `.##` | Amarillo |
| Cruz    | 5      | `.#.` / `###` / `.#.` | Naranja  |
| Gancho  | 5      | `##` / `##` / `#.`    | Violeta  |
| Esquina | 5      | `#..` / `#..` / `###` | Cian     |
| Flecha  | 5      | `###` / `.#.` / `.#.` | Verde    |

Las piezas salen de una bolsa con las ocho, barajada; al vaciarse se rellena.
Cada pieza aparece centrada en la fila superior.

**Núcleos.** Cada pieza tiene un 30 % de probabilidad de traer un núcleo en una de sus celdas, elegida al azar.
El núcleo se dibuja como una celda blanca que late.
Al limpiar una fila, cada núcleo que contiene se libera y cuenta para la cuota del nivel.

**Controles.** Flecha izquierda y derecha mueven una columna; mantenidas, repiten tras 170 ms cada 50 ms.
Flecha abajo acelera la caída a 20 filas/s.
Flecha arriba gira la pieza 90° en sentido horario.
Espacio suelta la pieza de golpe.
P pausa (la gestiona `GamePlayer`).

**Giro.** Se gira la matriz de la pieza.
Si choca, se prueban en orden los desplazamientos 1 a la izquierda, 1 a la derecha y 1 arriba; si todos chocan, no gira.

**Caída y asentamiento.** La pieza baja una fila cada intervalo del nivel.
Al tocar apoyo espera 0,4 s antes de fijarse; moverla o girarla no reinicia la espera.
Soltar con Espacio la fija al instante.

**Puntuación.** Todos los puntos se multiplican por el multiplicador actual.

| Acción                                 | Puntos                |
| -------------------------------------- | --------------------- |
| 1 fila                                 | 40                    |
| 2 filas a la vez                       | 120                   |
| 3 filas a la vez                       | 250                   |
| 4 filas a la vez                       | 400                   |
| 5 filas a la vez                       | 600                   |
| Cada núcleo liberado                   | 75                    |
| Soltar con Espacio, por fila recorrida | 1 (sin multiplicador) |

**Multiplicador.** Empieza en x1.
Cada pieza que al fijarse limpia al menos una fila lo sube en 1, hasta x5, después de sumar sus puntos.
Una pieza que se fija sin limpiar filas, o perder una vida, lo devuelve a x1.

**Niveles.** Cada nivel se completa al liberar su cuota de núcleos; el pozo se mantiene.

| Nivel          | Cuota de núcleos | Intervalo de caída         |
| -------------- | ---------------- | -------------------------- |
| 1              | 5                | 800 ms                     |
| 2              | 8                | 730 ms                     |
| 3              | 11               | 660 ms                     |
| 4 y siguientes | 3 más por nivel  | 70 ms menos, mínimo 120 ms |

Los núcleos liberados por encima de la cuota no pasan al nivel siguiente.

**Vidas / fin.** Tres vidas.
Si una pieza nueva choca al aparecer, el pozo desborda: se vacían las 6 filas superiores con un destello, se pierde una vida y el multiplicador vuelve a x1.
Los núcleos de esas filas se pierden sin contar.
Con cero vidas termina la partida.
En el HUD, `lives` son las vidas restantes y `level` el nivel actual.

**Dentro del canvas** solo se muestran el pozo con la pieza fantasma, la siguiente pieza (panel izquierdo, "SIGUIENTE") y la cuota de núcleos y el multiplicador (panel derecho, "NÚCLEOS 3/5" y "x2").
Puntuación, vidas y nivel viven en el HUD.

## Modelo de datos

```sql
-- supabase/migrations/<version>_add_game_pila_neon.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'pila-neon',
  'PILA NEÓN',
  'Apila piezas, libera núcleos y encadena.',
  'Encaja piezas de tres y cinco bloques en un pozo de neón. Completa filas para liberar los núcleos de energía que traen dentro y cumplir la cuota de cada nivel. Encadena limpiezas para multiplicar, y no dejes que la pila desborde.',
  'PUZZLE',
  'cover-pila-neon',
  'magenta'
);
```

```ts
// lib/games/pila-neon/engine.ts — estado de la simulación
type Cell = { color: number; core: boolean } | null;

interface Piece {
  kind: number; // índice en la tabla de piezas
  shape: boolean[][]; // matriz girada actual
  coreAt: [number, number] | null; // fila y columna dentro de shape
  x: number; // columna de la esquina superior izquierda
  y: number; // fila de la esquina superior izquierda
}

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  board: Cell[][]; // 20 filas × 10 columnas
  piece: Piece;
  next: Piece;
  bag: number[];
  cores: number; // núcleos liberados en el nivel actual
  multiplier: number; // 1–5
  dropTimer: number; // segundos acumulados
  lockTimer: number | null;
}
```

```ts
// lib/games/index.ts
export const PLAYABLE = {
  "rompe-rocas": createRompeRocas,
  "pila-neon": createPilaNeon,
};
export const CONTROLS: Record<string, string | undefined> = {
  "rompe-rocas":
    "flechas para girar y propulsar, Espacio para disparar, P para pausar",
  "pila-neon":
    "flechas para mover, girar y bajar, Espacio para soltar, P para pausar",
};
```

Convenciones:

- Coordenadas con origen arriba a la izquierda; el pozo se indexa `board[fila][columna]`.
- `dt` en segundos, limitado a 0,05.
- Girar y soltar son eventos puntuales en una cola que consume `updateWorld`; mover a los lados usa booleanos con repetición propia.
- `onChange` solo se llama cuando cambia algún valor del snapshot.
- El esquema de `games` y `scores` no cambia; no hace falta regenerar tipos.

## Plan de implementación

1. **Catálogo.** Comprobar con el MCP que `pila-neon` no existe, aplicar la migración y guardarla en `supabase/migrations/` con la versión remota. Añadir la copia a `FALLBACK_GAMES` y la portada `cover-pila-neon`. Verificación: la Biblioteca muestra 2 tarjetas y `#/detalle/pila-neon` muestra el estado vacío y "PRÓXIMAMENTE".
2. **Controles generalizados.** Añadir `CONTROLS` a `lib/games/index.ts` y usar `CONTROLS[game.id] ?? game.title` en `GamePlayer`. Verificación: ROMPE ROCAS mantiene su texto de accesibilidad.
3. **Motor base.** Crear `lib/games/pila-neon/engine.ts` con el bucle, el pozo, la bolsa, la caída, el movimiento lateral y el asentamiento, y registrarlo en `PLAYABLE`. Verificación: en `#/jugar/pila-neon` las piezas caen, se mueven y se apilan.
4. **Giro y soltar.** Añadir el giro con desplazamientos, soltar con Espacio y la pieza fantasma. Verificación: una pieza pegada a la pared gira desplazándose.
5. **Filas y puntuación.** Limpiar filas completas, sumar puntos y aplicar el multiplicador. Verificación: dos limpiezas seguidas muestran x2 y el HUD suma lo esperado.
6. **Núcleos y niveles.** Crear `lib/games/pila-neon/pieces.ts` con la tabla de piezas y los núcleos, y la cuota por nivel. Verificación: liberar 5 núcleos cambia el HUD a nivel 02 y acelera la caída.
7. **Vidas y fin.** Desborde, vaciado de las 6 filas superiores y fin de partida. Verificación: tres desbordes abren "FIN DEL JUEGO".
8. **Dibujo y portada.** Paneles SIGUIENTE y NÚCLEOS, destellos y arte final con la skill `/frontend-design`. Verificación: capturas en `.playwright-screenshots/`.
9. **Cierre.** Borrar con el MCP las puntuaciones de prueba de `pila-neon`, previa confirmación del usuario.

La interfaz se diseña con la skill `/frontend-design`, como indica `CLAUDE.md`, manteniendo la estética CRT/neón.

## Criterios de aceptación

**Integración**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `games` contiene `rompe-rocas` y `pila-neon`, y el SQL del repo coincide con la migración remota.
- [ ] Los advisors de seguridad no reportan avisos nuevos.
- [ ] La Biblioteca y la Home muestran PILA NEÓN junto a ROMPE ROCAS, con su portada.
- [ ] El chip PUZZLE muestra solo PILA NEÓN.
- [ ] `#/detalle/pila-neon` muestra JUGAR AHORA y "SÉ EL PRIMERO EN ENTRAR AL SALÓN DE LA FAMA" sin puntuaciones.
- [ ] El Salón tiene una pestaña PILA NEÓN.
- [ ] Sin variables de Supabase, PILA NEÓN aparece desde el respaldo y se puede jugar.
- [ ] El `aria-label` del canvas usa el texto de `CONTROLS` de cada juego.

**Mecánicas**

- [ ] En `#/jugar/pila-neon` se ve el juego sin errores en consola, y recargar mantiene la pantalla.
- [ ] Solo aparecen las ocho piezas de la tabla, y en 8 piezas seguidas desde un relleno de bolsa no se repite ninguna.
- [ ] Flecha arriba gira en sentido horario; junto a la pared, la pieza se desplaza para girar.
- [ ] Espacio fija la pieza en la posición de la pieza fantasma.
- [ ] Completar una fila la elimina y baja las de encima.
- [ ] Limpiar una fila con un núcleo sube el contador "NÚCLEOS" en 1.
- [ ] Dos piezas seguidas que limpian filas muestran x2; una pieza sin limpiar vuelve a x1.
- [ ] Liberar 5 núcleos en el nivel 1 cambia el HUD a nivel 02.
- [ ] Un desborde vacía las 6 filas superiores y resta una vida en el HUD; al tercero se abre "FIN DEL JUEGO".
- [ ] El canvas no pinta puntuación, vidas ni nivel.

**Reproductor y leaderboard**

- [ ] PAUSA y P detienen la partida y muestran "EN PAUSA"; cambiar de pestaña pausa.
- [ ] Flechas y Espacio no desplazan la página ni activan botones durante la partida.
- [ ] Escribir el nombre en el modal no controla el juego.
- [ ] Guardar crea una fila en `scores` con `game_id = 'pila-neon'` que aparece en el Detalle, en el Salón y en la Home.
- [ ] JUGAR DE NUEVO reinicia puntuación, vidas, nivel, pozo y multiplicador.
- [ ] Salir de la pantalla detiene el bucle y elimina los listeners.
- [ ] ROMPE ROCAS sigue jugándose igual.
- [ ] A 375px no hay scroll horizontal, y con puntero grueso aparece "NECESITAS TECLADO PARA JUGAR".

## Decisiones

- **Sí:** nombre PILA NEÓN e id `pila-neon`, elegidos por el usuario.
- **Sí:** juego original con piezas de 3 y 5 celdas, núcleos de energía, cuota de núcleos por nivel y multiplicador por encadenar limpiezas.
- **No:** portar o imitar Tetris. No se usan sus siete piezas de 4 celdas, su tabla de puntos, su regla de nivel cada 10 filas ni su curva de velocidad.
- **Sí:** tres vidas con desborde que vacía las 6 filas superiores, elegido por el usuario. **No:** una vida fija; el HUD mostraría siempre lo mismo.
- **Sí:** categoría PUZZLE y color magenta, elegidos por el usuario.
- **Sí:** solo flechas y Espacio, elegido por el usuario. **No:** giro antihorario con Z.
- **Sí:** pozo 10×20 centrado con paneles laterales y pieza fantasma, elegido por el usuario. **No:** pozo de 14 columnas.
- **Sí:** fila en `games` por migración y copia en `FALLBACK_GAMES`.
- **Sí:** mapa `CONTROLS` en `lib/games/index.ts`. **No:** texto de controles fijo en `GamePlayer`; con dos juegos ya es incorrecto.
- **Pendiente de revisión:** formas y colores de las piezas, probabilidad de núcleo (30 %), puntos, cuotas, intervalos de caída, repetición lateral, asentamiento de 0,4 s, desplazamientos de giro y bolsa barajada son propuestas que el usuario confirma al aprobar.

## Riesgos

| Riesgo                                         | Mitigación                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| Strict Mode monta el efecto dos veces          | `destroy()` es idempotente y cancela bucle, observer y listeners.        |
| El seed y `FALLBACK_GAMES` divergen            | Se copian a la vez y se revisan juntos.                                  |
| Las piezas de 5 celdas hacen el pozo injugable | Las de 3 celdas salen en cada bolsa y el desborde no termina la partida. |
| Una racha sin núcleos bloquea el nivel         | Con 30 % por pieza la espera media es baja; se revisa al probar.         |
| La auto-repetición de `keydown` gira sin parar | Girar y soltar ignoran `e.repeat`.                                       |
| Desbordes encadenados tras vaciar 6 filas      | Asumido: cada uno cuesta una vida y la partida termina en tres.          |

## Qué **no** entra en esta spec

- Sonido, controles táctiles o mando.
- Giro antihorario y reserva de pieza.
- Cambios de contrato o de esquema.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
