import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type RouteMeta } from '@analogjs/router';
import { ProgressBar } from '@/app/components/progress-bar';
import { courseSubtitle, courses, flattenAll, flattenLessons } from '@/app/core/catalog';
import { ProgressStore } from '@/app/core/progress.store';
import { SessionService } from '@/app/core/session.service';

export const routeMeta = { title: 'Catalogo corsi' } satisfies RouteMeta;

/** Catalogo pubblico: ogni corso porta a /hub se la sessione è aperta. */
@Component({
  selector: 'app-courses-page',
  imports: [RouterLink, ProgressBar],
  template: `
    <main class="page-wrap px-4 py-12">
      <section class="island-shell rounded-2xl p-6 sm:p-8">
        <p class="island-kicker mb-2">Corsi</p>
        <h1
          class="display-title mb-3 max-w-[65ch] text-4xl font-bold text-[var(--sea-ink)] sm:text-5xl"
        >
          Catalogo corsi
        </h1>
        <p class="m-0 max-w-3xl text-base leading-8 text-[var(--sea-ink-soft)]">
          {{ courses.length }} corsi, {{ total() }} lezioni, {{ doneCount() }} completate.
        </p>
      </section>

      <section class="mt-4">
        @if (courses.length === 0) {
          <section class="island-shell rounded-2xl p-10 text-center sm:p-16">
            <p class="island-kicker mb-3">Corsi</p>
            <h2 class="mb-2 text-xl font-semibold text-[var(--sea-ink)]">
              Nessun corso disponibile
            </h2>
            <p class="mx-auto mb-6 max-w-[40ch] text-[var(--sea-ink-soft)]">
              I corsi appariranno qui una volta aggiunti al catalogo. Vai sulla home per esplorare
              i corsi disponibili.
            </p>
            <a
              routerLink="/"
              class="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] no-underline transition hover:-translate-y-0.5"
            >
              Vai alla home
            </a>
          </section>
        } @else {
          @for (course of courses; track course.id) {
            <a
              [routerLink]="authed() ? ['/hub', course.id] : ['/auth']"
              [queryParams]="authed() ? {} : { to: '/hub/' + course.id }"
              class="island-shell rise-in mb-8 block rounded-2xl p-5 transition-colors hover:bg-panel2"
            >
              <div class="flex items-center justify-between gap-4">
                <h2
                  class="overflow-wrap-anywhere truncate text-lg font-semibold text-[var(--sea-ink)]"
                >
                  {{ course.title }}
                </h2>
                <span class="text-sm text-[var(--sea-ink-soft)]">
                  {{ doneFor(course.id) }}/{{ lessonTotal(course.id) }}
                </span>
              </div>
              @if (subtitle(course.id); as sub) {
                <p class="text-sm text-[var(--sea-ink-soft)]">{{ sub }}</p>
              }
              <div class="mt-2 w-full">
                <app-progress [value]="doneFor(course.id)" [total]="lessonTotal(course.id)" />
              </div>
            </a>
          }
        }
      </section>
    </main>
  `,
})
export default class CoursesPage {
  private readonly session = inject(SessionService);
  private readonly progress = inject(ProgressStore);

  protected readonly courses = courses;
  protected readonly authed = computed(() => this.session.user() !== null);

  private readonly totalLessons = flattenAll();

  protected readonly total = computed(() => this.totalLessons.length);

  protected readonly doneCount = computed(() => {
    const done = this.progress.done();
    return this.totalLessons.filter((entry) => done[entry.lesson.id] === true).length;
  });

  protected subtitle(courseId: string): string | null {
    return courseSubtitle(courseId);
  }

  protected lessonTotal(courseId: string): number {
    const course = courses.find((item) => item.id === courseId);
    return course === undefined ? 0 : flattenLessons(course).length;
  }

  protected doneFor(courseId: string): number {
    const course = courses.find((item) => item.id === courseId);
    if (course === undefined) return 0;
    const done = this.progress.done();
    return flattenLessons(course).filter((entry) => done[entry.lesson.id] === true).length;
  }
}
