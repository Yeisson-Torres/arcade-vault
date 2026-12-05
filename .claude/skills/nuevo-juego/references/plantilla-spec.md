<!--
Complemento de juego para el `template.md` de la skill /spec.
La estructura, el orden de secciones y las reglas globales vienen de `template.md`.
Aquí solo está el contenido específico de un juego de Arcade Vault.
Si chocan, manda `template.md` y las convenciones de las specs existentes en specs/.
No se copia literal: se rellena con lo decidido en las preguntas.
-->

# SPEC NN — Juego <TÍTULO>

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** <AAAA-MM-DD>
> **Objetivo:** Crear <TÍTULO>, un juego original de <género> en canvas, añadirlo al catálogo de Supabase y conectarlo al Reproductor y al leaderboard.

## Por qué existe esta spec

<Qué aporta al Vault.>
<Si parte de una referencia:> Usa mecánicas del género (<lista>), con aspecto, reglas y
niveles propios. `references/started-games/<carpeta>` no se porta ni se usa como fuente
de código, arte o valores.

## Alcance

**Dentro:**

- Motor en TypeScript sin dependencias, en `lib/games/<id>/`, con el contrato `GameEngine`.
- Fila `<id>` en `public.games` mediante la migración `add_game_<id_snake>`.
- Copia en `FALLBACK_GAMES` y portada `cover-<id>` en `app/globals.css`.
- Registro en `PLAYABLE` y texto de controles.
- Puntuaciones en `scores` con el leaderboard existente.

**Fuera de alcance (para specs futuras):**

- Sonido, controles táctiles y mando.
- Cambios en el contrato `GameEngine` o en el esquema de `scores`.
- Tests automatizados.

## Diseño del juego

**Espacio.** <Tamaño del mundo, bordes.>

**Jugador.** <Aspecto y comportamiento.>

**Controles.** <Teclas. P pausa.>

**<Elementos>.** <Tabla de tipos, tamaños, colores, puntos, efectos.>

**Puntuación.** <Cómo se gana.>

**Niveles.** <Regla de avance y tabla.>

**Vidas / fin.** <Cómo se pierde. Qué valen `lives` y `level` en el HUD.>

**Dentro del canvas** solo se muestra <indicadores propios>. Puntuación, vidas y nivel viven en el HUD.

## Modelo de datos

```sql
-- supabase/migrations/<version>_add_game_<id_snake>.sql
insert into public.games (id, title, short, long, cat, cover, color)
values ('<id>', '<TÍTULO>', '<short>', '<long>', '<CAT>', 'cover-<id>', '<color>');
```

```ts
// lib/games/index.ts
export const PLAYABLE = { "rompe-rocas": createRompeRocas, "<id>": create<Nombre> };
```

Convenciones: coordenadas arriba a la izquierda, px/s, `dt` ≤ 50 ms, `onChange` solo con cambios.

## Plan de implementación

1. Migración, `FALLBACK_GAMES` y portada. Verificación: aparece la tarjeta y su Detalle con estado vacío.
2. Motor con bucle, jugador y entrada; registro en `PLAYABLE`. Verificación: el jugador se mueve en `#/jugar/<id>`.
3. <Pasos de mecánicas, uno por bloque verificable.>
4. Niveles. Verificación: <condición> cambia el HUD de nivel.
5. Vidas y fin. Verificación: se abre "FIN DEL JUEGO".
6. Guardado y leaderboard. Verificación: la marca aparece en Detalle, Salón y Home.

La interfaz se diseña con la skill `/frontend-design`, como indica `CLAUDE.md`.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `games` contiene `<id>` y el SQL del repo coincide con la migración remota.
- [ ] La Biblioteca y la Home muestran <TÍTULO> junto a los juegos existentes.
- [ ] En `#/jugar/<id>` se ve el juego sin errores en consola.
- [ ] <Criterios de cada mecánica.>
- [ ] PAUSA y P detienen la partida; cambiar de pestaña pausa.
- [ ] Flechas y Espacio no desplazan la página ni activan botones; el modal no controla el juego.
- [ ] Guardar crea una fila en `scores` con `game_id = '<id>'` que aparece en Detalle, Salón y Home.
- [ ] JUGAR DE NUEVO reinicia puntuación, vidas y nivel.
- [ ] Salir de la pantalla detiene el bucle y elimina los listeners.
- [ ] Sin Supabase, el juego aparece desde el respaldo y se puede jugar.
- [ ] Con puntero grueso aparece "NECESITAS TECLADO PARA JUGAR".

## Decisiones

- **Sí:** nombre <TÍTULO>, elegido por el usuario.
- **Sí:** juego original con <elementos propios>.
- **No:** portar o imitar <clásico>.
- **Sí:** fila en `games` por migración y copia en `FALLBACK_GAMES`.
- **Pendiente de revisión:** <valores propuestos no discutidos>.

## Riesgos

| Riesgo                          | Mitigación                                   |
| ------------------------------- | -------------------------------------------- |
| Strict Mode monta el efecto dos veces | `destroy()` es idempotente.            |
| El seed y `FALLBACK_GAMES` divergen   | Se copian a la vez y se revisan juntos. |
| <Riesgo propio del juego>       | <Mitigación>                                 |

## Qué **no** entra en esta spec

- Sonido, controles táctiles o mando.
- Cambios de contrato o de esquema.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
