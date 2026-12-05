# Integración en la plataforma

Orden recomendado. Verifica cada paso antes del siguiente.

## 1. Catálogo en Supabase

1. Comprueba el estado con `mcp__supabase__list_tables` y `mcp__supabase__execute_sql`
   (`select id from public.games`). Si el `id` ya existe, para y pregunta.
2. Aplica con `mcp__supabase__apply_migration`, nombre `add_game_<id_snake>`:

   ```sql
   insert into public.games (id, title, short, long, cat, cover, color)
   values ('<id>', '<TÍTULO>', '<short>', '<long>', '<CAT>', 'cover-<id>', '<color>');
   ```

   Restricciones de la tabla: `cat` ∈ ARCADE/PUZZLE/SHOOTER, `color` ∈
   cyan/magenta/yellow/green. Si necesitas otro valor, cambia el `check` en una spec.
3. Lee la versión con `mcp__supabase__list_migrations` y guarda el mismo SQL en
   `supabase/migrations/<version>_add_game_<id_snake>.sql`, con una cabecera de
   comentario que cite la spec.
4. `mcp__supabase__get_advisors` (security): sin avisos nuevos.

El catálogo se ordena por `created_at`: el juego nuevo aparece al final.

## 2. Respaldo local

Añade a `FALLBACK_GAMES` en `lib/data.ts` un objeto **idéntico** a la fila insertada.
Si divergen, el riesgo está documentado en la SPEC 06.

## 3. Portada

Clase `.cover-<id>` en `app/globals.css`, junto a `.cover-rompe-rocas`. Solo CSS
(gradientes, `clip-path`, `::before`/`::after`), sin imágenes, con la paleta neón
(`var(--cyan)`, etc.). Diséñala con la skill `frontend-design`.

## 4. Motor

`lib/games/<id>/engine.ts` según `contrato-motor.md`. Divide en `entities.ts` y
`levels.ts` cuando el archivo crezca, como en `lib/games/rompe-rocas/`.

## 5. Registro y texto de controles

- `lib/games/index.ts`: `"<id>": create<Nombre>,` en `PLAYABLE`. Con eso, Detalle
  muestra JUGAR AHORA y `ArcadeApp` permite `#/jugar/<id>`.
- `components/screens/GamePlayer.tsx` pasa a `GameCanvas` un `label` de accesibilidad con
  los controles **de ROMPE ROCAS escritos a mano**. Si aún es así, generalízalo una vez:
  exporta en `lib/games/index.ts` un `CONTROLS: Record<string, string | undefined>` con
  el texto de cada juego y úsalo en `GamePlayer` (`CONTROLS[game.id] ?? game.title`).
  Revisa también si hay otros textos de ROMPE ROCAS fijos en `GamePlayer`.

## 6. Leaderboard

No requiere código: `saveScore({ gameId, … })`, `loadTop`, `loadStats`, `loadOwnBest`,
`loadRecent` y `loadTopPlayersToday` (`lib/scores.ts`) funcionan con cualquier `game_id`
de `games`. El Salón crea la pestaña a partir del catálogo.

## 7. Verificación

- `npm run build` y `npm run lint` sin errores.
- La Biblioteca y la Home muestran el juego nuevo con su portada; ROMPE ROCAS sigue igual.
- `#/detalle/<id>` muestra "SÉ EL PRIMERO EN ENTRAR AL SALÓN DE LA FAMA" y JUGAR AHORA.
- `#/jugar/<id>` muestra el juego sin errores en consola; recargar mantiene la pantalla.
- El HUD refleja puntuación, vidas y nivel reales.
- P y PAUSA muestran "EN PAUSA"; cambiar de pestaña pausa.
- Flechas y Espacio no desplazan la página ni pulsan botones; escribir el nombre en el
  modal no controla el juego.
- FIN DEL JUEGO → guardar crea una fila en `scores` con `game_id = '<id>'`; aparece en
  el Detalle, en la pestaña del Salón y en la actividad de la Home.
- JUGAR DE NUEVO reinicia puntuación, vidas y nivel.
- Salir de la pantalla detiene el bucle (sin `requestAnimationFrame` activos).
- Sin variables de Supabase el juego aparece (respaldo) y se puede jugar.
- A 375px no hay scroll horizontal; con puntero grueso aparece "NECESITAS TECLADO PARA JUGAR".
- Capturas en `.playwright-screenshots/`.

## 8. Cierre

Borra con `mcp__supabase__execute_sql` las filas de prueba de `scores` del juego
(confírmalo con el usuario antes) y marca la spec como "Implementada".
