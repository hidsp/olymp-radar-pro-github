const courses = [
  ['18-06-linear-algebra-spring-2010', 'math', 'Линейная алгебра', 'video-lectures'],
  ['18-650-statistics-for-applications-fall-2016', 'math', 'Прикладная статистика'],
  [
    '6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016',
    'informatics',
    'Основы программирования на Python',
  ],
  ['6-006-introduction-to-algorithms-spring-2020', 'informatics', 'Введение в алгоритмы'],
];
export const galleries = courses.map(([slug, subject, name, path = 'lecture-videos']) => {
  const url = 'https://ocw.mit.edu/courses/' + slug + '/video_galleries/' + path + '/';
  return {
    name: 'MIT · ' + name,
    url,
    parse(html) {
      const clips = new Map();
      for (const block of html.split('class="video-link"').slice(1)) {
        const card = block.split('</a>')[0];
        const video = card.match(/https:\/\/img\.youtube\.com\/vi\/([a-zA-Z0-9_-]{11})\//)?.[1];
        const label = card
          .match(/class="video-title">([^<]+)</)?.[1]
          ?.trim()
          .replaceAll('&amp;', '&')
          .replaceAll('&#39;', "'")
          .slice(0, 160);
        if (video && label) clips.set(video, { video, label });
      }
      if (clips.size < 2 || clips.size > 120) throw Error('Не удалось проверить оглавление');
      return {
        items: [
          {
            id: 'mit-' + slug.split('-').slice(0, 2).join('-'),
            url,
            title: 'MIT · ' + name,
            subject,
            org: 'MIT OpenCourseWare',
            formats: ['courses'],
            grades: ['10', '11', 'open'],
            level: 'advanced',
            lang: 'en',
            scope: 'world',
            access: 'free',
            desc:
              name +
              ' · ' +
              clips.size +
              ' видео на английском. Оглавление и исходные материалы на сайте MIT.',
            tags: ['MIT', 'видеолекции', name],
            checkedAt: new Date().toISOString().slice(0, 10),
            clips: [...clips.values()],
            license:
              'MIT OCW · CC BY-NC-SA 4.0, кроме отдельно указанных материалов. Видео по условиям YouTube.',
          },
        ],
        rejected: { noSubject: 0, noTitle: 0, noGrades: 0 },
      };
    },
  };
});
