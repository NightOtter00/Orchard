import {
  Component,
  computed,
  effect,
  inject,
  input,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  findCourse,
  flattenLessons,
  TYPE_LABELS,
  type LessonType,
} from '@/app/core/catalog';
import { ProgressStore } from '@/app/core/progress.store';
import { Badge } from '@/app/components/badge';
import { Banner } from '@/app/components/banner';
import { NoteMarkdown } from '@/app/components/note-markdown';
import { TypeIcon } from '@/app/components/type-icon';
import { VideoPlayer } from '@/app/components/video-player';

/**
 * Corpo della pagina lezione (/hub/:courseId/l/:lessonId).
 *
 * Hero della lezione (modulo, titolo, posizione nel corso), card media
 * (player/PDF/file/link), CTA di completamento, materiale, navigazione
 * precedente/successiva e note personali.
 */
@Component({
  selector: 'app-lesson-body',
  imports: [RouterLink, Badge, Banner, NoteMarkdown, TypeIcon, VideoPlayer],
  template: `
    <main class="page-wrap px-4 py-10">
      @if (course(); as course) {
        <p class="mb-3">
          <a
            [routerLink]="['/hub', courseId()]"
            class="text-sm text-muted no-underline hover:text-[var(--accent)]"
          >
            ← {{ course.title }}
          </a>
        </p>

        @if (entry(); as entry) {
          <section class="island-shell rise-in rounded-2xl p-6 sm:p-8">
            <p class="island-kicker m-0 mb-2">{{ entry.module.title }}</p>
            <h1 class="display-title m-0 text-3xl leading-tight text-[var(--sea-ink)] sm:text-4xl">
              {{ entry.lesson.title }}
            </h1>
            <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
              <span class="flex items-center gap-1.5">
                <app-type-icon [type]="entry.lesson.type" />
                {{ typeLabel(entry.lesson.type) }}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Lezione
                <span class="font-semibold tabular-nums text-[var(--sea-ink)]">
                  {{ index() + 1 }}
                </span>
                di {{ flat().length }}
              </span>
              @if (isDone()) {
                <app-badge tone="success"><span aria-hidden="true">✓ </span>Completata</app-badge>
              }
            </div>
          </section>

          <div class="rise-in mt-4" style="animation-delay: 70ms">
            @switch (entry.lesson.type) {
              @case ('video') {
                @if (entry.lesson.src; as src) {
                  <div class="island-shell rounded-2xl p-3 sm:p-4">
                    <app-video-player
                      [lessonId]="entry.lesson.id"
                      [src]="src"
                      (next)="goNext()"
                      (prev)="goPrev()"
                    />
                  </div>
                } @else {
                  <p [class]="emptyBox">{{ missingSrc('video') }}</p>
                }
              }
              @case ('pdf') {
                @if (entry.lesson.src; as src) {
                  <div class="island-shell rounded-2xl p-3 sm:p-4">
                    <iframe
                      class="h-[70vh] w-full rounded-lg border border-hairline bg-white"
                      [src]="src"
                      [title]="entry.lesson.title"
                    ></iframe>
                  </div>
                } @else {
                  <p [class]="emptyBox">{{ missingSrc('pdf') }}</p>
                }
              }
              @case ('file') {
                @if (!entry.lesson.src) {
                  <p [class]="emptyBox">{{ missingSrc('file') }}</p>
                }
              }
              @case ('link') {
                @if (!entry.lesson.src) {
                  <p [class]="emptyBox">{{ missingSrc('link') }}</p>
                }
              }
            }
          </div>

          <div class="rise-in my-5 flex flex-wrap items-center gap-2.5" style="animation-delay: 140ms">
            <button
              type="button"
              [class]="isDone() ? btnDone : btnAccent"
              (click)="toggleDone(entry.lesson.id)"
            >
              @if (isDone()) {
                <svg
                  viewBox="0 0 12 12"
                  class="h-3 w-3 flex-none"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <path d="M2.4 6.4l2.4 2.4 4.8-5.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
              {{ isDone() ? 'Completata — clic per annullare' : 'Segna come completata' }}
            </button>

            @if (entry.lesson.type === 'video') {
              @if (entry.lesson.src; as src) {
                <a [class]="btnSecondary" [href]="src" target="_blank" rel="noreferrer">
                  <svg
                    viewBox="0 0 12 12"
                    class="h-3 w-3 flex-none"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M6 2v7.2M2.8 6.4L6 9.6l3.2-3.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Scarica il video
                </a>
              }
            }
            @if (entry.lesson.type === 'pdf') {
              @if (entry.lesson.src; as src) {
                <a [class]="btnSecondary" [href]="src" target="_blank" rel="noreferrer">
                  Apri il PDF in una nuova scheda
                  <svg
                    viewBox="0 0 12 12"
                    class="h-3 w-3 flex-none"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M3 9l6-6M4.6 3H9v4.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              }
            }
            @if (entry.lesson.type === 'file') {
              @if (entry.lesson.src; as src) {
                <a [class]="btnAccent" [href]="src" target="_blank" rel="noreferrer">
                  Apri / scarica il file
                  <svg
                    viewBox="0 0 12 12"
                    class="h-3 w-3 flex-none"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M3 9l6-6M4.6 3H9v4.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              }
            }
            @if (entry.lesson.type === 'link') {
              @if (entry.lesson.src; as src) {
                <a [class]="btnAccent" [href]="src" target="_blank" rel="noreferrer">
                  Apri la risorsa esterna
                  <svg
                    viewBox="0 0 12 12"
                    class="h-3 w-3 flex-none"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M3 9l6-6M4.6 3H9v4.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              }
            }
          </div>

          @if (isDone()) {
            <app-banner>
              Lezione completata e cronologia aggiornata.
              @if (next(); as nextLesson) {
                Prossima:
                <a
                  [routerLink]="['/hub', courseId(), 'l', nextLesson.lesson.id]"
                  class="font-semibold text-accent no-underline hover:underline"
                >
                  {{ nextLesson.lesson.title }}
                </a>.
              } @else {
                Hai completato il corso — bel lavoro.
              }
            </app-banner>
          }

          @if (links().length > 0) {
            <section class="island-shell mt-5 overflow-hidden rounded-2xl">
              <header
                class="border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--panel2)_45%,transparent)] px-5 py-3.5"
              >
                <h2 class="display-title m-0 text-base sm:text-lg">
                  Materiale e link della lezione
                </h2>
              </header>
              <ul class="m-0 list-none p-0">
                @for (link of links(); track link.url) {
                  <li
                    class="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-panel2 sm:px-5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-[var(--line)]"
                  >
                    <span
                      class="flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-hairline bg-panel2 text-muted"
                    >
                      <svg
                        viewBox="0 0 12 12"
                        class="h-3 w-3 flex-none"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        aria-hidden="true"
                      >
                        @if (link.url.startsWith('/')) {
                          <path d="M6 2v7.2M2.8 6.4L6 9.6l3.2-3.2" strokeLinecap="round" strokeLinejoin="round" />
                        } @else {
                          <path d="M3 9l6-6M4.6 3H9v4.4" strokeLinecap="round" strokeLinejoin="round" />
                        }
                      </svg>
                    </span>
                    @if (link.url.startsWith('/')) {
                      <a
                        [href]="link.url"
                        download
                        class="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink)] no-underline hover:text-[var(--accent)]"
                      >
                        {{ link.title }}
                      </a>
                    } @else {
                      <a
                        [href]="link.url"
                        target="_blank"
                        rel="noreferrer"
                        class="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink)] no-underline hover:text-[var(--accent)]"
                      >
                        {{ link.title }}
                      </a>
                      <span class="hidden max-w-[240px] truncate text-xs text-muted sm:block">
                        {{ link.url }}
                      </span>
                    }
                  </li>
                }
              </ul>
            </section>
          }

          @if (prev() !== null || next() !== null) {
            <nav
              aria-label="Navigazione lezioni"
              [class]="prev() !== null && next() !== null ? 'mt-4 grid gap-3 sm:grid-cols-2' : 'mt-4 grid gap-3'"
            >
              @if (prev(); as previous) {
                <a
                  [routerLink]="['/hub', courseId(), 'l', previous.lesson.id]"
                  class="island-shell rise-in group flex items-center gap-3 rounded-2xl px-5 py-4 text-[var(--sea-ink)] no-underline transition-colors hover:bg-panel2"
                >
                  <svg
                    viewBox="0 0 12 12"
                    class="h-3.5 w-3.5 flex-none text-muted transition-colors group-hover:text-[var(--accent)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M9.5 6H2.5M5.6 2.8L2.4 6l3.2 3.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span class="min-w-0 flex-1">
                    <span class="island-kicker m-0 block">Precedente</span>
                    <span class="mt-1 block truncate text-sm font-semibold group-hover:text-[var(--accent)]">
                      {{ previous.lesson.title }}
                    </span>
                  </span>
                </a>
              }
              @if (next(); as nextLesson) {
                <a
                  [routerLink]="['/hub', courseId(), 'l', nextLesson.lesson.id]"
                  [class]="
                    prev() !== null
                      ? 'island-shell rise-in group flex items-center gap-3 rounded-2xl px-5 py-4 text-[var(--sea-ink)] no-underline transition-colors hover:bg-panel2'
                      : 'island-shell rise-in group flex items-center gap-3 rounded-2xl px-5 py-4 text-[var(--sea-ink)] no-underline transition-colors hover:bg-panel2 sm:col-start-2'
                  "
                  style="animation-delay: 70ms"
                >
                  <span class="min-w-0 flex-1 text-right">
                    <span class="island-kicker m-0 block">Successiva</span>
                    <span class="mt-1 block truncate text-sm font-semibold group-hover:text-[var(--accent)]">
                      {{ nextLesson.lesson.title }}
                    </span>
                  </span>
                  <svg
                    viewBox="0 0 12 12"
                    class="h-3.5 w-3.5 flex-none text-muted transition-colors group-hover:text-[var(--accent)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M2.5 6h7M6.4 2.8L9.6 6l-3.2 3.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              }
            </nav>
          }

          <section class="island-shell mt-4 rounded-2xl p-5 sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="display-title m-0 text-lg text-[var(--sea-ink)]">Note personali</h2>
              <span class="text-xs text-muted">salvate nel browser</span>
            </div>
            <textarea
              class="demo-input mt-3 min-h-[140px] w-full resize-y text-sm"
              placeholder="Appunti su questa lezione (salvati nel browser)…"
              [value]="note()"
              (input)="onNoteInput($event)"
              aria-label="Note personali sulla lezione"
            ></textarea>
            @if (note().trim()) {
              <div class="mt-2">
                <button
                  type="button"
                  (click)="showPreview.set(!showPreview())"
                  class="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-accent hover:brightness-110"
                  [attr.aria-pressed]="showPreview()"
                  [attr.aria-expanded]="showPreview()"
                >
                  Anteprima markdown
                  <svg
                    [class]="
                      showPreview()
                        ? 'h-3 w-3 transition-transform'
                        : 'h-3 w-3 transition-transform -rotate-90'
                    "
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                    viewBox="0 0 12 12"
                  >
                    <path d="M3 4.5l3 3 3-3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                @if (showPreview()) {
                  <div class="mt-2">
                    <app-note-markdown [source]="note()" />
                  </div>
                }
              </div>
            }
          </section>
        } @else {
          <p>
            Lezione "{{ lessonId() }}" non trovata.
            <a [routerLink]="['/hub', course.id]" class="text-accent">← {{ course.title }}</a>
          </p>
        }
      } @else {
        <p>
          Corso "{{ courseId() }}" non trovato.
          <a routerLink="/courses" class="text-accent">← Catalogo corsi</a>
        </p>
      }
    </main>
  `,
})
export class LessonBody {
  private readonly router = inject(Router);
  private readonly progress = inject(ProgressStore);
  private readonly platformId = inject(PLATFORM_ID);

  readonly courseId = input.required<string>();
  readonly lessonId = input.required<string>();

  protected readonly emptyBox =
    'rounded-xl border border-dashed border-hairline bg-panel p-8 text-center text-muted';
  protected readonly btnAccent =
    'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[var(--accent-strong)] bg-[var(--accent-strong)] px-3.5 py-2 text-sm font-semibold text-white hover:brightness-110';
  protected readonly btnDone =
    'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-success bg-success px-3.5 py-2 text-sm font-semibold text-[var(--success-ink)] hover:brightness-110';
  protected readonly btnSecondary =
    'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[var(--chip-line)] bg-[color-mix(in_oklab,var(--panel2)_74%,transparent)] px-3.5 py-2 text-sm font-semibold text-[var(--sea-ink-soft)] transition-all duration-180 hover:translate-y-[-1px]';

  protected readonly showPreview = signal(true);

  protected readonly course = computed(() => findCourse(this.courseId()));
  protected readonly flat = computed(() => {
    const course = this.course();
    return course === null ? [] : flattenLessons(course);
  });

  protected readonly index = computed(() =>
    this.flat().findIndex((entry) => entry.lesson.id === this.lessonId()),
  );

  protected readonly entry = computed(() => {
    const index = this.index();
    return index === -1 ? null : (this.flat()[index] ?? null);
  });

  protected readonly prev = computed(() => {
    const index = this.index();
    return index > 0 ? (this.flat()[index - 1] ?? null) : null;
  });

  protected readonly next = computed(() => {
    const index = this.index();
    return index >= 0 && index < this.flat().length - 1 ? (this.flat()[index + 1] ?? null) : null;
  });

  protected readonly lesson = computed(() => this.entry()?.lesson ?? null);

  protected readonly isDone = computed(() => {
    const lesson = this.lesson();
    return lesson !== null && this.progress.done()[lesson.id] === true;
  });

  protected readonly note = computed(() => {
    const lesson = this.lesson();
    return lesson === null ? '' : (this.progress.notes()[lesson.id] ?? '');
  });

  protected readonly links = computed(() => this.lesson()?.links ?? []);

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;

    // prefetch della prossima lezione a idle: 2 byte scaldano la cache senza
    // scaricare il video
    effect((onCleanup) => {
      const src = this.next()?.lesson.src;
      if (src === undefined || src === '') return;

      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      const prefetch = (): void => {
        if (cancelled) return;
        void fetch(src, { headers: { Range: 'bytes=0-1' } }).catch(() => undefined);
      };

      if (typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(prefetch, { timeout: 4000 });
        onCleanup(() => window.cancelIdleCallback(id));
      } else {
        const id = window.setTimeout(prefetch, 1500);
        onCleanup(() => window.clearTimeout(id));
      }
    });

    effect(() => {
      const lesson = this.lesson();
      if (lesson !== null && (lesson.src === undefined || lesson.src === '')) {
        console.warn(
          `[orchard] lezione "${lesson.id}" senza src: aggiungilo in src/data/catalog.json`,
        );
      }
    });
  }

  protected typeLabel(type: LessonType): string {
    return TYPE_LABELS[type];
  }

  protected missingSrc(type: LessonType): string {
    switch (type) {
      case 'video':
        return 'Il video di questa lezione non è ancora disponibile. Torna più tardi.';
      case 'pdf':
        return 'Il PDF di questa lezione non è ancora disponibile. Torna più tardi.';
      case 'file':
        return 'Il file di questa lezione non è ancora disponibile. Torna più tardi.';
      case 'link':
        return 'La risorsa esterna non è ancora configurata. Torna più tardi.';
    }
  }

  protected toggleDone(lessonId: string): void {
    if (this.progress.done()[lessonId] === true) this.progress.unmarkDone(lessonId);
    else this.progress.markDone(lessonId);
  }

  protected onNoteInput(event: Event): void {
    const lesson = this.lesson();
    if (lesson === null || !(event.target instanceof HTMLTextAreaElement)) return;
    this.progress.setNote(lesson.id, event.target.value);
  }

  protected goNext(): void {
    const next = this.next();
    if (next !== null) void this.router.navigate(['/hub', this.courseId(), 'l', next.lesson.id]);
  }

  protected goPrev(): void {
    const prev = this.prev();
    if (prev !== null) void this.router.navigate(['/hub', this.courseId(), 'l', prev.lesson.id]);
  }
}
