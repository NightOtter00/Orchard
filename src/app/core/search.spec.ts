import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Test del modulo RICERCA.
 *
 * `searchLessons` usa un indice remoto (`/search-index.json`) con cache di
 * modulo e fallback sul catalogo locale: i test caricano il modulo da zero
 * (`vi.resetModules`) per isolare la cache e stubbano `fetch`.
 */

interface FakeResponse {
  readonly ok: boolean;
  json(): Promise<unknown>;
}

function jsonResponse(data: unknown, ok = true): FakeResponse {
  return { ok, json: async () => data };
}

const INDEX = [
  {
    courseId: 'widgetkit',
    course: 'WidgetKit — iOS 18',
    module: 'Getting Started',
    lessonId: 'widgetkit-getting-started-01',
    title: "What's in this course",
    type: 'video',
  },
  {
    courseId: 'widgetkit',
    course: 'WidgetKit — iOS 18',
    module: 'Widget Basics',
    lessonId: 'widgetkit-basics-01',
    title: 'Timeline provider',
    type: 'video',
  },
];

async function importSearch(): Promise<typeof import('@/app/core/search')> {
  return import('@/app/core/search');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('searchLessons', () => {
  it('query vuota o di soli spazi → nessun risultato e nessuna richiesta', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { searchLessons } = await importSearch();

    expect(await searchLessons('')).toEqual([]);
    expect(await searchLessons('   ')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("usa l'indice remoto e mappa le voci in Hit", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(INDEX)));
    const { searchLessons } = await importSearch();

    const hits = await searchLessons('timeline');

    expect(hits).toHaveLength(1);
    expect(hits[0]).toEqual({
      courseId: 'widgetkit',
      courseTitle: 'WidgetKit — iOS 18',
      moduleTitle: 'Widget Basics',
      lessonId: 'widgetkit-basics-01',
      title: 'Timeline provider',
    });
  });

  it('cerca anche per corso e modulo, senza distinzione di maiuscole', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(INDEX)));
    const { searchLessons } = await importSearch();

    expect(await searchLessons('GETTING STARTED')).toHaveLength(1);
    expect(await searchLessons('widgetkit')).toHaveLength(2);
  });

  it('indice non disponibile (errore di rete) → fallback sul catalogo locale', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { searchLessons } = await importSearch();

    const hits = await searchLessons('widgets');

    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((hit) => hit.title.toLowerCase().includes('widget'))).toBe(true);
  });

  it('risposta non ok → fallback sul catalogo locale', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(null, false)));
    const { searchLessons } = await importSearch();

    expect((await searchLessons('swiftui')).length).toBeGreaterThan(0);
  });

  it("l'indice viene richiesto una sola volta (cache di modulo)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(INDEX));
    vi.stubGlobal('fetch', fetchMock);
    const { searchLessons } = await importSearch();

    await searchLessons('timeline');
    await searchLessons('course');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('le voci malformate vengono scartate', async () => {
    const malformed = [
      INDEX[0],
      { courseId: 'x' },
      { ...INDEX[1], title: 42 },
      null,
    ];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(malformed)));
    const { searchLessons } = await importSearch();

    const hits = await searchLessons('course');

    expect(hits).toHaveLength(1);
    expect(hits[0]?.lessonId).toBe('widgetkit-getting-started-01');
  });
});
