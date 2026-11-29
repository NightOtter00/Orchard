import { flattenLessons, type Course, type LessonEntry } from '@/app/core/catalog';

/**
 * Statistiche del progresso — funzioni pure sui dati dello store.
 * Nessun accesso a DOM/Angular: solo matematica su corsi, done e doneAt.
 */

const DAY_MS = 86_400_000;

export interface CourseStat {
  readonly course: Course;
  /** Lezioni completate. */
  readonly dn: number;
  readonly total: number;
  readonly remaining: number;
  /**
   * Giorni stimati al completamento col ritmo reale dell'utente
   * (intervallo mediano tra completamenti × lezioni rimaste).
   * null finché non ci sono almeno 2 completamenti con cui stimare.
   */
  readonly forecastDays: number | null;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    const low = sorted[mid - 1] ?? 0;
    const high = sorted[mid] ?? 0;
    return (low + high) / 2;
  }
  return sorted[mid] ?? 0;
}

export function courseStats(
  courses: readonly Course[],
  done: Readonly<Record<string, boolean>>,
  doneAt: Readonly<Record<string, number>>,
): readonly CourseStat[] {
  return courses.map((course) => {
    const flat = flattenLessons(course);
    const dn = flat.filter((entry) => done[entry.lesson.id] === true).length;
    const remaining = flat.length - dn;
    const times = flat
      .map((entry) => doneAt[entry.lesson.id])
      .filter((value): value is number => typeof value === 'number')
      .sort((a, b) => a - b);

    let forecastDays: number | null = null;
    if (times.length >= 2 && remaining > 0) {
      const gaps: number[] = [];
      for (let index = 1; index < times.length; index += 1) {
        const current = times[index];
        const previous = times[index - 1];
        if (current !== undefined && previous !== undefined) gaps.push(current - previous);
      }
      const paceMs = median(gaps);
      if (paceMs > 0) forecastDays = (remaining * paceMs) / DAY_MS;
    }

    return { course, dn, total: flat.length, remaining, forecastDays };
  });
}

/**
 * Completamenti raggruppati per giorno, dal più vecchio al più recente:
 * `counts[0]` = 30 giorni fa, ultimo elemento = oggi.
 * `today` è il numero-di-giorno corrente (epoch / 86_400_000), passato dal
 * chiamante per non dipendere da Date.now() nel calcolo.
 */
export function dailyCompletions(
  doneAt: Readonly<Record<string, number>>,
  today: number,
  days = 30,
): readonly number[] {
  const counts = new Array<number>(days).fill(0);
  if (today > 0) {
    for (const timestamp of Object.values(doneAt)) {
      const index = today - Math.floor(timestamp / DAY_MS);
      if (index >= 0 && index < days) {
        const slot = days - 1 - index;
        counts[slot] = (counts[slot] ?? 0) + 1;
      }
    }
  }
  return counts;
}

/** Formato umano di una stima in giorni. */
export function fmtDays(days: number): string {
  if (days < 1) return 'meno di un giorno';
  if (days < 14) return `~${Math.ceil(days)} ${days < 2 ? 'giorno' : 'giorni'}`;
  if (days < 60) return `~${Math.ceil(days / 7)} settimane`;
  return `~${Math.ceil(days / 30)} mesi`;
}

export interface RecentCompletion {
  readonly courseId: string;
  readonly courseTitle: string;
  readonly moduleTitle: string;
  readonly lessonId: string;
  readonly lessonTitle: string;
  readonly doneAt: number;
}

/**
 * Cronologia attività: le lezioni completate più di recente, al massimo
 * `limit`. Contano solo le voci con `done` e `doneAt`.
 */
export function recentCompletions(
  done: Readonly<Record<string, boolean>>,
  doneAt: Readonly<Record<string, number>>,
  entries: readonly LessonEntry[],
  limit = 6,
): readonly RecentCompletion[] {
  return entries
    .flatMap((entry) => {
      const at = doneAt[entry.lesson.id];
      if (done[entry.lesson.id] !== true || typeof at !== 'number') return [];
      return [
        {
          courseId: entry.course.id,
          courseTitle: entry.course.title,
          moduleTitle: entry.module.title,
          lessonId: entry.lesson.id,
          lessonTitle: entry.lesson.title,
          doneAt: at,
        },
      ];
    })
    .sort((a, b) => b.doneAt - a.doneAt)
    .slice(0, limit);
}
