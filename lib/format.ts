// Formatos compartidos por las pantallas con puntuaciones.

/** 28450 -> "28.450" */
export function formatScore(score: number): string {
  return score.toLocaleString("es-ES");
}

/** Fecha ISO -> "dd/mm/aaaa" en la hora local. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Tiempo transcurrido hasta `now` (ms): "ahora", "hace 2 min", "hace 3 h", "hace 4 d". */
export function formatAgo(iso: string, now: number): string {
  // Un reloj local atrasado daría un tiempo negativo.
  const minutes = Math.floor(Math.max(0, now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `hace ${hours} h` : `hace ${Math.floor(hours / 24)} d`;
}
