import { Component, input } from '@angular/core';

/**
 * Marchio Orchard: mela tagliata a metà, con la stella dei cinque semi.
 * Outline in `currentColor`, semi nel rosso accent del design system.
 */
@Component({
  selector: 'app-core-mark',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      class="flex-none"
    >
      <path
        d="M20 10.2 C 16.2 6.9 9.8 7.4 7.2 12.1 C 5 16.5 6.4 22 9.5 26.4 C 12.1 30 15.6 33.2 18.2 33.2 C 18.8 33.2 19.4 33 20 32.7 C 20.6 33 21.2 33.2 21.8 33.2 C 24.4 33.2 27.9 30 30.5 26.4 C 33.6 22 35 16.5 32.8 12.1 C 30.2 7.4 23.8 6.9 20 10.2 Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M20 10.2 C 20.1 7.7 21.2 5.9 23.4 4.6"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <g fill="currentColor" style="color: var(--color-accent)">
        @for (deg of seeds; track deg; let index = $index) {
          <ellipse
            [class.coremark-seed]="animate()"
            [style.animation-delay.ms]="animate() ? 120 + index * 110 : null"
            cx="20"
            cy="18.9"
            rx="1.7"
            ry="3.1"
            [attr.transform]="'rotate(' + deg + ' 20 22.4)'"
          />
        }
      </g>
    </svg>
  `,
})
export class CoreMark {
  readonly size = input<number>(28);
  readonly animate = input<boolean>(false);

  protected readonly seeds = [-90, -18, 54, 126, 198] as const;
}
