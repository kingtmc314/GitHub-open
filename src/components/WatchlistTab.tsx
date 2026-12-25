import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Bookmark,
  Radar,
  ToggleLeft,
  ToggleRight,
  LogIn,
  ExternalLink,
  Loader2,
  Building2,
  Hash,
  GitBranch,
  AlertCircle,
} from 'lucide-react';
import { type User } from 'firebase/auth';
import {
  type WatchlistTargetRecord,
  type BookmarkRecord,
  SUBJECT_LIST,
  formatDateTime,
} from '../types';
import { getStandaloneUrl } from '../firebase';

interface Props {
  user: User | null;
  needsExternalBrowser: boolean;
  onSignIn: () => Promise<void>;
  watchlist: WatchlistTargetRecord[];
  bookmarks: BookmarkRecord[];
  onAddWatchlistTarget: (payload: {
    targetType: 'repo' | 'org' | 'topic';
    value: string;
    label: string;
    preferredSubject: string;
    notes: string;
  }) => Promise<void>;
  onToggleWatchlistTarget: (target: WatchlistTargetRecord) => Promise<void>;
  onDeleteWatchlistTarget: (id: string) => Promise<void>;
  onRemoveBookmark: (repoKey: string) => Promise<void>;
  onOpenRepoByKey: (repoKey: string) => void;
}

export const WatchlistTab: React.FC<Props> = ({
  user,
  needsExternalBrowser,
  onSignIn,
  watchlist,
  bookmarks,
  onAddWatchlistTarget,
  onToggleWatchlistTarget,
  onDeleteWatchlistTarget,
  onRemoveBookmark,
  onOpenRepoByKey,
}) => {
  const [targetType, setTargetType] = useState<'repo' | 'org' | 'topic'>('repo');
  const [value, setValue] = useState('');
  const [label, setLabel] = useState('');
  const [preferredSubject, setPreferredSubject] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = value
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\/$/, '');
    if (targetType === 'repo') {
      const parts = cleaned.split('/');
      const validPart = (s: string) =>
        /^[a-zA-Z0-9._-]+$/.test(s) && s !== '.' && s !== '..';
      if (parts.length !== 2 || !validPart(parts[0]) || !validPart(parts[1])) {
        setError('追蹤單一 Repo 請輸入有效的 owner/repo 格式（例如 anthropics/claude-code）');
        return;
      }
    } else if (!/^[a-zA-Z0-9._-]+$/.test(cleaned) || cleaned === '.' || cleaned === '..') {
      setError('組織或主題名稱只可包含英數字、.、_ 或 -，不可含斜線');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onAddWatchlistTarget({
        targetType,
        value: cleaned,
        label: (label.trim() || cleaned).slice(0, 120),
        preferredSubject,
        notes: notes.trim().slice(0, 400),
      });
      setValue('');
      setLabel('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '新增追蹤目標失敗');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {!user && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-indigo-950">
              登入 Google 帳戶以管理你的專屬追蹤名單與收藏筆記
            </h3>
            <p className="text-xs text-indigo-800/80 mt-1">
              登入後你可以隨時新增想重點監控的 GitHub Repo、公司組織或主題，並在所有裝置同步你的收藏筆記。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              使用 Google 登入
            </button>
            {needsExternalBrowser && (
              <a
                href={getStandaloneUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-300 bg-white text-indigo-700 text-xs font-semibold hover:bg-indigo-50"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open in Browser to Sign In
              </a>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Custom Watchlist Targets */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Radar className="w-5 h-5 text-indigo-600" />
              自訂每日掃描目標 ({watchlist.length})
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              新增指定 GitHub Repo、公司組織或 Topic 主題，系統會即時抓取代碼庫資料、自動分類並納入每日更新／修改／刪除監控。
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 bg-slate-50 border border-slate-200/80 rounded-xl p-4">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'repo', label: '單一 Repo', icon: GitBranch },
                  { id: 'org', label: '公司 / 組織', icon: Building2 },
                  { id: 'topic', label: '主題 Topic', icon: Hash },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = targetType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetType(opt.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                maxLength={160}
                placeholder={
                  targetType === 'repo'
                    ? '例如：openai/codex'
                    : targetType === 'org'
                      ? '例如：anthropics 或 deepseek-ai'
                      : '例如：ai-agents 或 bioinformatics'
                }
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-indigo-500"
              />
              <select
                value={preferredSubject}
                onChange={(e) => setPreferredSubject(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-700"
              >
                <option value="">自動判斷科目分類</option>
                {SUBJECT_LIST.map((s) => (
                  <option key={s} value={s}>
                    指定科目：{s}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={120}
                placeholder="自訂別名（可留空）"
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={400}
                placeholder="追蹤備註（可留空）"
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            {error && (
              <div className="text-xs text-rose-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !value.trim()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  正在即時掃描並加入追蹤...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  新增並立即掃描入庫
                </>
              )}
            </button>
          </form>

          {/* List of custom targets */}
          <div className="space-y-2">
            {watchlist.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                {user
                  ? '你尚未新增自訂追蹤目標。在上方輸入任何 Repo、組織或主題即可加入。'
                  : '登入後將顯示你的自訂追蹤目標。'}
              </div>
            ) : (
              watchlist.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 uppercase">
                        {t.targetType}
                      </span>
                      <span className="font-mono text-sm font-semibold text-slate-900 truncate">
                        {t.value}
                      </span>
                      {t.preferredSubject && (
                        <span className="text-[11px] text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                          {t.preferredSubject}
                        </span>
                      )}
                    </div>
                    {t.notes && <p className="text-xs text-slate-500 mt-1">{t.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onToggleWatchlistTarget(t)}
                      className="text-slate-500 hover:text-indigo-600 cursor-pointer"
                      title={t.enabled ? '暫停每日追蹤' : '啟用每日追蹤'}
                    >
                      {t.enabled ? (
                        <ToggleRight className="w-6 h-6 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-6 h-6 text-slate-300" />
                      )}
                    </button>
                    <button
                      onClick={() => onDeleteWatchlistTarget(t.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="刪除目標"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Personal Bookmarks */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bookmark className="w-5 h-5 text-amber-500" />
              個人收藏項目 ({bookmarks.length})
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              點擊任何開源項目的收藏星標，即可加入個人研究清單並附上筆記。
            </p>
          </div>

          <div className="space-y-2.5">
            {bookmarks.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-400">
                {user
                  ? '尚未收藏任何項目，回到「開源總庫」點選喜愛項目即可收藏。'
                  : '登入後將顯示你的個人收藏與筆記。'}
              </div>
            ) : (
              bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-200 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        onClick={() => onOpenRepoByKey(bm.repoKey)}
                        className="font-semibold text-sm text-slate-900 hover:text-indigo-600 cursor-pointer truncate block"
                      >
                        {bm.fullName}
                      </button>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {bm.subject} · {bm.company} · 儲存於 {formatDateTime(bm.updatedAt)}
                      </div>
                    </div>
                    <button
                      onClick={() => onRemoveBookmark(bm.repoKey)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="移除收藏"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {bm.note && (
                    <p className="text-xs text-slate-700 bg-amber-50/60 border border-amber-100 rounded-lg px-2.5 py-2 mt-2">
                      {bm.note}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
