#!/usr/bin/env node
/** Статистика базы OlympRadar Pro: карточки по предметам и форматам. Запуск: npm run stats */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]):/, '$1:'));
const DATA_DIR = path.join(ROOT, 'src', 'data');
const LABELS = {
  math: 'Математика', physics: 'Физика', informatics: 'Информатика', economics: 'Экономика',
  finance: 'Финансовая грамотность', chemistry: 'Химия', biology: 'Биология', astronomy: 'Астрономия',
  law: 'Право', social: 'Обществознание', history: 'История', literature: 'Литература',
  russian: 'Русский язык', english: 'Английский язык', linguistics: 'Лингвистика',
  geography: 'География', robotics: 'Робототехника', ai: 'ИИ и ML',
};

const subject = {};
const format = {};
let total = 0;

for (const file of fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.ts'))) {
  const text = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
  total += (text.match(/url: ['"]https?:\/\//g) || []).length;
  for (const match of text.matchAll(/subject: ['"]([a-z]+)['"]/g)) {
    subject[match[1]] = (subject[match[1]] || 0) + 1;
  }
  for (const match of text.matchAll(/formats: \[([^\]]*)\]/g)) {
    for (const item of match[1].matchAll(/['"]([a-z-]+)['"]/g)) {
      format[item[1]] = (format[item[1]] || 0) + 1;
    }
  }
}

const byCount = (a, b) => b[1] - a[1];
console.log(`Всего карточек: ${total}\n`);
console.log('По предметам:');
for (const [id, count] of Object.entries(subject).sort(byCount)) {
  console.log(`  ${(LABELS[id] || id).padEnd(24)} ${count}`);
}
console.log('\nПо форматам:');
for (const [id, count] of Object.entries(format).sort(byCount)) {
  console.log(`  ${id.padEnd(24)} ${count}`);
}
