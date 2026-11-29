import { Component, computed, input, output } from '@angular/core';
import type { Module } from '@/app/core/catalog';
import { ProgressBar } from '@/app/components/progress-bar';
import { LessonList } from '@/app/components/lesson-list';

/**
 * Card di un modulo: header con numero, titolo e avanzamento, poi la lista
 * delle lezioni (virtualizzata quando sono molte).
 */
@Component({
  selector: 'app-module-card',
  imports: [ProgressBar, LessonList],
  template: `
    <section
      class="island-shell rise-in mb-4 overflow-hidden rounded-2xl"
      [style.animation-delay.ms]="index() * 70 + 80"
    >
      <header
        class="flex items-center gap-3 border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--panel2)_45%,transparent)] px-4 py-3.5 sm:px-5"
      >
        <span
          aria-hidden="true"
          class="display-title w-6 flex-none text-center text-sm text-[var(--accent)]"
        >
          {{ indexLabel() }}
        </span>
        <h2 class="display-title m-0 min-w-0 flex-1 truncate text-base sm:text-lg">
          {{ module().title }}
        </h2>
        <span class="flex-none text-xs tabular-nums text-muted">{{ done() }}/{{ total() }}</span>
        <span class="hidden w-28 flex-none sm:block">
          <app-progress
            [value]="done()"
            [total]="total()"
            [label]="progressLabel()"
          />
        </span>
      </header>

      <app-lesson-list
        [lessons]="module().lessons"
        [done]="doneMap()"
        [pos]="pos()"
        [nextLessonId]="nextLessonId()"
        [coursePath]="coursePath()"
        (toggle)="toggle.emit($event)"
      />
    </section>
  `,
})
export class ModuleCard {
  readonly module = input.required<Module>();
  readonly index = input.required<number>();
  readonly doneMap = input.required<Readonly<Record<string, boolean>>>();
  readonly pos = input.required<Readonly<Record<string, number>>>();
  readonly nextLessonId = input<string | null>(null);
  readonly coursePath = input.required<string>();

  readonly toggle = output<string>();

  protected readonly total = computed(() => this.module().lessons.length);

  protected readonly done = computed(() => {
    const done = this.doneMap();
    return this.module().lessons.filter((lesson) => done[lesson.id] === true).length;
  });

  protected readonly indexLabel = computed(() => String(this.index()).padStart(2, '0'));

  protected readonly progressLabel = computed(
    () =>
      `Modulo "${this.module().title}": ${this.done()} di ${this.total()} lezioni completate`,
  );
}
