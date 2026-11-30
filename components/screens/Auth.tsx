"use client";

// Pantalla de Acceso (SPEC 01), con sesión real mediante `lib/session` (SPEC 04).

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import type { AuthErrorCode } from "@/lib/auth";
import type { Route } from "@/lib/router";
import { login, register } from "@/lib/session";
import type { User } from "@/lib/storage";

interface AuthProps {
  navigate: (route: Route) => void;
  /** Sesión iniciada. Quien la recibe se encarga de salir de esta pantalla. */
  onLogin: (user: User) => void;
}

const ERROR_TEXT: Record<AuthErrorCode, string> = {
  invalid_email: "> CORREO NO VÁLIDO.",
  invalid_username: "> USUARIO: 3–10 CARACTERES, A-Z, 0-9 O _.",
  weak_password: "> CONTRASEÑA NO VÁLIDA: ENTRE 8 Y 72 CARACTERES.",
  invalid_credentials: "> CREDENCIALES NO VÁLIDAS.",
  username_taken: "> ESE USUARIO YA ESTÁ OCUPADO.",
  email_taken: "> ESE CORREO YA TIENE CUENTA.",
  rate_limited: "> DEMASIADOS INTENTOS. ESPERA UN MOMENTO.",
  not_configured: "> SIN CONEXIÓN CON EL VAULT. INTÉNTALO DE NUEVO.",
  unavailable: "> SIN CONEXIÓN CON EL VAULT. INTÉNTALO DE NUEVO.",
};

type Tab = "in" | "up";

export function Auth({ navigate, onLogin }: AuthProps) {
  const [tab, setTab] = useState<Tab>("in");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [shake, setShake] = useState(false);
  const [isPending, startTransition] = useTransition();
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ids = useId();

  useEffect(() => () => {
    if (shakeTimer.current) clearTimeout(shakeTimer.current);
  }, []);

  const showError = (code: AuthErrorCode) => {
    if (shakeTimer.current) clearTimeout(shakeTimer.current);
    setError(code);
    setShake(true);
    shakeTimer.current = setTimeout(() => setShake(false), 400);
  };

  const changeTab = (next: Tab) => {
    setTab(next);
    setError(null);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isPending) return;
    // Se quita antes de enviar para que el lector de pantalla anuncie también un error repetido.
    setError(null);
    startTransition(async () => {
      const result =
        tab === "in" ? await login({ email, password: pass }) : await register({ username: user, email, password: pass });
      startTransition(() => {
        if (result.ok) onLogin(result.user);
        else showError(result.error);
      });
    });
  };

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark" />
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div className="mono sub">ACCESO AL SISTEMA · v2.6</div>
        </div>

        <div className="auth-tabs" role="group" aria-label="Tipo de acceso">
          <button type="button" className={tab === "in" ? "on" : ""} aria-pressed={tab === "in"} disabled={isPending} onClick={() => changeTab("in")}>
            INICIAR SESIÓN
          </button>
          <button type="button" className={tab === "up" ? "on" : ""} aria-pressed={tab === "up"} disabled={isPending} onClick={() => changeTab("up")}>
            CREAR CUENTA
          </button>
        </div>

        {/* noValidate: los errores se muestran en la tarjeta, no en los globos del navegador. */}
        <form className={"auth-form" + (shake ? " shake" : "")} onSubmit={submit} noValidate>
          {tab === "up" && (
            <div className="field slide-in">
              <label htmlFor={`${ids}-user`}>Usuario</label>
              <input
                id={`${ids}-user`}
                value={user}
                onChange={(e) => setUser(e.target.value)}
                readOnly={isPending}
                placeholder="px_kai"
                autoComplete="username"
              />
            </div>
          )}
          <div className="field">
            <label htmlFor={`${ids}-email`}>Correo electrónico</label>
            <input
              id={`${ids}-email`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              readOnly={isPending}
              placeholder="jugador@vault.gg"
              autoComplete="email"
            />
          </div>
          <div className="field">
            <label htmlFor={`${ids}-pass`}>Contraseña</label>
            <input
              id={`${ids}-pass`}
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              readOnly={isPending}
              placeholder="••••••••"
              autoComplete={tab === "in" ? "current-password" : "new-password"}
            />
          </div>

          {error && (
            <div className="auth-error" role="alert">
              {ERROR_TEXT[error]}
            </div>
          )}

          <button className="btn lg auth-submit" type="submit" disabled={isPending} aria-busy={isPending}>
            {isPending ? "CONECTANDO…" : tab === "in" ? "ENTRAR AL VAULT" : "CREAR Y JUGAR"}
          </button>
        </form>

        <button
          type="button"
          className="btn ghost auth-guest"
          disabled={isPending}
          onClick={() => navigate({ name: "biblioteca" })}
        >
          JUGAR COMO INVITADO
        </button>

        <div className="auth-divider">O CONTINÚA CON</div>
        {/* OAuth llegará en su propia spec. */}
        <div className="social">
          <button className="btn ghost" type="button" disabled>
            <span>◆  GOOGLE</span>
            <span className="soon">PRÓXIMAMENTE</span>
          </button>
          <button className="btn ghost" type="button" disabled>
            <span>▣  GITHUB</span>
            <span className="soon">PRÓXIMAMENTE</span>
          </button>
        </div>

        <div className="auth-terms">AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE</div>
      </div>
    </div>
  );
}
