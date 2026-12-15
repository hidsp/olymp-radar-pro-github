import type { GradeId, LevelId, Material, PlanTask, SearchQuery, StudyPlan, SubjectId } from '../types';
import { LEVEL_BY_ID, LEVEL_ORDER, SUBJECT_BY_ID } from '../data/taxonomy';
import { TOPICS } from '../data/curriculum';

export interface PlanInput {
  subject: SubjectId;
  grade: GradeId;
  level: LevelId;
  weeks: number;
  hours: number;
}

const PHASE_FORMATS: Record<'theory' | 'practice' | 'mock', Material['formats'][number][]> = {
  theory: ['textbooks', 'courses', 'notes'],
  practice: ['archives', 'trainers', 'solutions'],
  mock: ['mocks', 'olympiads', 'archives'],
};

function pickMaterials(
  pool: Material[],
  used: Set<string>,
  phase: 'theory' | 'practice' | 'mock',
  targetLevel: LevelId,
  limit: number,
): Material[] {
  const formats = new Set(PHASE_FORMATS[phase]);
  const rank = (m: Material) => {
    let score = 0;
    if (m.formats.some((f) => formats.has(f))) score += 10;
    const distance = Math.abs(LEVEL_ORDER[m.level] - LEVEL_ORDER[targetLevel]);
    score += Math.max(0, 5 - distance);
    if (m.scope === 'ru') score += 1;
    if (m.popular) score += 1;
    if (used.has(m.id)) score -= 6;
    return score;
  };

  const sorted = [...pool].sort((a, b) => rank(b) - rank(a));
  const chosen: Material[] = [];
  for (const m of sorted) {
    if (chosen.length >= limit) break;
    if (chosen.some((c) => c.url === m.url)) continue;
    chosen.push(m);
  }
  chosen.forEach((m) => used.add(m.id));
  return chosen;
}

export function buildPlan(input: PlanInput, catalog: Material[]): StudyPlan {
  const weeks = Math.min(12, Math.max(4, input.weeks));
  const hours = Math.min(20, Math.max(2, input.hours));
  const subjectDef = SUBJECT_BY_ID[input.subject];
  const levelDef = LEVEL_BY_ID[input.level];
  const topics = TOPICS[input.subject];
  const offset = LEVEL_ORDER[input.level] % topics.length;

  const subjectPool = catalog.filter(
    (m) =>
      m.subject === input.subject &&
      (m.grades.includes(input.grade) || m.grades.includes('open')) &&
      LEVEL_ORDER[m.level] <= LEVEL_ORDER[input.level] + 1,
  );
  const pool = subjectPool.length >= 6 ? subjectPool : catalog.filter((m) => m.subject === input.subject);
  const used = new Set<string>();

  const tasks: PlanTask[] = [];
  for (let week = 1; week <= weeks; week += 1) {
    const isLast = week === weeks;
    const isMock = week === Math.ceil(weeks * 0.6) || isLast;
    const phase: 'theory' | 'practice' | 'mock' = week === 1 ? 'theory' : isMock ? 'mock' : 'practice';
    const topic = topics[(offset + week - 1) % topics.length];
    const actions: string[] = [];

    if (phase === 'theory') {
      actions.push(`Разберите теорию по теме «${topic}» и выпишите 5–7 ключевых идей в конспект.`);
      actions.push(`Решите 8–10 базовых задач по теме и проверьте решения по разборам.`);
      actions.push('Отметьте темы, которые дались тяжело. Они вернутся через неделю.');
    } else if (phase === 'practice') {
      actions.push(`Решите блок задач по теме «${topic}» на время: ${hours >= 8 ? 90 : 60} минут.`);
      actions.push('Разберите каждую ошибку письменно: причина и правильный ход.');
      actions.push(week % 2 === 0 ? 'Повторите тему предыдущей недели по своему конспекту.' : 'Сделайте короткую тренировку по прошлой теме на 30 минут.');
    } else {
      actions.push(`Пройдите пробный вариант уровня «${levelDef.label}» в тайминге.`);
      actions.push('Проверьте себя по критериям жюри и посчитайте, где потеряли баллы.');
      actions.push(isLast ? 'Соберите итоговый список слабых мест и план повторения на 2 недели.' : 'Сверьте пробник с архивом задач и выберите 2 темы для доработки.');
    }

    if (hours >= 10) {
      actions.push('Добавьте разбор олимпиадной задачи повышенной сложности с записью решения.');
    }

    const limit = hours >= 8 ? 3 : 2;
    const materials = pickMaterials(pool, used, phase, input.level, limit);

    tasks.push({
      week,
      title: `Неделя ${week}: ${topic}`,
      focus: phase === 'theory' ? 'Теория и первые задачи' : phase === 'mock' ? 'Проверка в формате олимпиады' : 'Практика и работа над ошибками',
      actions,
      materialIds: materials.map((m) => m.id),
      checkpoint:
        phase === 'mock'
          ? `Пробник: ${isLast ? 'полный вариант' : 'тематический блок'}, не менее ${Math.max(60, hours * 10)} минут без подсказок.`
          : `Контрольная точка: ${hours} часов практики и разбор всех ошибок недели.`,
    });
  }

  const queries: SearchQuery[] = [
    { label: `Архивы олимпиад по предмету «${subjectDef.label}»`, query: subjectDef.label },
    { label: `Курсы и учебники: ${subjectDef.label}`, query: `${subjectDef.label} курс` },
    { label: `Пробники и задания уровня «${levelDef.label}»`, query: `${subjectDef.label} задания` },
  ];

  const summary = `${weeks} недель · ${hours} ч/нед · ${levelDef.label}. Маршрут чередует теорию, практику и пробники.`;

  return {
    subject: input.subject,
    grade: input.grade,
    level: input.level,
    goal: `Подготовка к олимпиадам по предмету «${subjectDef.label}» для ${input.grade === 'open' ? 'студентов' : `${input.grade} класса`}`,
    weeks,
    hours,
    title: `Маршрут: ${subjectDef.short} → ${levelDef.short}`,
    summary,
    tasks,
    queries,
    source: 'local',
  };
}

// Задача от модели или из хранилища может быть неполной: приводим её к форме плана,
// пустые поля отбрасываем и потом добираем из офлайн-маршрута.
export function toPlanTask(raw: unknown): PlanTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const task = raw as Record<string, unknown>;
  const title = typeof task.title === 'string' ? task.title.trim() : '';
  if (!title) return null;
  const week = Number(task.week);
  const actions = Array.isArray(task.actions)
    ? task.actions
        .filter((action): action is string => typeof action === 'string' && action.trim().length > 0)
        .map((action) => action.trim())
        .slice(0, 6)
    : [];
  const materialIds = Array.isArray(task.materialIds)
    ? task.materialIds.filter((id): id is string => typeof id === 'string').slice(0, 6)
    : [];
  return {
    week: Number.isFinite(week) && week > 0 ? Math.round(week) : 0,
    title,
    focus: typeof task.focus === 'string' ? task.focus.trim() : '',
    actions,
    materialIds,
    checkpoint: typeof task.checkpoint === 'string' ? task.checkpoint.trim() : '',
  };
}

export function mergeTasks(raw: unknown, fallback: PlanTask[], validIds?: Set<string>): PlanTask[] {
  if (!Array.isArray(raw) || !fallback.length) return fallback;
  const parsed = raw.map(toPlanTask).filter((task): task is PlanTask => Boolean(task)).slice(0, 16);
  if (!parsed.length) return fallback;
  return parsed.map((task, index) => {
    const base = fallback[index % fallback.length];
    const materialIds = (task.materialIds.length ? task.materialIds : base.materialIds).filter((id) => !validIds || validIds.has(id));
    return {
      week: task.week || index + 1,
      title: task.title,
      focus: task.focus || base.focus,
      actions: task.actions.length ? task.actions : base.actions,
      materialIds: materialIds.length ? materialIds : base.materialIds,
      checkpoint: task.checkpoint || base.checkpoint,
    };
  });
}

// План из localStorage мог остаться от старой версии или быть испорченным вручную.
export function sanitizePlan(value: unknown): StudyPlan | null {
  if (!value || typeof value !== 'object') return null;
  const plan = value as Record<string, unknown>;
  const tasks = Array.isArray(plan.tasks)
    ? plan.tasks.map(toPlanTask).filter((task): task is PlanTask => Boolean(task))
    : [];
  if (!tasks.length) return null;
  const weeks = Number(plan.weeks);
  const hours = Number(plan.hours);
  const queries: SearchQuery[] = Array.isArray(plan.queries)
    ? plan.queries
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .filter((item) => typeof item.label === 'string')
        .slice(0, 8)
        .map((item) => ({
          label: String(item.label),
          query: typeof item.query === 'string' ? item.query : String(item.label),
        }))
    : [];
  return {
    subject: (typeof plan.subject === 'string' ? plan.subject : 'math') as StudyPlan['subject'],
    grade: (typeof plan.grade === 'string' ? plan.grade : '8') as StudyPlan['grade'],
    level: (typeof plan.level === 'string' ? plan.level : 'basic') as StudyPlan['level'],
    goal: typeof plan.goal === 'string' ? plan.goal : '',
    weeks: Number.isFinite(weeks) && weeks > 0 ? Math.round(weeks) : tasks.length,
    hours: Number.isFinite(hours) && hours > 0 ? Math.round(hours) : 6,
    title: typeof plan.title === 'string' && plan.title.trim() ? plan.title.trim() : 'План подготовки',
    summary: typeof plan.summary === 'string' ? plan.summary : '',
    tasks,
    queries,
    source: plan.source === 'ai' ? 'ai' : 'local',
  };
}
