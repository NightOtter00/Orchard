import { Component, computed } from '@angular/core';
import { injectParams, type RouteMeta } from '@analogjs/router';
import { authGuard } from '@/app/core/auth.guard';
import { LessonBody } from '@/app/components/lesson-body';

export const routeMeta = {
  title: 'Lezione',
  canActivate: [authGuard],
} satisfies RouteMeta;

/** Pagina di una lezione dell'hub. */
@Component({
  selector: 'app-lesson-page',
  imports: [LessonBody],
  template: `<app-lesson-body [courseId]="courseId()" [lessonId]="lessonId()" />`,
})
export default class LessonPage {
  private readonly params = injectParams();
  protected readonly courseId = computed(() => this.params()['courseId'] ?? '');
  protected readonly lessonId = computed(() => this.params()['lessonId'] ?? '');
}
