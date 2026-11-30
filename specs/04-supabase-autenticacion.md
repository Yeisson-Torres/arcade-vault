# SPEC 04 — Supabase y autenticación real

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 03
> **Fecha:** 2026-11-29
> **Objetivo:** Conectar la aplicación Next.js a Supabase y sustituir la sesión mock por registro, inicio y cierre de sesión reales con correo y contraseña, con un perfil de usuario único.

## Por qué existe esta spec

Desde la SPEC 01 la sesión es mock: cualquier nombre vale y se guarda en `localStorage` (`av_user`).
El servidor MCP de Supabase ya está configurado en `.mcp.json` y el proyecto remoto está vacío (sin tablas ni migraciones).
Esta spec introduce la primera base de datos del proyecto, así que fija cómo se conectan cliente y servidor, cómo se versiona el esquema y cómo se refresca la sesión.
Las puntuaciones y el catálogo quedan fuera a propósito: cada uno es una spec propia que se apoya en esta.

Sustituye de la SPEC 01 los criterios sobre enviar el formulario de Acceso con "px_kai", el borrado de `av_user` al pulsar el botón del Nav y el campo "Correo electrónico" oculto en INICIAR SESIÓN. En modo mock (ver abajo) `av_user` sigue funcionando.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, documentadas en `.env.example`.
- Clientes de Supabase para navegador, servidor y proxy en `lib/supabase/`.
- `proxy.ts` en la raíz, que refresca el token de sesión con `getClaims()`.
- Migración SQL versionada en `supabase/migrations/` y aplicada al proyecto remoto con el MCP.
- Tabla `public.profiles` con RLS y un trigger que la rellena al registrarse.
- Tipos TypeScript generados desde el esquema.
- Server Actions `signIn`, `signUp` y `signOut` en `app/actions/auth.ts`.
- Pantalla de Acceso:
  - INICIAR SESIÓN pide correo y contraseña.
  - CREAR CUENTA pide usuario, correo y contraseña, e inicia sesión al instante.
  - Mensaje de error en la tarjeta, sacudida y estado "CONECTANDO…".
  - GOOGLE y GITHUB visibles, deshabilitados y con el aviso "PRÓXIMAMENTE".
- Sesión persistente al recargar, leída al montar en `ArcadeApp`.
- `#/auth` con sesión activa redirige a `#/biblioteca`.
- "JUGAR COMO INVITADO" solo navega a la Biblioteca; deja de cerrar la sesión.
- Panel móvil del Nav: con sesión, "Cuenta" pasa a ser "Cerrar sesión".
- Modo mock de respaldo cuando falta alguna de las dos variables de Supabase.

**Fuera de alcance (para specs futuras):**

- Puntuaciones en base de datos y leaderboards reales. `av_scores` sigue igual.
- Catálogo de juegos en base de datos. `GAMES` sigue en `lib/data.ts`.
- Confirmación de correo, recuperación de contraseña y SMTP propio.
- OAuth con Google o GitHub.
- Edición del perfil, cambio de usuario, avatar o pantalla de cuenta.
- Borrado de cuenta.
- Restringir pantallas o acciones a usuarios con sesión: el invitado puede hacer todo lo que hace hoy.
- Sincronizar en vivo la sesión entre pestañas.
- Migrar `av_user` o `av_scores` a Supabase.
- Rate limiting propio o CAPTCHA (se usan los límites de Supabase Auth).
- Rutas reales del App Router.
- Supabase CLI, stack local con Docker y tests automatizados.

## Modelo de datos

```sql
-- supabase/migrations/<version>_create_profiles.sql
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[A-Z0-9_]{3,10}$'),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;

create policy "Perfiles de lectura pública"
  on public.profiles for select
  to anon, authenticated
  using (true);
-- Sin políticas de insert, update ni delete: solo escribe el trigger.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, upper(trim(new.raw_user_meta_data ->> 'username')));
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

Si el usuario está ocupado o no es válido, el trigger falla y el registro completo se revierte: no quedan cuentas sin perfil.

```ts
// lib/auth.ts — tipos y validación compartidos por cliente y servidor (sin dependencias)
export interface SignInInput {
  email: string;
  password: string;
}
export interface SignUpInput extends SignInInput {
  username: string;
}

export type AuthErrorCode =
  | "invalid_email"
  | "invalid_username"
  | "weak_password"
  | "invalid_credentials"
  | "username_taken"
  | "email_taken"
  | "rate_limited"
  | "not_configured"
  | "unavailable";

export type AuthResult =
  | { ok: true; user: User } // User de lib/storage.ts: { name }
  | { ok: false; error: AuthErrorCode };

export type SignOutResult = { ok: true } | { ok: false; error: AuthErrorCode };

export const AUTH_LIMITS = {
  username: { min: 3, max: 10 },
  email: 254,
  password: { min: 8, max: 72 },
} as const;

// normalizeUsername(" px_kai ")          -> "PX_KAI"
// validateSignIn(input) / validateSignUp(input)
//   -> { ok: true; data } | { ok: false; error: AuthErrorCode }
// mockNameFromEmail("px_kai@vault.gg")   -> "PX_KAI"
// mockNameFromEmail("***@vault.gg")      -> "PLAYER1"
```

```ts
// app/actions/auth.ts
"use server";
export async function signIn(input: SignInInput): Promise<AuthResult>;
export async function signUp(input: SignUpInput): Promise<AuthResult>;
export async function signOut(): Promise<SignOutResult>;
```

```ts
// lib/supabase/config.ts     getSupabaseConfig(): { url: string; key: string } | null
// lib/supabase/client.ts     createClient() para el navegador, tipado con Database
// lib/supabase/server.ts     createClient() asíncrono con cookies(), tipado con Database
// lib/supabase/proxy.ts      updateSession(request)
// lib/supabase/database.types.ts   generado, no se edita a mano

// lib/session.ts — fachada de cliente; único punto que decide entre Supabase y mock
export function loadSession(): Promise<User | null>;
export function login(input: SignInInput): Promise<AuthResult>;
export function register(input: SignUpInput): Promise<AuthResult>;
export function logout(): Promise<SignOutResult>;
```

```bash
# .env.example (se añaden, sin valores)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Mensajes de error en la tarjeta:

| Código                          | Texto                                              |
| ------------------------------- | -------------------------------------------------- |
| `invalid_email`                 | `> CORREO NO VÁLIDO.`                              |
| `invalid_username`              | `> USUARIO: 3–10 CARACTERES, A-Z, 0-9 O _.`        |
| `weak_password`                 | `> CONTRASEÑA NO VÁLIDA: ENTRE 8 Y 72 CARACTERES.` |
| `invalid_credentials`           | `> CREDENCIALES NO VÁLIDAS.`                       |
| `username_taken`                | `> ESE USUARIO YA ESTÁ OCUPADO.`                   |
| `email_taken`                   | `> ESE CORREO YA TIENE CUENTA.`                    |
| `rate_limited`                  | `> DEMASIADOS INTENTOS. ESPERA UN MOMENTO.`        |
| `not_configured`, `unavailable` | `> SIN CONEXIÓN CON EL VAULT. INTÉNTALO DE NUEVO.` |

Convenciones:

- El usuario se guarda siempre en mayúsculas; `px_kai` y `PX_KAI` son el mismo.
- INICIAR SESIÓN no exige la longitud mínima de contraseña, solo que no esté vacía; una vacía devuelve `invalid_credentials`.
- La contraseña nunca se recorta, registra ni guarda en `localStorage`.
- La UI no muestra el detalle técnico del error; va a `console.error` en el servidor, sin correo ni contraseña.
- El servidor usa `getClaims()`, nunca `getSession()`, para identificar al usuario.
- No se usa ninguna clave secreta (`sb_secret_…` o `service_role`).

Modo mock:

- Se activa solo si falta alguna de las dos variables, en cualquier entorno, con un `console.warn` en el navegador.
- Si Supabase está configurado pero no responde, se muestra `unavailable`; nunca se usa el mock.
- `login` acepta cualquier contraseña no vacía y usa la parte local del correo como nombre. `register` usa el usuario escrito. Ambos pasan la misma validación de formato.
- Guarda y lee `av_user` con `lib/storage.ts`. Con Supabase configurado, `av_user` no se lee, escribe ni borra.

## Plan de implementación

Antes de escribir código de Next se consultan `proxy.md`, `server-actions.md` y `authentication-with-cache-components.md` en `node_modules/next/dist/docs/`.

1. **Configuración manual (usuario).** En el dashboard de Supabase: desactivar "Confirm email" y fijar en 8 la longitud mínima de contraseña. Añadir a `.env.local` la URL del proyecto y la clave publishable. Verificación: el usuario confirma ambos ajustes.
2. Instalar `@supabase/supabase-js` y `@supabase/ssr`. Añadir las variables a `.env.example`. Verificación: `npm run build` pasa.
3. Comprobar con el MCP que el esquema sigue vacío, aplicar la migración `create_profiles` y guardar el mismo SQL en `supabase/migrations/` con la versión que devuelva el historial remoto. Verificación: `list_tables` muestra `profiles` con RLS y los advisors de seguridad no reportan avisos sobre ella ni sobre la función.
4. Generar los tipos con el MCP en `lib/supabase/database.types.ts`. Crear `config.ts`, `client.ts` y `server.ts`. Verificación: `npm run build` pasa.
5. Crear `lib/supabase/proxy.ts` y `proxy.ts`, con un matcher que excluya estáticos e imágenes. Sin configuración, la petición pasa sin tocar; si Supabase falla, la página se sirve igual. Verificación: la app carga con y sin las variables.
6. Crear `lib/auth.ts` con tipos, límites, normalización y validación.
7. Crear `app/actions/auth.ts`. `signUp` comprueba antes si el usuario está libre; si `auth.signUp` falla por el trigger, lo vuelve a comprobar para devolver `username_taken` o `unavailable`. `signIn` lee el nombre en `profiles`; si no hay perfil, cierra la sesión y devuelve `unavailable`. `signOut` usa el alcance `local`. Verificación: `npm run build` pasa.
8. Crear `lib/session.ts` con las cuatro funciones y la rama mock.
9. Conectar `ArcadeApp` a `lib/session.ts`: cargar la sesión al montar, ignorar esa carga si el usuario ya inició o cerró sesión entretanto, y redirigir `#/auth` a `#/biblioteca` cuando haya usuario. Añadir a `lib/useHashRoute.ts` una navegación que reemplace la entrada del historial, para que el botón atrás no entre en bucle. Verificación: recargar conserva la sesión.
10. Rehacer el formulario de `components/screens/Auth.tsx`: campos por pestaña, error con `role="alert"`, sacudida, estado "CONECTANDO…", botones sociales deshabilitados y botón de invitado. Añadir a `app/globals.css` solo las reglas que falten. Cambiar de pestaña borra el error.
11. Actualizar `components/Nav.tsx`: el botón del usuario y "Cerrar sesión" del panel móvil llaman a `logout`. Si falla, la sesión visible se mantiene y el error va a `console.error`.
12. Comprobar los criterios con el navegador, borrar las cuentas de prueba y dejar `npm run lint` y `npm run build` sin errores.

Al construir la UI se usa la skill `/frontend-design`, como indica `CLAUDE.md`, manteniendo la fidelidad visual a la plantilla. Las capturas van en `.playwright-screenshots/`.

## Criterios de aceptación

**Base**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] Abrir la app no genera errores ni avisos de hidratación en consola.
- [ ] El SQL de `supabase/migrations/` coincide con la migración registrada en el proyecto remoto.
- [ ] Los advisors de seguridad no reportan avisos sobre `profiles` ni `handle_new_user`.
- [ ] Con la clave publishable se puede leer `profiles`; insertar, actualizar o borrar es rechazado, con y sin sesión.
- [ ] No aparece ninguna clave `sb_secret_` ni `service_role` en el código ni en `.next/static/`.
- [ ] `.env.example` tiene las dos variables sin valores y `.env.local` no aparece en `git status`.

**Registro**

- [ ] Crear una cuenta con "px_kai" crea la fila `PX_KAI` en `profiles`, inicia sesión, lleva a `#/biblioteca` y el Nav muestra "PX_KAI ▾".
- [ ] Registrar "Px_Kai" con otro correo muestra "> ESE USUARIO YA ESTÁ OCUPADO." y no crea ningún usuario en `auth.users`.
- [ ] Registrar un correo existente con otro usuario muestra "> ESE CORREO YA TIENE CUENTA.".
- [ ] "ab", "once_letras" y "con-guion" muestran el error de usuario sin llamar al servidor.
- [ ] Una contraseña de 7 caracteres muestra el error de contraseña sin llamar al servidor.
- [ ] Llamar a `signUp` directamente con datos no válidos devuelve el código correspondiente y no crea la cuenta.

**Sesión**

- [ ] INICIAR SESIÓN muestra correo y contraseña; CREAR CUENTA añade usuario.
- [ ] Iniciar sesión con credenciales correctas lleva a `#/biblioteca` y el Nav muestra el usuario.
- [ ] Una contraseña incorrecta muestra "> CREDENCIALES NO VÁLIDAS.", sacude el formulario y conserva lo escrito.
- [ ] Durante el envío el botón muestra "CONECTANDO…", está deshabilitado y los campos no se pueden editar.
- [ ] Recargar con sesión mantiene el usuario en el Nav.
- [ ] Pulsar "PX_KAI ▾" o "Cerrar sesión" del panel móvil cierra la sesión; tras recargar sigue cerrada.
- [ ] Abrir `#/auth` con sesión lleva a `#/biblioteca` y el botón atrás no vuelve a `#/auth`.
- [ ] Con sesión, el Salón muestra la fila "TU MEJOR MARCA" con el nombre del perfil.

**Invitado y botones sociales**

- [ ] Sin sesión se puede abrir cada pantalla, jugar y guardar en `av_scores`.
- [ ] "JUGAR COMO INVITADO" lleva a `#/biblioteca`.
- [ ] GOOGLE y GITHUB están deshabilitados y muestran "PRÓXIMAMENTE".

**Modo mock y fallos**

- [ ] Sin alguna de las variables, la app compila y carga, y la consola muestra un solo aviso de modo mock.
- [ ] En modo mock, iniciar sesión con "px_kai@vault.gg" muestra "PX_KAI ▾", guarda `av_user` y sobrevive a la recarga; cerrar sesión borra `av_user`.
- [ ] Con Supabase configurado, un `av_user` previo no inicia sesión.
- [ ] Con una URL de Supabase inalcanzable, la app carga e iniciar sesión muestra "> SIN CONEXIÓN CON EL VAULT. INTÉNTALO DE NUEVO." sin abrir sesión.

**Visual**

- [ ] A 375px de ancho no hay scroll horizontal en `#/auth`, también con un error visible.
- [ ] No hay ningún `style={{…}}` inline en `components/screens/Auth.tsx`.

## Decisiones

- **Sí:** conexión y autenticación, decisión del usuario. **No:** puntuaciones ni catálogo en esta spec; cada uno es un corte independiente.
- **Sí:** `@supabase/ssr` con sesión en cookies y `proxy.ts`. Es el método documentado para Next.js y deja lista la sesión para código de servidor futuro.
- **Sí:** clave publishable. **No:** clave `anon` heredada; Supabase la está retirando.
- **Sí:** correo y contraseña. **No:** usuario y contraseña, que exige una clave secreta y abre la enumeración de cuentas; **no:** magic link, que depende del envío de correos.
- **Sí:** sin confirmación de correo. El SMTP integrado solo entrega al equipo del proyecto y tiene un límite bajo.
- **Sí:** `profiles` con trigger. **No:** solo `user_metadata`; no garantiza unicidad y el usuario puede editarla.
- **Sí:** usuario de 3–10 caracteres `A-Z 0-9 _`, único y en mayúsculas, con lectura pública. Es lo que necesitarán los leaderboards; el correo no se expone.
- **No:** edición del usuario; no hay pantalla de cuenta.
- **Sí:** Server Actions para login, registro y cierre. **No:** llamarlas desde el navegador; se mantiene el patrón de la SPEC 03.
- **Sí:** leer la sesión en el navegador al montar. Mantiene estática la página y evita la hidratación desigual.
- **Sí:** SQL versionado aplicado con el MCP. **No:** CLI y Docker, ni esquema sin archivos en git.
- **Sí:** contraseña mínima de 8. **No:** los 6 por defecto.
- **Sí:** error en la tarjeta con sacudida. **No:** terminal VAULT-OS ni errores por campo.
- **Sí:** mock de respaldo solo si faltan variables, también en producción, decisión del usuario. **No:** usarlo ante fallos de red; daría acceso sin verificar la contraseña.
- **Sí:** conservar el código de sesión mock en `lib/storage.ts`, decisión del usuario. **No:** borrarlo junto con `av_user`.
- **Sí:** OAuth visible pero deshabilitado. **No:** ocultarlo ni activarlo.
- **No:** usar `SUPA_BASE_PASSWORD` de `.env.local`; la app no se conecta directamente a Postgres.

## Riesgos

| Riesgo                                                                                        | Mitigación                                                                                                           |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| "Confirm email" sigue activo: el registro no devuelve sesión                                  | El paso 1 lo exige; `signUp` sin sesión devuelve `unavailable` y registra la causa con `console.error`.              |
| Sin confirmar correos, alguien puede registrar uno ajeno                                      | Aceptado hasta la spec de confirmación; ningún permiso depende del correo.                                           |
| Un despliegue sin variables activa el mock en producción                                      | `console.warn` visible; el mock no da acceso a datos, porque no hay sesión de Supabase.                              |
| Las variables `NEXT_PUBLIC_` se fijan al compilar                                             | Cambiarlas exige reiniciar el servidor de desarrollo o recompilar.                                                   |
| Dos registros simultáneos con el mismo usuario                                                | La restricción `unique` decide; el segundo se revierte y devuelve `username_taken`.                                  |
| El trigger falla y bloquea registros, incluidos los creados desde el dashboard sin `username` | Comportamiento buscado; las cuentas de prueba se crean desde la app. La spec de OAuth tendrá que adaptar el trigger. |
| `cookies()` con `cacheComponents: true` rompe el prerender                                    | Solo se usa dentro de Server Actions; `app/page.tsx` no lee la sesión.                                               |
| El proxy añade latencia o cae si Supabase no responde                                         | Matcher que excluye estáticos; `getClaims()` protegido para servir siempre la página.                                |
| Se aplica SQL sobre el proyecto remoto, sin entorno local                                     | Proyecto vacío y migración solo aditiva; se revisa el estado antes de aplicarla.                                     |

## Qué **no** entra en esta spec

- Puntuaciones o catálogo en base de datos.
- Confirmación de correo y recuperación de contraseña.
- OAuth.
- Edición o borrado de la cuenta.
- Pantallas protegidas por sesión.
- Supabase local con Docker.
- Rutas reales del App Router.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
