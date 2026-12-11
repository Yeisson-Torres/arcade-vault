# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is an online retro gaming portal (UI in Spanish) where players compete for the highest scores. It has a landing page, a game library, game detail pages, a canvas game player with per-game leaderboards, a Hall of Fame, an About page with a contact form, and real authentication via Supabase.

## Workflow: Spec Driven Design

Every feature starts as a spec in `specs/NN-slug.md` and is then implemented from it:

- `/spec` writes a new spec; `/spec-impl` implements it step by step (skills from https://github.com/Klerith/fernando-skills, installed with `npx skills@latest add Klerith/fernando-skills`).
- `specs/.spec-config.yml`: `AutoCreateBranch: true` (`/spec-impl` creates the `spec-NN-slug` branch), `AutoCommitSteps: false` (never commit steps unless asked).
- Each spec has a `> **Estado:**` line; mark it `Implementado` when done. Work is merged into `main` through one PR per spec.

Existing specs (all implemented):

| Spec | Topic                                                                   |
| ---- | ----------------------------------------------------------------------- |
| 01   | MVP visual: the 5 screens, ported from `references/resources/templates` |
| 02   | Home landing                                                            |
| 03   | About + contact form sent with Resend                                   |
| 04   | Supabase + real authentication (profiles)                               |
| 05   | ROMPE ROCAS game + the common game engine contract                      |
| 06   | `games` / `scores` tables and leaderboards in Supabase                  |
| 07   | PILA NEÓN game                                                          |
| 08   | ROMPE CRISTALES game                                                    |
| 09   | SERPIENTE game                                                          |

## Project skills

- **`/nuevo-juego`** (`.claude/skills/nuevo-juego/`): creates a new playable game end to end — spec, engine, Supabase catalog migration, fallback catalog, cover, controls and leaderboard. Its `references/` hold the engine contract (`contrato-motor.md`), the integration checklist (`integracion.md`), the spec template (`plantilla-spec.md`) and the originality rules (`originalidad.md`). Use it whenever a game is added.
- **`/frontend-design`**: required for any UI design work (see Styles).
- Games must be original: `references/started-games/` (asteroids, tetris, arkanoid…) are mechanic references only — never copy names, art, levels or look.

## Commands

- `npm run dev` — dev server (Turbopack) at http://localhost:3000
- `npm run build` — production build (also the type check; there is no separate `tsc` script)
- `npm run start` — serve the production build
- `npm run lint` — ESLint 9 flat config (`eslint-config-next` core-web-vitals + typescript + `eslint-config-prettier`)

No test framework is configured. Verify UI changes in the browser (Playwright MCP) instead.

**Hook:** `.claude/hooks/format-and-lint.mjs` runs after every Write/Edit: Prettier `--write` and `eslint --fix` on the edited file (ignores `references/`, `.next/`, `node_modules/`). Unfixable lint errors exit with code 2 and must be fixed.

## Architecture

**Single-page app on one route.** `app/page.tsx` renders `components/ArcadeApp.tsx` (`"use client"`), which owns all state (session user, game catalog) and switches screens with a **hash router**:

- `lib/router.ts` (`parseHash` / `formatHash`) + `lib/useHashRoute.ts`. Routes: `#/` home, `#/biblioteca`, `#/detalle/:id`, `#/jugar/:id`, `#/auth`, `#/salon`, `#/about`. Unknown hashes fall back to Home; unknown game ids (or `jugar` for a game without engine) are redirected by `ArcadeApp` once the catalog loads.
- Screens live in `components/screens/` (`Home`, `Library`, `GameDetail`, `GamePlayer`, `HallOfFame`, `Auth`, `About`); shared pieces in `components/` (`Nav`, `Footer`, `GameCard`, `Loading`, `LoadError`, `EmptyRanking`) and subfolders `home/`, `about/`, `games/`.
- Static content: `lib/homeData.ts`, `lib/aboutData.ts`. Helpers: `lib/format.ts`, `lib/useReveal.ts`, `lib/useVaultData.ts`.

**Games** (`lib/games/`):

- Contract in `lib/games/types.ts`: `CreateGame(canvas, onChange) => GameEngine` with `start / setPaused / restart / end / destroy` (destroy idempotent), reporting `GameSnapshot { score, lives, level, over }`.
- Each game is a folder `lib/games/<id>/` with `engine.ts` plus its own modules (levels, entities, pieces…). Implemented: `rompe-rocas`, `pila-neon`, `rompe-cristales`, `serpiente`.
- `lib/games/index.ts` registers them in `PLAYABLE` (id → factory) and `CONTROLS` (id → controls text for the canvas `aria-label`). Catalog games missing from `PLAYABLE` show "PRÓXIMAMENTE".
- `components/games/GameCanvas.tsx` mounts the engine; `GamePlayer` renders the HUD, pause, game over and score submission.
- Covers are pure CSS classes `.cover-<id>` in `app/globals.css`.

**Data layer (Supabase + fallbacks):**

- Clients in `lib/supabase/`: `client.ts` (browser), `server.ts` (Server Actions, per request), `proxy.ts` (`updateSession`, used by root `proxy.ts` — Next 16's replacement for middleware), `config.ts`, `database.types.ts` (generated types; regenerate after migrations with the Supabase MCP `generate_typescript_types`).
- `getSupabaseConfig()` returns `null` without env vars → the app runs in **mock mode** (localStorage session via `lib/storage.ts`, `FALLBACK_GAMES` catalog). Mock is only for missing config, never for network errors.
- `lib/catalog.ts` `loadGames()`: reads `games` with a 5 s timeout, falls back to `FALLBACK_GAMES` in `lib/data.ts` (keep it in sync with the seed migrations). Never rejects.
- `lib/scores.ts`: leaderboards, stats (`game_stats` view), recent scores, `top_players` RPC and `saveScore` (never rejects; guests pick a free name, logged-in users use their profile username).
- Auth: `lib/auth.ts` (shared validation, no secrets), `app/actions/auth.ts` (Server Actions), `lib/session.ts` (client façade choosing Supabase vs mock). Username format `^[A-Z0-9_]{3,10}$`.
- Contact: `lib/contact.ts` + `app/actions/contact.ts` (Resend, honeypot field `website`; env read at call time).
- Schema in `supabase/migrations/`: `profiles` (filled by `on_auth_user_created` trigger), `games`, `scores` with RLS (public read, controlled insert), plus one `add_game_<id>` migration per game. Supabase MCP is configured in `.mcp.json`; inspect tables before changing schema.

**Environment** (`.env.local`, template in `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`. Read `process.env.NEXT_PUBLIC_*` literally so Next inlines them.

## Stack and non-default configuration

- **Next.js 16.4 (App Router) + React 19.3 + TypeScript.** Per AGENTS.md, APIs differ from older Next.js — check `node_modules/next/dist/docs/` (`01-app`, `03-architecture`, …) before writing Next-specific code.
- `next.config.ts` enables options that change how code must be written:
  - `cacheComponents: true` — Cache Components model (`"use cache"`, dynamic data must be inside `<Suspense>`); read the docs before fetching data or using request APIs in components.
  - `partialPrefetching: true` and `experimental.agentFeedback: true`.
  - Tailwind is wired through a Turbopack rule (`@tailwindcss/turbopack` loader for `*.css`), not PostCSS — there is no `postcss.config`.
- **Tailwind CSS v4**: configured CSS-first in `app/globals.css`; there is no `tailwind.config` file. Most styling is hand-written `av-*` classes and theme tokens in `globals.css` (ported from the reference template).
- Fonts (`app/layout.tsx`, `next/font/google`): Press Start 2P, JetBrains Mono, Courier Prime.
- Layouts/pages use the generated global types (e.g. `LayoutProps<"/">`) rather than hand-written prop types.
- Import alias: `@/*` maps to the repo root.
- Code comments and UI text are in Spanish.
- `references/` holds design templates and starter games: not project code (ignored by ESLint, Prettier and the hook). `demos/` is a scratch file.

#Styles

Usa siempre /frontend-design para diseñar la interfaz de usuario.

## Playwright

Guarda todas las capturas de pantalla de Playwright en `.playwright-screenshots/` (por ejemplo, `filename: ".playwright-screenshots/home-1280.png"` en `browser_take_screenshot`). No uses `.playwright-mcp/` ni otras carpetas para las capturas.
