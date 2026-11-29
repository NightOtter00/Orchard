import {
  afterNextRender,
  Component,
  computed,
  inject,
  OnDestroy,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

type ThemeMode = 'light' | 'dark' | 'auto';

const STORAGE_KEY = 'theme';

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'auto';
}

function readMode(): ThemeMode {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return isThemeMode(stored) ? stored : 'auto';
}

function applyMode(mode: ThemeMode): void {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode;

  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);

  if (mode === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);

  root.style.colorScheme = resolved;
}

/**
 * Toggle del tema `light → dark → auto`.
 * L'anti-flash iniziale vive in `index.html`; qui si sincronizza il controllo
 * con localStorage e con il cambio di tema di sistema.
 */
@Component({
  selector: 'app-theme-toggle',
  template: `
    <button
      type="button"
      (click)="toggle()"
      [attr.aria-label]="label()"
      [attr.title]="label()"
      class="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] shadow-[0_8px_22px_var(--shadow)] transition hover:-translate-y-0.5"
    >
      {{ text() }}
    </button>
  `,
})
export class ThemeToggle implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly modeSignal = signal<ThemeMode>('auto');

  private media: MediaQueryList | null = null;
  private readonly onSystemChange = (): void => {
    if (this.modeSignal() === 'auto') applyMode('auto');
  };
  private readonly onStorage = (event: StorageEvent): void => {
    if (event.key !== STORAGE_KEY) return;
    const next = isThemeMode(event.newValue) ? event.newValue : 'auto';
    this.modeSignal.set(next);
    applyMode(next);
  };

  readonly text = computed(() => {
    const mode = this.modeSignal();
    return mode === 'auto' ? 'Auto' : mode === 'dark' ? 'Dark' : 'Light';
  });

  readonly label = computed(() => {
    const mode = this.modeSignal();
    return mode === 'auto'
      ? 'Tema: auto (di sistema). Clicca per passare al tema chiaro.'
      : `Tema: ${mode === 'dark' ? 'scuro' : 'chiaro'}. Clicca per cambiare modalità.`;
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      afterNextRender(() => {
        const mode = readMode();
        this.modeSignal.set(mode);
        applyMode(mode);

        this.media = window.matchMedia('(prefers-color-scheme: dark)');
        this.media.addEventListener('change', this.onSystemChange);
        window.addEventListener('storage', this.onStorage);
      });
    }
  }

  ngOnDestroy(): void {
    this.media?.removeEventListener('change', this.onSystemChange);
    if (isPlatformBrowser(this.platformId)) window.removeEventListener('storage', this.onStorage);
  }

  toggle(): void {
    const mode = this.modeSignal();
    const next: ThemeMode = mode === 'light' ? 'dark' : mode === 'dark' ? 'auto' : 'light';
    window.localStorage.setItem(STORAGE_KEY, next);
    this.modeSignal.set(next);
    applyMode(next);
  }
}
