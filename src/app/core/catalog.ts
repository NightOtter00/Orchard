import catalogData from '@/data/catalog.json';

/**
 * Catalogo dei corsi. Il JSON è la fonte di verità (generato/aggiornato da
 * `scripts/build-catalog.mjs`); qui vivono solo i contratti e gli helper.
 */

export type LessonType = 'video' | 'pdf' | 'file' | 'link';

export interface LessonLink {
  readonly title: string;
  readonly url: string;
}

export interface Lesson {
  readonly id: string;
  readonly title: string;
  readonly type: LessonType;
  /** URL del media (video/PDF). Vuoto o assente = non ancora impostato. */
  readonly src?: string;
  /** Risorse extra della lezione (documentazione, zip, link esterni). */
  readonly links?: readonly LessonLink[];
}

export interface Module {
  readonly id: string;
  readonly title: string;
  readonly lessons: readonly Lesson[];
}

export interface Course {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly description?: string;
  readonly url?: string;
  readonly modules: readonly Module[];
}

export interface LessonEntry {
  readonly course: Course;
  readonly module: Module;
  readonly lesson: Lesson;
}

const data = catalogData as unknown as { readonly courses: readonly Course[] };

export const courses: readonly Course[] = data.courses;

/** Etichette umane per il tipo di lezione (il valore grezzo è lingua del modello dati). */
export const TYPE_LABELS: Readonly<Record<LessonType, string>> = {
  video: 'Video',
  pdf: 'PDF',
  file: 'File',
  link: 'Esterno',
};

/** Sottotitoli inglesi originali dei corsi (copy del catalogo AppleCore). */
export const COURSE_SUBTITLES: Readonly<Record<string, string>> = {
  widgetkit: 'Learn how to build widgets for iOS 18 with WidgetKit and SwiftUI',
  'ios-dev-launchpad':
    'An iOS development course for beginners, covering Swift, SwiftUI, and Xcode',
  'swiftui-fundamentals':
    'Build a strong foundation in SwiftUI with a focus on data flow. - Updated for iOS 16',
  'how-i-became-an-ios-dev': "Stories of an iOS developer's journey",
};

/** Tutte le lezioni di un corso, in ordine (prev/next e progressi). */
export function flattenLessons(course: Course): readonly LessonEntry[] {
  return course.modules.flatMap((module) =>
    module.lessons.map((lesson) => ({ course, module, lesson })),
  );
}

/** Tutte le lezioni di tutti i corsi (ricerca e statistiche). */
export function flattenAll(): readonly LessonEntry[] {
  return courses.flatMap((course) => flattenLessons(course));
}

/** Corso per id, oppure null. */
export function findCourse(courseId: string): Course | null {
  return courses.find((course) => course.id === courseId) ?? null;
}

/** Lezione per corso+id, con corso e modulo risolti. */
export function findLesson(courseId: string, lessonId: string): LessonEntry | null {
  const course = findCourse(courseId);
  if (course === null) return null;
  return flattenLessons(course).find((entry) => entry.lesson.id === lessonId) ?? null;
}

/** Numero di lezioni di un corso. */
export function lessonCount(course: Course): number {
  return course.modules.reduce((total, module) => total + module.lessons.length, 0);
}

/** Sottotitolo inglese del corso, se presente. */
export function courseSubtitle(courseId: string): string | null {
  return COURSE_SUBTITLES[courseId] ?? null;
}
