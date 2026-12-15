import { day } from './schedule';
import { z } from 'zod';
import { useSyncExternalStore } from 'react';
import { SUBJECTS, GRADES, LEVELS } from '../data/taxonomy';
import { parseTrack, parseTheme } from './validate';
import { sanitizePlan } from './plan';
import { readJson } from './storage';
import type { StudyPlan, ThemeMode, TrackItem } from '../types';

const id = z
  .string()
  .regex(/^[a-zA-Z0-9._:-]{1,160}$/)
  .refine((k) => !(k in Object.prototype));
const text = z.string().max(100000);
const stamp = z.iso.datetime({ offset: true });
const item = z.strictObject({ id, status: z.enum(['planned', 'active', 'done']), note: text, addedAt: stamp });
export const planSchema = z.strictObject({
  budget: z.int().min(2).max(86).optional(),
  schoolHours: z.int().min(0).max(70).optional(),
  start: z.iso.date().optional(),
  deadline: z.iso.date().optional(),
  completed: z.array(z.int().min(0).max(103)).max(104).optional(),
  daysOff: z.array(z.int().min(0).max(6)).max(6).optional(),
  subject: z.enum(SUBJECTS.map((s) => s.id)),
  grade: z.enum(GRADES.map((s) => s.id)),
  level: z.enum(LEVELS.map((s) => s.id)),
  goal: text,
  weeks: z.int().min(1).max(104),
  hours: z.number().positive().max(168),
  title: text,
  summary: text,
  tasks: z
    .array(
      z.strictObject({
        week: z.int().positive(),
        title: text,
        focus: text,
        actions: z.array(text),
        materialIds: z.array(id),
        checkpoint: text,
      }),
    )
    .min(1)
    .max(104),
  queries: z.array(z.strictObject({ label: text, query: text })),
  source: z.enum(['local', 'ai']),
});
const session = z.strictObject({
  position: z.number().nonnegative(),
  updatedAt: stamp,
  note: text,
  marks: z.array(z.number().nonnegative()).max(500),
  done: z.boolean(),
});
const schema = z.strictObject({
  version: z.literal(1),
  plans: z.record(id, planSchema).default({}),
  visits: z.record(id, stamp).default({}),
  minutes: z.record(z.iso.date(), z.int().nonnegative()).default({}),
  groups: z.record(id, z.strictObject({ name: z.string().max(80), ids: z.array(id).max(200) })).default({}),
  practice: z
    .record(
      id,
      z.strictObject({
        stars: z.boolean(),
        mistakes: z.int().nonnegative(),
        solved: z.int().nonnegative(),
        review: z.iso.date(),
        last: z.string().max(100),
      }),
    )
    .default({}),
  prefs: z
    .strictObject({
      size: z.int().min(90).max(130),
      focus: z.boolean(),
      split: z.boolean().default(false),
      wifi: z.boolean().default(false),
      paper: z.enum(['classic', 'sage', 'blue']).default('classic'),
    })
    .default({ size: 100, focus: false, split: false, wifi: false, paper: 'classic' }),
  reminders: z.array(id).default([]),
  theme: z.enum(['light', 'dark']),
  track: z.record(id, item).refine((rows) => Object.entries(rows).every(([key, v]) => key === v.id)),
  plan: planSchema.nullable(),
  lessons: z.record(id, session),
});
export type Profile = z.infer<typeof schema>;
export const key = 'orp-profile-v1';
const empty: Profile = schema.parse({ version: 1, theme: 'light', track: {}, plan: null, lessons: {} });
export function decode(value: unknown, base: Profile = empty): Profile {
  if (value && typeof value === 'object' && 'items' in value && !('version' in value)) {
    const legacy = z.strictObject({ exportedAt: stamp, items: z.array(item) }).parse(value);
    return { ...base, track: { ...base.track, ...Object.fromEntries(legacy.items.map((row) => [row.id, row])) } };
  }
  return schema.parse(value);
}
function initial(): Profile {
  if (typeof window === 'undefined') return empty;
  const existing = readJson(key, null);
  if (existing) {
    const result = schema.safeParse(existing);
    if (result.success) return result.data;
  }
  const plan = planSchema.safeParse(sanitizePlan(readJson('orp-plan', null)));
  const track = parseTrack(readJson('orp-track', {}));
  return {
    ...empty,
    theme: parseTheme(
      readJson('orp-theme', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    ),
    track: Object.fromEntries(
      Object.entries(track).filter(([k, v]) => id.safeParse(k).success && item.safeParse(v).success),
    ),
    plan: plan.success ? plan.data : null,
  };
}
let current = initial();
const subscribers = new Set<() => void>();
function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
export function useProfile() {
  return useSyncExternalStore(subscribe, () => current);
}
export function snapshot() {
  return current;
}
function publish(next: Profile) {
  current = next;
  subscribers.forEach((fn) => fn());
}
export function save(next: Profile, requireDisk = false) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    if (requireDisk) throw Error('storage');
    window.dispatchEvent(new Event('orp-write-error'));
  }
  publish(next);
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === key && e.newValue) {
      try {
        publish(decode(JSON.parse(e.newValue)));
      } catch {
        /* Keep the last valid snapshot. */
      }
    }
  });
}
function field<K extends keyof Profile>(name: K) {
  return (value: Profile[K] | ((old: Profile[K]) => Profile[K])) =>
    save({ ...current, [name]: typeof value === 'function' ? value(current[name]) : value });
}
export const setTheme: (v: ThemeMode | ((old: ThemeMode) => ThemeMode)) => void = field('theme');
export const setTrack: (
  v: Record<string, TrackItem> | ((old: Record<string, TrackItem>) => Record<string, TrackItem>),
) => void = field('track');
export function setPlan(plan: StudyPlan | null) {
  const plans = { ...current.plans };
  if (current.plan) plans[current.plan.subject] = current.plan;
  if (plan) {
    plan = { ...plan, start: plan.start ?? day() };
    plans[plan.subject] = plan;
  } else if (current.plan) delete plans[current.plan.subject];
  save({ ...current, plan, plans });
}
export function patch(data: Partial<Profile>) {
  save({ ...current, ...data });
}
export function visit(id: string) {
  patch({ visits: { ...current.visits, [id]: new Date().toISOString() } });
}

export function recordLesson(k: string, patch: Partial<Profile['lessons'][string]>) {
  if (!id.safeParse(k).success) return;
  const old = current.lessons[k] ?? { position: 0, note: '', marks: [], done: false };
  save({
    ...current,
    lessons: { ...current.lessons, [k]: { ...old, ...patch, updatedAt: new Date().toISOString() } },
  });
}
