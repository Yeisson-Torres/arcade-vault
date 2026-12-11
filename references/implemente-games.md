# Juegos implementados en Arcade Vault

> Fuente: tabla `games` de Supabase (y vista `game_stats`), consultada el 2026-12-11.
> Los cuatro juegos del catálogo tienen motor registrado en `lib/games/index.ts` (`PLAYABLE`).

| # | Juego | ID | Categoría | Color | Spec | Añadido |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ROMPE ROCAS | `rompe-rocas` | ARCADE | green | [SPEC 05](../specs/05-juego-rompe-rocas.md) | 2026-11-30 |
| 2 | PILA NEÓN | `pila-neon` | PUZZLE | magenta | [SPEC 07](../specs/07-juego-pila-neon.md) | 2026-12-05 |
| 3 | ROMPE CRISTALES | `rompe-cristales` | ARCADE | cyan | [SPEC 08](../specs/08-juego-rompe-cristales.md) | 2026-12-10 |
| 4 | SERPIENTE | `serpiente` | ARCADE | yellow | [SPEC 09](../specs/09-juego-serpiente.md) | 2026-12-11 |

---

## 1. ROMPE ROCAS

- **ID:** `rompe-rocas` · **Categoría:** ARCADE · **Color:** green · **Portada:** `.cover-rompe-rocas`
- **Resumen:** Rompe rocas, caza gemas y encadena.
- **Descripción:** Pilota un dron minero por un cinturón sin bordes. Parte las rocas hasta liberar sus gemas y recógelas antes de que se apaguen. Encadena para multiplicar, y no te acerques a las rojas.
- **Controles:** flechas para girar y propulsar, Espacio para disparar, P para pausar.
- **Motor:** `lib/games/rompe-rocas/` (`engine.ts`, `entities.ts`, `levels.ts`)
- **Spec:** `specs/05-juego-rompe-rocas.md`
- **Puntuaciones:** 1 partida guardada · récord 835

## 2. PILA NEÓN

- **ID:** `pila-neon` · **Categoría:** PUZZLE · **Color:** magenta · **Portada:** `.cover-pila-neon`
- **Resumen:** Apila piezas, libera núcleos y encadena.
- **Descripción:** Encaja piezas de tres y cinco bloques en un pozo de neón. Completa filas para liberar los núcleos de energía que traen dentro y cumplir la cuota de cada nivel. Encadena limpiezas para multiplicar, y no dejes que la pila desborde.
- **Controles:** flechas para mover, girar y bajar, Espacio para soltar, P para pausar.
- **Motor:** `lib/games/pila-neon/` (`engine.ts`, `pieces.ts`)
- **Spec:** `specs/07-juego-pila-neon.md`
- **Migración:** `supabase/migrations/20261205184917_add_game_pila_neon.sql`
- **Puntuaciones:** 1 partida guardada · récord 378

## 3. ROMPE CRISTALES

- **ID:** `rompe-cristales` · **Categoría:** ARCADE · **Color:** cyan · **Portada:** `.cover-rompe-cristales`
- **Resumen:** Quiebra cristales, atrapa chispas y encadena.
- **Descripción:** Rebota la bola contra un muro de cristales de neón. Los cristales dorados sueltan chispas al romperse: atrápalas con la pala antes de que toquen el suelo para cumplir la cuota de cada nivel. Encadena capturas para multiplicar, y no dejes caer la bola.
- **Controles:** flechas para mover la pala, Espacio para lanzar la bola, P para pausar.
- **Motor:** `lib/games/rompe-cristales/` (`engine.ts`, `walls.ts`)
- **Spec:** `specs/08-juego-rompe-cristales.md`
- **Migración:** `supabase/migrations/20261210174935_add_game_rompe_cristales.sql`
- **Puntuaciones:** sin partidas guardadas todavía

## 4. SERPIENTE

- **ID:** `serpiente` · **Categoría:** ARCADE · **Color:** yellow · **Portada:** `.cover-serpiente`
- **Resumen:** Cumple pedidos de fruta sin morderte la cola.
- **Descripción:** Guía una serpiente de neón por un tablero sin bordes y come las frutas que pide cada pedido. Completa el pedido para subir de nivel, atrapa la fruta dorada para acortar la cola y mantén Espacio para correr y doblar los puntos. Cuidado con los bloques y con tu propia estela.
- **Controles:** flechas para girar, mantén Espacio para acelerar, P para pausar.
- **Motor:** `lib/games/serpiente/` (`engine.ts`, `fruits.ts`, `levels.ts`)
- **Spec:** `specs/09-juego-serpiente.md`
- **Migración:** `supabase/migrations/20261211161552_add_game_serpiente.sql`
- **Puntuaciones:** 1 partida guardada · récord 1635

---

## Cómo añadir un juego nuevo

Usa la skill `/nuevo-juego`: escribe la spec, crea el motor en `lib/games/<id>/`, lo registra en `PLAYABLE` y `CONTROLS`, añade la migración `add_game_<id>`, la entrada en `FALLBACK_GAMES` (`lib/data.ts`) y la portada `.cover-<id>` en `app/globals.css`.
