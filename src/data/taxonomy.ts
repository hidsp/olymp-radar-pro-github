import type { AccessId, FormatId, GradeId, LevelId, SubjectId } from '../types';

export interface SubjectDef {
  id: SubjectId;
  label: string;
  short: string;
  aliases: string[];
}

export const SUBJECTS: SubjectDef[] = [
  { id: 'math', label: 'Математика', short: 'Матем.', aliases: ['математика', 'матан', 'мат', 'алгебра', 'геометрия', 'олимпиадная математика'] },
  { id: 'physics', label: 'Физика', short: 'Физика', aliases: ['физика', 'физ', 'механика', 'электричество', 'оптика'] },
  { id: 'informatics', label: 'Информатика и алгоритмы', short: 'Информатика', aliases: ['информатика', 'программирование', 'прога', 'алгоритмы', 'код', 'олимпиады по информатике'] },
  { id: 'economics', label: 'Экономика', short: 'Экономика', aliases: ['экономика', 'эконом', 'экономическая олимпиада', 'микроэкономика', 'макроэкономика'] },
  { id: 'finance', label: 'Финансовая грамотность', short: 'Финграмотность', aliases: ['финансовая грамотность', 'финграм', 'финансы', 'деньги', 'бюджет', 'инвестиции'] },
  { id: 'chemistry', label: 'Химия', short: 'Химия', aliases: ['химия', 'хим', 'органическая химия', 'неорганическая химия'] },
  { id: 'biology', label: 'Биология', short: 'Биология', aliases: ['биология', 'био', 'биолог', 'экология', 'генетика'] },
  { id: 'astronomy', label: 'Астрономия', short: 'Астрономия', aliases: ['астрономия', 'астро', 'звёзды', 'космос', 'планеты'] },
  { id: 'law', label: 'Право', short: 'Право', aliases: ['право', 'юриспруденция', 'юрист', 'олимпиада по праву'] },
  { id: 'social', label: 'Обществознание', short: 'Общество', aliases: ['обществознание', 'общага', 'общество', 'социология', 'политология'] },
  { id: 'history', label: 'История', short: 'История', aliases: ['история', 'истор', 'историческая олимпиада'] },
  { id: 'literature', label: 'Литература', short: 'Литература', aliases: ['литература', 'литра', 'лит', 'книги', 'поэзия'] },
  { id: 'russian', label: 'Русский язык', short: 'Русский', aliases: ['русский язык', 'русский', 'русич', 'орфография', 'лингвистика русского'] },
  { id: 'english', label: 'Английский язык', short: 'Английский', aliases: ['английский', 'английский язык', 'инглиш', 'english', 'британский английский'] },
  { id: 'linguistics', label: 'Лингвистика', short: 'Лингвистика', aliases: ['лингвистика', 'лингв', 'языкознание', 'олимпиада по лингвистике'] },
  { id: 'geography', label: 'География', short: 'География', aliases: ['география', 'гео', 'карты', 'страны', 'климат'] },
  { id: 'robotics', label: 'Робототехника и инженерия', short: 'Робототехника', aliases: ['робототехника', 'робот', 'инженерия', 'конструирование', 'мехатроника'] },
  { id: 'ai', label: 'ИИ и машинное обучение', short: 'ИИ / ML', aliases: ['искусственный интеллект', 'ии', 'машинное обучение', 'ml', 'нейросети', 'data science', 'анализ данных'] },
];

export interface FormatDef {
  id: FormatId;
  label: string;
  short: string;
  hint: string;
}

export const FORMATS: FormatDef[] = [
  { id: 'olympiads', label: 'Официальные олимпиады и отборы', short: 'Олимпиады', hint: 'Актуальные сезоны, регистрация и этапы' },
  { id: 'courses', label: 'Онлайн-курсы и видеолекции', short: 'Курсы', hint: 'Последовательные курсы и записи лекций' },
  { id: 'intensives', label: 'Интенсивы, сборы и выездные школы', short: 'Интенсивы', hint: 'Короткие погружения и смены' },
  { id: 'archives', label: 'Архивы задач и разборы прошлых лет', short: 'Архивы задач', hint: 'Официальные условия прошлых сезонов' },
  { id: 'trainers', label: 'Интерактивные тренажёры и контесты', short: 'Тренажёры', hint: 'Практика с автопроверкой' },
  { id: 'circles', label: 'Олимпиадные кружки и семинары', short: 'Кружки', hint: 'Регулярные занятия и разборы' },
  { id: 'textbooks', label: 'Учебники, задачники и книги', short: 'Учебники', hint: 'Фундаментальная теория и задачи' },
  { id: 'solutions', label: 'Решебники и подробные разборы', short: 'Разборы', hint: 'Решения с объяснением хода мысли' },
  { id: 'notes', label: 'Конспекты, методички и шпаргалки', short: 'Конспекты', hint: 'Сжатая теория и схемы' },
  { id: 'mocks', label: 'Пробники, диагностики и симуляторы', short: 'Пробники', hint: 'Проверить себя в формате этапа' },
  { id: 'open-archives', label: 'Открытые архивы онлайн-школ', short: 'Архивы школ', hint: 'Легальные записи вебинаров и демо-курсы' },
];

export interface LevelDef {
  id: LevelId;
  label: string;
  short: string;
  hint: string;
}

export const LEVELS: LevelDef[] = [
  { id: 'start', label: 'Старт / Школьный', short: 'Старт', hint: 'Первый опыт и школьный этап' },
  { id: 'basic', label: 'Базовый олимпиадный', short: 'Базовый', hint: 'Уверенные школьные задачи' },
  { id: 'advanced', label: 'Продвинутый / Регион', short: 'Регион', hint: 'Муниципальный и региональный этап' },
  { id: 'final', label: 'Заключительный / Всеросс', short: 'Всеросс', hint: 'Финал ВсОШ и перечневые' },
  { id: 'international', label: 'Международный', short: 'Международный', hint: 'IMO, IPhO, IOI, IChO, IBO, IEO' },
];

export const GRADES: { id: GradeId; label: string; short: string }[] = [
  { id: '5', label: '5 класс', short: '5' },
  { id: '6', label: '6 класс', short: '6' },
  { id: '7', label: '7 класс', short: '7' },
  { id: '8', label: '8 класс', short: '8' },
  { id: '9', label: '9 класс', short: '9' },
  { id: '10', label: '10 класс', short: '10' },
  { id: '11', label: '11 класс', short: '11' },
  { id: 'open', label: 'Студенты / Open', short: 'Open' },
];

// «Студенты / Open» в базе данных нет ни у одного материала: пустой фильтр вводит в заблуждение.
export const FILTER_GRADES = GRADES.filter((g) => g.id !== 'open');

export const SUBJECT_BY_ID = Object.fromEntries(SUBJECTS.map((s) => [s.id, s])) as Record<SubjectId, SubjectDef>;
export const FORMAT_BY_ID = Object.fromEntries(FORMATS.map((f) => [f.id, f])) as Record<FormatId, FormatDef>;
export const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l])) as Record<LevelId, LevelDef>;
export const GRADE_BY_ID = Object.fromEntries(GRADES.map((g) => [g.id, g])) as Record<GradeId, (typeof GRADES)[number]>;

export interface AccessDef {
  id: AccessId;
  label: string;
  short: string;
  hint: string;
}

export const ACCESS: AccessDef[] = [
  { id: 'free', label: 'Полностью бесплатное', short: 'Бесплатно', hint: 'Все материалы доступны без оплаты и без отправки своих работ' },
  { id: 'selective', label: 'Бесплатно по отбору', short: 'По отбору', hint: 'Участие бесплатное, но нужно пройти отборочный этап' },
  { id: 'mixed', label: 'Есть бесплатная часть', short: 'Частично платно', hint: 'Бесплатные материалы есть, но часть курсов платная' },
  { id: 'paid', label: 'Платно', short: 'Платно', hint: 'Материалы доступны за оплату' },
];

export const ACCESS_BY_ID = Object.fromEntries(ACCESS.map((a) => [a.id, a])) as Record<AccessId, AccessDef>;

export const LEVEL_ORDER: Record<LevelId, number> = {
  start: 1,
  basic: 2,
  advanced: 3,
  final: 4,
  international: 5,
};

export const QUERY_ALIASES: Record<string, string[]> = {
  всеросс: ['всош', 'всероссийская олимпиада школьников'],
  всош: ['всеросс', 'всероссийская олимпиада школьников'],
  перечневая: ['перечневые олимпиады', 'рсош'],
  рсош: ['перечневые олимпиады'],
  эконом: ['экономика'],
  прога: ['программирование', 'информатика'],
  программирование: ['информатика', 'алгоритмы'],
  инфа: ['информатика'],
  матан: ['математика'],
  физ: ['физика'],
  хим: ['химия'],
  био: ['биология'],
  литра: ['литература'],
  общага: ['обществознание'],
  англ: ['английский язык'],
  инглиш: ['английский язык'],
  финграм: ['финансовая грамотность'],
  ии: ['искусственный интеллект', 'машинное обучение'],
  мл: ['машинное обучение', 'искусственный интеллект'],
  сириус: ['сириус курсы', 'образовательный центр сириус'],
  физтех: ['олимпиада физтех', 'мфти'],
};

export const FORMAT_ALIASES: Record<string, string[]> = {
  курс: ['курсы', 'видеолекции'],
  курсы: ['онлайн-курсы'],
  архив: ['архивы задач', 'задания прошлых лет'],
  задачи: ['архивы задач', 'тренажёры'],
  разбор: ['разборы', 'решения'],
  решения: ['разборы', 'решебники'],
  учебник: ['учебники', 'задачники'],
  книга: ['учебники', 'книги'],
  кружок: ['кружки', 'семинары'],
  сборы: ['интенсивы', 'выездные школы'],
  пробник: ['пробники', 'симуляторы'],
  контест: ['тренажёры', 'контесты'],
};
