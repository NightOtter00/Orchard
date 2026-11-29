import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SessionService } from '@/app/core/session.service';
import { BRAND } from '@/shared/brand';
import { AuthHeader } from '@/app/components/auth-header';
import { CoreMark } from '@/app/components/core-mark';
import { ThemeToggle } from '@/app/components/theme-toggle';

/** Header globale: brand, navigazione pubblica/hub e stato sessione. */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, AuthHeader, CoreMark, ThemeToggle],
  template: `
    <header
      class="sticky top-0 z-50 border-b border-[var(--line)] bg-[var(--header-bg)] px-4 backdrop-blur-lg"
    >
      <nav class="page-wrap flex flex-wrap items-center gap-x-3 gap-y-2 py-3 sm:py-4">
        <h2 class="m-0 flex-shrink-0 text-base font-semibold tracking-tight">
          <a
            routerLink="/"
            class="inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm text-[var(--sea-ink)] no-underline shadow-[0_8px_24px_var(--shadow)] sm:px-4 sm:py-2"
          >
            <app-core-mark [size]="24" />
            {{ brand.name }}
          </a>
        </h2>

        <div
          class="order-3 flex w-full flex-wrap items-center gap-x-4 gap-y-1 pb-1 text-sm font-semibold sm:order-none sm:w-auto sm:flex-nowrap sm:pb-0"
        >
          <a
            routerLink="/"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{ exact: true }"
            class="nav-link min-h-[44px] items-center px-4 py-2"
          >
            Home
          </a>
          @if (!authed()) {
            <a routerLink="/courses" routerLinkActive="is-active" class="nav-link min-h-[44px] items-center px-4 py-2">
              Corsi
            </a>
          }
          @if (authed()) {
            <a routerLink="/hub" routerLinkActive="is-active" class="nav-link min-h-[44px] items-center px-4 py-2">
              Hub
            </a>
          }
        </div>

        <div class="ml-auto flex items-center gap-1.5 sm:gap-2">
          <app-auth-header />
          <app-theme-toggle />
        </div>
      </nav>
    </header>
  `,
})
export class Header {
  private readonly session = inject(SessionService);

  protected readonly brand = BRAND;
  protected readonly authed = computed(() => this.session.user() !== null);
}
