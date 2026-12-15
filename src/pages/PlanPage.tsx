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
  const [hours, setHours] = useState(plan?.hours ?? 6);
  const [goal, setGoal] = useState('Пройти школьный этап и выйти на регион');
  const [useAi, setUseAi] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');

  const generateLocal = () => {
    const next = buildPlan({ subject, grade, level, weeks, hours }, CATALOG);
    onSetPlan(next);
    setAiError('');
  };

  const generateAi = async () => {
    setAiBusy(true);
    setAiError('');
    try {
      onSetPlan(await askPlan(ai, { subject, grade, level, weeks, hours, goal }, CATALOG));
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Не удалось получить ответ от модели.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="page-head">
        <h1>Персональный план подготовки</h1>
        <p>
          План собирается офлайн из тем предмета и материалов базы. Бесплатная модель уже подключена, без ключа и VPN, но при высокой нагрузке
          возможны лимиты запросов. Свою модель можно указать в настройках.
        </p>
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
            <span>Длина плана: {weeks} {plural(weeks, 'неделя', 'недели', 'недель')}</span>
            <input type="range" min={4} max={12} step={1} value={weeks} onChange={(event) => setWeeks(Number(event.target.value))} />
          </label>
          <label className="field">
            <span>Часов в неделю: {hours}</span>
            <input type="range" min={2} max={16} step={1} value={hours} onChange={(event) => setHours(Number(event.target.value))} />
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

        <div className="plan-result">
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
                <button type="button" className="icon-btn" onClick={() => onSetPlan(null)} aria-label="Сбросить план">
                  ×
                </button>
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
                                <button key={id} type="button" className="chip" onClick={() => onOpenCatalog({ query: material.title })}>
                                  {material.title}
                                </button>
                              );
                            })}
                          </div>
                        )}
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
              <p>Заполните форму и нажмите «Собрать план». Появятся недели, темы, материалы и контрольные точки.</p>
            </div>
          )}
        </div>
      </div>

      <section className="section">
        <details className="ai-connect">
          <summary>Подключение внешней модели (необязательно)</summary>
          <div className="ai-settings">
            <label className="check">
              <input type="checkbox" checked={ai.enabled} onChange={(event) => onSetAi({ ...ai, enabled: event.target.checked })} />
              <span>Использовать внешнюю модель</span>
            </label>
            <label className="field">
              <span>Адрес API (OpenAI-совместимый)</span>
              <input value={ai.baseUrl} onChange={(event) => onSetAi({ ...ai, baseUrl: event.target.value })} placeholder="https://…/v1" />
            </label>
            <div className="field-row">
              <label className="field">
                <span>Модель</span>
                <input value={ai.model} onChange={(event) => onSetAi({ ...ai, model: event.target.value })} placeholder="имя модели у вашего провайдера" />
              </label>
              <label className="field">
                <span>Ключ</span>
                <input
                  type="password"
                  value={ai.apiKey}
                  onChange={(event) => onSetAi({ ...ai, apiKey: event.target.value })}
                  placeholder="если требуется"
                />
              </label>
            </div>
            <p className="hint">
              По умолчанию используется бесплатная модель без ключа, один запрос в 45 секунд. Можно заменить её на свою: ключ хранится
              только в localStorage этого браузера и отправляется лишь на ваш адрес. Офлайн-генератор работает всегда и сети не требует.
            </p>
          </div>
        </details>
      </section>
    </div>
  );
}
