import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/** Cliente de navegador (singleton interno de @supabase/ssr). `null` sin configuración. */
export function createClient() {
  const config = getSupabaseConfig();
  return config ? createBrowserClient<Database>(config.url, config.key) : null;
}
