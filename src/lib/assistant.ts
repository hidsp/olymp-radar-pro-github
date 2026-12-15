import type { FormatId, GradeId, LevelId, Material, SubjectId, TrackItem } from '../types';
import { CATALOG, ACTIVE_OLYMPIADS, isActiveOlympiad } from '../data/catalog';
import { FORMATS, GRADES, LEVELS, SUBJECTS } from '../data/taxonomy';
import { applyFilters, expandQuery, normalize, subjectSuggestions } from './search';
import { buildPlan } from './plan';
import { plural } from './format';

// Ассистент работает целиком в браузере: та же база, что и каталог,
// поэтому ни кулдаунов, ни VPN, ни ключей — сеть не нужна вообще.

export interface AssistantAction {
  label: string;
  kind: 'catalog' | 'plan' | 'track' | 'material';
  preset?: { subject?: SubjectId; format?: FormatId; query?: string };
  materialId?: string;
}

export interface AssistantReply {
  text: string;
  materials: Material[];
  actions: AssistantAction[];
  suggestions: string[];
  // Что ассистент понял в этом запросе: следующая реплика («ещё сложнее», «для 9 класса») опирается на это.
  context?: { subject?: SubjectId; grade?: GradeId; level?: LevelId };
  // План, который нужно реально сохранить, а не только описать словами.
  planDraft?: { subject: SubjectId; grade: GradeId; level: LevelId; weeks: number; hours: number };
}

export interface AssistantContext {
  track: Record<string, TrackItem>;
  hasPlan: boolean;
  last?: { subject?: SubjectId; grade?: GradeId; level?: LevelId };
}

const MAX_MATERIALS = 4;
// Служебные слова, которые сами по себе предметом не являются:
// «трудно» не значит «труд», «правильно» не значит «право».
const FALSE_SUBJECT_WORDS = new Set(['трудно', 'труднее', 'правильно', 'правда', 'физически', 'математически']);

// Предложный падеж для «по …»: «по математике», а не «по математика».
const SUBJECT_PREP: Record<SubjectId, string> = {
  math: 'математике',
  physics: 'физике',
  informatics: 'информатике',
  economics: 'экономике',
  finance: 'финансовой грамотности',
  chemistry: 'химии',
  biology: 'биологии',
  astronomy: 'астрономии',
  law: 'праву',
  social: 'обществознанию',
  history: 'истории',
  literature: 'литературе',
  russian: 'русскому языку',
  english: 'английскому языку',
  linguistics: 'лингвистике',
  geography: 'географии',
  robotics: 'робототехнике',
  ai: 'ИИ и машинному обучению',
};

const SUGGESTIONS_DEFAULT = ['Материалы по математике', 'Олимпиады, которые идут сейчас', 'План на 8 недель', 'Что мой трек?'];
const SUGGESTIONS_FOLLOWUP = ['Ещё сложнее', 'Для 9 класса', 'Курсы и интенсивы', 'Собери план'];

const byRecommended = (a: Material, b: Material) =>
  Number(Boolean(b.popular)) - Number(Boolean(a.popular)) ||
  (b.rating ?? 0) - (a.rating ?? 0) ||
  Number(Boolean(b.featured)) - Number(Boolean(a.featured));

const detectSubject = (text: string): SubjectId | null => {
  const direct = subjectSuggestions(text);
  if (direct.length) return direct[0];
  const tokens = text.split(/[^a-zа-я0-9]+/i).filter(Boolean);
  for (const token of tokens) {
    const hit = SUBJECTS.find((s) => s.aliases.some((a) => normalize(a) === token));
    if (hit) return hit.id;
  }
  if (tokens.some((token) => FALSE_SUBJECT_WORDS.has(token))) return null;
  // Падежи: «по физике», «об экономике» — сверяем основы слов, а не точные формы.
  // Обрезаем окончание у обеих сторон, иначе «трудно» цепляет «Труд», а «правильно» — «Право».
  const base = (word: string) => word.replace(/[аяоеиыуюьй]$/, '');
  for (const subject of SUBJECTS) {
    const stems = [subject.label, ...subject.aliases].map(normalize).map(base).filter((stem) => stem.length >= 4);
    const tokenBases = tokens.map(base);
    if (tokenBases.some((token) => stems.includes(token))) return subject.id;
  }
  return null;
};

const detectGrade = (text: string): GradeId | 'all' => {
  // Число считается классом только рядом со словом «класс»: «топ-10 курсов» — не 10 класс.
  const match = text.match(/(\d{1,2})\s*(?:-?\s*)?(?:класс|кл\b|учусь|ученик|школьник)/i);
  if (!match) return 'all';
  const grade = match[1];
  return GRADES.some((g) => g.id === grade) ? (grade as GradeId) : 'all';
};

const detectLevel = (text: string): LevelId | null => {
  const t = text;
  if (/всеросс|всош|финал|заключительн/i.test(t)) return 'final';
  if (/регион|муниципал/i.test(t)) return 'advanced';
  if (/международ|imo|ipho|ioi/i.test(t)) return 'international';
  if (/нович|начал|первый раз|школьн|с нуля|прост/i.test(t)) return 'start';
  return null;
};

const detectFormats = (text: string): FormatId[] => {
  const t = normalize(text);
  const hits = new Set<FormatId>();
  for (const format of FORMATS) {
    if (t.includes(normalize(format.label)) || t.includes(normalize(format.short))) hits.add(format.id);
  }
  if (/курс|лекци|видео/.test(t)) hits.add('courses');
  if (/архив|задач прошл|прошлых лет|условия/.test(t)) hits.add('archives');
  if (/тренаж|контест|практика с проверкой|онлайн-задачи/.test(t)) hits.add('trainers');
  if (/кружок|кружк|семинар/.test(t)) hits.add('circles');
  if (/учебник|задачник|книг/.test(t)) hits.add('textbooks');
  if (/разбор|решебник|решения/.test(t)) hits.add('solutions');
  if (/конспект|методичк|шпаргалк|теория/.test(t)) hits.add('notes');
  if (/пробник|диагност|симулятор/.test(t)) hits.add('mocks');
  if (/интенсив|сбор|выездн|смена/.test(t)) hits.add('intensives');
  if (/олимпиад/.test(t) && !hits.size) hits.add('olympiads');
  return [...hits];
};

interface Found {
  materials: Material[];
  // Запрос содержал хоть один опознанный признак (предмет, класс, уровень, формат).
  confident: boolean;
}

const searchCatalog = (text: string): Found => {
  const subject = detectSubject(text);
  const grade = detectGrade(text);
  const level = detectLevel(text);
  const formats = detectFormats(text);
  const format = formats[0] ?? 'all';
  const freeText = expandQuery(text).filter((token) => token.length >= 3);
  const hasSignal = Boolean(subject) || Boolean(level) || formats.length > 0 || grade !== 'all';
  const result = applyFilters(CATALOG, {
    subject: subject ?? 'all',
    grade,
    level: level ?? 'all',
    format,
    query: hasSignal ? '' : text,
    sort: 'recommended',
    page: 0,
  });
  // Если узкие фильтры ничего не дали — ослабляем их по одному, от формата к уровню.
  if (result.length) return { materials: result.sort(byRecommended).slice(0, MAX_MATERIALS), confident: true };
  // Без единого признака это не запрос, а набор букв: «ываыва» не должно получать «рекомендации».
  if (!hasSignal) return { materials: [], confident: false };
  const noFormat = applyFilters(CATALOG, { subject: subject ?? 'all', grade, level: level ?? 'all', format: 'all', query: '', sort: 'recommended', page: 0 });
  if (noFormat.length) return { materials: noFormat.sort(byRecommended).slice(0, MAX_MATERIALS), confident: true };
  if (subject) {
    const onlySubject = CATALOG.filter((m) => m.subject === subject);
    if (onlySubject.length) return { materials: onlySubject.sort(byRecommended).slice(0, MAX_MATERIALS), confident: true };
  }
  const fallback = CATALOG.filter((m) => freeText.some((token) => normalize(`${m.title} ${m.tags.join(' ')} ${m.desc}`).includes(token)));
  return { materials: fallback.sort(byRecommended).slice(0, MAX_MATERIALS), confident: true };
};

const countSubject = (subject: SubjectId, grade: GradeId | 'all'): number =>
  CATALOG.filter((m) => m.subject === subject && (grade === 'all' || m.grades.includes(grade))).length;

const greeting = (): AssistantReply => ({
  text:
    'Я локальный ассистент OlympRadar: отвечаю по базе из ' +
    `${CATALOG.length} материалов прямо в браузере — без интернета, ключей и лимитов. ` +
    'Спросите предмет, класс или формат — покажу материалы, соберу план или подскажу, что идёт сейчас.',
  materials: [],
  actions: [],
  suggestions: SUGGESTIONS_DEFAULT,
});

const trackReport = (track: Record<string, TrackItem>): AssistantReply => {
  const ids = Object.keys(track).filter((id) => CATALOG.some((m) => m.id === id));
  const done = ids.filter((id) => track[id].status === 'done');
  const active = ids.filter((id) => track[id].status === 'active');
  const progress = ids.length ? Math.round((done.length / ids.length) * 100) : 0;
  const text = ids.length
    ? `В треке ${ids.length} ${plural(ids.length, 'материал', 'материала', 'материалов')}: пройдено ${done.length}, в работе ${active.length}. Прогресс ${progress}%.`
    : 'Трек пока пустой. Откройте каталог и нажмите «В трек» на подходящих материалах — я буду считать прогресс и напоминать, что дальше.';
  return {
    text,
    materials: [],
    actions: ids.length
      ? [
          { label: 'Открыть трек', kind: 'track' },
          { label: 'Добавить ещё материалы', kind: 'catalog' },
        ]
      : [
          { label: 'Открыть каталог', kind: 'catalog' },
          { label: 'Собрать план', kind: 'plan' },
        ],
    suggestions: SUGGESTIONS_FOLLOWUP,
  };
};

const materialsReply = (subject: SubjectId | null, grade: GradeId | 'all', level: LevelId | null): AssistantReply => {
  const strict = applyFilters(CATALOG, {
    subject: subject ?? 'all',
    grade,
    level: level ?? 'all',
    format: 'all',
    query: '',
    sort: 'recommended',
    page: 0,
  });
  // Уровень чаще всего сужает выбор до нуля — тогда показываем предмет без него.
  const base = strict.length
    ? strict
    : applyFilters(CATALOG, { subject: subject ?? 'all', grade, level: 'all', format: 'all', query: '', sort: 'recommended', page: 0 });
  const materials = base.slice(0, MAX_MATERIALS);
  const lead = subject
    ? grade !== 'all'
      ? `По ${SUBJECT_PREP[subject]} для ${grade} класса в базе ${countSubject(subject, grade)} ${plural(countSubject(subject, grade), 'материал', 'материала', 'материалов')}.`
      : `По ${SUBJECT_PREP[subject]} в базе ${countSubject(subject, grade)} ${plural(countSubject(subject, grade), 'материал', 'материала', 'материалов')}.`
    : 'Вот что нашлось по вашему запросу.';
  const levelNote = level ? ` Уровень — ${LEVELS.find((l) => l.id === level)?.label.toLowerCase() ?? level}.` : '';
  return {
    text: `${lead} Начните с этих:${levelNote}`,
    materials,
    actions: subject
      ? [
          { label: `Всё по ${SUBJECT_PREP[subject]}`, kind: 'catalog', preset: { subject, query: grade !== 'all' ? `${grade} класс` : '' } },
          { label: 'Собрать план', kind: 'plan' },
        ]
      : [{ label: 'Открыть каталог', kind: 'catalog' }],
    suggestions: SUGGESTIONS_FOLLOWUP,
    context: { subject: subject ?? undefined, grade: grade === 'all' ? undefined : grade, level: level ?? undefined },
  };
};

const planReply = (text: string): AssistantReply => {
  const subject = detectSubject(text) ?? 'math';
  const detectedGrade = detectGrade(text);
  const grade: GradeId = detectedGrade === 'all' ? '8' : detectedGrade;
  const level = detectLevel(text) ?? 'basic';
  const plan = buildPlan({ subject, grade, level, weeks: 8, hours: 6 }, CATALOG);
  return {
    text:
      `Собрал и сохранил стартовый план: ${plan.title}. ${plan.summary} ` +
      `Первые шаги: ${plan.tasks[0]?.actions.slice(0, 2).join('; ')}. Полный план по неделям — на странице «План».`,
    materials: plan.tasks[0]?.materialIds.map((id) => CATALOG.find((m) => m.id === id)).filter((m): m is Material => Boolean(m)) ?? [],
    actions: [
      { label: 'Открыть план', kind: 'plan' },
      { label: `Материалы: ${SUBJECT_PREP[subject]}`, kind: 'catalog', preset: { subject } },
    ],
    suggestions: SUGGESTIONS_FOLLOWUP,
    context: { subject, grade, level },
    planDraft: { subject, grade, level, weeks: 8, hours: 6 },
  };
};

const olympiadsNow = (): AssistantReply => {
  const now = ACTIVE_OLYMPIADS.slice(0, MAX_MATERIALS);
  const active = CATALOG.filter((m) => m.formats.includes('olympiads') && isActiveOlympiad(m)).length;
  return {
    text:
      `Сейчас по датам активны ${active} ${plural(active, 'олимпиада', 'олимпиады', 'олимпиад')} сезона. ` +
      'Самые близкие по срокам — ниже; у каждой в карточке статус и ссылка на регистрацию.',
    materials: now,
    actions: [{ label: 'Все олимпиады', kind: 'catalog', preset: { format: 'olympiads' } }],
    suggestions: ['План подготовки к региону', 'Архивы задач', 'Что мой трек?'],
  };
};

export function askAssistant(raw: string, context: AssistantContext): AssistantReply {
  const text = normalize(raw);
  if (!text) return greeting();

  const last = context.last;

  if (/^(привет|здравствуй|хай|ку|добрый (день|вечер|утро)|hello|hi)(?![а-яёa-z])/.test(text)) return greeting();
  // Продолжение прошлого запроса: «ещё сложнее» поднимает уровень, «попроще» опускает.
  if (/^(ещ[её] )?(сложнее|посложнее|проще|попроще)(?![а-яё])/.test(text) && last?.subject) {
    const order = LEVELS.map((l) => l.id);
    const current = Math.max(0, order.indexOf(last.level ?? 'basic'));
    const next = /проще/.test(text) ? Math.max(0, current - 1) : Math.min(order.length - 1, current + 1);
    return materialsReply(last.subject, last.grade ?? 'all', order[next]);
  }
  // «Для 9 класса» — тот же предмет, новый класс.
  if (/^для \d{1,2} класс/.test(text) && last?.subject) {
    return materialsReply(last.subject, detectGrade(text), last.level ?? null);
  }
  if (/что ты умеешь|помощь|help|как польз/.test(text))
    return {
      text: 'Я работаю офлайн по базе сайта: ищу материалы по предмету, классу и формату, собираю план подготовки, показываю активные олимпиады и прогресс трека. Спросите, например: «архивы задач по физике для 9 класса» или «олимпиады сейчас».',
      materials: [],
      actions: [],
      suggestions: SUGGESTIONS_DEFAULT,
    };
  if (/^(что )?(сейчас )?(ид[её]т|идут)|^что сейчас/.test(text)) return olympiadsNow();
  if (/трек|прогресс|мои материал|что я (уже )?(прошел|пройден)/.test(text)) return trackReport(context.track);
  if (/план|маршрут|с чего начать|подготов(ка|иться) (к )?/.test(text)) return planReply(text);
  if (/олимпиад|тур|этап/.test(text) && /сейчас|идут|активн|дедлайн|срок|когда/.test(text)) return olympiadsNow();
  if (/олимпиад/.test(text) && !detectSubject(text) && !detectFormats(text).some((f) => f !== 'olympiads')) return olympiadsNow();

  const found = searchCatalog(text);
  const subject = detectSubject(text);
  if (found.materials.length) {
    const grade = detectGrade(text);
    const level = detectLevel(text);
    const subjectLabel = subject ? SUBJECT_PREP[subject] : 'запросу';
    const total = subject ? countSubject(subject, grade) : found.materials.length;
    const lead = subject
      ? grade !== 'all'
        ? `По ${subjectLabel} для ${grade} класса в базе ${total} ${plural(total, 'материал', 'материала', 'материалов')}.`
        : `По ${subjectLabel} в базе ${total} ${plural(total, 'материал', 'материала', 'материалов')}.`
      : 'Вот что нашлось по вашему запросу.';
    const levelNote = level ? ` Уровень — ${LEVELS.find((l) => l.id === level)?.label.toLowerCase()}.` : '';
    return {
      text: `${lead} Начните с этих:${levelNote}`,
      materials: found.materials,
      actions: [
        subject
          ? { label: `Всё по ${subjectLabel}`, kind: 'catalog', preset: { subject, query: grade !== 'all' ? `${grade} класс` : '' } }
          : { label: 'Открыть каталог', kind: 'catalog' },
        { label: 'Собрать план', kind: 'plan' },
      ],
      suggestions: SUGGESTIONS_FOLLOWUP,
      context: { subject: subject ?? undefined, grade: grade === 'all' ? undefined : grade, level: level ?? undefined },
    };
  }

  return {
    text: found.confident
      ? 'Не нашёл точного совпадения в базе. Попробуйте назвать предмет («химия», «лингвистика») или формат («тренажёры», «архивы задач») — а ещё я соберу план по вашему классу.'
      : 'Не понял запрос. Напишите предмет и цель, например: «архивы задач по физике для 9 класса», «план на 8 недель» или «что идёт сейчас».',
    materials: [],
    actions: [{ label: 'Открыть каталог', kind: 'catalog' }],
    suggestions: SUGGESTIONS_DEFAULT,
  };
}
