import { Component } from '@angular/core';
import { type RouteMeta } from '@analogjs/router';
import { CoreMark } from '@/app/components/core-mark';
import { courseSubtitle, courses, lessonCount } from '@/app/core/catalog';
import { BRAND } from '@/shared/brand';

export const routeMeta = { title: 'Orchard' } satisfies RouteMeta;

/** Landing pubblica: brand, presentazione e panoramica dei corsi. */
@Component({
  selector: 'app-home-page',
  imports: [CoreMark],
  template: `
    <main class="page-wrap px-4 pb-8 pt-14">
      <section
        class="island-shell rise-in relative overflow-hidden rounded-[2rem] px-6 py-10 sm:px-10 sm:py-14"
      >
        <div
          class="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full"
          style="background: radial-gradient(circle, color-mix(in oklab, var(--accent) 26%, transparent), transparent 66%)"
        ></div>
        <div
          class="pointer-events-none absolute -bottom-20 -right-20 h-56 w-56 rounded-full"
          style="background: radial-gradient(circle, color-mix(in oklab, var(--success) 22%, transparent), transparent 66%)"
        ></div>
        <p class="island-kicker mb-3">{{ brand.name }}</p>
        <h1
          class="display-title mb-5 max-w-[65ch] text-5xl leading-[1.02] font-bold tracking-tight text-[var(--sea-ink)]"
        >
          Your iOS &amp; SwiftUI Courses
        </h1>
        <p class="mb-8 max-w-[65ch] text-base text-[var(--sea-ink-soft)] sm:text-lg">
          Watch lessons, track progress, and take notes straight from the browser.
        </p>
        <figure class="justify-self-center text-ink md:justify-self-end" aria-hidden="true">
          <app-core-mark [size]="260" [animate]="true" />
        </figure>
      </section>

      <section class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        @if (courses.length === 0) {
          <p class="col-span-full text-center text-muted">
            Nessun corso disponibile al momento. Torna più tardi per scoprire i nuovi contenuti.
          </p>
        } @else {
          @for (course of courses; track course.id; let index = $index) {
            <article
              class="island-shell feature-card rise-in rounded-2xl p-5 opacity-60 cursor-not-allowed"
              [style.animation-delay.ms]="index * 90 + 80"
            >
              <h2
                class="mb-2 overflow-wrap-anywhere truncate text-base font-semibold text-[var(--sea-ink)]"
              >
                {{ course.title }}
              </h2>
              @if (subtitle(course.id); as sub) {
                <p class="m-0 text-sm text-[var(--sea-ink-soft)]">{{ sub }}</p>
              }
              <p class="mt-2 text-xs text-muted">
                {{ count(course.id) }} {{ count(course.id) === 1 ? 'lesson' : 'lessons' }} •
                {{ course.modules.length }}
                {{ course.modules.length === 1 ? 'module' : 'modules' }}
              </p>
            </article>
          }
        }
      </section>
    </main>
  `,
})
export default class HomePage {
  protected readonly brand = BRAND;
  protected readonly courses = courses;

  protected subtitle(courseId: string): string | null {
    return courseSubtitle(courseId);
  }

  protected count(courseId: string): number {
    const course = courses.find((item) => item.id === courseId);
    return course === undefined ? 0 : lessonCount(course);
  }
}
