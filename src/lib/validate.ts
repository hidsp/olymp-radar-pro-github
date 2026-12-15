import type { AiSettings, ThemeMode, TrackItem } from '../types';

type Dict = Record<string, unknown>;

const isDict = (value: unknown): value is Dict => typeof value === 'object' && value !== null && !Array.isArray(value);

const asString = (value: unknown, fallback: string): string => (typeof value === 'string' ? value : fallback);

export function parseTheme(value: unknown): ThemeMode {
  return value === 'dark' ? 'dark' : 'light';
}

export function parseTrack(value: unknown): Record<string, TrackItem> {
  if (!isDict(value)) return {};
  const track: Record<string, TrackItem> = {};
  for (const [id, raw] of Object.entries(value)) {
    if (!isDict(raw)) continue;
    const status = raw.status === 'active' || raw.status === 'done' ? raw.status : 'planned';
    track[id] = {
      id,
      status,
      note: asString(raw.note, ''),
      addedAt: asString(raw.addedAt, new Date().toISOString()),
    };
  }
  return track;
}

export function parseAiSettings(value: unknown, fallback: AiSettings): AiSettings {
  if (!isDict(value)) return fallback;
  return {
    baseUrl: asString(value.baseUrl, fallback.baseUrl),
    model: asString(value.model, fallback.model),
    apiKey: asString(value.apiKey, ''),
    enabled: value.enabled !== false,
  };
}
