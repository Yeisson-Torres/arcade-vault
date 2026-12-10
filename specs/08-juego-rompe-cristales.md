# SPEC 08 — Juego ROMPE CRISTALES

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-10
> **Objetivo:** Crear ROMPE CRISTALES, un juego original de pala y bola contra un muro de cristales en canvas, añadirlo al catálogo de Supabase y conectarlo al Reproductor y al leaderboard.

## Por qué existe esta spec

El Vault tiene dos juegos jugables: ROMPE ROCAS (ARCADE) y PILA NEÓN (PUZZLE).
ROMPE CRISTALES es el tercero y el primero con el acento cian.
Usa mecánicas del género (una pala que rebota una bola contra un muro de bloques), con aspecto, reglas y muros propios.
Su objetivo propio es atrapar con la pala las chispas que sueltan algunos cristales, no vaciar el muro.
`references/started-games/04-arkanoid` no se porta ni se usa como fuente de código, arte, sonidos o valores.

## Alcance

**Dentro:**

- Motor en TypeScript sin dependencias, en `lib/games/rompe-cristales/`, con el contrato `GameEngine`.
- Fila `rompe-cristales` en `public.games` mediante la migración `add_game_rompe_cristales`.
- Copia idéntica en `FALLBACK_GAMES` de `lib/data.ts`.
- Portada `cover-rompe-cristales` en `app/globals.css`.
- Registro en `PLAYABLE` y texto en `CONTROLS` de `lib/games/index.ts`.
- Puntuaciones en `scores` con el leaderboard existente.

**Fuera de alcance (para specs futuras):**

- Sonido, controles táctiles, ratón y mando.
- Potenciadores (pala más larga, bola múltiple, disparos) y cristales prisma o blindados.
- Pantalla de victoria o número fijo de niveles.
- Cambios en el contrato `GameEngine` o en el esquema de `scores`.
- Tests automatizados.

## Diseño del juego

**Espacio.** Mundo lógico de 800×600.
La franja superior (y de 0 a 44) es la zona de indicadores; el techo de juego está en y = 44.
Las paredes izquierda, derecha y el techo rebotan la bola.
El borde inferior está abierto: la bola que cae por debajo de y = 600 se pierde.

**Pala.** Barra de energía cian de 110×14, con extremos redondeados y un núcleo brillante, a y = 560.
Se mueve en horizontal a 560 px/s y no sale de las paredes.

**Bola.** Círculo de radio 7, blanco con halo cian.
Empieza pegada al centro de la pala y se mueve con ella hasta que se lanza con Espacio, hacia arriba con un ángulo de 15° a la derecha.
El rebote en la pala depende del punto de impacto: el centro la devuelve vertical y los extremos con 60° respecto a la vertical.
La componente vertical nunca baja del 30 % de la velocidad, para que la bola no quede rebotando en horizontal.

| Nivel          | Velocidad de la bola    |
| -------------- | ----------------------- |
| 1              | 340 px/s                |
| 2 y siguientes | 20 px/s más, máximo 520 |

**Controles.** Flechas izquierda y derecha mueven la pala.
Espacio lanza la bola cuando está pegada; si ya vuela no hace nada.
P pausa (la gestiona `GamePlayer`).
Flecha arriba y abajo son teclas del juego sin acción, para que no desplacen la página.

**Cristales.** El muro es una cuadrícula de 12 columnas por 7 filas.
Cada celda mide 60×22 con 4 px de hueco; el muro empieza en x = 18, y = 80.

| Tipo   | Letra | Golpes | Color    | Puntos al romperse | Efecto                                |
| ------ | ----- | ------ | -------- | ------------------ | ------------------------------------- |
| Normal | `N`   | 1      | Cian     | 10                 | Ninguno                               |
| Duro   | `D`   | 2      | Violeta  | 25                 | Se agrieta en el primer golpe         |
| Chispa | `S`   | 1      | Amarillo | 15                 | Siempre suelta una chispa al romperse |

Los cristales normales y duros nunca sueltan chispas, así la cuota es previsible.
La bola rebota en el cristal que golpea, uno por frame como máximo.

**Chispas.** Caen en vertical desde el centro del cristal a 160 px/s.
Atrapar una con la pala suma 50 puntos por el multiplicador y cuenta para la cuota.
Una chispa que cae por debajo de y = 600 se pierde.

**Multiplicador.** Empieza en x1.
Cada chispa atrapada sube el multiplicador en 1, hasta x5, después de sumar sus puntos.
Dejar caer una chispa o perder una vida lo devuelve a x1.

**Muros.** Tres disposiciones propias, en ciclo: Diamante, Ondas y Colmena (`.` es una celda vacía).

```text
Diamante        Ondas           Colmena
.....SS.....    S..NNNNNN..S    D.NN.SS.NN.D
....NDDN....    NN..DDDD..NN    D.NN.NN.NN.D
...NNSSNN...    .NN......NN.    D.SN.NN.NS.D
..NDNNNNDN..    ..NNSNNSNN..    D.NN.DD.NN.D
...NNSSNN...    .NN......NN.    D.NS.NN.SN.D
....NDDN....    NN..DDDD..NN    D.NN.NN.NN.D
.....SS.....    S..NNNNNN..S    D.NN.SS.NN.D
```

Si el muro se vacía sin cumplir la cuota, entra la siguiente disposición del ciclo en el mismo nivel y la bola vuelve a la pala.

**Niveles.** Cada nivel se completa al atrapar su cuota de chispas, aunque queden cristales.

| Nivel          | Cuota de chispas | Muro inicial       |
| -------------- | ---------------- | ------------------ |
| 1              | 5                | Diamante           |
| 2              | 7                | Ondas              |
| 3              | 9                | Colmena            |
| 4 y siguientes | 2 más por nivel  | Se repite el ciclo |

Al completar la cuota se suman 100 puntos por el nivel completado, entra el muro del nivel siguiente, la bola vuelve a la pala y las chispas en caída desaparecen.
Las chispas atrapadas por encima de la cuota no pasan al nivel siguiente.
No hay último nivel: la partida termina al perder las vidas.

**Vidas / fin.** Tres vidas.
Perder la bola quita una vida, vuelve el multiplicador a x1 y deja la bola pegada a la pala.
Las chispas que estén cayendo siguen cayendo y pueden atraparse.
Con cero vidas termina la partida.
En el HUD, `lives` son las vidas restantes y `level` el nivel actual.

**Dentro del canvas** solo se muestran la cuota ("CHISPAS 3/5", a la izquierda de la franja superior) y el multiplicador ("x2", a la derecha), más un destello "CUOTA COMPLETA" al cambiar de nivel.
Puntuación, vidas y nivel viven en el HUD.

## Modelo de datos

```sql
-- supabase/migrations/<version>_add_game_rompe_cristales.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'rompe-cristales',
  'ROMPE CRISTALES',
  'Quiebra cristales, atrapa chispas y encadena.',
  'Rebota la bola contra un muro de cristales de neón. Los cristales dorados sueltan chispas al romperse: atrápalas con la pala antes de que toquen el suelo para cumplir la cuota de cada nivel. Encadena capturas para multiplicar, y no dejes caer la bola.',
  'ARCADE',
  'cover-rompe-cristales',
  'cyan'
);
```

```ts
// lib/games/rompe-cristales/walls.ts
export type CrystalKind = "normal" | "hard" | "spark";
export const WALLS: string[][]; // tres disposiciones de 7 filas × 12 letras (N, D, S, .)

// lib/games/rompe-cristales/engine.ts — estado de la simulación
interface Crystal {
  x: number; // esquina superior izquierda
  y: number;
  kind: CrystalKind;
  hits: number; // golpes restantes
}

interface Spark {
  x: number; // centro
  y: number;
}

export interface World {
  score: number;
  lives: number;
  level: number;
  over: boolean;
  paddleX: number; // centro de la pala
  ball: { x: number; y: number; vx: number; vy: number; stuck: boolean };
  crystals: Crystal[];
  sparks: Spark[];
  wall: number; // índice en WALLS
  caught: number; // chispas atrapadas en el nivel actual
  multiplier: number; // 1–5
  flash: number; // segundos restantes del destello "CUOTA COMPLETA"
  launch: boolean; // evento puntual de Espacio, lo consume updateWorld
}
```

```ts
// lib/games/index.ts
export const PLAYABLE = {
  "rompe-rocas": createRompeRocas,
  "pila-neon": createPilaNeon,
  "rompe-cristales": createRompeCristales,
};
export const CONTROLS = {
  // …
  "rompe-cristales":
    "flechas para mover la pala, Espacio para lanzar la bola, P para pausar",
};
```

Convenciones:

- Coordenadas con origen arriba a la izquierda, velocidades en px/s.
- `dt` en segundos, limitado a 0,05.
- Mover usa booleanos; lanzar es un evento puntual que ignora `e.repeat`.
- `onChange` solo se llama cuando cambia algún valor del snapshot.
- El esquema de `games` y `scores` no cambia; no hace falta regenerar tipos.

## Plan de implementación

1. **Catálogo.** Comprobar con el MCP que `rompe-cristales` no existe, aplicar la migración y guardarla en `supabase/migrations/` con la versión remota. Añadir la copia a `FALLBACK_GAMES` y una portada provisional `cover-rompe-cristales`. Verificación: la Biblioteca muestra 3 tarjetas y `#/detalle/rompe-cristales` muestra el estado vacío y "PRÓXIMAMENTE".
2. **Motor base.** Crear `lib/games/rompe-cristales/engine.ts` con el bucle, la pala, la bola pegada, el lanzamiento, los rebotes en paredes, techo y pala, y la pérdida de bola con vidas y fin. Registrarlo en `PLAYABLE` y `CONTROLS`. Verificación: en `#/jugar/rompe-cristales` la bola rebota y tres bolas perdidas abren "FIN DEL JUEGO".
3. **Cristales y muros.** Crear `lib/games/rompe-cristales/walls.ts` con las tres disposiciones, las colisiones de la bola con los cristales, los cristales duros y los puntos. Verificación: un cristal duro se agrieta y se rompe al segundo golpe.
4. **Chispas, cuota y niveles.** Chispas que caen, captura con la pala, multiplicador, cuota por nivel, bonus, velocidad por nivel y nuevo muro al vaciarse. Verificación: atrapar 5 chispas cambia el HUD a nivel 02 y entra el muro Ondas.
5. **Dibujo y portada.** Arte final de pala, bola, cristales, grietas, chispas, indicadores y destello, y portada final, con la skill `/frontend-design`. Verificación: capturas en `.playwright-screenshots/`.
6. **Cierre.** Borrar con el MCP las puntuaciones de prueba de `rompe-cristales`, previa confirmación del usuario, y marcar la spec como Implementada.

La interfaz se diseña con la skill `/frontend-design`, como indica `CLAUDE.md`, manteniendo la estética CRT/neón.

## Criterios de aceptación

**Integración**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `games` contiene `rompe-rocas`, `pila-neon` y `rompe-cristales`, y el SQL del repo coincide con la migración remota.
- [ ] Los advisors de seguridad no reportan avisos nuevos.
- [ ] La Biblioteca y la Home muestran ROMPE CRISTALES junto a los otros dos juegos, con su portada.
- [ ] El chip ARCADE muestra ROMPE ROCAS y ROMPE CRISTALES.
- [ ] `#/detalle/rompe-cristales` muestra JUGAR AHORA y "SÉ EL PRIMERO EN ENTRAR AL SALÓN DE LA FAMA" sin puntuaciones.
- [ ] El Salón tiene una pestaña ROMPE CRISTALES.
- [ ] Sin variables de Supabase, ROMPE CRISTALES aparece desde el respaldo y se puede jugar.
- [ ] El `aria-label` del canvas usa el texto de `CONTROLS` de `rompe-cristales`.

**Mecánicas**

- [ ] En `#/jugar/rompe-cristales` se ve el juego sin errores en consola, y recargar mantiene la pantalla.
- [ ] La bola empieza pegada a la pala, se mueve con ella y Espacio la lanza; Espacio con la bola en vuelo no hace nada.
- [ ] Golpear la bola con un extremo de la pala la desvía hacia ese lado.
- [ ] El nivel 1 empieza con el muro Diamante de la tabla.
- [ ] Un cristal normal se rompe al primer golpe; uno duro se agrieta en el primero y se rompe en el segundo.
- [ ] Solo los cristales amarillos sueltan chispas.
- [ ] Atrapar una chispa sube el contador "CHISPAS" en 1; una atrapada muestra x2 y dos seguidas, x3; dejar caer una vuelve a x1.
- [ ] Atrapar 5 chispas en el nivel 1 cambia el HUD a nivel 02, muestra "CUOTA COMPLETA" y entra el muro Ondas.
- [ ] Vaciar el muro sin cumplir la cuota hace entrar la siguiente disposición sin cambiar el nivel.
- [ ] Perder la bola resta una vida en el HUD; a la tercera se abre "FIN DEL JUEGO".
- [ ] El canvas no pinta puntuación, vidas ni nivel.

**Reproductor y leaderboard**

- [ ] PAUSA y P detienen la partida y muestran "EN PAUSA"; cambiar de pestaña pausa.
- [ ] Flechas y Espacio no desplazan la página ni activan botones durante la partida.
- [ ] Escribir el nombre en el modal no controla el juego.
- [ ] Guardar crea una fila en `scores` con `game_id = 'rompe-cristales'` que aparece en el Detalle, en el Salón y en la Home.
- [ ] JUGAR DE NUEVO reinicia puntuación, vidas, nivel, muro y multiplicador.
- [ ] Salir de la pantalla detiene el bucle y elimina los listeners.
- [ ] ROMPE ROCAS y PILA NEÓN siguen jugándose igual.
- [ ] A 375px no hay scroll horizontal, y con puntero grueso aparece "NECESITAS TECLADO PARA JUGAR".

## Decisiones

- **Sí:** nombre ROMPE CRISTALES e id `rompe-cristales`, elegidos por el usuario.
- **Sí:** juego original cuyo objetivo es atrapar chispas con la pala para cumplir una cuota por nivel, elegido por el usuario.
- **No:** portar o imitar Arkanoid. No se usan su nombre, su nave-pala, sus sprites, sus sonidos, sus cinco niveles, su puntuación de 10 por bloque ni su curva de velocidad.
- **No:** pala orbital ni muro que avanza; se eligieron las chispas que caen.
- **Sí:** categoría ARCADE y color cyan, elegidos por el usuario.
- **Sí:** solo flechas y Espacio, elegido por el usuario. **No:** ratón ni A/D.
- **Sí:** tres vidas que se pierden al dejar caer la bola, elegido por el usuario. **No:** chispas rojas que quitan vidas.
- **Sí:** cristales normales, duros y de chispa, elegidos por el usuario. **No:** prisma ni blindado.
- **Sí:** al vaciar el muro sin cuota entra otra disposición del mismo nivel, elegido por el usuario.
- **Sí:** tres muros en ciclo y partida sin final, elegido por el usuario. **No:** cinco muros con pantalla de victoria; las puntuaciones toparían en un máximo.
- **Sí:** cuota y multiplicador dentro del canvas, elegido por el usuario.
- **Sí:** fila en `games` por migración y copia en `FALLBACK_GAMES`.
- **Pendiente de revisión:** tamaños y velocidades de pala, bola y chispas; ángulos de rebote; disposiciones de los muros; puntos por cristal, por chispa y bonus de nivel; cuotas; regla del multiplicador; y que las chispas en caída sigan al perder una vida. Son propuestas que el usuario confirma al aprobar.

## Riesgos

| Riesgo                                               | Mitigación                                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| Strict Mode monta el efecto dos veces                | `destroy()` es idempotente y cancela bucle, observer y listeners.            |
| El seed y `FALLBACK_GAMES` divergen                  | Se copian a la vez y se revisan juntos.                                      |
| La bola atraviesa un cristal o la pala con `dt` alto | La bola avanza en subpasos de 8 px como máximo dentro de cada frame.         |
| La bola queda en un bucle casi horizontal            | La componente vertical nunca baja del 30 % de la velocidad.                  |
| La bola rebota dentro de un hueco sin salir          | Un solo cristal por frame y el rebote se decide por el lado de menor solape. |
| La auto-repetición de `keydown` lanza varias veces   | Lanzar ignora `e.repeat` y solo actúa con la bola pegada.                    |

## Qué **no** entra en esta spec

- Sonido, controles táctiles, ratón o mando.
- Potenciadores y cristales prisma o blindados.
- Pantalla de victoria.
- Cambios de contrato o de esquema.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
