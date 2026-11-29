import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ProgressStore } from '@/app/core/progress.store';
import { formatPosition } from '@/app/core/format';

/**
 * Player HTML5 con "riprendi da dove eri": la posizione viene salvata nello
 * store ogni 5 secondi durante la riproduzione e ripristinata a
 * `loadedmetadata`.
 *
 * Hotkeys: spazio/K play-pause, ←/J e →/L ±10s, F fullscreen, N/P lezione
 * successiva/precedente. I tasti non vengono intercettati mentre si scrive
 * in un campo.
 */
@Component({
  selector: 'app-video-player',
  template: `
    <div>
      <video
        #video
        class="max-h-[70vh] w-full rounded-lg bg-black"
        [src]="src()"
        controls
        playsInline
        preload="metadata"
        (loadedmetadata)="onLoadedMetadata()"
        (timeupdate)="onTimeUpdate()"
        (ended)="onEnded()"
      ></video>

      <div class="mt-2 flex flex-wrap items-center gap-2.5">
        @if (resumeAt(); as pausedAt) {
          <span
            class="inline-block whitespace-nowrap rounded-full border border-hairline bg-panel2 px-2 py-0.5 text-xs text-muted"
          >
            in pausa a {{ formatPosition(pausedAt) }}
          </span>
        }
        <button type="button" [class]="restartClasses()" (click)="onRestartClick()">
          {{ confirmRestart() ? 'Sicuro? Riclicca per riavviare' : 'Ricomincia da capo' }}
        </button>
      </div>
    </div>
  `,
})
export class VideoPlayer {
  private readonly progress = inject(ProgressStore);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly lessonId = input.required<string>();
  readonly src = input.required<string>();

  readonly next = output<void>();
  readonly prev = output<void>();

  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('video');
  private lastSave = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  protected readonly confirmRestart = signal(false);

  protected readonly formatPosition = formatPosition;

  protected readonly resumeAt = computed(() => {
    const saved = this.progress.pos()[this.lessonId()];
    return typeof saved === 'number' && saved > 5 ? saved : null;
  });

  protected readonly restartClasses = computed(() => {
    const base =
      'inline-flex cursor-pointer items-center justify-center rounded-[10px] border px-3.5 py-2 text-sm font-semibold transition-all duration-180 hover:translate-y-[-1px]';
    return this.confirmRestart()
      ? `${base} border-[color-mix(in_oklab,var(--danger)_28%,transparent)] bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] text-[var(--danger-ink)]`
      : `${base} border-[var(--chip-line)] bg-[color-mix(in_oklab,var(--panel2)_74%,transparent)] text-[var(--sea-ink-soft)]`;
  });

  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;

    const video = this.videoRef()?.nativeElement;
    const key = event.key;

    if (key === ' ' || key === 'Spacebar' || key === 'k' || key === 'K') {
      if (video === undefined) return;
      event.preventDefault();
      if (video.paused) void video.play();
      else video.pause();
      return;
    }

    if (key === 'ArrowLeft' || key === 'j' || key === 'J') {
      if (video === undefined) return;
      event.preventDefault();
      video.currentTime = Math.max(0, video.currentTime - 10);
      return;
    }

    if (key === 'ArrowRight' || key === 'l' || key === 'L') {
      if (video === undefined) return;
      event.preventDefault();
      const limit = Number.isFinite(video.duration) ? video.duration : Number.POSITIVE_INFINITY;
      video.currentTime = Math.min(limit, video.currentTime + 10);
      return;
    }

    if (key === 'f' || key === 'F') {
      if (video === undefined) return;
      event.preventDefault();
      if (document.fullscreenElement !== null) void document.exitFullscreen();
      else void video.requestFullscreen?.();
      return;
    }

    if (key === 'n' || key === 'N') {
      event.preventDefault();
      this.next.emit();
      return;
    }

    if (key === 'p' || key === 'P') {
      event.preventDefault();
      this.prev.emit();
    }
  };

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    afterNextRender(() => window.addEventListener('keydown', this.onKeydown));
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('keydown', this.onKeydown);
      if (this.timer !== null) clearTimeout(this.timer);
    });
  }

  protected onLoadedMetadata(): void {
    const video = this.videoRef()?.nativeElement;
    const resumeAt = this.resumeAt();
    if (video === undefined || resumeAt === null) return;
    if (Number.isFinite(video.duration) && resumeAt < video.duration - 15) {
      video.currentTime = Math.max(0, resumeAt - 3);
    }
  }

  protected onTimeUpdate(): void {
    const video = this.videoRef()?.nativeElement;
    if (video === undefined) return;
    const now = Date.now();
    if (now - this.lastSave >= 5000) {
      this.lastSave = now;
      this.progress.setPos(this.lessonId(), video.currentTime);
    }
  }

  protected onEnded(): void {
    this.progress.clearPos(this.lessonId());
  }

  protected onRestartClick(): void {
    if (!this.confirmRestart()) {
      this.confirmRestart.set(true);
      if (this.timer !== null) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.confirmRestart.set(false), 3500);
      return;
    }

    if (this.timer !== null) clearTimeout(this.timer);
    this.confirmRestart.set(false);

    const video = this.videoRef()?.nativeElement;
    if (video !== undefined) video.currentTime = 0;
    this.lastSave = 0;
    this.progress.clearPos(this.lessonId());
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  );
}
