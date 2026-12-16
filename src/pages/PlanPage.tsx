import {Peer} from '../components/Peer';
import { problems } from '../data/problems';
import { day, schedule, calendar, downloadText } from '../lib/schedule';
import { useProfile } from '../lib/profile';
import { Share } from '../components/Share';
import { Bundle } from '../components/Bundle';
import { useState } from 'react';
import { buildPlan } from '../lib/plan';
import { askPlan } from '../lib/fallback';
import { CATALOG, BY_ID } from '../data/catalog';
import { GRADES, LEVELS, SUBJECTS } from '../data/taxonomy';
import { plural } from '../lib/format';
import type { AiSettings, GradeId, LevelId, StudyPlan, SubjectId } from '../types';

interface Props {
  plan: StudyPlan | null;
  onSetPlan: (plan: StudyPlan | null) => void;
  ai: AiSettings;
  onSetAi: (settings: AiSettings) => void;
  onOpenCatalog: (preset: { query?: string }) => void;
}

const WEEK_TITLES = ['Неделя', 'Этап'];

export function PlanPage({ plan, onSetPlan, ai, onSetAi, onOpenCatalog }: Props) {
  // Форма стартует от параметров сохранённого плана, а не от дефолта:
  // после перезагрузки кнопка «Собрать план» не должна молча перезаписать план другими данными.
  const [subject, setSubject] = useState<SubjectId>(plan?.subject ?? 'math');
  const [grade, setGrade] = useState<GradeId>(plan?.grade ?? '8');
  const [level, setLevel] = useState<LevelId>(plan?.level ?? 'basic');
  const [weeks, setWeeks] = useState(plan?.weeks ?? 8);
  const [budget, setBudget] = useState(plan?.budget ?? 48);
  const [schoolHours, setSchoolHours] = useState(plan?.schoolHours ?? 30);
  const [hours, setHours] = useState(plan?.hours ?? 6);
  const [goal, setGoal] = useState(plan?.goal ?? 'Пройти школьный этап и выйти на регион');
  const { plans, practice } = useProfile();
  const attempted = problems.filter((p) => p.subject === subject && practice[p.id]?.last);
  const recommended =
    attempted.length && attempted.every((p) => practice[p.id].solved > 0 && !practice[p.id].mistakes)
      ? 'advanced'
      : 'basic';
  const [deadline, setDeadline] = useState(plan?.deadline ?? '');
  const [daysOff, setDaysOff] = useState<number[]>(plan?.daysOff ?? []);
  const rows = plan ? schedule(plan) : [];
  const savePlan = (next: StudyPlan) =>
    onSetPlan({ ...next, schoolHours, budget, start: day(), deadline: deadline || undefined, daysOff, goal });
  const [useAi, setUseAi] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');

  const available = Math.max(2, Math.min(hours, budget - schoolHours));
  const generateLocal = () => {
    const next = buildPlan({ subject, grade, level, weeks, hours: available }, CATALOG);
    savePlan(next);
    setAiError('');
  };

  const generateAi = async () => {
    setAiBusy(true);
    setAiError('');
    try {
      savePlan(await askPlan(ai, { subject, grade, level, weeks, hours: available, goal }, CATALOG));
    } catch {
      generateLocal();
      setAiError('Модель недоступна. Собран локальный маршрут.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="page-head">
        <h1>Персональный план подготовки</h1>
        <p>
          План собирается офлайн из тем предмета и материалов базы. Внешняя модель подключается по желанию. Свою
          модель можно указать в настройках.
        </p>
      </div>

      <div className="study-tools">
        {Object.values(plans).map((p) => (
          <button
            key={p.subject}
            className="chip"
            aria-pressed={p.subject === plan?.subject}
            onClick={() => onSetPlan(p)}
          >
            {p.title}
          </button>
        ))}
      </div>
      <div className="plan-layout">
        <form
          className="plan-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (useAi) {
              void generateAi();
            } else {
              generateLocal();
            }
          }}
        >
          <label className="field">
            <span>Предмет</span>
            <select value={subject} onChange={(event) => setSubject(event.target.value as SubjectId)}>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {attempted.length > 0 && (
            <div className="hint">
              Диагностика по решённым задачам · {attempted.length}.{' '}
              <button type="button" className="btn-link" onClick={() => setLevel(recommended)}>
                Выбрать уровень «{LEVELS.find((l) => l.id === recommended)?.label}»
              </button>
            </div>
          )}
          <div className="field-row">
            <label className="field">
              <span>Класс</span>
              <select value={grade} onChange={(event) => setGrade(event.target.value as GradeId)}>
                {GRADES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Уровень</span>
              <select value={level} onChange={(event) => setLevel(event.target.value as LevelId)}>
                {LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span>
              Длина плана: {weeks} {plural(weeks, 'неделя', 'недели', 'недель')}
            </span>
            <input
              type="range"
              min={4}
              max={12}
              step={1}
              value={weeks}
              onChange={(event) => setWeeks(Number(event.target.value))}
            />
          </label>
          <label className="field">
            <span>Часов в неделю: {hours}</span>
            <input
              type="range"
              min={2}
              max={16}
              step={1}
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
            />
          </label>
          <label className="field">
            <span>Школа · {schoolHours} ч в неделю</span>
            <input
              type="range"
              min="0"
              max="46"
              value={schoolHours}
              onChange={(e) => setSchoolHours(Number(e.target.value))}
            />
          </label>
          <label className="field">
            <span>Общий бюджет · {Math.max(schoolHours + 2, budget)} ч в неделю</span>
            <input
              type="range"
              min={schoolHours + 2}
              max={86}
              value={Math.max(schoolHours + 2, budget)}
              onChange={(e) => setBudget(Number(e.target.value))}
            />
            <small>После школы на подготовку отведено {available} ч.</small>
          </label>
          <label className="field">
            <span>Цель</span>
            <textarea
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              rows={2}
              placeholder="Например: подготовиться к региональному этапу ВсОШ"
            />
          </label>
          <label className="field">
            <span>Дата олимпиады</span>
            <input type="date" min={day()} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </label>
          <div className="study-tools">
            <span>Выходные</span>
            {['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'].map((name, i) => (
              <button
                type="button"
                className="chip"
                key={i}
                disabled={daysOff.length >= 6 && !daysOff.includes(i)}
                aria-pressed={daysOff.includes(i)}
                onClick={() => setDaysOff(daysOff.includes(i) ? daysOff.filter((d) => d !== i) : [...daysOff, i])}
              >
                {name}
              </button>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={useAi && ai.enabled}
              disabled={!ai.enabled}
              onChange={(event) => setUseAi(event.target.checked)}
            />
            <span>
              Собрать план бесплатной ИИ-моделью (1 запрос в 45 секунд)
              {!ai.enabled && ' — внешняя модель отключена в настройках ниже'}
            </span>
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={aiBusy}>
            {aiBusy ? 'Генерируем…' : 'Собрать план'}
          </button>
          {aiError && (
            <p className="form-error" role="alert">
              {aiError}
            </p>
          )}
        </form>

        <div className="plan-result"><Peer plans/>
          {plan ? (
            <>
              <div className="plan-head">
                <div>
                  <h2>{plan.title}</h2>
                  <p>{plan.summary}</p>
                  <p className="hint">
                    {plan.weeks} {plural(plan.weeks, 'неделя', 'недели', 'недель')} · {plan.hours} ч/нед ·{' '}
                    {plan.source === 'ai' ? 'сгенерировано вашей моделью' : 'офлайн-методика'}
                  </p>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onSetPlan(null)}
                  aria-label="Сбросить план"
                >
                  ×
                </button>
              </div>
              <p>{plan.goal}</p>
              <p>
                Пройдено {rows.filter((r) => r.done).length} из {rows.length} · Последнее занятие{' '}
                {rows.filter((r) => !r.done).at(-1)?.date ?? 'завершено'}
              </p>
              {rows.some((r) => r.late && !r.done) && (
                <p role="alert">Часть занятий выходит за срок. Уменьшите число недель или освободите дни.</p>
              )}
              <div className="study-tools">
                <button className="chip" onClick={() => window.print()}>
                  Печать / PDF
                </button>
                <button
                  className="chip"
                  onClick={() =>
                    downloadText(
                      'olympradar.ics',
                      calendar(
                        rows.filter((r) => !r.done),
                        plan.subject,
                      ),
                      'text/calendar',
                    )
                  }
                >
                  Календарь .ics
                </button>
                <Share data={{ kind: 'plan', plan: { ...plan, completed: [] } }} />
              </div>
              <ol className="plan-weeks">
                {plan.tasks.map((task, index) => {
                  const actions = task.actions ?? [];
                  const materialIds = task.materialIds ?? [];
                  return (
                    <li key={`${task.week}-${index}`} className="week-card">
                      <span className="week-num">
                        {WEEK_TITLES[0]} {task.week || index + 1}
                      </span>
                      <div>
                        <h3>{task.title}</h3>
                        <p>{task.focus}</p>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={rows[index].done}
                            onChange={(e) =>
                              onSetPlan({
                                ...plan,
                                completed: e.target.checked
                                  ? [...(plan.completed ?? []), index]
                                  : (plan.completed ?? []).filter((n) => n !== index),
                              })
                            }
                          />
                          {rows[index].done ? 'Пройдено' : rows[index].date}
                        </label>
                        <ul>
                          {actions.map((action, actionIndex) => (
                            <li key={actionIndex}>{action}</li>
                          ))}
                        </ul>
                        {materialIds.length > 0 && (
                          <div className="week-links">
                            {materialIds.map((id) => {
                              const material = BY_ID.get(id);
                              if (!material) return null;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  className="chip"
                                  onClick={() => onOpenCatalog({ query: material.title })}
                                >
                                  {material.title}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <Bundle label="Скачать неделю" items={materialIds.flatMap((id) => BY_ID.get(id) ?? [])} />
                        <p className="checkpoint">{task.checkpoint}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <div className="empty">
              <b>Плана пока нет</b>
              <p>
                Заполните форму и нажмите «Собрать план». Появятся недели, темы, материалы и контрольные точки.
              </p>
            </div>
          )}
        </div>
      </div>

      <section className="section">
        <details className="ai-connect">
          <summary>Подключение внешней модели (необязательно)</summary>
          <div className="ai-settings">
            <label className="check">
              <input
                type="checkbox"
                checked={ai.enabled}
                onChange={(event) => onSetAi({ ...ai, enabled: event.target.checked })}
              />
              <span>Использовать внешнюю модель</span>
            </label>
            <label className="field">
              <span>Адрес API (OpenAI-совместимый)</span>
              <input
                value={ai.baseUrl}
                onChange={(event) => onSetAi({ ...ai, apiKey: '', baseUrl: event.target.value })}
                placeholder="https://…/v1"
              />
            </label>
            <div className="field-row">
              <label className="field">
                <span>Модель</span>
                <input
                  value={ai.model}
                  onChange={(event) => onSetAi({ ...ai, model: event.target.value })}
                  placeholder="имя модели у вашего провайдера"
                />
              </label>
              <label className="field">
                <span>Ключ</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={ai.apiKey}
                  onChange={(event) => onSetAi({ ...ai, apiKey: event.target.value })}
                  placeholder="если требуется"
                />
              </label>
            </div>
            <p className="hint">
              По умолчанию используется бесплатная модель без ключа, один запрос в 45 секунд. Можно заменить её на
              свою: ключ хранится только в localStorage этого браузера и отправляется лишь на ваш адрес.
              Офлайн-генератор работает всегда и сети не требует.
            </p>
          </div>
        </details>
      </section>
    </div>
  );
}
