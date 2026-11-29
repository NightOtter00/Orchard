import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SessionService } from '@/app/core/session.service';

/** Stato sessione nell'header: placeholder, avatar + Esci, oppure Accedi. */
@Component({
  selector: 'app-auth-header',
  imports: [RouterLink],
  template: `
    @if (!session.loaded()) {
      <div class="h-8 w-8 animate-pulse rounded-full bg-[var(--chip-bg)]"></div>
    } @else if (session.user(); as user) {
      <div class="flex items-center gap-2">
        <div
          class="flex h-8 w-8 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[var(--panel2)]"
        >
          <span class="text-xs font-medium text-[var(--sea-ink-soft)]">
            {{ initial(user.name) }}
          </span>
        </div>
        <button
          type="button"
          (click)="logout()"
          class="inline-flex h-9 min-h-[44px] min-w-[44px] items-center rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] transition hover:-translate-y-0.5"
        >
          Esci
        </button>
      </div>
    } @else {
      <a
        routerLink="/auth"
        class="inline-flex h-9 min-h-[44px] min-w-[44px] items-center rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] no-underline transition hover:-translate-y-0.5"
      >
        Accedi
      </a>
    }
  `,
})
export class AuthHeader {
  private readonly router = inject(Router);
  protected readonly session = inject(SessionService);

  protected initial(name: string): string {
    const first = name.trim().charAt(0).toUpperCase();
    return first === '' ? 'U' : first;
  }

  protected logout(): void {
    void this.session.logout().then(() => this.router.navigateByUrl('/'));
  }
}
