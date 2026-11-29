import { Component, input, output } from '@angular/core';
import { ScrollingModule } from '@angular/cdk/scrolling';
import type { Lesson } from '@/app/core/catalog';
import { LessonRow } from '@/app/components/lesson-row';

const VIRTUAL_THRESHOLD = 15;

const ROW_CLASSES =
  'group relative flex items-center gap-2.5 px-4 py-2.5 transition-colors hover:bg-panel2 sm:px-5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-[var(--line)]';

const NEXT_ROW_CLASSES =
  'bg-[color-mix(in_oklab,var(--accent)_6%,transparent)] shadow-[inset_3px_0_0_var(--accent)]';

/**
 * Lista delle lezioni di un modulo. Oltre 15 lezioni usa il virtual scroll
 * del CDK (`itemSize` 45, la stessa altezza della riga) per non montare
 * centinaia di nodi.
 */
@Component({
  selector: 'app-lesson-list',
  imports: [ScrollingModule, LessonRow],
  template: `
    @if (virtual()) {
      <cdk-virtual-scroll-viewport itemSize="45" class="block h-[24rem]">
        <div
          *cdkVirtualFor="let lesson of lessons(); let i = index"
          [class]="rowClass(lesson)"
        >
          <app-lesson-row
            [lesson]="lesson"
            [lessonIndex]="i"
            [isDone]="isDone(lesson)"
            [isNext]="lesson.id === nextLessonId()"
            [pausedAt]="pausedAt(lesson)"
            [coursePath]="coursePath()"
            (toggle)="toggle.emit(lesson.id)"
          />
        </div>
      </cdk-virtual-scroll-viewport>
    } @else {
      <ul class="m-0 list-none p-0">
        @for (lesson of lessons(); track lesson.id; let i = $index) {
          <li [class]="rowClass(lesson)">
            <app-lesson-row
              [lesson]="lesson"
              [lessonIndex]="i"
              [isDone]="isDone(lesson)"
              [isNext]="lesson.id === nextLessonId()"
              [pausedAt]="pausedAt(lesson)"
              [coursePath]="coursePath()"
              (toggle)="toggle.emit(lesson.id)"
            />
          </li>
        }
      </ul>
    }
  `,
})
export class LessonList {
  readonly lessons = input.required<readonly Lesson[]>();
  readonly done = input.required<Readonly<Record<string, boolean>>>();
  readonly pos = input.required<Readonly<Record<string, number>>>();
  readonly nextLessonId = input<string | null>(null);
  readonly coursePath = input.required<string>();

  readonly toggle = output<string>();

  protected readonly virtual = () => this.lessons().length > VIRTUAL_THRESHOLD;

  protected isDone(lesson: Lesson): boolean {
    return this.done()[lesson.id] === true;
  }

  protected pausedAt(lesson: Lesson): number {
    return this.pos()[lesson.id] ?? 0;
  }

  protected rowClass(lesson: Lesson): string {
    const next = !this.isDone(lesson) && lesson.id === this.nextLessonId();
    return `${ROW_CLASSES} ${next ? NEXT_ROW_CLASSES : ''}`;
  }
}
