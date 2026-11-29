/**
 * Genera public/search-index.json: indice piatto di tutte le lezioni,
 * caricato lazy dal client alla prima ricerca.
 *
 * Uso: npm run index (o node scripts/build-search-index.mjs)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8'));

const entries = [];
for (const course of catalog.courses) {
  for (const mod of course.modules) {
    for (const lesson of mod.lessons) {
      entries.push({
        courseId: course.id,
        course: course.title,
        module: mod.title,
        lessonId: lesson.id,
        title: lesson.title,
        type: lesson.type,
      });
    }
  }
}

mkdirSync('public', { recursive: true });
writeFileSync('public/search-index.json', JSON.stringify(entries));
console.log(`search-index.json generato: ${entries.length} lezioni`);
