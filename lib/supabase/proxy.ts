import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

// supabase-js reintenta el refresco ante fallos de red durante bastantes segundos;
// pasado este tiempo la página se sirve con la sesión tal como estaba.
const REFRESH_TIMEOUT_MS = 4000;

/** Refresca el token de sesión si ha caducado. Nunca bloquea ni rechaza la petición. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const config = getSupabaseConfig();
  if (!config) return response;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const supabase = createServerClient<Database>(config.url, config.key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          // En la petición, para que el servidor vea ya el token nuevo…
          for (const { name, value } of cookiesToSet)
            request.cookies.set(name, value);
          response = NextResponse.next({ request });
          // …y en la respuesta, para que el navegador sustituya el antiguo.
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Evitan que una CDN cachee una respuesta con cookies de sesión.
          for (const [key, value] of Object.entries(headers))
            response.headers.set(key, value);
        },
      },
    });

    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("tiempo de espera agotado")),
        REFRESH_TIMEOUT_MS,
      );
    });
    // Sin cookie de sesión no hace ninguna petición de red.
    await Promise.race([supabase.auth.getClaims(), timeout]);
  } catch (err) {
    console.error("[supabase] No se pudo refrescar la sesión:", err);
  } finally {
    clearTimeout(timer);
  }

  return response;
}
