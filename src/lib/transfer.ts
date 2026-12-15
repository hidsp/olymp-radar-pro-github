const size = 2 * 1024 * 1024;
const request = (url: string, headers: Record<string, string>) =>
  fetch(url, { headers, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(180000) });
// Only reuse bytes when the server proves identity with a strong ETag.
export async function transfer(url: string, id: string) {
  const first = await request(url, { Range: 'bytes=0-' + (size - 1) });
  if (first.status === 200) return first.blob();
  const match = first.headers.get('Content-Range')?.match(/^bytes 0-(\d+)\/(\d+)$/);
  const tag = first.headers.get('ETag');
  if (
    first.status !== 206 ||
    !match ||
    !tag?.startsWith('"') ||
    Number(match[1]) + 1 !== Math.min(size, Number(match[2]))
  ) {
    await first.body?.cancel();
    const whole = await request(url, {});
    if (whole.status !== 200) throw Error('download');
    return whole.blob();
  }
  const total = Number(match[2]);
  const chunks = [await first.blob()];
  if (chunks[0].size !== Math.min(total, size)) throw Error('incomplete');
  const cache = await caches.open('orp-partials-v1');
  const prefix = new URL('/__orp/partial/' + encodeURIComponent(id) + '/', location.origin).href;
  const version = encodeURIComponent(url + '\n' + tag);
  for (let start = size; start < total; start += size) {
    const end = Math.min(start + size, total) - 1;
    const key = prefix + start;
    const saved = await cache.match(key);
    if (saved?.headers.get('X-ORP-Version') === version) {
      const blob = await saved.blob();
      if (blob.size === end - start + 1) {
        chunks.push(blob);
        continue;
      }
    }
    const piece = await request(url, { Range: 'bytes=' + start + '-' + end });
    if (
      piece.status !== 206 ||
      piece.headers.get('Content-Range') !== 'bytes ' + start + '-' + end + '/' + total ||
      piece.headers.get('ETag') !== tag
    )
      throw Error('changed');
    const blob = await piece.blob();
    if (blob.size !== end - start + 1) throw Error('incomplete');
    await cache.put(key, new Response(blob, { headers: { 'X-ORP-Version': version } }));
    chunks.push(blob);
  }
  return new Blob(chunks, { type: first.headers.get('Content-Type') ?? '' });
}
export async function clearPartial(id: string) {
  const cache = await caches.open('orp-partials-v1');
  const prefix = new URL('/__orp/partial/' + encodeURIComponent(id) + '/', location.origin).href;
  await Promise.all((await cache.keys()).filter((k) => k.url.startsWith(prefix)).map((k) => cache.delete(k)));
}
