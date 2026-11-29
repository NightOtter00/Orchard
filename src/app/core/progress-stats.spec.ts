import { describe, expect, it } from 'vitest';
import {
  courseStats,
  dailyCompletions,
  fmtDays,
  recentCompletions,
} from '@/app/core/progress-stats';
import type { Course, LessonEntry } from '@/app/core/catalog';

/**
 * Test del modulo STATISTICHE DEL PROGRESSO: funzioni pure, quindi i test
 * passano direttamente i dati — niente render, niente mock.
 */

const course = (id: string, lessonIds: readonly string[]): Course => ({
  id,
  title: `Corso ${id}`,
  modules: lessonIds.map((lessonId, index) => ({
    id: `m${index}`,
    title: `Modulo ${index}`,
    lessons: [{ id: lessonId, title: `Lezione ${lessonId}`, type: 'video' as const }],
  })),
});

const DAY = 86_400_000;
const T = (dayOffset: number): number => Date.UTC(2026, 10, 13 - dayOffset, 12);

function first<T>(items: readonly T[]): T {
  const item = items[0];
  if (item === undefined) throw new Error('atteso almeno un elemento');
  return item;
}

describe('courseStats', () => {
  const sample = course('corso-a', ['l1', 'l2', 'l3', 'l4']);

  it('corso non iniziato: dn 0, forecast null', () => {
    const stat = first(courseStats([sample], {}, {}));
    expect(stat).toMatchObject({ dn: 0, total: 4, remaining: 4, forecastDays: null });
  });

  it('una sola lezione completata: nessuna stima (servono almeno 2)', () => {
    const stat = first(courseStats([sample], { l1: true }, { l1: T(0) }));
    expect(stat).toMatchObject({ dn: 1, remaining: 3, forecastDays: null });
  });

  it('due completamenti → forecast dal ritmo reale (gap mediano × rimaste)', () => {
    const stat = first(courseStats([sample], { l1: true, l2: true }, { l1: T(5), l2: T(1) }));
    expect(stat.forecastDays).toBeCloseTo(8, 5);
  });

  it('tre completamenti → usa il gap mediano, non la media', () => {
    const stat = first(
      courseStats(
        [sample],
        { l1: true, l2: true, l3: true },
        { l1: T(12), l2: T(11), l3: T(10) },
      ),
    );
    expect(stat.forecastDays).toBeCloseTo(1, 5);
  });

  it('corso completato: remaining 0, forecast null', () => {
    const stat = first(
      courseStats(
        [sample],
        { l1: true, l2: true, l3: true, l4: true },
        { l1: T(3), l2: T(2), l3: T(1), l4: T(0) },
      ),
    );
    expect(stat).toMatchObject({ dn: 4, remaining: 0, forecastDays: null });
  });

  it("più corsi: uno stat per corso, nell'ordine", () => {
    const stats = courseStats(
      [course('a', ['a1']), course('b', ['b1', 'b2'])],
      { a1: true, b1: true },
      { a1: T(0), b1: T(0) },
    );
    expect(stats.map((stat) => stat.course.id)).toEqual(['a', 'b']);
    expect(stats[0]).toMatchObject({ dn: 1, total: 1, remaining: 0 });
    expect(stats[1]).toMatchObject({ dn: 1, total: 2, remaining: 1 });
  });

  it('doneAt senza done corrispondente viene ignorato', () => {
    const stat = first(courseStats([sample], {}, { l1: T(0), l2: T(0) }));
    expect(stat).toMatchObject({ dn: 0, forecastDays: null });
  });
});

describe('dailyCompletions', () => {
  it("bucket 30 giorni: l'asse fluisce verso destra, oggi è l'ultimo elemento", () => {
    const doneAt = { a: T(0), b: T(4), c: T(0) };
    const counts = dailyCompletions(doneAt, Math.floor(T(0) / DAY));

    expect(counts.length).toBe(30);
    expect(counts[29]).toBe(2);
    expect(counts[25]).toBe(1);
    expect(counts.slice(0, 25).every((count) => count === 0)).toBe(true);
  });

  it('completamenti oltre la finestra e nel futuro vengono scartati', () => {
    const counts = dailyCompletions({ vecchia: T(45), futura: T(-2) }, Math.floor(T(0) / DAY));
    expect(counts.every((count) => count === 0)).toBe(true);
  });

  it('today <= 0 (SSR / non ancora pronto) → tutti zeri senza errori', () => {
    const counts = dailyCompletions({ a: T(0) }, 0);
    expect(counts.every((count) => count === 0)).toBe(true);
  });
});

describe('recentCompletions', () => {
  const makeEntry = (courseId: string, moduleId: string, lessonId: string): LessonEntry => ({
    course: course(courseId, [lessonId]),
    module: { id: moduleId, title: `Modulo ${moduleId}`, lessons: [] },
    lesson: { id: lessonId, title: `Lezione ${lessonId}`, type: 'video' },
  });

  const entries = [
    makeEntry('a', 'a1', 'a-l1'),
    makeEntry('a', 'a1', 'a-l2'),
    makeEntry('b', 'b1', 'b-l1'),
  ];

  it('lista dal più recente, con corso e modulo risolti', () => {
    const output = recentCompletions(
      { 'a-l1': true, 'b-l1': true },
      { 'a-l1': T(1), 'b-l1': T(0) },
      entries,
    );
    expect(output.map((item) => item.lessonId)).toEqual(['b-l1', 'a-l1']);
    expect(output[0]).toMatchObject({
      courseId: 'b',
      courseTitle: 'Corso b',
      moduleTitle: 'Modulo b1',
      lessonTitle: 'Lezione b-l1',
      doneAt: T(0),
    });
  });

  it('le voci senza doneAt (legacy) restano fuori', () => {
    const output = recentCompletions({ 'a-l1': true, 'a-l2': true }, { 'a-l1': T(1) }, entries);
    expect(output.map((item) => item.lessonId)).toEqual(['a-l1']);
  });

  it('rispetta il limite (default 6)', () => {
    const many = Array.from({ length: 9 }, (_, index) => makeEntry('a', 'a1', `l${index}`));
    const done: Record<string, boolean> = {};
    const doneAt: Record<string, number> = {};
    many.forEach((entry, index) => {
      done[entry.lesson.id] = true;
      doneAt[entry.lesson.id] = T(index);
    });

    expect(recentCompletions(done, doneAt, many)).toHaveLength(6);
    expect(recentCompletions(done, doneAt, many, 2)).toHaveLength(2);
  });

  it('niente completate → lista vuota', () => {
    expect(recentCompletions({}, {}, entries)).toEqual([]);
  });
});

describe('fmtDays', () => {
  it('sotto un giorno', () => {
    expect(fmtDays(0.4)).toBe('meno di un giorno');
  });

  it('giorni (singolare e plurale)', () => {
    expect(fmtDays(1)).toBe('~1 giorno');
    expect(fmtDays(3.2)).toBe('~4 giorni');
  });

  it('settimane', () => {
    expect(fmtDays(14)).toBe('~2 settimane');
  });

  it('mesi', () => {
    expect(fmtDays(90)).toBe('~3 mesi');
  });
});
