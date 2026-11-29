import { Component, computed, input } from '@angular/core';

type BadgeTone = 'neutral' | 'success';

const TONES: Readonly<Record<BadgeTone, string>> = {
  neutral: 'border-hairline bg-panel2 text-[var(--badge-ink)]',
  success:
    'border-[color-mix(in_oklab,var(--success)_38%,var(--line))] bg-[color-mix(in_oklab,var(--success)_9%,transparent)] text-[var(--badge-success-ink)]',
};

/** Badge di stato: pill outline con la voce Label del design system. */
@Component({
  selector: 'app-badge',
  template: `<span [class]="classes()"><ng-content /></span>`,
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');

  protected readonly classes = computed(
    () =>
      `inline-block whitespace-nowrap rounded-full border px-2.5 py-1 text-[0.69rem] font-bold uppercase tracking-[0.16em] ${TONES[this.tone()]}`,
  );
}
