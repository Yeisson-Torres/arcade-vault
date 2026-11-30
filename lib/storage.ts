// Persistencia en localStorage: sesión mock y nombre del invitado. Todas las operaciones toleran que el
// almacenamiento no exista o esté bloqueado (modo privado): la app sigue
// funcionando, solo que sin persistir.

export interface User {
  name: string;
}

const USER_KEY = "av_user";
const PLAYER_NAME_KEY = "av_player_name";

function isUser(value: unknown): value is User {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { name?: unknown }).name === "string"
  );
}

/** Lee la sesión guardada. Devuelve `null` si no hay, está corrupta o no se puede leer. */
export function loadUser(): User | null {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(USER_KEY) ?? "null",
    );
    return isUser(parsed) ? { name: parsed.name } : null;
  } catch {
    return null;
  }
}

export function saveUser(user: User): void {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Sin persistencia: la sesión vive solo en memoria.
  }
}

export function clearUser(): void {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {
    // Nada que borrar si el almacenamiento no está disponible.
  }
}

/** Último nombre con el que un invitado guardó una puntuación. */
export function loadPlayerName(): string | null {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY);
  } catch {
    return null;
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name);
  } catch {
    // Sin persistencia: habrá que volver a escribirlo.
  }
}
