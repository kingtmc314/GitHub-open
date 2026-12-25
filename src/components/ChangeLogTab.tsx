import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  ExternalLink,
  Search,
  Sparkles,
  Trash2,
  Edit3,
  Archive,
  RefreshCw,
} from 'lucide-react';
import {
  type ChangeLogRecord,
  type ScanRunRecord,
  type ChangeType,
  CHANGE_BADGE_META,
  SUBJECT_LIST,
  formatDateTime,
  formatCompactNumber,
} from '../types';

interface Props {
  changeLogs: ChangeLogRecord[];
  scanRuns: ScanRunRecord[];
  onOpenRepoByKey: (repoKey: string) => void;
}

export const ChangeLogTab: React.FC<Props> = ({
  changeLogs,
  scanRuns,
  onOpenRepoByKey,
}) => {
  const [changeFilter, setChangeFilter] = useState<'ALL' | ChangeType>('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    const c = { added: 0, updated: 0, modified: 0, archived: 0, deleted: 0 };
    for (const log of changeLogs) {
      if (log.changeType in c) {
        c[log.changeType as keyof typeof c]++;
      }
    }
    return c;
  }, [changeLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return changeLogs.filter((log) => {
      if (changeFilter !== 'ALL' && log.changeType !== changeFilter) return false;
      if (subjectFilter !== 'ALL' && log.subject !== subjectFilter) return false;
      if (q) {
        const hay = `${log.fullName} ${log.company} ${log.subject} ${log.useCase} ${log.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [changeLogs, changeFilter, subjectFilter, search]);

  return (
    <div className="space-y-6">
      {/* Scan Runs History */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-indigo-600" />
            每日自動掃描紀錄 (每隔 1 日自動偵測更新、修改與刪除)
          </h2>
          <span className="text-xs text-slate-500">
            排程頻率：每日 10:00 (UTC+8) 自動全量核對
          </span>
        </div>

        {scanRuns.length === 0 ? (
          <div className="text-sm text-slate-500 py-4">暫無掃描執行紀錄。</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {scanRuns.slice(0, 6).map((run) => (
              <div
                key={run.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                    {run.triggerSource === 'github_actions'
                      ? '每日自動排程'
                      : run.triggerSource === 'initial'
                        ? '首次全量建庫'
                        : run.triggerSource === 'scheduled'
                          ? '定時同步'
                          : '手動掃描'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {formatDateTime(run.completedAt || run.startedAt)}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 mb-2">
                  掃描 {run.totalScanned.toLocaleString()} 個項目
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                    +{run.addedCount} 新增
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-medium">
                    {run.updatedCount} 更新
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                    {run.modifiedCount} 修改
                  </span>
                  <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-medium">
                    {run.archivedCount} 封存
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-medium">
                    {run.deletedCount} 刪除
                  </span>
                </div>
                {run.notes && (
                  <p className="text-[11px] text-slate-500 mt-2 line-clamp-2">{run.notes}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter Bar for Diff Feed */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-600" />
            項目變動明細 ({filtered.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'ALL', label: `全部 (${changeLogs.length})`, icon: null },
              { key: 'added', label: `新增 (${counts.added})`, icon: Sparkles },
              { key: 'updated', label: `更新 (${counts.updated})`, icon: RefreshCw },
              { key: 'modified', label: `修改 (${counts.modified})`, icon: Edit3 },
              { key: 'archived', label: `封存 (${counts.archived})`, icon: Archive },
              { key: 'deleted', label: `刪除 (${counts.deleted})`, icon: Trash2 },
            ].map((pill) => {
              const active = changeFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  onClick={() => setChangeFilter(pill.key as typeof changeFilter)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="篩選項目名稱、公司或變動內容..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-700 bg-white"
          >
            <option value="ALL">全部科目</option>
            {SUBJECT_LIST.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Timeline List */}
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            此篩選條件下暫無變動紀錄。
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.slice(0, 120).map((log) => {
              const badge = CHANGE_BADGE_META[log.changeType] || CHANGE_BADGE_META.unchanged;
              return (
                <div
                  key={log.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full border ${badge.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                        {badge.label}
                      </span>
                      <button
                        onClick={() => onOpenRepoByKey(log.repoKey)}
                        className="font-semibold text-sm text-slate-900 hover:text-indigo-600 cursor-pointer"
                      >
                        {log.fullName}
                      </button>
                      {log.htmlUrl && (
                        <a
                          href={log.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-slate-700"
                          title="在 GitHub 開啟"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <span className="text-xs text-slate-400">
                        {log.subject} · {log.company} · ★ {formatCompactNumber(log.stars)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{log.summary}</p>
                    {log.changes?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {log.changes.map((c, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-700"
                          >
                            <span className="font-semibold">{c.label}:</span>
                            {c.before && (
                              <span className="text-rose-600 line-through max-w-[140px] truncate">
                                {c.before}
                              </span>
                            )}
                            {c.before && <ArrowRight className="w-2.5 h-2.5 text-slate-400" />}
                            <span className="text-emerald-700 font-medium max-w-[180px] truncate">
                              {c.after}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 shrink-0 sm:text-right">
                    {formatDateTime(log.detectedAt)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
