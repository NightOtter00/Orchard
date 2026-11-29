import { Component, computed } from '@angular/core';
import { injectParams, type RouteMeta } from '@analogjs/router';
import { authGuard } from '@/app/core/auth.guard';
import { CourseBody } from '@/app/components/course-body';

export const routeMeta = {
  title: 'Corso',
  canActivate: [authGuard],
} satisfies RouteMeta;

/** Pagina di un corso dell'hub. */
@Component({
  selector: 'app-course-page',
  imports: [CourseBody],
  template: `<app-course-body [courseId]="courseId()" />`,
})
export default class CoursePage {
  private readonly params = injectParams();
  protected readonly courseId = computed(() => this.params()['courseId'] ?? '');
}
