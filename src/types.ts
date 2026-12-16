export type SubjectId =
  | 'math'
  | 'physics'
  | 'informatics'
  | 'economics'
  | 'finance'
  | 'chemistry'
  | 'biology'
  | 'astronomy'
  | 'law'
  | 'social'
  | 'history'
  | 'literature'
  | 'russian'
  | 'english'
  | 'linguistics'
  | 'geography'
  | 'robotics'
  | 'ai';

export type FormatId =
  | 'courses'
  | 'intensives'
  | 'archives'
  | 'trainers'
  | 'circles'
  | 'textbooks'
  | 'solutions'
  | 'notes'
  | 'mocks'
  | 'open-archives'
  | 'olympiads';

export type GradeId = '5' | '6' | '7' | '8' | '9' | '10' | '11' | 'open';

export type LevelId = 'start' | 'basic' | 'advanced' | 'final' | 'international';

export type AccessId = 'free' | 'selective' | 'mixed' | 'paid';

export interface Material {
  clips?: { video: string; label: string }[];
  license?: string;
  download?: boolean;
  noVpn?: boolean;
  id: string;
  title: string;
  org: string;
  subject: SubjectId;
  formats: FormatId[];
  grades: GradeId[];
  level: LevelId;
  desc: string;
  url: string;
  tags: string[];
  lang: 'ru' | 'en';
  scope: 'ru' | 'world';
  checkedAt: string;
  status?: string;
  rating?: number;
  popular?: boolean;
  featured?: boolean;
  access?: AccessId;
}

export interface CatalogMeta {
  total: number;
  checkedAt: string;
  generatedAt: string;
  live: number;
  dropped: number;
  duplicates: number;
  subjects: number;
  formats: number;
  sources: { ru: number; world: number };
}

export interface CatalogFile {
  meta: CatalogMeta;
  items: Material[];
}

export interface TrackItem {
  id: string;
  status: 'planned' | 'active' | 'done';
  note: string;
  addedAt: string;
}

export type ThemeMode = 'light' | 'dark';

export interface AiSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
  enabled: boolean;
}

export interface Filters {
  subject: SubjectId | 'all';
  grade: GradeId | 'all';
  level: LevelId | 'all';
  format: FormatId | 'all';
  query: string;
  sort: 'recommended' | 'az' | 'level';
  page: number;
}

export interface PlanTask {
  week: number;
  title: string;
  focus: string;
  actions: string[];
  materialIds: string[];
  checkpoint: string;
}

export interface StudyPlan {
  schoolHours?: number;
  budget?: number;
  start?: string;
  deadline?: string;
  completed?: number[];
  daysOff?: number[];
  subject: SubjectId;
  grade: GradeId;
  level: LevelId;
  goal: string;
  weeks: number;
  hours: number;
  title: string;
  summary: string;
  tasks: PlanTask[];
  queries: SearchQuery[];
  source: 'local' | 'ai';
}

export interface SearchQuery {
  label: string;
  query: string;
}
