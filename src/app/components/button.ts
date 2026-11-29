import { Component, computed, input } from '@angular/core';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const VARIANTS: Readonly<Record<ButtonVariant, string>> = {
  primary:
    'inline-flex items-center justify-center gap-0.5 border border-[var(--accent-strong)] bg-[var(--accent-strong)] text-white px-3 py-1.5 text-sm font-semibold rounded-[10px] cursor-pointer hover:translate-y-[-1px] hover:bg-[var(--accent-hover)] transition-all duration-180 disabled:cursor-not-allowed disabled:opacity-55 disabled:transform-none',
  secondary:
    'inline-flex items-center justify-center gap-0.5 border border-[var(--chip-line)] bg-[color-mix(in_oklab,var(--panel2)_74%,transparent)] text-[var(--sea-ink-soft)] px-3 py-1.5 text-sm font-semibold rounded-[10px] cursor-pointer hover:translate-y-[-1px] transition-all duration-180 disabled:cursor-not-allowed disabled:opacity-55 disabled:transform-none',
  danger:
    'inline-flex items-center justify-center gap-0.5 border border-[color-mix(in_oklab,var(--danger)_28%,transparent)] bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] text-[var(--danger-ink)] px-3 py-1.5 text-sm font-semibold rounded-[10px] cursor-pointer hover:translate-y-[-1px] transition-all duration-180 disabled:cursor-not-allowed disabled:opacity-55 disabled:transform-none',
  ghost:
    'inline-flex items-center justify-center gap-0.5 text-[var(--sea-ink-soft)] px-3 py-1.5 text-sm font-semibold cursor-pointer hover:text-[var(--sea-ink)] hover:bg-panel2 rounded-[10px] transition-all duration-180 disabled:cursor-not-allowed disabled:opacity-55 disabled:transform-none',
};

/** Bottone del design system. Il click risale al componente host. */
@Component({
  selector: 'app-button',
  template: `
    <button [type]="type()" [disabled]="disabled()" [class]="classes()">
      <ng-content />
    </button>
  `,
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly disabled = input<boolean>(false);

  protected readonly classes = computed(() => VARIANTS[this.variant()]);
}
