import { Component, input } from '@angular/core';
import type { LessonType } from '@/app/core/catalog';

/**
 * Icona del tipo di lezione. Riempita con `currentColor`: nessun colore
 * fuori dal design system.
 */
@Component({
  selector: 'app-type-icon',
  template: `
    @switch (type()) {
      @case ('video') {
        <svg viewBox="0 0 12 12" class="h-3.5 w-3.5 flex-none" fill="currentColor" aria-hidden="true">
          <path d="M3.2 1.8v8.4L10 6z" />
        </svg>
      }
      @case ('pdf') {
        <svg
          viewBox="0 0 12 12"
          class="h-3.5 w-3.5 flex-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          aria-hidden="true"
        >
          <path d="M2.5 1.5h4.6l2.4 2.4v6.6h-7z" strokeLinejoin="round" />
          <path d="M7 1.6v2.4h2.4" strokeLinejoin="round" />
        </svg>
      }
      @case ('file') {
        <svg
          viewBox="0 0 12 12"
          class="h-3.5 w-3.5 flex-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          aria-hidden="true"
        >
          <path d="M2.5 1.5h4.6l2.4 2.4v6.6h-7z" strokeLinejoin="round" />
          <path d="M7 1.6v2.4h2.4" strokeLinejoin="round" />
        </svg>
      }
      @case ('link') {
        <svg
          viewBox="0 0 12 12"
          class="h-3.5 w-3.5 flex-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M2.5 9.5l7-7M4.5 2.5h5v5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      }
    }
  `,
})
export class TypeIcon {
  readonly type = input.required<LessonType>();
}
