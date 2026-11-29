import { Component, computed, inject, input, OnDestroy, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { findCourse, flattenLessons } from '@/app/core/catalog';
import { formatPosition } from '@/app/core/format';
import { ProgressStore } from '@/app/core/progress.store';
import { Badge } from '@/app/components/badge';
import { Button } from '@/app/components/button';
import { ModuleCard } from '@/app/components/module-card';
import { ProgressBar } from '@/app/components/progress-bar';

/**
 * Corpo della pagina corso (/hub/:courseId).
 *
 * Hero del corso (statistiche, barra di avanzamento, CTA "Riprendi") + una
 * card per modulo con l'elenco lezioni. La prossima lezione da fare viene
 * evidenziata dentro l'elenco.
 */
@Component({
  selector: 'app-course-body',
  imports: [RouterLink, Badge, Button, ModuleCard, ProgressBar],
  template: `
    @if (course(); as course) {
      <div>
        <p class="mb-3">
          <a routerLink="/hub" class="text-sm text-muted no-underline hover:text-[var(--accent)]">
            ← I tuoi corsi
          </a>
        </p>

        <section class="island-shell rise-in rounded-2xl p-6 sm:p-8">
          <p class="island-kicker m-0 mb-2">Il tuo corso</p>
          <h1 class="display-title m-0 text-3xl leading-tight text-[var(--sea-ink)] sm:text-4xl">
            {{ course.title }}
          </h1>
          @if (course.subtitle; as subtitle) {
            <p class="mt-2 mb-0 text-base text-[var(--sea-ink-soft)]">{{ subtitle }}</p>
          }
          @if (course.description; as description) {
            <p class="mt-1.5 mb-0 max-w-[65ch] text-sm leading-relaxed text-muted">
              {{ description }}
            </p>
          }

          <div class="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>{{ course.modules.length }} moduli</span>
            <span aria-hidden="true">·</span>
            <span>{{ flat().length }} lezioni</span>
            <span aria-hidden="true">·</span>
            <span>
              <span class="font-semibold tabular-nums text-[var(--sea-ink)]">{{ doneCount() }}</span>
              completate
            </span>
            @if (complete()) {
              <app-badge tone="success">Corso completato</app-badge>
            }
          </div>

          <div class="mt-3 flex items-center gap-3">
            <div class="min-w-0 flex-1">
              <app-progress
                [value]="doneCount()"
                [total]="flat().length"
                [label]="progressLabel()"
              />
            </div>
            <span class="w-10 flex-none text-right text-xs tabular-nums text-muted">
              {{ percentage() }}%
            </span>
          </div>

          <div class="mt-5 flex flex-wrap items-center gap-2.5">
            @if (next(); as nextLesson) {
              <a
                [routerLink]="[coursePath(), 'l', nextLesson.lesson.id]"
                class="inline-flex max-w-full items-center gap-2 rounded-[10px] border border-[var(--accent-strong)] bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-white no-underline transition-all hover:bg-[var(--accent-hover)]"
              >
                <svg viewBox="0 0 12 12" class="h-3 w-3 flex-none" fill="currentColor" aria-hidden="true">
                  <path d="M3.2 1.8v8.4L10 6z" />
                </svg>
                <span class="min-w-0 truncate">
                  {{ nextPausedAt() > 5 ? 'Riprendi' : 'Inizia' }}: {{ nextLesson.lesson.title }}
                </span>
              </a>
            }
            @if (nextPausedAt() > 5) {
              <span
                class="rounded-full border border-hairline bg-panel2 px-2.5 py-1 text-xs text-muted"
              >
                in pausa a {{ formatPosition(nextPausedAt()) }}
              </span>
            }
            @if (flat().length > 0) {
              <span class="ms-auto">
                <app-button
                  [variant]="confirming() ? 'danger' : 'ghost'"
                  (click)="onReset()"
                >
                  {{ confirming() ? 'Sicuro? Clicca di nuovo' : 'Azzera progressi' }}
                </app-button>
              </span>
            }
          </div>
        </section>

        <section class="mt-6">
          @for (module of course.modules; track module.id; let i = $index) {
            <app-module-card
              [module]="module"
              [index]="i + 1"
              [doneMap]="done()"
              [pos]="pos()"
              [nextLessonId]="next()?.lesson?.id ?? null"
              [coursePath]="coursePath()"
              (toggle)="toggleLesson($event)"
            />
          }
        </section>
      </div>
    } @else {
      <div>
        <p>
          Corso "{{ courseId() }}" non trovato.
          <a routerLink="/hub" class="text-accent">← I tuoi corsi</a>
        </p>
      </div>
    }
  `,
})
export class CourseBody implements OnDestroy {
  private readonly progress = inject(ProgressStore);
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly courseId = input.required<string>();

  protected readonly confirming = signal(false);
  protected readonly formatPosition = formatPosition;

  protected readonly course = computed(() => findCourse(this.courseId()));
  protected readonly flat = computed(() => {
    const course = this.course();
    return course === null ? [] : flattenLessons(course);
  });

  protected readonly done = this.progress.done;
  protected readonly pos = this.progress.pos;

  protected readonly doneCount = computed(() => {
    const done = this.done();
    return this.flat().filter((entry) => done[entry.lesson.id] === true).length;
  });

  protected readonly percentage = computed(() => {
    const total = this.flat().length;
    return total === 0 ? 0 : Math.round((this.doneCount() / total) * 100);
  });

  protected readonly next = computed(() => {
    const done = this.done();
    return this.flat().find((entry) => done[entry.lesson.id] !== true) ?? null;
  });

  protected readonly complete = computed(() => this.flat().length > 0 && this.next() === null);

  protected readonly nextPausedAt = computed(() => {
    const next = this.next();
    return next === null ? 0 : (this.pos()[next.lesson.id] ?? 0);
  });

  protected readonly coursePath = computed(() => `/hub/${this.courseId()}`);

  protected readonly progressLabel = computed(() => {
    const course = this.course();
    return course === null
      ? ''
      : `${course.title}: ${this.doneCount()} di ${this.flat().length} lezioni`;
  });

  ngOnDestroy(): void {
    if (this.timer !== null) clearTimeout(this.timer);
  }

  protected toggleLesson(lessonId: string): void {
    if (this.done()[lessonId] === true) this.progress.unmarkDone(lessonId);
    else this.progress.markDone(lessonId);
  }

  protected onReset(): void {
    if (!this.confirming()) {
      this.confirming.set(true);
      if (this.timer !== null) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.confirming.set(false), 3500);
      return;
    }

    if (this.timer !== null) clearTimeout(this.timer);
    this.confirming.set(false);
    for (const entry of this.flat()) this.progress.unmarkDone(entry.lesson.id);
  }
}
