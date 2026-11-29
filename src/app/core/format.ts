/** Formatter condivisi (evita di ricrearli a ogni render). */

/** Secondi → `m:ss` (es. 75 → `1:15`). */
export function formatPosition(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const minutes = Math.floor(safe / 60);
  const rest = Math.floor(safe % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** Data breve in italiano (es. `13 nov`). */
export const dayFormatter = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'short',
});

/** Giorno corrente come numero (epoch / 86_400_000). */
export function todayDayNumber(): number {
  return Math.floor(Date.now() / 86_400_000);
}
