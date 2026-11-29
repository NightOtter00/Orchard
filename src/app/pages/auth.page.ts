import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { injectQuery, type RouteMeta } from '@analogjs/router';
import { SessionService } from '@/app/core/session.service';
import { BRAND } from '@/shared/brand';

export const routeMeta = { title: 'Accedi' } satisfies RouteMeta;

/**
 * Pagina di accesso.
 *
 * Il form chiama `/api/login`, che valida `SITE_USER`/`SITE_PASS` e apre la
 * sessione via cookie better-auth (30 giorni): niente prompt Basic del
 * browser, solo questa pagina. `?to=` riporta alla pagina richiesta.
 */
@Component({
  selector: 'app-auth-page',
  template: `
    <main class="demo-page demo-center">
      @if (!session.loaded()) {
        <div
          class="h-5 w-5 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--accent-strong)]"
          role="status"
          aria-label="Verifica della sessione"
        ></div>
      } @else if (session.user(); as user) {
        <section class="demo-panel w-full max-w-md space-y-6">
          <div class="space-y-1.5">
            <p class="island-kicker mb-2">{{ brand.name }}</p>
            <h1 class="demo-title">Bentornato</h1>
            <p class="demo-muted text-sm">Hai effettuato l'accesso come {{ user.email }}</p>
          </div>

          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--panel2)]"
            >
              <span class="text-sm font-medium text-[var(--sea-ink-soft)]">
                {{ initial(user.name) }}
              </span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{{ user.name }}</p>
              <p class="truncate text-xs text-[var(--sea-ink-soft)]">{{ user.email }}</p>
            </div>
          </div>

          <button type="button" (click)="logout()" class="demo-button demo-button-secondary w-full">
            Esci
          </button>
        </section>
      } @else {
        <section class="demo-panel w-full max-w-md">
          <p class="island-kicker mb-2">{{ brand.name }}</p>
          <h1 class="demo-title">Accedi</h1>
          <p class="demo-muted mt-2 mb-6 text-sm">
            Usa le credenziali del sito (SITE_USER / SITE_PASS). La sessione resta attiva 30
            giorni.
          </p>

          <form (submit)="onSubmit($event)" class="grid gap-4">
            <div class="grid gap-2">
              <label for="user" class="text-sm font-medium leading-none">Utente</label>
              <input
                id="user"
                type="text"
                class="demo-input"
                required
                maxLength="100"
                autoComplete="username"
                aria-describedby="user-hint"
                [value]="user()"
                (input)="onUserInput($event)"
              />
              <p id="user-hint" class="mt-1 text-xs text-[var(--sea-ink-soft)]">
                Nome utente configurato sul sito
              </p>
            </div>

            <div class="grid gap-2">
              <label for="password" class="text-sm font-medium leading-none">Password</label>
              <input
                id="password"
                type="password"
                class="demo-input"
                required
                maxLength="128"
                autoComplete="current-password"
                aria-describedby="password-hint"
                [value]="password()"
                (input)="onPasswordInput($event)"
              />
              <p id="password-hint" class="mt-1 text-xs text-[var(--sea-ink-soft)]">
                Password configurata sul sito
              </p>
            </div>

            @if (error(); as message) {
              <div class="demo-alert demo-alert-danger" role="alert">
                <p class="text-sm text-[var(--accent)]">{{ message }}</p>
              </div>
            }

            <button type="submit" [disabled]="loading()" class="demo-button w-full">
              @if (loading()) {
                <span class="flex items-center justify-center gap-2">
                  <span
                    class="h-4 w-4 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--accent-strong)]"
                  ></span>
                  <span>Un attimo…</span>
                </span>
              } @else {
                Accedi
              }
            </button>
          </form>
        </section>
      }
    </main>
  `,
})
export default class AuthPage {
  private readonly router = inject(Router);
  private readonly query = injectQuery();
  protected readonly session = inject(SessionService);
  protected readonly brand = BRAND;

  protected readonly user = signal('');
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly loading = signal(false);

  private readonly target = computed(() => safeTarget(this.query()['to']));

  protected initial(name: string): string {
    const first = name.trim().charAt(0).toUpperCase();
    return first === '' ? 'U' : first;
  }

  protected onUserInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.user.set(event.target.value);
  }

  protected onPasswordInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.password.set(event.target.value);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (this.loading()) return;

    this.error.set('');
    this.loading.set(true);

    void this.session.login(this.user(), this.password()).then((result) => {
      this.loading.set(false);
      if (result.ok) {
        void this.router.navigateByUrl(this.target());
        return;
      }
      this.error.set(
        result.error === 'unconfigured'
          ? 'Credenziali non configurate sul server (SITE_USER / SITE_PASS).'
          : result.error === 'bad-credentials'
            ? 'Credenziali errate.'
            : 'Si è verificato un errore inatteso.',
      );
    });
  }

  protected logout(): void {
    void this.session.logout().then(() => this.router.navigateByUrl('/'));
  }
}

/** Destinazione interna del redirect, con fallback sicuro. */
function safeTarget(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) {
    return '/hub';
  }
  return value;
}
