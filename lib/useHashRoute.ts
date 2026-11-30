"use client";

import { useCallback, useEffect, useState } from "react";
import { formatHash, HOME, parseHash, type Route } from "@/lib/router";

/**
 * Estado de ruta sincronizado con `location.hash`.
 * El render inicial siempre es la Biblioteca (igual en servidor y cliente);
 * el hash real se lee en `useEffect` para evitar desajustes de hidratación.
 */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(HOME);

  useEffect(() => {
    const sync = () => setRoute(parseHash(window.location.hash));
    // Atrás/adelante y hashes escritos a mano; `navigate` y `replace` no lo disparan.
    const onHashChange = () => {
      sync();
      window.scrollTo({ top: 0, behavior: "instant" });
      // Next no detecta los cambios de hash nativos: hay que comunicárselos (ver `go`).
      // Las entradas con `__NA` (atrás/adelante) ya las sincroniza él.
      if (!window.history.state?.__NA)
        window.history.replaceState(null, "", window.location.href);
    };

    sync();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Con la API de historial (que Next integra) y no con `location.hash`: si Next no conoce
  // la URL actual, al escribir cookies una Server Action (login, logout) restauraría en la
  // barra la última que conocía.
  const go = useCallback((next: Route, method: "pushState" | "replaceState") => {
    const hash = formatHash(next);
    if (window.location.hash !== hash) {
      window.history[method](null, "", hash);
      setRoute(next);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const navigate = useCallback((next: Route) => go(next, "pushState"), [go]);

  // Sustituye la entrada actual del historial: el botón atrás no vuelve a ella.
  const replace = useCallback((next: Route) => go(next, "replaceState"), [go]);

  return { route, navigate, replace };
}
