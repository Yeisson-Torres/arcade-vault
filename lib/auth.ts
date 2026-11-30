// Autenticación (SPEC 04): tipos y validación compartidos por cliente y servidor.
// Sin dependencias y sin secretos: este módulo puede importarse desde componentes "use client".

import type { User } from "@/lib/storage";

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
  { ok: true; user: User } | { ok: false; error: AuthErrorCode };

export type SignOutResult = { ok: true } | { ok: false; error: AuthErrorCode };

export type AuthValidation<T> =
  { ok: true; data: T } | { ok: false; error: AuthErrorCode };

export const AUTH_LIMITS = {
  username: { min: 3, max: 10 },
  email: 254,
  password: { min: 8, max: 72 },
} as const;

// Formato básico: algo@algo.tld, sin espacios ni saltos de línea.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Misma regla que el `check` de public.profiles.
const USERNAME_RE = new RegExp(
  `^[A-Z0-9_]{${AUTH_LIMITS.username.min},${AUTH_LIMITS.username.max}}$`,
);

const MOCK_NAME = "PLAYER1";

const asString = (v: unknown) => (typeof v === "string" ? v : "");
const asRecord = (v: unknown) =>
  (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>;
const isEmail = (email: string) =>
  email.length <= AUTH_LIMITS.email && EMAIL_RE.test(email);

/** " px_kai " -> "PX_KAI" */
export function normalizeUsername(username: string): string {
  return username.trim().toUpperCase();
}

/** Formato de un nombre ya normalizado. Lo comparten los perfiles y las puntuaciones. */
export function isUsername(username: string): boolean {
  return USERNAME_RE.test(username);
}

/**
 * Valida y normaliza el inicio de sesión. Acepta `unknown` porque la Server Action
 * puede recibir cualquier cosa. La contraseña no se recorta y solo debe no estar vacía.
 */
export function validateSignIn(input: unknown): AuthValidation<SignInInput> {
  const raw = asRecord(input);
  const email = asString(raw.email).trim();
  const password = asString(raw.password);

  if (!isEmail(email)) return { ok: false, error: "invalid_email" };
  if (password === "") return { ok: false, error: "invalid_credentials" };
  return { ok: true, data: { email, password } };
}

/** Valida y normaliza el registro. Los errores siguen el orden de los campos en pantalla. */
export function validateSignUp(input: unknown): AuthValidation<SignUpInput> {
  const raw = asRecord(input);
  const username = normalizeUsername(asString(raw.username));
  const email = asString(raw.email).trim();
  const password = asString(raw.password);
  const { min, max } = AUTH_LIMITS.password;

  if (!isUsername(username)) return { ok: false, error: "invalid_username" };
  if (!isEmail(email)) return { ok: false, error: "invalid_email" };
  if (password.length < min || password.length > max)
    return { ok: false, error: "weak_password" };
  return { ok: true, data: { username, email, password } };
}

/** Nombre de la sesión mock: parte local del correo. "px_kai@vault.gg" -> "PX_KAI" */
export function mockNameFromEmail(email: string): string {
  const name = normalizeUsername(email.split("@")[0])
    .replace(/[^A-Z0-9_]/g, "")
    .slice(0, AUTH_LIMITS.username.max);
  return name || MOCK_NAME;
}
