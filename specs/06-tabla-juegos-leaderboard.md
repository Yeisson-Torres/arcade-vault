# SPEC 06 — Tabla de juegos y leaderboard con Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 04, SPEC 05
> **Fecha:** 2026-11-30
> **Objetivo:** Migrar el catálogo a una tabla `games` de Supabase y alimentar los leaderboards con una tabla `scores` real, guardando la puntuación al terminar cada partida.

## Por qué existe esta spec

El catálogo, los rankings y la actividad de la Home son datos inventados.
GUARDAR PUNTUACIÓN escribe en `av_scores`, que ninguna pantalla lee.
La SPEC 04 dejó la base de datos y los perfiles; la SPEC 05 dejó el primer juego real.

Sustituye estos puntos de specs anteriores:

- SPEC 01: catálogo de 8 juegos, `seededScores()`, `av_scores`, la simulación del Reproductor y la fila "TU MEJOR MARCA" mock.
- SPEC 02: las listas mock `RECENT_SCORES` y `TOP_PLAYERS`.
- SPEC 04: el guardado del invitado en `av_scores`.
- SPEC 05: los criterios de 9 tarjetas en la Biblioteca, 6 en la Home, guardado en `av_scores` y simulación de los otros 8 juegos.

## Alcance

**Dentro:**

- Migración `create_games_and_scores`, versionada en `supabase/migrations/` y aplicada con el MCP.
- Tabla `games` con una fila: `rompe-rocas`.
- Tabla `scores` con RLS mínima: lectura e inserción públicas, sin modificar ni borrar.
- Vista `game_stats` y función `top_players`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- `lib/catalog.ts` (catálogo) y `lib/scores.ts` (puntuaciones), leídos desde el navegador.
- Biblioteca, Home, Detalle, Reproductor y router alimentados por el catálogo de Supabase.
- Detalle: top 10 del juego, "Mejor global" y "Marcas" reales.
- Salón: pestañas de los juegos del catálogo, top 12 y fila "TU MEJOR MARCA" real.
- Home: 7 últimas puntuaciones y top 5 de jugadores del día.
- Guardado en Supabase desde el modal, con nombre pre-rellenado con `av_player_name`.
- Estados de carga, vacío y error.
- Catálogo local de respaldo con solo ROMPE ROCAS.
- Eliminación de los 8 juegos simulados, la simulación, `seededScores`, `PLAYERS`, `av_scores` y las listas mock de la Home.

**Fuera de alcance (para specs futuras):**

- Migrar los 8 juegos simulados.
- Rutas reales del App Router y Server Components para estos datos.
- Verificación de partidas, tope de puntuación y rate limiting.
- Panel de administración de juegos.
- Realtime: los datos se leen al abrir cada pantalla.
- Paginación.
- Ranking que sume todos los juegos.
- Subir a Supabase lo que haya en `av_scores`.
- Reclamar puntuaciones de invitado al crear una cuenta.
- Cola de envíos sin conexión.
- Tests automatizados.

## Modelo de datos

```sql
-- supabase/migrations/<version>_create_games_and_scores.sql
create table public.games (
  id         text primary key,
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER')),
  cover      text not null,
  color      text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  created_at timestamptz not null default now()
);

create table public.scores (
  id          uuid primary key default gen_random_uuid(),
  game_id     text not null references public.games (id),
  player_name text not null check (player_name ~ '^[A-Z0-9_]{3,10}$'),
  score       integer not null check (score >= 0),
  user_id     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index scores_ranking_idx on public.scores (game_id, score desc, created_at);
create index scores_user_idx on public.scores (user_id);
create index scores_recent_idx on public.scores (created_at desc);

alter table public.games enable row level security;
alter table public.scores enable row level security;

revoke all on public.games, public.scores from anon, authenticated;
grant select on public.games, public.scores to anon, authenticated;
-- El cliente no puede fijar id, user_id ni created_at: los pone la base de datos.
grant insert (game_id, player_name, score) on public.scores to anon, authenticated;

create policy "Juegos de lectura pública"
  on public.games for select to anon, authenticated using (true);

create policy "Puntuaciones de lectura pública"
  on public.scores for select to anon, authenticated using (true);

create policy "Con sesión se usa el nombre del perfil y sin sesión uno libre"
  on public.scores for insert to anon, authenticated
  with check (
    user_id is not distinct from (select auth.uid())
    and case
      when user_id is null then not exists (
        select 1 from public.profiles p where p.username = scores.player_name
      )
      else exists (
        select 1 from public.profiles p
        where p.id = scores.user_id and p.username = scores.player_name
      )
    end
  );

create view public.game_stats with (security_invoker = true) as
  select game_id, max(score) as best, count(*) as total
  from public.scores
  group by game_id;

create function public.top_players(since timestamptz)
returns table (player_name text, score integer)
language sql stable security invoker set search_path = ''
as $$
  select s.player_name, max(s.score)
  from public.scores s
  where s.created_at >= since
  group by s.player_name
  order by 2 desc, min(s.created_at)
  limit 5;
$$;

revoke all on public.game_stats from anon, authenticated;
grant select on public.game_stats to anon, authenticated;
revoke execute on function public.top_players(timestamptz) from public;
grant execute on function public.top_players(timestamptz) to anon, authenticated;
```

El seed de `games` va en la misma migración, con los textos de ROMPE ROCAS que hoy están en `lib/data.ts`.

```ts
// lib/data.ts — sin best ni plays
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER";
export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: GameColor;
}
export const FALLBACK_GAMES: Game[]; // solo rompe-rocas, idéntico al seed
export const CATS: ("TODOS" | Category)[]; // sin VERSUS

// lib/catalog.ts
export function loadGames(): Promise<Game[]>; // nunca rechaza: usa FALLBACK_GAMES si falla

// lib/scores.ts
export interface ScoreRow {
  id: string;
  name: string;
  score: number;
  createdAt: string;
}
export interface GameStats {
  best: number | null;
  total: number;
}
export interface OwnBest {
  rank: number;
  score: number;
  createdAt: string;
}
export interface RecentScore extends ScoreRow {
  gameId: string;
}
export interface TopPlayer {
  name: string;
  score: number;
}
export type SaveScoreError = "invalid_name" | "name_taken" | "unavailable";
export type SaveScoreResult =
  { ok: true } | { ok: false; error: SaveScoreError };

export function loadTop(gameId: string, limit: number): Promise<ScoreRow[]>;
export function loadStats(): Promise<Record<string, GameStats>>;
export function loadOwnBest(gameId: string): Promise<OwnBest | null>;
export function loadRecent(): Promise<RecentScore[]>;
export function loadTopPlayersToday(): Promise<TopPlayer[]>;
export function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult>;

// lib/storage.ts — se eliminan SavedScore y appendScore
export function loadPlayerName(): string | null; // clave "av_player_name"
export function savePlayerName(name: string): void;
```

Textos:

| Situación                  | Texto                                               |
| -------------------------- | --------------------------------------------------- |
| Ranking sin puntuaciones   | `SÉ EL PRIMERO EN ENTRAR AL SALÓN DE LA FAMA`       |
| Actividad de la Home vacía | `AÚN NO HAY PUNTUACIONES`                           |
| Cargando                   | `CARGANDO…`                                         |
| Fallo al leer un ranking   | `> SIN CONEXIÓN CON EL VAULT.` y botón `REINTENTAR` |
| Guardando                  | `GUARDANDO…`                                        |
| `invalid_name`             | `> NOMBRE: 3–10 CARACTERES, A-Z, 0-9 O _.`          |
| `name_taken`               | `> ESE NOMBRE TIENE DUEÑO. INICIA SESIÓN.`          |
| `unavailable`              | `> SIN CONEXIÓN CON EL VAULT. INTÉNTALO DE NUEVO.`  |

Convenciones:

- El catálogo se ordena por `created_at` e `id`.
- El catálogo usa el respaldo si falta la configuración, hay error o no responde en 5 s. Un resultado vacío correcto no activa el respaldo.
- Los rankings se ordenan por `score` descendente; a igual puntuación va antes la más antigua.
- Cada partida guardada es una fila: un jugador puede aparecer varias veces en un ranking.
- En "TOP JUGADORES · HOY" cada nombre aparece una vez, con su mejor marca desde la medianoche local del navegador.
- El rango de "TU MEJOR MARCA" es 1 más las filas de ese juego que van por delante de la mejor marca propia.
- Fechas en formato `dd/mm/aaaa`, en la hora local. La Home usa tiempo relativo ("hace 2 min").
- Al insertar, un error `42501` de Postgres es `name_taken`; un `23514` es `invalid_name`; cualquier otro es `unavailable`.
- La inserción no pide de vuelta la fila creada.
- El detalle técnico de cada error va a `console.error`.

## Plan de implementación

1. **Esquema.** Comprobar con el MCP que solo existe `profiles`, aplicar la migración con su seed y guardar el mismo SQL en `supabase/migrations/` con la versión remota. Verificación: `games` tiene 1 fila, `scores` 0 y los advisors no reportan avisos de seguridad sobre ellas.
2. **Tipos.** Regenerar `lib/supabase/database.types.ts`. Verificación: `npm run build`.
3. **Catálogo.** Crear `lib/catalog.ts` y añadir `FALLBACK_GAMES` a `lib/data.ts`, sin borrar aún `GAMES`. Verificación: `npm run build`.
4. **Puntuaciones.** Crear `lib/scores.ts` y las dos funciones de `av_player_name`. Verificación: `npm run build`.
5. **Conectar catálogo.** `ArcadeApp` carga los juegos al montar y los pasa por props a Home, Biblioteca, Detalle, Salón y Reproductor. `lib/router.ts` deja de leer `GAMES`: acepta cualquier id y `ArcadeApp` reemplaza por la Home los inexistentes cuando el catálogo ha cargado. Verificación: la Biblioteca muestra 1 tarjeta y `#/detalle/caida` lleva a la Home.
6. **Tarjetas y Detalle.** "MEJOR PUNTUACIÓN", "Mejor global" y "Marcas" salen de `loadStats`; el top 10, de `loadTop`. Verificación: con la tabla vacía aparece el estado vacío.
7. **Salón.** Pestañas del catálogo, podio y tabla con `loadTop(id, 12)`, y "TU MEJOR MARCA" con `loadOwnBest`. El podio muestra solo los puestos que existan. Una respuesta de una pestaña anterior se descarta. Verificación: estado vacío sin errores.
8. **Guardado.** Conectar el modal de `GamePlayer` a `saveScore`. Verificación: la marca aparece en el Detalle y en el Salón.
9. **Home.** Conectar ACTIVIDAD EN VIVO a `loadRecent` y `loadTopPlayersToday`. Verificación: aparece la marca del paso 8.
10. **Limpieza.** Eliminar `GAMES`, `PLAYERS`, `seededScores`, la simulación de `GamePlayer`, `SavedScore`, `appendScore`, `RECENT_SCORES`, `TOP_PLAYERS` y el CSS que quede sin uso. Un juego sin motor en `PLAYABLE` muestra "PRÓXIMAMENTE" en vez de JUGAR AHORA, y su `#/jugar/:id` lleva a la Home. Verificación: `npm run lint` y `npm run build`.
11. **Cierre.** Borrar con el MCP las puntuaciones y cuentas de prueba.

La interfaz se diseña con la skill `/frontend-design`, como indica `CLAUDE.md`, manteniendo el aspecto actual. Las capturas van en `.playwright-screenshots/`.

Comportamiento del modal:

- Con sesión, el nombre es el del perfil y el campo no se edita.
- Sin sesión, se pre-rellena con `av_player_name`; si no existe, con "INVITADO".
- Al guardar con éxito sin sesión, se escribe `av_player_name`. Con sesión no se toca.
- Mientras se guarda, el campo y el botón se deshabilitan y JUGAR DE NUEVO y VOLVER AL VAULT también.
- Si falla, se conservan nombre y puntuación y se puede reintentar.

## Criterios de aceptación

**Base de datos**

- [ ] `games` contiene solo `rompe-rocas`, y el SQL del repo coincide con la migración remota.
- [ ] Los advisors de seguridad no reportan avisos sobre los objetos nuevos.
- [ ] Con la clave publishable se leen ambas tablas; modificar o borrar filas es rechazado, con y sin sesión.
- [ ] Insertar en `games` es rechazado, con y sin sesión.
- [ ] Insertar en `scores` indicando `id`, `user_id` o `created_at` es rechazado.
- [ ] Insertar puntuación negativa, nombre "ab" o un `game_id` inexistente es rechazado.
- [ ] Sin sesión, insertar con el nombre de un perfil es rechazado.
- [ ] Con sesión, insertar con un nombre distinto al del perfil es rechazado.

**Catálogo**

- [ ] La Biblioteca y la Home muestran solo ROMPE ROCAS.
- [ ] Los chips son TODOS, ARCADE, PUZZLE y SHOOTER.
- [ ] Recargar en `#/detalle/rompe-rocas` y `#/jugar/rompe-rocas` mantiene la pantalla.
- [ ] `#/detalle/caida` y `#/jugar/caida` llevan a la Home, y el botón atrás no vuelve a ellas.
- [ ] Sin variables o con una URL inalcanzable, ROMPE ROCAS aparece y se puede jugar.

**Leaderboards**

- [ ] Sin puntuaciones, Detalle y Salón muestran "SÉ EL PRIMERO EN ENTRAR AL SALÓN DE LA FAMA".
- [ ] Con 1 o 2 puntuaciones, el podio muestra solo esos puestos y no hay errores en consola.
- [ ] Con más de 12 puntuaciones, el Detalle muestra 10 y el Salón 12, ordenadas.
- [ ] "Mejor global" y "Marcas" coinciden con el máximo y el número de filas de `scores`.
- [ ] Sin puntuaciones, "Mejor global" muestra "—" y "Marcas" 0.
- [ ] Con sesión y marca propia, "TU MEJOR MARCA" muestra rango, puntuación y fecha reales.
- [ ] Sin sesión o sin marca propia, esa fila no aparece.
- [ ] Sin conexión, los rankings muestran el error y REINTENTAR los carga al recuperarla.

**Guardado**

- [ ] Un invitado guarda con nombre libre; la fila tiene `user_id` null y `av_player_name` se actualiza.
- [ ] En la siguiente partida el campo aparece con ese nombre.
- [ ] Con sesión, el campo muestra el nombre del perfil, no se edita y la fila lleva su `user_id`.
- [ ] Un invitado con el nombre de una cuenta ve "> ESE NOMBRE TIENE DUEÑO. INICIA SESIÓN.".
- [ ] "AB" o "A-B-C" muestra el error de nombre sin petición de red.
- [ ] Un doble clic en guardar crea una sola fila.
- [ ] Sin conexión se muestra el error, y reintentar al recuperarla guarda la marca.
- [ ] `av_scores` no se escribe.

**Home y limpieza**

- [ ] La Home muestra como máximo 7 puntuaciones recientes y 5 jugadores de hoy, sin nombres repetidos en el top.
- [ ] `GAMES`, `seededScores`, `PLAYERS`, `appendScore`, `RECENT_SCORES` y `TOP_PLAYERS` no existen en `app`, `components` ni `lib`.
- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] No hay errores ni avisos de hidratación en consola con Supabase disponible.
- [ ] A 375px no hay scroll horizontal en Home, Biblioteca, Detalle, Salón ni el modal, también con error visible.

## Decisiones

- **Sí:** una sola spec para catálogo y leaderboard, sobre la estructura que aportó el usuario.
- **Sí:** seed `rompe-rocas`. **No:** `asteroids`; no existe en este repo y la SPEC 05 decidió no recrearlo.
- **Sí:** mantener el router por hash. **No:** rutas reales ni Server Components; rehacen la navegación y van en otra spec.
- **Sí:** leer e insertar desde el navegador. **No:** Server Action; la base de datos valida cada inserción y la página sigue estática.
- **Sí:** RLS mínima. **No:** tablas abiertas; la clave publishable es pública y cualquiera podría vaciarlas.
- **Sí:** `user_id` con FK a `profiles`, asignado por la base de datos. **No:** siempre null; la autenticación ya existe.
- **Sí:** nombre del perfil fijo con sesión y nombre libre para el invitado, salvo que pertenezca a una cuenta.
- **Sí:** `on delete set null`. Borrar una cuenta conserva sus marcas.
- **Sí:** `best` calculado en consulta. **No:** guardarlo en `games`; exige sincronizarlo.
- **Sí:** "Marcas" cuenta filas de `scores`. **No:** "Partidas"; las no guardadas no se conocen.
- **Sí:** catálogo local de respaldo, decisión del usuario, aunque duplica el seed. **No:** respaldo para rankings.
- **Sí:** error y reintento al guardar. **No:** `av_scores`; ninguna pantalla lo lee.
- **Sí:** Home conectada a `scores`. **No:** mock que cita juegos inexistentes.
- **Sí:** eliminar los 8 juegos simulados y la simulación. No son jugables.
- **Sí:** tipos generados. **No:** `lib/supabase/types.ts` manual; duplicaría el esquema.
- **No:** Realtime, paginación ni verificación de partidas.
- **Pendiente de revisión:** el límite de 5 s, "PRÓXIMAMENTE" en juegos sin motor, quitar VERSUS, aceptar 0 puntos y bloquear el modal mientras guarda son propuestas que el usuario confirma al aprobar.

## Riesgos

| Riesgo                                                | Mitigación                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Puntuaciones falsas o spam con la clave publishable   | Asumido. La base de datos valida forma y nombre; el resto va en una spec de seguridad. |
| Un invitado usa un nombre y otro lo registra después  | Las filas antiguas conservan `user_id` null y no cuentan para "TU MEJOR MARCA".        |
| El seed y `FALLBACK_GAMES` divergen                   | Solo hay un juego; el respaldo debe copiar el seed y se revisa al cambiarlo.           |
| La sesión caduca con el nombre del perfil en pantalla | La inserción se rechaza y el mensaje pide iniciar sesión.                              |
| El envío llega pero la respuesta se pierde            | Reintentar puede duplicar la marca. Asumido.                                           |
| Rutas evaluadas antes de cargar el catálogo           | Se muestra CARGANDO… y solo se redirige con el catálogo resuelto.                      |
| Home y Biblioteca quedan casi vacías con 1 juego      | Asumido. Los juegos nuevos se añaden con una fila y su motor.                          |
| Migración sobre el proyecto remoto, sin entorno local | Es solo aditiva y se revisa el estado antes de aplicarla.                              |

## Qué **no** entra en esta spec

- Migrar los juegos simulados.
- Rutas reales del App Router.
- Verificación de partidas y rate limiting.
- Administración de juegos.
- Realtime y paginación.
- Migrar `av_scores` o reclamar marcas de invitado.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
