// Fachada de sesión para el cliente (SPEC 04): único punto que decide entre Supabase y
// la sesión mock. El mock solo se usa si falta configuración, nunca por un fallo de red.

import { signIn, signOut, signUp } from "@/app/actions/auth";
import {
  mockNameFromEmail,
  validateSignIn,
  validateSignUp,
  type AuthResult,
  type SignInInput,
  type SignOutResult,
  type SignUpInput,
} from "@/lib/auth";
import { clearUser, loadUser, saveUser, type User } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";

const UNAVAILABLE = { ok: false, error: "unavailable" } as const;

let mockWarned = false;

function isMock(): boolean {
  if (getSupabaseConfig()) return false;
  if (!mockWarned) {
    mockWarned = true;
    console.warn(
      "[auth] Supabase no está configurado: la sesión es simulada (modo mock) y no verifica contraseñas.",
    );
  }
  return true;
}

function startMockSession(name: string): AuthResult {
  const user: User = { name };
  saveUser(user);
  return { ok: true, user };
}

/** Sesión actual, o `null` si no hay o no se puede leer. Solo en el navegador. */
export async function loadSession(): Promise<User | null> {
  if (isMock()) return loadUser();

  try {
    const supabase = createClient();
    if (!supabase) return null;

    const { data, error } = await supabase.auth.getClaims();
    if (error) throw error;
    if (!data) return null;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", data.claims.sub)
      .maybeSingle();
    if (profileError) throw profileError;
    return profile ? { name: profile.username } : null;
  } catch (err) {
    console.error("[auth] No se pudo leer la sesión:", err);
    return null;
  }
}

export async function login(input: SignInInput): Promise<AuthResult> {
  const parsed = validateSignIn(input);
  if (!parsed.ok) return parsed;
  if (isMock()) return startMockSession(mockNameFromEmail(parsed.data.email));

  try {
    return await signIn(parsed.data);
  } catch {
    // Fallo de red antes de llegar a la acción.
    return UNAVAILABLE;
  }
}

export async function register(input: SignUpInput): Promise<AuthResult> {
  const parsed = validateSignUp(input);
  if (!parsed.ok) return parsed;
  if (isMock()) return startMockSession(parsed.data.username);

  try {
    return await signUp(parsed.data);
  } catch {
    return UNAVAILABLE;
  }
}

export async function logout(): Promise<SignOutResult> {
  if (isMock()) {
    clearUser();
    return { ok: true };
  }

  try {
    return await signOut();
  } catch {
    return UNAVAILABLE;
  }
}
