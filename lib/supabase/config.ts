// Configuración pública de Supabase (SPEC 04). Se usa en navegador, servidor y proxy.

export interface SupabaseConfig {
  url: string;
  key: string;
}

/** `null` si falta alguna de las dos variables: la app funciona entonces en modo mock. */
export function getSupabaseConfig(): SupabaseConfig | null {
  // Acceso literal: Next solo incrusta `process.env.NEXT_PUBLIC_*` si se escribe completo.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}
