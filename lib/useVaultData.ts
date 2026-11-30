"use client";

import { useEffect, useEffectEvent, useState } from "react";

export type VaultData<T> =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

/**
 * Lee datos del Vault al montar y cada vez que cambia `key`. Una respuesta que
 * llega tarde (otra `key` o un reintento posterior) se descarta.
 */
export function useVaultData<T>(key: string, load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{
    token: string;
    state: VaultData<T>;
  } | null>(null);
  const token = `${key}#${attempt}`;
  const run = useEffectEvent(load);

  useEffect(() => {
    let cancelled = false;
    const settle = (state: VaultData<T>) => {
      if (!cancelled) setSettled({ token, state });
    };
    run().then(
      (data) => settle({ status: "ready", data }),
      () => settle({ status: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Lo guardado para otro `token` no vale: mientras llega lo nuevo, se está cargando.
  const state: VaultData<T> =
    settled?.token === token ? settled.state : { status: "loading" };
  return { state, retry: () => setAttempt((n) => n + 1) };
}
