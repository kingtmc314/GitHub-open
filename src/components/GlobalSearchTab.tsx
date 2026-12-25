import React, { useState } from 'react';
import {
  Search,
  Star,
  GitFork,
  ExternalLink,
  PlusCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  Building2,
  FolderKanban,
  Layers,
  AlertCircle,
} from 'lucide-react';
import {
  type RepositoryRecord,
  formatCompactNumber,
  formatRelativeDate,
} from '../types';

interface Props {
  trackedKeys: Set<string>;
  onTrackRepo: (repo: RepositoryRecord) => Promise<void>;
  onSelectRepo: (repo: RepositoryRecord) => void;
}

const QUICK_SEARCH_PRESETS = [
  'mcp server',
  'llm agent',
  'bioinformatics',
  'rust web framework',
  'penetration testing',
  'self-hosted erp',
  'robotics ros2',
  'quantum computing',
];

const LANGUAGES = [
  'ALL',
  'Python',
  'TypeScript',
  'JavaScript',
  'Go',
  'Rust',
  'C++',
  'C',
  'Java',
  'Swift',
  'Kotlin',
  'Jupyter Notebook',
  'Shell',
];

export const GlobalSearchTab: React.FC<Props> = ({
  trackedKeys,
  onTrackRepo,
  onSelectRepo,
}) => {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('ALL');
  const [sort, setSort] = useState<'stars' | 'updated' | 'forks' | 'best-match'>('stars');
  const [results, setResults] = useState<RepositoryRecord[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackingKey, setTrackingKey] = useState<string | null>(null);

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    if (overrideQuery !== undefined) setQuery(overrideQuery);
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ q, language, sort });
      const res = await fetch(`/api/github/search?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '搜尋失敗');
      }
      setResults(data.items || []);
      setTotalCount(data.totalCount ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : '搜尋 GitHub 失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleTrack = async (repo: RepositoryRecord) => {
    setTrackingKey(repo.repoKey);
    try {
      await onTrackRepo(repo);
    } finally {
      setTrackingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search Box Hero */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              全站 GitHub 公開項目即時搜尋與分類
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              即時檢索全 GitHub 超過 4 億個公開開源項目，自動辨識科目、用途同所屬公司，一鍵加入每日自動更新／修改／刪除掃描名單。
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex flex-col md:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="輸入關鍵字、主題、公司或完整名稱（例如：org:openai、agent framework、bioinformatics）..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang === 'ALL' ? '全部語言' : lang}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="stars">按 Stars 排序</option>
            <option value="updated">按最近更新排序</option>
            <option value="forks">按 Forks 排序</option>
            <option value="best-match">按最佳相符</option>
          </select>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            搜尋全站 GitHub
          </button>
        </form>

        {/* Quick presets */}
        <div className="flex flex-wrap items-center gap-2 mt-3.5">
          <span className="text-xs text-slate-400">快速試搜：</span>
          {QUICK_SEARCH_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => runSearch(preset)}
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {totalCount !== null && !loading && (
        <div className="flex items-center justify-between text-sm text-slate-600 px-1">
          <span>
            全 GitHub 共找到 <strong className="text-slate-900">{totalCount.toLocaleString()}</strong> 個相符公開項目（顯示前 {results.length} 筆並已完成自動分類）
          </span>
        </div>
      )}

      {/* Results Grid */}
      {results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {results.map((repo) => {
            const alreadyTracked = trackedKeys.has(repo.repoKey) || Boolean(repo.isTracked);
            const isWorking = trackingKey === repo.repoKey;
            return (
              <div
                key={repo.repoKey}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between hover:border-indigo-300 hover:shadow-sm transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {repo.ownerAvatar && (
                        <img
                          src={repo.ownerAvatar}
                          alt={repo.owner}
                          className="w-8 h-8 rounded-lg border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <a
                          href={repo.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-sm text-slate-900 hover:text-indigo-600 truncate inline-flex items-center gap-1 max-w-full"
                        >
                          <span className="truncate">{repo.fullName}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </a>
                        <div className="text-[11px] text-slate-400">
                          更新於 {formatRelativeDate(repo.pushedAt)} · {repo.license}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 mt-2.5 line-clamp-2 min-h-[2.25rem]">
                    {repo.description || '無項目描述'}
                  </p>

                  {/* Auto-classified pills */}
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                      <FolderKanban className="w-3 h-3" />
                      {repo.subject}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-100">
                      <Layers className="w-3 h-3" />
                      {repo.useCase}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                      <Building2 className="w-3 h-3" />
                      {repo.company}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 mt-3.5 border-t border-slate-100 gap-2">
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <Star className="w-3.5 h-3.5 text-amber-500" />
                      {formatCompactNumber(repo.stars)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="w-3.5 h-3.5 text-slate-400" />
                      {formatCompactNumber(repo.forks)}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">{repo.language}</span>
                  </div>

                  {alreadyTracked ? (
                    <button
                      onClick={() => onSelectRepo(repo)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      已納入追蹤
                    </button>
                  ) : (
                    <button
                      onClick={() => handleTrack(repo)}
                      disabled={isWorking}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {isWorking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <PlusCircle className="w-3.5 h-3.5" />
                      )}
                      加入每日追蹤
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
