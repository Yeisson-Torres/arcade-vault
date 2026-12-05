---
name: nuevo-juego
description: Crea un juego jugable nuevo para Arcade Vault y lo integra en la plataforma (catálogo de Supabase, motor en canvas, HUD, Reproductor y leaderboard), siguiendo el contrato de la SPEC 05 y el modelo de datos de la SPEC 06. Úsala cuando el usuario quiera añadir, crear o integrar un juego, partiendo de una idea propia o de una carpeta de references/started-games.
argument-hint: "idea del juego o carpeta de references/started-games (p. ej. 04-arkanoid)"
allowed-tools: Read, Glob, Grep, Write, Edit, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(npm run build), Bash(npm run lint)
---

# /nuevo-juego — Crear e integrar un juego con leaderboard

## Contexto de la sesión

Fecha de hoy (para la cabecera de la spec):
!`date +%F`

Specs existentes:
!`ls specs/`

Juegos con motor:
!`ls lib/games/`

Referencias disponibles:
!`ls references/started-games/`

Skill `/spec` instalada (método y plantilla de las specs):
!`ls ~/.claude/skills/spec/ ~/.agents/skills/spec/ .claude/skills/spec/ .agents/skills/spec/ 2>/dev/null || true`

---

Esta skill lleva un juego desde la idea hasta estar jugable, en el catálogo y con su
leaderboard. Sigue **Spec Driven Design**: primero se escribe y aprueba la spec, después
se implementa. Las SPEC 05 (`specs/05-juego-rompe-rocas.md`) y 06
(`specs/06-tabla-juegos-leaderboard.md`) son el precedente: léelas antes de empezar.

## La spec se escribe con el método de `/spec`

`/spec` no se puede invocar desde otra skill (`disable-model-invocation`), así que
**lee sus archivos con Read** antes de la Fase 1, en la primera ruta que exista de las
listadas arriba (normalmente `~/.claude/skills/spec/`):

- `SKILL.md` de `/spec`: sus fases 1 a 4, sus reglas para preguntar y para guardar.
- `template.md` de `/spec`: la estructura base y las reglas globales de toda spec.

Aplícalos tal cual en las Fases 1 y 2 de esta skill, con estas adaptaciones:

- `references/plantilla-spec.md` **no sustituye** a `template.md`: lo rellena con el
  contenido propio de un juego (diseño del juego, migración de `games`, `PLAYABLE`,
  criterios de leaderboard). Si chocan, manda la estructura de `template.md` y el
  idioma y los encabezados de las specs existentes del repo.
- La regla de `/spec` "no escribir código y parar tras guardar" se cumple **solo hasta
  que el usuario apruebe la spec**. Con la aprobación, esta skill continúa con la Fase 3.
- La regla de originalidad de abajo es una decisión cerrada: no se reabre en las preguntas.

Si no encuentras la skill `/spec`, avisa al usuario (se instala con
`npx skills@latest add Klerith/fernando-skills`) y sigue con `references/plantilla-spec.md`.

El leaderboard **no necesita código por juego**. La tabla `scores` es común y Detalle,
Salón y Home ya leen por `game_id`. Un juego queda integrado cuando tiene:

1. Fila en `public.games` (sin ella, `scores.game_id` rechaza el guardado por la FK).
2. Copia idéntica en `FALLBACK_GAMES` de `lib/data.ts`.
3. Motor registrado en `PLAYABLE` de `lib/games/index.ts` (sin él sale "PRÓXIMAMENTE").
4. Portada `cover-<id>` en `app/globals.css`.

## Regla de originalidad (obligatoria)

`references/started-games/` contiene clones de juegos comerciales (Asteroids, Tetris,
Arkanoid…). **No se portan ni se recrean**: ni nombre, ni personajes, ni arte, ni sonidos,
ni niveles, ni aspecto, ni constantes copiadas. Aunque el usuario pida "lo más parecido
posible", se diseña un juego original del mismo género, como hizo ROMPE ROCAS con
Asteroids. Detalles en `references/originalidad.md`. Si el usuario insiste en un clon,
explícale la decisión una vez y ofrece la versión original; anótalo en Decisiones.

## Flujo

### Fase 1 — Entender y preguntar (Fases 1 y 2 de `/spec`, sin escribir nada)

1. Haz la Fase 1 de `/spec` (memoria del proyecto y las dos specs más recientes). Lee
   además las SPEC 05 y 06, `lib/games/types.ts` y `lib/games/index.ts`.
2. Si el argumento es una carpeta de referencia, lee su `README.md` y `CLAUDE.md` solo
   para identificar **género y mecánicas** (no el código como fuente).
3. Haz la Fase 2 de `/spec`: bloques de 3 a 5 preguntas con `AskUserQuestion`, tu
   recomendación primero. Además de sus categorías, cubre siempre:
   - Nombre del juego (en mayúsculas, en español) y su `id` kebab-case.
   - Giro original: qué lo hace distinto del clásico (objetivo, recurso, regla de nivel).
   - Categoría (`ARCADE`, `PUZZLE`, `SHOOTER`) y color (`cyan`, `magenta`, `yellow`, `green`).
   - Controles de teclado. P está reservada para la pausa (la gestiona `GamePlayer`).
   - Cómo encaja con el snapshot: si el juego no tiene vidas o niveles, qué se muestra
     (p. ej. `lives: 1`, o el nivel como velocidad). El HUD siempre pinta los tres.
4. Para cuando puedas responder las tres preguntas de cierre de `/spec` sin suponer
   nada. Los valores no discutidos (puntos, tiempos, tamaños) los propones tú y van
   como "Pendiente de revisión" en Decisiones.

### Fase 2 — Escribir y guardar la spec (Fases 3 y 4 de `/spec`)

1. Escribe la spec con la estructura de `template.md` de `/spec`, rellenada con
   `references/plantilla-spec.md`. Si la información está completa, escríbela entera
   sin ir sección por sección, como indica `/spec`.
2. Guárdala según la Fase 4 de `/spec`: `specs/NN-juego-<id>.md` con el siguiente
   número, la fecha del contexto de la sesión, estado `Borrador`, dependencias
   comprobadas y `specs/.spec-config.yml` sin tocar si ya existe.
3. Indica la ruta y **espera a que el usuario la apruebe** antes de tocar código. Si
   prefiere implementarla él con `/spec-impl NN-juego-<id>`, termina aquí.

### Fase 3 — Implementación

Sigue el orden de `references/integracion.md`. Resumen:

1. **Catálogo:** migración `supabase/migrations/<version>_add_game_<id_snake>.sql` con un
   `insert into public.games`, aplicada con `mcp__supabase__apply_migration` y guardada
   en el repo con la versión remota (`mcp__supabase__list_migrations`). Mismo objeto en
   `FALLBACK_GAMES`. Portada CSS. No hace falta regenerar tipos (solo son datos).
2. **Motor:** `lib/games/<id>/engine.ts` (+ `entities.ts`, `levels.ts` si aplica) que
   cumpla `CreateGame`. Usa el esqueleto y las reglas de `references/contrato-motor.md`.
3. **Registro:** añadir el motor a `PLAYABLE` y su texto de controles (ver integración).
4. **Diseño:** carga la skill `frontend-design` para la portada y el arte del canvas,
   como pide `CLAUDE.md`, manteniendo la estética CRT/neón existente.
5. **Verificación:** `npm run build`, `npm run lint` y la lista de comprobación de
   `references/integracion.md` en el navegador (capturas en `.playwright-screenshots/`).
6. **Cierre:** borra con el MCP las puntuaciones de prueba y marca la spec como
   "Implementada".

## Lo que esta skill no hace

- No cambia el contrato `GameEngine` ni el esquema de `scores` sin una spec propia.
- No añade sonido, controles táctiles ni mando (fuera de alcance de la SPEC 05).
- No hace commits ni PRs salvo que el usuario lo pida.
