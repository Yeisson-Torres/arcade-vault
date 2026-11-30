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
