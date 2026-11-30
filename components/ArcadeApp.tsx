"use client";

import { useEffect, useRef, useState } from "react";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { About } from "@/components/screens/About";
import { Auth } from "@/components/screens/Auth";
import { GameDetail } from "@/components/screens/GameDetail";
import { GamePlayer } from "@/components/screens/GamePlayer";
import { HallOfFame } from "@/components/screens/HallOfFame";
import { Home } from "@/components/screens/Home";
import { Library } from "@/components/screens/Library";
import { loadSession, logout } from "@/lib/session";
import { appendScore, type User } from "@/lib/storage";
import { useHashRoute } from "@/lib/useHashRoute";

export function ArcadeApp() {
  const { route, navigate, replace } = useHashRoute();
  // Estado inicial fijo (null) en servidor y cliente; la sesión se lee tras montar.
  const [user, setUser] = useState<User | null>(null);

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

  // `null` = invitado: no cambia la sesión.
  const handleLogin = (next: User | null) => {
    if (!next) return;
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
          <Home navigate={navigate} />
        ) : route.name === "biblioteca" ? (
          <Library navigate={navigate} />
        ) : route.name === "detalle" ? (
          <GameDetail key={route.id} id={route.id} navigate={navigate} />
        ) : route.name === "player" ? (
          <GamePlayer key={route.id} id={route.id} user={user} navigate={navigate} onSaveScore={appendScore} />
        ) : route.name === "about" ? (
          <About />
        ) : route.name === "auth" ? (
          <Auth navigate={navigate} onLogin={handleLogin} />
        ) : (
          <HallOfFame user={user} navigate={navigate} />
        )}
      </main>
      <Footer />
    </>
  );
}
