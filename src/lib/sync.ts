import { decode, type Profile } from './profile';

function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function reconcile(base: Profile, device: Profile, shared: Profile): Profile {
  function merge(b: unknown, l: unknown, r: unknown, path: string): unknown {
    if (equal(l, r) || equal(r, b)) return l;
    if (equal(l, b)) return r;
    if (record(l) && record(r) && (record(b) || b === undefined)) {
      const result: Record<string, unknown> = Object.create(null);
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const value = merge(b?.[k], l[k], r[k], path + '.' + k);
        if (value !== undefined) result[k] = value;
      }
      return result;
    }
    if (
      /^\.(lessons\.[^.]+\.updatedAt|visits\.[^.]+)$/.test(path) &&
      typeof l === 'string' &&
      typeof r === 'string'
    )
      return Date.parse(l) > Date.parse(r) ? l : r;
    throw Error('Конфликт ' + path);
  }
  return decode(merge(base, device, shared, ''));
}
