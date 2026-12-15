import type { Material } from '../types';

// Добор из дампа olimpiada.html (ссылки, найденные в разметке, но не попавшие в activities.json).
export const OLYMPIADS_EXTRA: Material[] = [
  {
    id: "olymp-130", title: "Московская олимпиада школьников", org: "МГУ · МЦНМО",
    subject: "math", formats: ["olympiads"], grades: ["8","9","10","11"], level: "final",
    desc: "Крупнейшая многопрофильная олимпиада Москвы: математика, отборочный и два очных тура.",
    url: "https://olimpiada.ru/activity/130",
    tags: ["московская", "математика", "мгу", "олимпиада"],
    lang: 'ru', scope: 'ru', checkedAt: '2026-11-27', rating: 9.4, popular: true,
  },
  {
    id: "tasks-130", title: "Московская олимпиада школьников: задания прошлых лет", org: "МГУ · МЦНМО",
    subject: "math", formats: ["archives"], grades: ["8","9","10","11"], level: "final",
    desc: "Официальный архив олимпиады «Московская олимпиада школьников»: условия, решения и комментарии жюри по прошлым сезонам.",
    url: "https://olimpiada.ru/activity/130/tasks",
    tags: ["московская", "математика", "архив", "задания"],
    lang: 'ru', scope: 'ru', checkedAt: '2026-11-27',
  },
  {
    id: "olymp-201", title: "Физико-математическая олимпиада «Росатом»", org: "МИФИ",
    subject: "physics", formats: ["olympiads"], grades: ["8","9","10","11"], level: "final",
    desc: "Профильная олимпиада «Росатома» по физике: отборочный онлайн-тур и очный финал.",
    url: "https://olimpiada.ru/activity/201",
    tags: ["росатом", "физика", "мифи", "перечневая", "олимпиада"],
    lang: 'ru', scope: 'ru', checkedAt: '2026-11-27', rating: 9.0,
  },
  {
    id: "tasks-201", title: "Физико-математическая олимпиада «Росатом»: задания прошлых лет", org: "МИФИ",
    subject: "physics", formats: ["archives"], grades: ["8","9","10","11"], level: "final",
    desc: "Официальный архив олимпиады «Физико-математическая олимпиада Росатом»: условия, решения и комментарии жюри по прошлым сезонам.",
    url: "https://olimpiada.ru/activity/201/tasks",
    tags: ["росатом", "физика", "архив", "задания"],
    lang: 'ru', scope: 'ru', checkedAt: '2026-11-27',
  },
];
