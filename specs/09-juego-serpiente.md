# SPEC 09 — Juego SERPIENTE

> **Estado:** Implementada
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-10
> **Objetivo:** Crear SERPIENTE, un juego original de serpiente que cumple pedidos de frutas en canvas, añadirlo al catálogo de Supabase y conectarlo al Reproductor y al leaderboard.

## Por qué existe esta spec

El Vault tiene tres juegos jugables: ROMPE ROCAS, PILA NEÓN y ROMPE CRISTALES.
SERPIENTE es el cuarto y el primero con el acento amarillo.
Usa mecánicas del género (una serpiente en cuadrícula que crece al comer y muere al morderse), con reglas, tablero y aspecto propios.
Su objetivo propio es cumplir el pedido de frutas de cada nivel, no solo crecer.
No parte de ningún juego de `references/started-games/`.
Los sprites de `references/demo-assets/snake-assets/` vienen del Snake de Google y no se usan: las frutas se dibujan desde cero en el canvas.

## Alcance

**Dentro:**

- Motor en TypeScript sin dependencias, en `lib/games/serpiente/`, con el contrato `GameEngine`.
- Fila `serpiente` en `public.games` mediante la migración `add_game_serpiente`.
- Copia idéntica en `FALLBACK_GAMES` de `lib/data.ts`.
- Portada `cover-serpiente` en `app/globals.css`.
- Registro en `PLAYABLE` y texto en `CONTROLS` de `lib/games/index.ts`.
- Puntuaciones en `scores` con el leaderboard existente.

**Fuera de alcance (para specs futuras):**

- Sonido, controles táctiles, ratón y mando.
- Teclas WASD.
- Frutas que se pudren y obstáculos que se mueven.
- Uso de imágenes o spritesheets externos.
- Cambios en el contrato `GameEngine` o en el esquema de `scores`.
- Tests automatizados.

## Diseño del juego

**Espacio.** Mundo lógico de 800×600.
La franja superior (y de 0 a 40) es la zona de indicadores.
El tablero es una cuadrícula de 40 columnas por 28 filas de celdas de 20 px, desde y = 40.
Los bordes conectan: salir por un lado entra por el opuesto en la misma fila o columna.

**Serpiente.** Cadena de segmentos amarillos de neón con la cabeza más brillante y dos ojos que miran hacia donde avanza.
Empieza con 4 segmentos, cabeza en la columna 20, fila 14, mirando hacia arriba (el cuerpo baja hasta la fila 17).
Avanza una celda por paso; comer una fruta normal añade un segmento.

| Nivel          | Intervalo entre pasos                 |
| -------------- | ------------------------------------- |
| 1              | 0,14 s                                |
| 2 y siguientes | 0,01 s menos por nivel, mínimo 0,07 s |

**Controles.** Las flechas giran la serpiente.
No se puede girar 180° sobre la dirección actual.
Los giros pulsados entre dos pasos se guardan en una cola de 2 como máximo y se aplica uno por paso.
Mantener Espacio acelera: el intervalo entre pasos se divide por 2 y las frutas comidas dan el doble de puntos.
P pausa (la gestiona `GamePlayer`).

**Frutas.** Cinco tipos propios, dibujados como iconos vectoriales de neón con trazo luminoso y halo.

| Fruta   | Color    | Silueta                                 |
| ------- | -------- | --------------------------------------- |
| Cereza  | Rojo     | Dos círculos unidos por un tallo en V   |
| Limón   | Amarillo | Óvalo con puntas en los extremos        |
| Uva     | Violeta  | Racimo triangular de seis círculos      |
| Sandía  | Verde    | Media luna con borde verde y pulpa roja |
| Naranja | Naranja  | Círculo con una hoja pequeña arriba     |

En el tablero siempre hay 3 frutas normales de tipos al azar, en celdas libres (sin serpiente, obstáculo ni otra fruta).
Al comer una aparece otra.
Si ninguna de las 3 frutas del tablero sirve para el pedido, la nueva es de un tipo que todavía falta.

**Pedidos.** Cada nivel tiene un pedido: una lista de tipos de fruta distintos con una cantidad para cada uno.
Los tipos se eligen al azar y el total se reparte entre ellos lo más igualado posible.

| Nivel          | Tipos en el pedido | Total de frutas            |
| -------------- | ------------------ | -------------------------- |
| 1              | 2                  | 4                          |
| 2              | 3                  | 5                          |
| 3              | 3                  | 6                          |
| 4 y siguientes | 4                  | 1 más por nivel, máximo 10 |

Comer una fruta que el pedido aún necesita cuenta para él.
Comer una fruta que no está en el pedido, o cuyo tipo ya está completo, no cuenta, pero la serpiente crece igual.

**Fruta dorada.** Al comer una fruta normal, con la serpiente de 8 segmentos o más y sin fruta dorada en el tablero, hay un 10 % de probabilidad de que aparezca una.
Es una estrella dorada que late, en una celda libre, aparte de las 3 frutas normales.
Dura 6 s y parpadea los 2 últimos; después desaparece.
Comerla quita la mitad de la cola (redondeando hacia abajo), con un mínimo de 4 segmentos, y no cuenta para el pedido.

**Puntuación.**

| Acción                          | Puntos             | Con Espacio |
| ------------------------------- | ------------------ | ----------- |
| Fruta que cuenta para el pedido | 20                 | 40          |
| Fruta fuera del pedido          | 5                  | 10          |
| Fruta dorada                    | 150                | 150         |
| Pedido completo                 | 100 × nivel actual | —           |

**Obstáculos.** Bloques de neón amarillo oscuro en celdas fijas.
El nivel 1 no tiene obstáculos.
A partir del nivel 2 entran tres disposiciones propias, en ciclo:

| Disposición   | Niveles   | Celdas                                                                                                                                                |
| ------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cuatro barras | 2, 5, 8…  | Barras horizontales en las filas 7 y 20, columnas 6–13 y 26–33                                                                                        |
| Pasillos      | 3, 6, 9…  | Barras verticales en las columnas 13 y 26, filas 8–19                                                                                                 |
| Anillo        | 4, 7, 10… | Perímetro del rectángulo de columnas 12–27 y filas 6–21, con huecos en las columnas 18–21 (arriba y abajo) y en las filas 12–15 (izquierda y derecha) |

La columna 20 queda libre en las tres, así la serpiente siempre reaparece a salvo.

**Niveles.** Un nivel se completa al cumplir su pedido.
Al completarlo se suman los puntos del pedido, se muestra el destello "PEDIDO COMPLETO" durante 1,5 s y empieza el nivel siguiente.
El nivel nuevo trae su pedido, sus obstáculos y 3 frutas nuevas; la serpiente vuelve a la posición inicial con 4 segmentos y la fruta dorada desaparece.
No hay último nivel: la partida termina al perder las vidas.

**Vidas / fin.** Tres vidas.
Chocar la cabeza con el propio cuerpo o con un obstáculo quita una vida.
La celda de la cola que se libera en ese mismo paso no cuenta como choque.
Tras el choque, la serpiente reaparece en la posición inicial con 4 segmentos, parpadea y espera 1 s antes de moverse.
El pedido conserva su progreso; las frutas que caen en celdas de la serpiente se recolocan.
Con cero vidas termina la partida.
En el HUD, `lives` son las vidas restantes y `level` el nivel actual.

**Dentro del canvas** solo se muestran el pedido (en la franja superior, el icono de cada fruta con su progreso, p. ej. "2/3", en gris al completarse) y el destello "PEDIDO COMPLETO".
Puntuación, vidas y nivel viven en el HUD.

## Modelo de datos

```sql
-- supabase/migrations/<version>_add_game_serpiente.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'serpiente',
  'SERPIENTE',
  'Cumple pedidos de fruta sin morderte la cola.',
  'Guía una serpiente de neón por un tablero sin bordes y come las frutas que pide cada pedido. Completa el pedido para subir de nivel, atrapa la fruta dorada para acortar la cola y mantén Espacio para correr y doblar los puntos. Cuidado con los bloques y con tu propia estela.',
  'ARCADE',
  'cover-serpiente',
  'yellow'
);
```

```ts
// lib/games/serpiente/fruits.ts
export type FruitKind = "cherry" | "lemon" | "grape" | "melon" | "orange";
export const FRUIT_KINDS: FruitKind[];
export function drawFruit(
  ctx: CanvasRenderingContext2D,
  kind: FruitKind,
  cx: number,
  cy: number,
  size: number,
): void;

// lib/games/serpiente/levels.ts
export type Cell = { c: number; r: number };
export function obstaclesFor(level: number): Cell[]; // [] en el nivel 1
export function orderFor(level: number, rng: () => number): OrderItem[];
export function stepIntervalFor(level: number): number; // segundos

// lib/games/serpiente/engine.ts — estado de la simulación
interface OrderItem {
  kind: FruitKind;
  need: number;
  got: number;
}

interface Fruit {
  c: number;
  r: number;
  kind: FruitKind;
}

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  snake: Cell[]; // [0] es la cabeza
  dir: Cell; // dirección actual, p. ej. { c: 0, r: -1 }
  turns: Cell[]; // cola de giros, máximo 2
  grow: number; // segmentos pendientes de añadir
  fruits: Fruit[]; // siempre 3
  golden: { c: number; r: number; ttl: number } | null;
  obstacles: Cell[];
  order: OrderItem[];
  stepTimer: number; // segundos acumulados hacia el siguiente paso
  respawn: number; // segundos de espera tras perder una vida
  flash: number; // segundos restantes del destello "PEDIDO COMPLETO"
  boost: boolean; // Espacio mantenido
}
```

```ts
// lib/games/index.ts
export const PLAYABLE = {
  // …
  serpiente: createSerpiente,
};
export const CONTROLS = {
  // …
  serpiente: "flechas para girar, mantén Espacio para acelerar, P para pausar",
};
```

Convenciones:

- Coordenadas con origen arriba a la izquierda; la cuadrícula usa columna `c` y fila `r`.
- `dt` en segundos, limitado a 0,05; como máximo 2 pasos de la serpiente por frame.
- Girar es un evento puntual que ignora `e.repeat`; acelerar usa un booleano que se apaga en `blur`.
- `onChange` solo se llama cuando cambia algún valor del snapshot.
- El esquema de `games` y `scores` no cambia; no hace falta regenerar tipos.

## Plan de implementación

1. **Catálogo.** Comprobar con el MCP que `serpiente` no existe, aplicar la migración y guardarla en `supabase/migrations/` con la versión remota. Añadir la copia a `FALLBACK_GAMES` y una portada provisional `cover-serpiente`. Verificación: la Biblioteca muestra 4 tarjetas y `#/detalle/serpiente` muestra el estado vacío y "PRÓXIMAMENTE".
2. **Motor base.** Crear `lib/games/serpiente/engine.ts` con el bucle, la cuadrícula, la serpiente, los giros con cola, los bordes que conectan, Espacio para acelerar y el choque con el cuerpo, con vidas y fin. Registrarlo en `PLAYABLE` y `CONTROLS`. Verificación: en `#/jugar/serpiente` la serpiente cruza los bordes y morderse tres veces abre "FIN DEL JUEGO".
3. **Frutas y pedidos.** Crear `lib/games/serpiente/fruits.ts` (tipos y dibujo provisional) y `levels.ts` con los pedidos y los intervalos. Tres frutas en el tablero, crecimiento, puntos, pedido en la franja superior y subida de nivel. Verificación: cumplir el pedido del nivel 1 cambia el HUD a nivel 02 y muestra "PEDIDO COMPLETO".
4. **Obstáculos y fruta dorada.** Las tres disposiciones en `levels.ts`, el choque con ellas y la fruta dorada con su duración y su recorte. Verificación: el nivel 2 muestra Cuatro barras y comer una dorada con 10 segmentos deja 5.
5. **Dibujo y portada.** Arte final de serpiente, frutas vectoriales, fruta dorada, obstáculos, franja del pedido y destello, y portada final, con la skill `/frontend-design`. Verificación: capturas en `.playwright-screenshots/`.
6. **Cierre.** Borrar con el MCP las puntuaciones de prueba de `serpiente`, previa confirmación del usuario, y marcar la spec como Implementada.

La interfaz se diseña con la skill `/frontend-design`, como indica `CLAUDE.md`, manteniendo la estética CRT/neón.

## Criterios de aceptación

**Integración**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `games` contiene `rompe-rocas`, `pila-neon`, `rompe-cristales` y `serpiente`, y el SQL del repo coincide con la migración remota.
- [ ] Los advisors de seguridad no reportan avisos nuevos.
- [ ] La Biblioteca y la Home muestran SERPIENTE junto a los otros tres juegos, con su portada.
- [ ] El chip ARCADE muestra ROMPE ROCAS, ROMPE CRISTALES y SERPIENTE.
- [ ] `#/detalle/serpiente` muestra JUGAR AHORA y "SÉ EL PRIMERO EN ENTRAR AL SALÓN DE LA FAMA" sin puntuaciones.
- [ ] El Salón tiene una pestaña SERPIENTE.
- [ ] Sin variables de Supabase, SERPIENTE aparece desde el respaldo y se puede jugar.
- [ ] El `aria-label` del canvas usa el texto de `CONTROLS` de `serpiente`.
- [ ] El proyecto no carga ningún archivo de `references/demo-assets/`.

**Mecánicas**

- [ ] En `#/jugar/serpiente` se ve el juego sin errores en consola, y recargar mantiene la pantalla.
- [ ] La serpiente empieza con 4 segmentos en la columna 20 mirando hacia arriba.
- [ ] Salir por un borde la hace entrar por el opuesto sin perder vida.
- [ ] Pulsar la flecha contraria a la dirección actual no hace nada.
- [ ] Mantener Espacio la hace avanzar al doble de velocidad y una fruta del pedido suma 40 en vez de 20.
- [ ] En el tablero siempre hay 3 frutas normales y al menos una sirve para el pedido mientras no esté completo.
- [ ] Comer una fruta del pedido sube su contador en la franja superior; una fuera del pedido suma 5 y no cambia el contador.
- [ ] Cumplir el pedido del nivel 1 suma 100, cambia el HUD a nivel 02, muestra "PEDIDO COMPLETO" y entran las Cuatro barras.
- [ ] Comer la fruta dorada con 10 segmentos deja la serpiente en 5 y suma 150.
- [ ] La fruta dorada desaparece si no se come en 6 s.
- [ ] Chocar con el cuerpo o con un obstáculo resta una vida y la serpiente reaparece con 4 segmentos tras 1 s, sin perder el progreso del pedido.
- [ ] A la tercera vida perdida se abre "FIN DEL JUEGO".
- [ ] El canvas no pinta puntuación, vidas ni nivel.

**Reproductor y leaderboard**

- [ ] PAUSA y P detienen la partida y muestran "EN PAUSA"; cambiar de pestaña pausa.
- [ ] Flechas y Espacio no desplazan la página ni activan botones durante la partida.
- [ ] Escribir el nombre en el modal no controla el juego.
- [ ] Guardar crea una fila en `scores` con `game_id = 'serpiente'` que aparece en el Detalle, en el Salón y en la Home.
- [ ] JUGAR DE NUEVO reinicia puntuación, vidas, nivel, pedido, obstáculos y longitud.
- [ ] Salir de la pantalla detiene el bucle y elimina los listeners.
- [ ] ROMPE ROCAS, PILA NEÓN y ROMPE CRISTALES siguen jugándose igual.
- [ ] A 375px no hay scroll horizontal, y con puntero grueso aparece "NECESITAS TECLADO PARA JUGAR".

## Decisiones

- **Sí:** nombre SERPIENTE e id `serpiente`, elegidos por el usuario.
- **Sí:** juego original cuyo objetivo es cumplir un pedido de frutas por nivel, elegido por el usuario.
- **No:** portar o imitar el Snake de Google ni el snake clásico de los móviles. No se usan sus sprites, su tablero, sus sonidos, sus modos ni sus valores.
- **No:** usar `references/demo-assets/snake-assets/fruits.png` ni `sprites.js`. El propio archivo indica que vienen del Snake de Google; las frutas se dibujan desde cero como iconos vectoriales de neón.
- **Sí:** fruta dorada que recorta la cola, elegida por el usuario. **No:** frutas que se pudren ni estela que se vuelve muro.
- **Sí:** categoría ARCADE y color yellow, elegidos por el usuario.
- **Sí:** bordes que conectan, elegido por el usuario. **No:** paredes sólidas.
- **Sí:** obstáculos propios desde el nivel 2, elegidos por el usuario, para que haya riesgo aunque los bordes conecten. **No:** obstáculos que se mueven.
- **Sí:** tres vidas; al chocar la serpiente reaparece corta y el pedido se conserva, elegido por el usuario.
- **Sí:** flechas para girar y Espacio mantenido para acelerar con puntos dobles, elegido por el usuario. **No:** WASD.
- **Sí:** 3 frutas a la vez en el tablero, elegido por el usuario.
- **Sí:** la fruta fuera del pedido da pocos puntos y hace crecer, elegido por el usuario. **No:** romper una racha ni vaciar el pedido.
- **Sí:** solo el pedido y el destello dentro del canvas, elegido por el usuario.
- **Sí:** fila en `games` por migración y copia en `FALLBACK_GAMES`.
- **Pendiente de revisión:** tamaño de la cuadrícula; intervalos entre pasos; tamaño y reparto de los pedidos; puntos por fruta, por pedido y por la dorada; probabilidad, duración y recorte de la dorada; disposiciones de los obstáculos; que la serpiente vuelva a 4 segmentos al cambiar de nivel; y la espera de 1 s al reaparecer. Son propuestas que el usuario confirma al aprobar.

## Riesgos

| Riesgo                                                 | Mitigación                                                                                      |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Strict Mode monta el efecto dos veces                  | `destroy()` es idempotente y cancela bucle, observer y listeners.                               |
| El seed y `FALLBACK_GAMES` divergen                    | Se copian a la vez y se revisan juntos.                                                         |
| Dos giros rápidos provocan un giro de 180° y un choque | La cola de giros valida cada giro contra el anterior de la cola, no contra la dirección actual. |
| El pedido se bloquea porque no sale el tipo que falta  | Si ninguna fruta del tablero sirve, la nueva es de un tipo que falta.                           |
| Espacio queda "pegado" al cambiar de ventana           | `boost` se pone a `false` en `blur` y al pausar.                                                |
| Un `dt` alto hace saltar varios pasos y atravesar algo | `dt` limitado a 0,05 s y como máximo 2 pasos por frame, cada uno con su choque.                 |
| La serpiente reaparece sobre un obstáculo o una fruta  | La columna 20 está libre en todas las disposiciones; las frutas se recolocan.                   |

## Qué **no** entra en esta spec

- Sonido, controles táctiles, ratón o mando.
- WASD, frutas que se pudren y obstáculos que se mueven.
- Sprites o imágenes externas.
- Cambios de contrato o de esquema.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
