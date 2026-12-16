export type Resource = {
  kind: 'pdf' | 'mp4' | 'youtube' | 'vk' | 'rutube';
  url: string;
};
export function resource(raw: string): Resource | null {
  try {
    const local = /^\/lessons\/[a-z0-9-]+\.(pdf|mp4)$/.test(raw);
    const u = local ? new URL(raw, 'https://localhost') : new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    const host = u.hostname.replace(/^www\./, '');
    const path = u.pathname;
    if (['youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
      const list = u.searchParams.get('list');
      if (['/playlist', '/embed/videoseries'].includes(path) && list && /^[a-zA-Z0-9_-]{10,100}$/.test(list))
        return {
          kind: 'youtube',
          url: 'https://www.youtube-nocookie.com/embed/videoseries?enablejsapi=1&list=' + list,
        };
      const id =
        host === 'youtu.be'
          ? path.slice(1)
          : path === '/watch'
            ? u.searchParams.get('v')
            : path.match(/^\/(?:shorts|embed|live)\/([\w-]+)$/)?.[1];
      if (id && /^[\w-]{11}$/.test(id))
        return {
          kind: 'youtube',
          url: 'https://www.youtube-nocookie.com/embed/' + id + '?enablejsapi=1',
        };
      return null;
    }
    if (host === 'rutube.ru') {
      const id = path.match(/^\/(?:video|play\/embed|shorts)\/([\da-f]{32})\/?$/i)?.[1];
      return id ? { kind: 'rutube', url: 'https://rutube.ru/play/embed/' + id } : null;
    }
    if (['vk.com', 'vkvideo.ru', 'm.vk.com'].includes(host)) {
      const pair = path.match(/^\/video(-?\d+)_(\d+)\/?$/);
      const oid = pair?.[1] ?? u.searchParams.get('oid'),
        id = pair?.[2] ?? u.searchParams.get('id'),
        hash = u.searchParams.get('hash');
      if ((pair || path === '/video_ext.php') && oid && id && /^-?\d+$/.test(oid) && /^\d+$/.test(id))
        return {
          kind: 'vk',
          url:
            'https://vkvideo.ru/video_ext.php?oid=' +
            oid +
            '&id=' +
            id +
            '&js_api=1' +
            (hash && /^\w+$/.test(hash) ? '&hash=' + hash : ''),
        };
      return null;
    }
    const ext = path.split('.').pop()?.toLowerCase();
    return ext === 'pdf' || ext === 'mp4' ? { kind: ext, url: local ? raw : u.href } : null;
  } catch {
    return null;
  }
}

const audited = new Set([
  'https://www.arduino.cc',
  'https://pytorch.org/tutorials',
  'https://www.bbc.co.uk/learningenglish',
  'https://docs.python.org/3/tutorial',
  'https://www.hackerrank.com',
  'https://missing.csail.mit.edu',
  'https://www.physicsclassroom.com',
  'https://breakingnewsenglish.com',
  'https://ocw.mit.edu',
  'https://www.fast.ai',
  'https://education.nationalgeographic.org',
  'https://zftsh.online',
  'https://www.fingram39.ru',
  'https://mmmf.msu.ru',
  'https://kpolyakov.spb.ru',
  'https://mlcourse.ai',
  'https://arzamas.academy',
  'https://www.nes.ru',
  'https://usaco.org',
  'https://pythontutor.ru',
  'https://postnauka.org',
  'https://stepik.org',
  'https://interneturok.ru',
]);
export function previewUrl(url: string) {
  return audited.has(url.replace(/\/$/, '')) ? url : null;
}
