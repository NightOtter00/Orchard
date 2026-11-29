import { Component } from '@angular/core';

/** Footer globale. */
@Component({
  selector: 'app-footer',
  template: `
    <footer
      class="site-footer mt-20 px-4 pt-10 text-[var(--sea-ink-soft)]"
      style="padding-bottom: max(1rem, env(safe-area-inset-bottom))"
    >
      <div
        class="page-wrap flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left"
      >
        <p class="m-0 text-sm">materiale © Sean Allen · uso personale</p>
        <div class="flex items-center gap-4">
          <p class="island-kicker m-0">Built with Analog</p>
        </div>
      </div>
    </footer>
  `,
})
export class Footer {}
