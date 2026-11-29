import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { courses, flattenAll, flattenLessons, type Course } from '@/app/core/catalog';
import { dayFormatter, formatPosition, todayDayNumber } from '@/app/core/format';
import {
  courseStats,
  dailyCompletions,
  fmtDays,
  recentCompletions,
} from '@/app/core/progress-stats';
import { ProgressStore } from '@/app/core/progress.store';
import { searchLessons, type Hit } from '@/app/core/search';
import { Badge } from '@/app/components/badge';
import { ProgressBar } from '@/app/components/progress-bar';

interface ResumePick {
  readonly courseId: string;
  readonly courseTitle: string;
  readonly lessonId: string;
  readonly lessonTitle: string;
  readonly pausedAt: number | null;
}

interface SparkBar {
  readonly index: number;
  readonly count: number;
  readonly height: number;
  readonly opacity: number;
}

/**
 * Hub (/hub): dashboard dei corsi. Puro rendering; la logica vive nei moduli
 * `progress-stats` (statistiche), `search` (ricerca) e `progress.store`
 * (stato utente).
 */
@Component({
  selector: 'app-hub-home',
  imports: [RouterLink, Badge, ProgressBar],
  template: `
    <main class="page-wrap px-4 pb-8 pt-10">
      <section class="island-shell rise-in rounded-2xl p-6 sm:p-8">
        <h1 class="display-title mb-3 text-4xl font-bold text-[var(--sea-ink)] sm:text-5xl">
          I tuoi corsi
        </h1>
        <p class="m-0 max-w-3xl text-base leading-8 text-[var(--sea-ink-soft)]">
          {{ courses.length }} corsi, {{ total() }} lezioni, {{ doneCount() }} completate.
        </p>
        <input
          class="demo-input mt-6"
          type="search"
          placeholder="Cerca una lezione, un corso o un modulo…"
          [value]="query()"
          (input)="onSearch($event)"
          autoComplete="off"
          aria-label="Cerca una lezione, un corso o un modulo"
        />
      </section>

      @if (!trimmed()) {
        @if (resume(); as resume) {
          <section class="island-shell mt-4 rounded-2xl p-5">
            <p class="island-kicker m-0 mb-2">Riprendi</p>
            <a
              [routerLink]="['/hub', resume.courseId, 'l', resume.lessonId]"
              class="group flex flex-wrap items-center gap-x-3 gap-y-1 no-underline"
            >
              <span
                class="display-title m-0 min-w-0 flex-1 text-lg text-[var(--sea-ink)] group-hover:text-[var(--accent)]"
              >
                {{ resume.lessonTitle }}
              </span>
              <span class="whitespace-nowrap text-xs text-muted">{{ resume.courseTitle }}</span>
              @if (resume.pausedAt !== null) {
                <span
                  class="inline-block whitespace-nowrap rounded-full border border-hairline bg-panel2 px-2 py-0.5 text-xs text-muted"
                >
                  in pausa a {{ formatPosition(resume.pausedAt) }}
                </span>
              }
              <svg
                viewBox="0 0 12 12"
                class="h-3.5 w-3.5 flex-none text-[var(--accent)]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path d="M4.5 2.8L7.7 6l-3.2 3.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </section>
        }
      }

      @if (trimmed()) {
        <section class="mt-4">
          <h2 class="display-title mb-2 mt-6 text-xl text-[var(--sea-ink)]">
            @if (pending()) {
              Ricerca…
            } @else if (results().length === 0) {
              Nessuna lezione trovata
            } @else {
              {{ results().length }} lezioni
            }
          </h2>
          <div class="island-shell overflow-hidden rounded-2xl">
            @for (hit of results(); track hit.lessonId) {
              <a
                [routerLink]="['/hub', hit.courseId, 'l', hit.lessonId]"
                class="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3 text-[var(--sea-ink)] no-underline last:border-b-0 hover:bg-panel2"
              >
                <span
                  [class]="
                    isDone(hit.lessonId)
                      ? 'w-1.5 self-stretch rounded-full bg-success'
                      : 'w-1.5 self-stretch rounded-full bg-hairline'
                  "
                ></span>
                <span class="min-w-0 flex-1">
                  <span [class]="isDone(hit.lessonId) ? 'block text-muted line-through' : 'block'">
                    {{ hit.title }}
                  </span>
                  <span class="block text-xs text-muted">{{ hit.moduleTitle }}</span>
                </span>
                <span class="whitespace-nowrap text-sm text-muted">{{ hit.courseTitle }}</span>
              </a>
            }
          </div>
        </section>
      } @else {
        <section class="island-shell mt-4 rounded-2xl p-5">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="display-title m-0 text-lg text-[var(--sea-ink)]">Avanzamento</h2>
            <span class="text-sm text-muted">{{ doneCount() }}/{{ total() }} lezioni completate</span>
          </div>

          <div class="mt-3 overflow-x-auto">
            @if (bars().length > 0) {
              <svg
                class="block h-10 w-full min-w-[280px]"
                [attr.viewBox]="viewBox()"
                preserveAspectRatio="none"
                role="img"
                aria-label="Lezioni completate negli ultimi 30 giorni"
              >
                <title>Lezioni completate negli ultimi 30 giorni</title>
                @for (bar of bars(); track bar.index) {
                  <rect
                    [attr.x]="bar.index * 10 + 2"
                    [attr.y]="38 - bar.height"
                    width="6"
                    [attr.height]="bar.height"
                    rx="1.5"
                    fill="var(--accent)"
                    [attr.opacity]="bar.opacity"
                  >
                    <title>{{ bar.count }} {{ bar.count === 1 ? 'lezione' : 'lezioni' }}</title>
                  </rect>
                }
              </svg>
            } @else {
              <p class="m-0 text-sm text-muted">
                Nessun completamento negli ultimi 30 giorni — il grafico si riempie man mano che
                segni le lezioni.
              </p>
            }
          </div>

          <ul class="m-0 mt-2 list-none p-0">
            @for (stat of stats(); track stat.course.id) {
              <li class="flex items-center gap-3 py-1.5">
                <span class="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink)]">
                  {{ stat.course.title }}
                </span>
                <span class="w-16 flex-none text-right text-xs tabular-nums text-muted">
                  {{ stat.dn }}/{{ stat.total }}
                </span>
                <span class="w-32 flex-none sm:w-44">
                  <app-progress
                    [value]="stat.dn"
                    [total]="stat.total"
                    [label]="statLabel(stat.course.title, stat.dn, stat.total)"
                  />
                </span>
                <span class="w-36 flex-none text-right text-xs text-muted sm:w-48">
                  @if (stat.remaining === 0) {
                    <app-badge tone="success">Completato</app-badge>
                  } @else if (stat.forecastDays !== null) {
                    Al ritmo attuale: {{ fmtDays(stat.forecastDays) }}
                  } @else if (stat.dn === 0) {
                    <app-badge tone="neutral">Da iniziare</app-badge>
                  } @else {
                    Stima dopo 2 lezioni completate
                  }
                </span>
              </li>
            }
          </ul>
        </section>

        @if (recent().length > 0) {
          <section class="island-shell mt-4 rounded-2xl p-5">
            <h2 class="display-title m-0 text-lg text-[var(--sea-ink)]">Completate di recente</h2>
            <ul class="m-0 mt-3 list-none p-0">
              @for (item of recent(); track item.lessonId) {
                <li
                  class="flex items-center gap-3 border-t border-[var(--line)] py-2 first:border-t-0 first:pt-0"
                >
                  <span class="h-1.5 w-1.5 flex-none rounded-full bg-success" aria-hidden="true"></span>
                  <a
                    [routerLink]="['/hub', item.courseId, 'l', item.lessonId]"
                    class="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink)] no-underline hover:text-[var(--accent)]"
                  >
                    {{ item.lessonTitle }}
                  </a>
                  <span class="hidden whitespace-nowrap text-xs text-muted sm:block">
                    {{ item.courseTitle }}
                  </span>
                  <span class="w-20 flex-none text-right text-xs tabular-nums text-muted">
                    {{ formatDay(item.doneAt) }}
                  </span>
                </li>
              }
            </ul>
          </section>
        }

        <section class="mt-4">
          @for (course of courses; track course.id; let index = $index) {
            <a
              [routerLink]="['/hub', course.id]"
              class="island-shell rise-in group mb-4 block rounded-2xl p-5 text-[var(--sea-ink)] no-underline transition-colors hover:bg-panel2"
              [style.animation-delay.ms]="index * 70 + 80"
            >
              <div class="flex items-baseline gap-3">
                <h2 class="display-title m-0 min-w-0 flex-1 text-xl group-hover:text-[var(--accent)]">
                  {{ course.title }}
                </h2>
                <span class="whitespace-nowrap text-xs tabular-nums text-muted">
                  {{ doneFor(course) }}/{{ totalFor(course) }}
                </span>
                @if (isCourseComplete(course)) {
                  <app-badge tone="success">Completato</app-badge>
                }
              </div>
              @if (course.subtitle; as subtitle) {
                <p class="mb-2 mt-0.5 text-sm text-muted">{{ subtitle }}</p>
              }
              <div class="-mt-1.5">
                <app-progress
                  [value]="doneFor(course)"
                  [total]="totalFor(course)"
                  [label]="courseLabel(course)"
                />
              </div>
            </a>
          }
        </section>
      }
    </main>
  `,
})
export class HubHome {
  private readonly progress = inject(ProgressStore);

  protected readonly courses = courses;
  protected readonly formatPosition = formatPosition;
  protected readonly fmtDays = fmtDays;

  private readonly done = this.progress.done;
  private readonly doneAt = this.progress.doneAt;
  private readonly pos = this.progress.pos;

  private readonly today = signal(todayDayNumber());

  protected readonly query = signal('');
  protected readonly pending = signal(false);
  protected readonly results = signal<readonly Hit[]>([]);
  private searchSequence = 0;

  protected readonly trimmed = computed(() => this.query().trim());

  private readonly allEntries = flattenAll();

  protected readonly total = computed(() => this.allEntries.length);

  protected readonly doneCount = computed(() => {
    const done = this.done();
    return this.allEntries.filter((entry) => done[entry.lesson.id] === true).length;
  });

  protected readonly stats = computed(() => courseStats(courses, this.done(), this.doneAt()));

  private readonly spark = computed(() => dailyCompletions(this.doneAt(), this.today()));

  protected readonly bars = computed<readonly SparkBar[]>(() => {
    const spark = this.spark();
    const max = Math.max(1, ...spark);
    return spark.flatMap((count, index) =>
      count > 0
        ? [
            {
              index,
              count,
              height: Math.max(4, (count / max) * 36),
              opacity: 0.35 + 0.65 * (count / max),
            },
          ]
        : [],
    );
  });

  protected readonly viewBox = computed(() => `0 0 ${this.spark().length * 10} 40`);

  protected readonly recent = computed(() =>
    recentCompletions(this.done(), this.doneAt(), this.allEntries),
  );

  protected readonly resume = computed<ResumePick | null>(() => {
    let lastActivity = 0;
    let activeCourseId: string | null = null;

    for (const entry of this.allEntries) {
      const at = this.doneAt()[entry.lesson.id] ?? 0;
      if (at > lastActivity) {
        lastActivity = at;
        activeCourseId = entry.course.id;
      }
    }

    const activeCourse =
      activeCourseId === null
        ? undefined
        : (courses.find((course) => course.id === activeCourseId) ?? undefined);
    const course = activeCourse ?? courses[0];
    if (course === undefined) return null;

    const flat = flattenLessons(course);
    const done = this.done();
    const pos = this.pos();
    const paused = flat.find(
      (entry) => done[entry.lesson.id] !== true && (pos[entry.lesson.id] ?? 0) > 5,
    );
    const pick = paused ?? flat.find((entry) => done[entry.lesson.id] !== true);
    if (pick === undefined) return null;

    const pausedAt = pos[pick.lesson.id] ?? 0;
    return {
      courseId: course.id,
      courseTitle: course.title,
      lessonId: pick.lesson.id,
      lessonTitle: pick.lesson.title,
      pausedAt: pausedAt > 5 ? pausedAt : null,
    };
  });

  protected onSearch(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;

    const value = event.target.value;
    this.query.set(value);

    const sequence = ++this.searchSequence;
    if (value.trim() !== '') this.pending.set(true);

    void searchLessons(value).then((hits) => {
      // scarta le risposte di richieste superate (l'utente ha già digitato)
      if (sequence !== this.searchSequence) return;
      this.results.set(hits);
      this.pending.set(false);
    });
  }

  protected isDone(lessonId: string): boolean {
    return this.done()[lessonId] === true;
  }

  protected doneFor(course: Course): number {
    const done = this.done();
    return flattenLessons(course).filter((entry) => done[entry.lesson.id] === true).length;
  }

  protected totalFor(course: Course): number {
    return flattenLessons(course).length;
  }

  protected isCourseComplete(course: Course): boolean {
    const total = this.totalFor(course);
    return total > 0 && this.doneFor(course) === total;
  }

  protected formatDay(timestamp: number): string {
    return dayFormatter.format(new Date(timestamp));
  }

  protected statLabel(title: string, done: number, total: number): string {
    return `Avanzamento ${title}: ${done} di ${total} lezioni`;
  }

  protected courseLabel(course: Course): string {
    return `${course.title}: ${this.doneFor(course)} di ${this.totalFor(course)} lezioni`;
  }
}
