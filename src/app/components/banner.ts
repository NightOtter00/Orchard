import { Component } from '@angular/core';

/** Banner di conferma: feedback non modale, `role="status"` per gli screen reader. */
@Component({
  selector: 'app-banner',
  template: `
    <p
      role="status"
      class="my-5 flex items-center gap-3 rounded-[14px] border px-4 py-3 text-sm text-[var(--sea-ink)]"
      style="border-color: color-mix(in oklab, var(--success) 35%, var(--line)); background: color-mix(in oklab, var(--success) 9%, transparent)"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        class="h-5 w-5 flex-none text-success"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="8.2" />
        <path d="M6.4 10.4l2.4 2.4 4.8-5.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span class="min-w-0"><ng-content /></span>
    </p>
  `,
})
export class Banner {}
