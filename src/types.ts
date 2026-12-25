export type RepoStatus = 'active' | 'archived' | 'deleted';

export type ChangeType =
  | 'added'
  | 'updated'
  | 'modified'
  | 'archived'
  | 'deleted'
  | 'unchanged';

export interface DiffItem {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface RepositoryRecord {
  repoKey: string;
  githubId: number;
  fullName: string;
  name: string;
  owner: string;
  ownerAvatar: string;
  ownerType: string;
  htmlUrl: string;
  homepage: string;
  description: string;
  subject: string;
  useCase: string;
  company: string;
  companyCategory: string;
  language: string;
  license: string;
  topics: string[];
  tags: string[];
  stars: number;
  starsDelta: number;
  forks: number;
  openIssues: number;
  watchers: number;
  defaultBranch: string;
  latestRelease: string;
  status: RepoStatus;
  lastChangeType: ChangeType;
  lastChangeSummary: string;
  lastChanges: DiffItem[];
  sourceType: string;
  archived: boolean;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  firstSeenAt: string;
  lastScannedAt: string;
  lastChangedAt: string;
  deletedAt: string;
  isTracked?: boolean;
}

export interface ChangeLogRecord {
  id: string;
  scanRunId: string;
  repoKey: string;
  fullName: string;
  htmlUrl: string;
  subject: string;
  useCase: string;
  company: string;
  language: string;
  changeType: ChangeType;
  summary: string;
  changes: DiffItem[];
  stars: number;
  starsDelta: number;
  detectedAt: string;
}

export interface ScanRunRecord {
  id: string;
  runId: string;
  triggerSource: string;
  status: string;
  startedAt: string;
  completedAt: string;
  totalScanned: number;
  addedCount: number;
  updatedCount: number;
  modifiedCount: number;
  deletedCount: number;
  archivedCount: number;
  unchangedCount: number;
  errorCount: number;
  notes: string;
}

export interface WatchlistTargetRecord {
  id: string;
  ownerId: string;
  targetType: 'repo' | 'org' | 'topic';
  value: string;
  label: string;
  preferredSubject: string;
  notes: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookmarkRecord {
  id: string;
  ownerId: string;
  repoKey: string;
  fullName: string;
  subject: string;
  company: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface FilterState {
  search: string;
  subject: string;
  useCase: string;
  company: string;
  companyCategory: string;
  changeType: string;
  status: string;
  language: string;
  license: string;
  starsTier: string;
  activity: string;
  sourceType: string;
  sortBy: 'stars' | 'starsDelta' | 'pushedAt' | 'lastChangedAt' | 'forks' | 'name';
}

export const SUBJECT_LIST = [
  'AI / LLM / ML',
  '軟件開發 / 全端',
  '雲端 / DevOps / 基礎設施',
  '網絡安全 / 系統底層',
  '科學研究 / 數據分析',
  '設計 / 生產力 / 商業應用',
  '遊戲 / 圖形與多媒體',
  '區塊鏈 / Web3',
  '教育 / 精選資源',
] as const;

export const CHANGE_BADGE_META: Record<
  ChangeType,
  { label: string; badgeClass: string; dotClass: string }
> = {
  added: {
    label: '新增',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  updated: {
    label: '更新',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  modified: {
    label: '修改',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  archived: {
    label: '已封存',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    dotClass: 'bg-purple-500',
  },
  deleted: {
    label: '已刪除',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  unchanged: {
    label: '穩定',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num)) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
  return String(num);
}

export function formatRelativeDate(iso: string | undefined): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffMs = Date.now() - ts;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return '剛剛';
  if (mins < 60) return `${mins} 分鐘前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小時前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} 個月前`;
  return `${Math.floor(months / 12)} 年前`;
}

export function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-HK', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
