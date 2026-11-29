import { flattenAll } from '@/app/core/catalog';

/**
 * Ricerca lezioni — un'unica interface: `searchLessons(query) → Hit[]`.
 *
 * - indice remoto `/search-index.json` caricato lazy alla prima ricerca e
 *   tenuto in cache per la sessione;
 * - fallback sul catalogo locale se l'indice non è disponibile;
 * - mapping dei due mondi in un unico shape `Hit`.
 */

export interface Hit {
  readonly courseId: string;
  readonly courseTitle: string;
  readonly moduleTitle: string;
  readonly lessonId: string;
  readonly title: string;
}

interface IndexEntry {
  readonly courseId: string;
  readonly course: string;
  readonly module: string;
  readonly lessonId: string;
  readonly title: string;
  readonly type: string;
}

let indexPromise: Promise<readonly IndexEntry[] | null> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIndexEntry(value: unknown): value is IndexEntry {
  return (
    isRecord(value) &&
    typeof value['courseId'] === 'string' &&
    typeof value['course'] === 'string' &&
    typeof value['module'] === 'string' &&
    typeof value['lessonId'] === 'string' &&
    typeof value['title'] === 'string' &&
    typeof value['type'] === 'string'
  );
}

function loadSearchIndex(): Promise<readonly IndexEntry[] | null> {
  indexPromise ??= fetch('/search-index.json')
    .then(async (response) => {
      if (!response.ok) return null;
      const data = (await response.json()) as unknown;
      if (!Array.isArray(data)) return null;
      return data.filter(isIndexEntry);
    })
    .catch(() => null);
  return indexPromise;
}

function searchLocal(query: string): readonly Hit[] {
  const needle = query.toLowerCase();
  return flattenAll()
    .filter(
      (entry) =>
        entry.lesson.title.toLowerCase().includes(needle) ||
        entry.course.title.toLowerCase().includes(needle),
    )
    .map((entry) => ({
      courseId: entry.course.id,
      courseTitle: entry.course.title,
      moduleTitle: entry.module.title,
      lessonId: entry.lesson.id,
      title: entry.lesson.title,
    }));
}

function searchRemote(entries: readonly IndexEntry[], query: string): readonly Hit[] {
  const needle = query.toLowerCase();
  return entries
    .filter(
      (entry) =>
        entry.title.toLowerCase().includes(needle) ||
        entry.course.toLowerCase().includes(needle) ||
        entry.module.toLowerCase().includes(needle),
    )
    .map((entry) => ({
      courseId: entry.courseId,
      courseTitle: entry.course,
      moduleTitle: entry.module,
      lessonId: entry.lessonId,
      title: entry.title,
    }));
}

/** Cerca lezioni per titolo, corso o modulo. Query vuota → nessun risultato. */
export async function searchLessons(query: string): Promise<readonly Hit[]> {
  const trimmed = query.trim();
  if (trimmed === '') return [];
  const entries = await loadSearchIndex();
  return entries === null ? searchLocal(trimmed) : searchRemote(entries, trimmed);
}
