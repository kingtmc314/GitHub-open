import React, { useState, useEffect } from 'react';
import {
  X,
  ExternalLink,
  Star,
  GitFork,
  AlertCircle,
  Bookmark,
  RefreshCw,
  Globe,
  GitBranch,
  Tag,
  Clock,
  Building2,
  FolderKanban,
  Layers,
  Scale,
  ArrowRight,
  Check,
} from 'lucide-react';
import {
  type RepositoryRecord,
  type ChangeLogRecord,
  type BookmarkRecord,
  CHANGE_BADGE_META,
  formatCompactNumber,
  formatDateTime,
  formatRelativeDate,
} from '../types';

interface Props {
  repo: RepositoryRecord | null;
  changeLogs: ChangeLogRecord[];
  bookmark: BookmarkRecord | undefined;
  onClose: () => void;
  onSaveBookmark: (repo: RepositoryRecord, note: string) => Promise<void>;
  onRemoveBookmark: (repoKey: string) => Promise<void>;
  onCheckRepoNow: (fullName: string) => Promise<void>;
  checkingRepo: boolean;
}

export const RepoDetailDrawer: React.FC<Props> = ({
  repo,
  changeLogs,
  bookmark,
  onClose,
  onSaveBookmark,
  onRemoveBookmark,
  onCheckRepoNow,
  checkingRepo,
}) => {
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setNote(bookmark?.note || '');
    setSavedFeedback(false);
  }, [repo?.repoKey, bookmark?.note]);

  if (!repo) return null;

  const badge = CHANGE_BADGE_META[repo.lastChangeType] || CHANGE_BADGE_META.unchanged;
  const repoLogs = changeLogs
    .filter((l) => l.repoKey === repo.repoKey)
    .slice(0, 12);

  const handleSave = async () => {
    setSavingNote(true);
    try {
      await onSaveBookmark(repo, note);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div
        className="flex-1"
        onClick={onClose}
        aria-label="關閉詳情"
      />
      <aside className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50/70">
          <div className="flex items-start gap-3 min-w-0">
            {repo.ownerAvatar ? (
              <img
                src={repo.ownerAvatar}
                alt={repo.owner}
                className="w-11 h-11 rounded-xl border border-slate-200 shrink-0 bg-white"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                {repo.owner.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={repo.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-lg font-bold text-slate-900 hover:text-indigo-600 truncate inline-flex items-center gap-1.5"
                >
                  <span className="truncate">{repo.fullName}</span>
                  <ExternalLink className="w-4 h-4 shrink-0 text-slate-400" />
                </a>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full border ${badge.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                  {badge.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                最後掃描：{formatDateTime(repo.lastScannedAt)} · 最後程式碼更新：{formatRelativeDate(repo.pushedAt)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Action bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={repo.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
            >
              <ExternalLink className="w-4 h-4" />
              前往 GitHub
            </a>
            {repo.homepage && (
              <a
                href={repo.homepage.startsWith('http') ? repo.homepage : `https://${repo.homepage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
              >
                <Globe className="w-4 h-4 text-slate-400" />
                官方網站
              </a>
            )}
            <button
              onClick={() => onCheckRepoNow(repo.fullName)}
              disabled={checkingRepo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-sm font-medium hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${checkingRepo ? 'animate-spin' : ''}`} />
              {checkingRepo ? '正在向 GitHub 核對...' : '立即檢查更新 / 修改 / 刪除'}
            </button>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              項目簡介
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              {repo.description || '此項目暫未填寫公開描述。'}
            </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 p-3 bg-white">
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500" /> Stars
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1 flex items-baseline gap-1.5">
                {formatCompactNumber(repo.stars)}
                {repo.starsDelta !== 0 && (
                  <span
                    className={`text-xs font-semibold ${
                      repo.starsDelta > 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {repo.starsDelta > 0 ? `+${repo.starsDelta}` : repo.starsDelta}
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 bg-white">
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <GitFork className="w-3.5 h-3.5 text-slate-400" /> Forks
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {formatCompactNumber(repo.forks)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 bg-white">
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-slate-400" /> Open Issues
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {formatCompactNumber(repo.openIssues)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 bg-white">
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-slate-400" /> 最新版本
              </div>
              <div className="text-sm font-semibold font-mono text-slate-900 mt-1.5 truncate">
                {repo.latestRelease || '—'}
              </div>
            </div>
          </div>

          {/* Classification Breakdown */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              多維度分類檔案
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <FolderKanban className="w-4 h-4 text-indigo-500 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">科目 (Subject)</div>
                  <div className="font-semibold text-slate-900">{repo.subject}</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <Layers className="w-4 h-4 text-sky-500 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">用途 (Use Case)</div>
                  <div className="font-semibold text-slate-900">{repo.useCase}</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">公司 / 組織 ({repo.companyCategory})</div>
                  <div className="font-semibold text-slate-900">{repo.company}</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <Scale className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">授權條款 / 主要語言</div>
                  <div className="font-semibold text-slate-900">
                    {repo.license} · {repo.language}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <GitBranch className="w-4 h-4 text-slate-500 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">預設分支 / 狀態</div>
                  <div className="font-semibold text-slate-900 font-mono text-xs mt-0.5">
                    {repo.defaultBranch} · {repo.status}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">建立日期 / 最後推送</div>
                  <div className="font-medium text-slate-900 text-xs mt-0.5">
                    {(repo.createdAt || '').slice(0, 10)} / {(repo.pushedAt || '').slice(0, 10)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Topics */}
          {repo.topics?.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                GitHub 主題標籤
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {repo.topics.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Personal Bookmark & Notes */}
          <div className="rounded-2xl border border-slate-200 p-4 bg-slate-50/70">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Bookmark className={`w-4 h-4 ${bookmark ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
                個人收藏與研究筆記
              </div>
              {bookmark && (
                <button
                  onClick={() => onRemoveBookmark(repo.repoKey)}
                  className="text-xs text-rose-600 hover:underline cursor-pointer"
                >
                  移除收藏
                </button>
              )}
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 500))}
              rows={3}
              placeholder="記錄呢個開源項目嘅用途、比較心得或之後想試用嘅重點（儲存時會以 Google 帳戶同步）..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
            <div className="flex items-center justify-between mt-2.5">
              <span className="text-xs text-slate-400">{note.length}/500</span>
              <button
                onClick={handleSave}
                disabled={savingNote}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {savedFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> 已儲存收藏
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" /> {bookmark ? '更新收藏筆記' : '收藏項目'}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Diff / Change History */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              每日掃描變動紀錄 ({repoLogs.length})
            </h3>
            {repoLogs.length === 0 ? (
              <div className="text-sm text-slate-500 bg-slate-50 border border-slate-200/70 rounded-xl p-4">
                目前摘要：{repo.lastChangeSummary || '尚無額外變動紀錄'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {repoLogs.map((log) => {
                  const lb = CHANGE_BADGE_META[log.changeType] || CHANGE_BADGE_META.unchanged;
                  return (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-200 p-3.5 bg-white"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full border ${lb.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${lb.dotClass}`} />
                          {lb.label}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDateTime(log.detectedAt)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-800">{log.summary}</p>
                      {log.changes?.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {log.changes.map((c, i) => (
                            <div
                              key={i}
                              className="text-xs bg-slate-50 border border-slate-200/70 rounded-lg px-2.5 py-1.5 flex flex-wrap items-center gap-1.5"
                            >
                              <span className="font-semibold text-slate-700">{c.label}:</span>
                              {c.before && (
                                <span className="text-rose-700 line-through decoration-rose-400/70">
                                  {c.before}
                                </span>
                              )}
                              {c.before && <ArrowRight className="w-3 h-3 text-slate-400" />}
                              <span className="text-emerald-700 font-medium">{c.after}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
