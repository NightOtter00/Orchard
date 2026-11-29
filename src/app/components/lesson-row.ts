import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Lesson } from '@/app/core/catalog';
import { TYPE_LABELS } from '@/app/core/catalog';
import { formatPosition } from '@/app/core/format';
import { Badge } from '@/app/components/badge';
import { TypeIcon } from '@/app/components/type-icon';

/**
 * Riga di una lezione: checkbox di completamento, indice, titolo, badge
 * "Prossima", posizione in pausa e tipo. Condivisa tra lista normale e
 * lista virtualizzata.
 */
@Component({
  selector: 'app-lesson-row',
  imports: [RouterLink, Badge, TypeIcon],
  host: { class: 'contents' },
  template: `
    <button
      type="button"
      class="-m-[11px] flex h-[44px] w-[44px] flex-none cursor-pointer items-center justify-center rounded-md"
      [attr.aria-label]="checkLabel()"
      [attr.aria-pressed]="isDone()"
      [attr.title]="checkLabel()"
      (click)="toggle.emit()"
    >
      <span
        [class]="
          isDone()
            ? 'flex h-[22px] w-[22px] items-center justify-center rounded-md border border-success bg-success text-[var(--success-ink)]'
            : 'flex h-[22px] w-[22px] items-center justify-center rounded-md border border-hairline bg-transparent text-muted'
        "
      >
        @if (isDone()) {
          <svg
            viewBox="0 0 12 12"
            class="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M2.4 6.4l2.4 2.4 4.8-5.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        }
      </span>
    </button>

    <span
      aria-hidden="true"
      class="hidden w-6 flex-none text-right text-xs tabular-nums text-muted sm:block"
    >
      {{ lessonIndex() + 1 }}
    </span>

    <a
      [routerLink]="[coursePath(), 'l', lesson().id]"
      [class]="isDone() ? 'min-w-0 flex-1 truncate text-muted line-through' : 'min-w-0 flex-1 truncate text-ink'"
    >
      {{ lesson().title }}
    </a>

    @if (isNext() && !isDone()) {
      <app-badge tone="success"><span aria-hidden="true">▶ </span>Prossima</app-badge>
    }

    @if (!isDone() && pausedAt() > 5) {
      <span
        class="hidden rounded-full border border-hairline bg-panel2 px-2 py-0.5 text-xs text-muted lg:inline-block"
      >
        in pausa a {{ formatPosition(pausedAt()) }}
      </span>
    }

    <span class="flex flex-none items-center gap-1.5 text-xs text-muted">
      <app-type-icon [type]="lesson().type" />
      <span class="hidden md:inline">{{ typeLabel() }}</span>
    </span>

    <svg
      viewBox="0 0 12 12"
      class="hidden h-3 w-3 flex-none text-[var(--accent)] opacity-0 transition-opacity group-hover:opacity-100 sm:block"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M4.5 2.8L7.7 6l-3.2 3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  `,
})
export class LessonRow {
  readonly lesson = input.required<Lesson>();
  readonly lessonIndex = input.required<number>();
  readonly isDone = input.required<boolean>();
  readonly isNext = input.required<boolean>();
  readonly pausedAt = input.required<number>();
  readonly coursePath = input.required<string>();

  readonly toggle = output<void>();

  protected readonly formatPosition = formatPosition;

  protected typeLabel(): string {
    return TYPE_LABELS[this.lesson().type];
  }

  protected checkLabel(): string {
    const action = this.isDone() ? 'non completata' : 'completata';
    return `Segna "${this.lesson().title}" come ${action}`;
  }
}
