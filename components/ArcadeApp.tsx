"use client";

import { useEffect, useRef, useState } from "react";
import { Footer } from "@/components/Footer";
import { Loading } from "@/components/Loading";
import { Nav } from "@/components/Nav";
import { About } from "@/components/screens/About";
import { Auth } from "@/components/screens/Auth";
import { GameDetail } from "@/components/screens/GameDetail";
import { GamePlayer } from "@/components/screens/GamePlayer";
import { HallOfFame } from "@/components/screens/HallOfFame";
import { Home } from "@/components/screens/Home";
import { Library } from "@/components/screens/Library";
import { loadGames } from "@/lib/catalog";
import type { Game } from "@/lib/data";
import { PLAYABLE } from "@/lib/games";
import { HOME } from "@/lib/router";
import { loadSession, logout } from "@/lib/session";
import type { User } from "@/lib/storage";
import { useHashRoute } from "@/lib/useHashRoute";

export function ArcadeApp() {
  const { route, navigate, replace } = useHashRoute();
  // Estado inicial fijo (null) en servidor y cliente; la sesión se lee tras montar.
  const [user, setUser] = useState<User | null>(null);

  // null = el catálogo aún no ha llegado.
  const [games, setGames] = useState<Game[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadGames().then((loaded) => {
      if (!cancelled) setGames(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Si se inicia o cierra sesión antes de que termine la carga inicial, esta se descarta.
  const sessionChanged = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void loadSession().then((loaded) => {
      if (!cancelled && !sessionChanged.current) setUser(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Con sesión no hay nada que hacer en Acceso.
  useEffect(() => {
    if (user && route.name === "auth") replace({ name: "biblioteca" });
  }, [user, route.name, replace]);

  const gameId = route.name === "detalle" || route.name === "player" ? route.id : null;
  const game = games?.find((g) => g.id === gameId);
  // Un juego del catálogo sin motor tiene ficha, pero no se puede abrir en el Reproductor.
  const reachable = game !== undefined && (route.name !== "player" || PLAYABLE[game.id] !== undefined);
  // Solo con el catálogo resuelto se sabe que un juego no existe.
  const lost = games !== null && gameId !== null && !reachable;

  useEffect(() => {
    if (lost) replace(HOME);
  }, [lost, replace]);

  const handleLogin = (next: User) => {
    sessionChanged.current = true;
    setUser(next);
  };

  const handleSignOut = async () => {
    const result = await logout();
    if (!result.ok) {
      console.error(`[auth] No se pudo cerrar la sesión: ${result.error}`);
      return;
    }
    sessionChanged.current = true;
    setUser(null);
  };

  return (
    <>
      <Nav route={route} navigate={navigate} user={user} onSignOut={handleSignOut} />
      <main className="av-main">
        {route.name === "home" ? (
          <Home games={games} navigate={navigate} />
        ) : route.name === "biblioteca" ? (
          <Library games={games} navigate={navigate} />
        ) : route.name === "detalle" || route.name === "player" ? (
          !game || !reachable ? (
            <Loading />
          ) : route.name === "detalle" ? (
            <GameDetail key={game.id} game={game} navigate={navigate} />
          ) : (
            <GamePlayer key={game.id} game={game} user={user} navigate={navigate} />
          )
        ) : route.name === "about" ? (
          <About />
        ) : route.name === "auth" ? (
          <Auth navigate={navigate} onLogin={handleLogin} />
        ) : (
          <HallOfFame games={games} user={user} navigate={navigate} />
        )}
      </main>
      <Footer />
    </>
  );
}
