"use server";

// Server Actions de autenticación (SPEC 04).
// Son puntos de entrada públicos (cualquiera puede enviar el POST), así que todo se valida
// aquí aunque el cliente ya lo haya hecho. Nunca se registra el correo ni la contraseña.

import type { AuthError } from "@supabase/supabase-js";
import {
  validateSignIn,
  validateSignUp,
  type AuthErrorCode,
  type AuthResult,
  type SignInInput,
  type SignOutResult,
  type SignUpInput,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type ServerClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;

// Solo código y estado: algunos mensajes de Supabase incluyen el correo.
function logAuthError(action: string, error: AuthError) {
  console.error(
    `[auth] ${action}: ${error.name} code=${error.code ?? "-"} status=${error.status ?? "-"}`,
  );
}

function toErrorCode(error: AuthError): AuthErrorCode {
  switch (error.code) {
    case "invalid_credentials":
      return "invalid_credentials";
    case "user_already_exists":
    case "email_exists":
      return "email_taken";
    case "weak_password":
      return "weak_password";
    case "email_address_invalid":
      return "invalid_email";
    case "validation_failed":
      // Mismo código para correo con formato rechazado y contraseña de más de 72 bytes.
      return /password/i.test(error.message)
        ? "weak_password"
        : "invalid_email";
  }
  return error.status === 429 ? "rate_limited" : "unavailable";
}

/** `null` = no se pudo consultar. */
async function isUsernameTaken(
  supabase: ServerClient,
  username: string,
): Promise<boolean | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (error) {
    console.error(`[auth] Consulta de usuario: code=${error.code || "-"}`);
    return null;
  }
  return data !== null;
}

export async function signIn(input: SignInInput): Promise<AuthResult> {
  const parsed = validateSignIn(input);
  if (!parsed.ok) return parsed;

  try {
    const supabase = await createClient();
    if (!supabase) return { ok: false, error: "not_configured" };

    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      logAuthError("signIn", error);
      return { ok: false, error: toErrorCode(error) };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", data.user.id)
      .maybeSingle();
    if (!profile) {
      console.error(
        `[auth] signIn: sin perfil, code=${profileError?.code || "-"}`,
      );
      // Sin nombre que mostrar no se deja una sesión a medias en las cookies.
      await supabase.auth.signOut({ scope: "local" });
      return { ok: false, error: "unavailable" };
    }

    return { ok: true, user: { name: profile.username } };
  } catch (err) {
    console.error(
      "[auth] signIn: error inesperado",
      err instanceof Error ? err.name : "",
    );
    return { ok: false, error: "unavailable" };
  }
}

export async function signUp(input: SignUpInput): Promise<AuthResult> {
  const parsed = validateSignUp(input);
  if (!parsed.ok) return parsed;
  const { username, email, password } = parsed.data;

  try {
    const supabase = await createClient();
    if (!supabase) return { ok: false, error: "not_configured" };

    const taken = await isUsernameTaken(supabase, username);
    if (taken === null) return { ok: false, error: "unavailable" };
    if (taken) return { ok: false, error: "username_taken" };

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username } },
    });
    if (error) {
      logAuthError("signUp", error);
      const code = toErrorCode(error);
      // Si el trigger falla, Supabase solo dice "unexpected_failure": puede que otra
      // persona haya registrado el mismo usuario entre la comprobación y el alta.
      if (
        code === "unavailable" &&
        (await isUsernameTaken(supabase, username))
      ) {
        return { ok: false, error: "username_taken" };
      }
      return { ok: false, error: code };
    }
    if (!data.session) {
      console.error(
        '[auth] signUp: sin sesión. ¿Está activo "Confirm email" en Supabase?',
      );
      return { ok: false, error: "unavailable" };
    }

    return { ok: true, user: { name: username } };
  } catch (err) {
    console.error(
      "[auth] signUp: error inesperado",
      err instanceof Error ? err.name : "",
    );
    return { ok: false, error: "unavailable" };
  }
}

export async function signOut(): Promise<SignOutResult> {
  try {
    const supabase = await createClient();
    if (!supabase) return { ok: false, error: "not_configured" };

    // `local`: cierra solo este navegador, no las demás sesiones de la cuenta.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (!error) return { ok: true };

    logAuthError("signOut", error);
    // Supabase borra las cookies antes de avisar a su servidor: si ya no queda sesión
    // aquí, el cierre ha surtido efecto aunque la petición fallara.
    const { data, error: claimsError } = await supabase.auth.getClaims();
    return !data && !claimsError
      ? { ok: true }
      : { ok: false, error: "unavailable" };
  } catch (err) {
    console.error(
      "[auth] signOut: error inesperado",
      err instanceof Error ? err.name : "",
    );
    return { ok: false, error: "unavailable" };
  }
}
