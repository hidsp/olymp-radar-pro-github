import type { Material } from '../types';
const base = {
  org: 'OlympRadar Pro',
  subject: 'economics',
  grades: ['8', '9', '10', '11'],
  level: 'basic',
  lang: 'ru',
  scope: 'ru',
  checkedAt: '2026-12-15',
  access: 'free',
  license: 'CC BY 4.0 · OlympRadar Pro',
  download: true,
  noVpn: true,
} satisfies Partial<Material>;
export const lessons: Material[] = [
  {
    ...base,
    id: 'orp-market',
    title: 'Равновесие рынка и налог',
    formats: ['notes', 'solutions'],
    desc: 'Как делится налог между продавцом и покупателем? Задача и разбор на двух страницах.',
    url: '/lessons/market.pdf',
    tags: ['спрос', 'налог', 'равновесие'],
  },
  {
    ...base,
    id: 'orp-monopoly',
    title: 'Монополия. Как найти выпуск?',
    formats: ['courses', 'solutions'],
    desc: 'От функции спроса к максимальной прибыли. Видеоразбор без звука, 24 секунды.',
    url: '/lessons/monopoly.mp4',
    tags: ['монополия', 'прибыль', 'издержки'],
  },
];
