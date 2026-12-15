import { Diagnostics } from '../components/Diagnostics';
import { rollback, versions } from '../lib/live';
import { downloadText } from '../lib/schedule';
import { CATALOG, META } from '../data/catalog';
import { FORMATS, LEVELS, GRADES } from '../data/taxonomy';

export function AboutPage() {
  return (
    <div className="container">
      <div className="study-tools">
        <button
          className="chip"
          onClick={() =>
            downloadText('catalog.json', JSON.stringify({ meta: META, items: CATALOG }), 'application/json')
          }
        >
          Сохранить каталог
        </button>
        {versions().map((v, i) => (
          <small key={i}>
            {i ? 'Предыдущая' : 'Текущая'} версия обновлений · {new Date(v.savedAt).toLocaleString('ru-RU')}
          </small>
        ))}
        {versions().length > 1 && (
          <button className="chip" onClick={() => rollback()}>
            Откатить до следующего обновления
          </button>
        )}
      </div>
      <div className="page-head">
        <h1>OlympRadar Pro</h1>
        <p>
          Справочник по олимпиадной подготовке: {CATALOG.length} проверенных материалов по {FORMATS.length}{' '}
          форматам. База собрана из открытых официальных источников и проверена{' '}
          {META.checkedAt.split('-').reverse().join('.')}.
        </p>
      </div>

      <div className="stat-band">
        <div className="stat">
          <b>{META.total}</b>
          <span>материалов</span>
        </div>
        <div className="stat">
          <b>{META.subjects}</b>
          <span>предметов</span>
        </div>
        <div className="stat">
          <b>{META.formats}</b>
          <span>форматов</span>
        </div>
        <div className="stat">
          <b>{META.sources.world}</b>
          <span>мировых баз</span>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Принципы</h2>
        </div>
        <ul className="principle-list">
          <li className="principle">
            <b>Без выдуманных ссылок.</b> Каждая карточка ссылается на официальный сайт организации или известную
            образовательную платформу.
          </li>
          <li className="principle">
            <b>Без пиратства.</b> В разделе «Открытые архивы онлайн-школ» только легальные записи вебинаров,
            демо-курсы и публичные разборы.
          </li>
          <li className="principle">
            <b>Работа без VPN.</b> Приложение не обращается к заблокированным в РФ доменам и не отдаёт ваш трафик
            третьим сервисам. Поиск, план и трек работают офлайн.
          </li>
          <li className="principle">
            <b>Приватность.</b> Трек, заметки и подключение внешней модели хранятся в localStorage вашего браузера.
            Экспорт вручную, одним файлом JSON.
          </li>
        </ul>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Как устроена база</h2>
        </div>
        <ul className="principle-list">
          <li className="principle">
            <b>Предметы:</b> {SUBJECT_LABELS}.
          </li>
          <li className="principle">
            <b>Уровни сложности:</b> {LEVELS.map((l) => l.label).join('; ')}.
          </li>
          <li className="principle">
            <b>Классы:</b> {GRADES.map((g) => g.label).join(', ')}.
          </li>
          <li className="principle">
            <b>Источники:</b> ВсОШ и РСОШ, olimpiada.ru, Сириус.Курсы, МФТИ (ЗФТШ, «Абитуриент»), НИУ ВШЭ, МГУ,
            СПбГУ, Сдам ГИА (Решу ЕГЭ/ОГЭ/ВПР), Арзамас, Открытое образование, Stepik (бесплатные треки), мировые
            базы: AoPS, Codeforces, USACO Guide, MIT OCW, OpenStax, архивы IMO/IOI/IChO/IBO.
          </li>
        </ul>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Паспорт базы</h2>
        </div>
        <ul className="principle-list">
          <li className="principle">
            <b>Дата проверки ссылок:</b> {META.checkedAt.split('-').reverse().join('.')} (локальная сверка по
            официальным дампам; полная HTTP-проверка скриптом
            <code> validate-urls.mjs</code> из корня проекта).
          </li>
          <li className="principle">
            <b>Дедупликация:</b> повторяющиеся URL и карточки склеиваются при сборке; подозрительные ссылки
            отмечаются скриптом валидации.
          </li>
          <li className="principle">
            <b>Обновление:</b> база пересобирается из свежих дампов olimpiada.ru и открытых каталогов платформ;
            служебные дампы в продакшн-сборку не попадают.
          </li>
        </ul>
      </section>
      <Diagnostics />
    </div>
  );
}

const SUBJECT_LABELS =
  'Математика, Физика, Информатика и алгоритмы, Экономика, Финансовая грамотность, Химия, Биология, Астрономия, Право, Обществознание, История, Литература, Русский язык, Английский язык, Лингвистика, География, Робототехника и инженерия, ИИ и машинное обучение';
