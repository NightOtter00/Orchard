import { Component, computed, input } from '@angular/core';

/**
 * Barra di progresso. Senza nome accessibile le screen reader annunciano
 * solo "progressbar, 60%": la label (il soggetto) arriva dai call-site.
 */
@Component({
  selector: 'app-progress',
  template: `
    <div
      class="h-1.5 w-full overflow-hidden rounded-full border border-hairline bg-panel2"
      role="progressbar"
      [attr.aria-valuenow]="pct()"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-label]="label() ?? null"
    >
      <div
        class="h-full rounded-full bg-success transition-[width] duration-300"
        [style.width.%]="pct()"
      ></div>
    </div>
  `,
})
export class ProgressBar {
  readonly value = input.required<number>();
  readonly total = input.required<number>();
  /** Nome accessibile: di cosa è la barra (corso o contatore). */
  readonly label = input<string | null>(null);

  protected readonly pct = computed(() => {
    const total = this.total();
    return total > 0 ? Math.round((this.value() / total) * 100) : 0;
  });
}
