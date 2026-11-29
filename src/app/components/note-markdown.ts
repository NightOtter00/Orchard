import { Component, computed, effect, inject, input, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';

/**
 * Anteprima markdown delle note.
 *
 * - markdown → HTML lato client con `marked`;
 * - l'HTML grezzo nella nota viene prima escapato (le note sono personali ma
 *   non vanno eseguite);
 * - highlight.js viene caricato in modo asincrono solo se la nota contiene
 *   blocchi di codice, e solo lato client.
 */
@Component({
  selector: 'app-note-markdown',
  template: `
    @if (source().trim()) {
      <div
        class="prose prose-sm prose-neutral max-w-none rounded-[10px] border border-hairline bg-panel p-4 dark:prose-invert"
        [innerHTML]="safeHtml()"
      ></div>
    }
  `,
})
export class NoteMarkdown {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly sanitizer = inject(DomSanitizer);

  readonly source = input.required<string>();

  private readonly highlighted = signal<string | null>(null);

  protected readonly html = computed(() => {
    const parsed = marked.parse(escapeHtml(this.source()), { async: false });
    return typeof parsed === 'string' ? parsed : '';
  });

  private readonly hasCode = computed(() => this.html().includes('<pre'));

  protected readonly safeHtml = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(this.highlighted() ?? this.html()),
  );

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;

    effect((onCleanup) => {
      if (!this.hasCode()) return;

      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      void (async () => {
        try {
          const [{ default: hljs }, styles] = await Promise.all([
            import('highlight.js/lib/common'),
            import('highlight.js/styles/github.css'),
          ]);
          void styles; // import con effetti collaterali: registra gli stili

          const document = new DOMParser().parseFromString(this.html(), 'text/html');
          for (const block of document.querySelectorAll('pre > code')) {
            hljs.highlightElement(block as HTMLElement);
          }
          if (!cancelled) this.highlighted.set(document.body.innerHTML);
        } catch {
          // senza highlight si mostra comunque il markdown renderizzato
        }
      })();
    });
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
