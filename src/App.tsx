import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  limit,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Search,
  SlidersHorizontal,
  Star,
  GitFork,
  ExternalLink,
  RefreshCw,
  Bookmark,
  LayoutGrid,
  Table as TableIcon,
  Download,
  RotateCcw,
  LogIn,
  LogOut,
  X,
  FolderKanban,
  Activity,
  Globe,
  Radar,
  Building2,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Pause,
  Play,
  Timer,
} from 'lucide-react';
import {
  auth,
  db,
  getAuthHeader,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  type RepositoryRecord,
  type ChangeLogRecord,
  type ScanRunRecord,
  type WatchlistTargetRecord,
  type BookmarkRecord,
  type FilterState,
  SUBJECT_LIST,
  CHANGE_BADGE_META,
  formatCompactNumber,
  formatRelativeDate,
  formatDateTime,
} from './types';
import { RepoDetailDrawer } from './components/RepoDetailDrawer';
import { GlobalSearchTab } from './components/GlobalSearchTab';
import { ChangeLogTab } from './components/ChangeLogTab';
import { WatchlistTab } from './components/WatchlistTab';

const DEFAULT_FILTERS: FilterState = {
  search: '',
  subject: 'ALL',
  useCase: 'ALL',
  company: 'ALL',
  companyCategory: 'ALL',
  changeType: 'ALL',
  status: 'ALL',
  language: 'ALL',
  license: 'ALL',
  starsTier: 'ALL',
  activity: 'ALL',
  sourceType: 'ALL',
  sortBy: 'stars',
};

const AUTO_REFRESH_OPTIONS = [
  { seconds: 60, label: '每 1 分鐘' },
  { seconds: 300, label: '每 5 分鐘' },
  { seconds: 900, label: '每 15 分鐘' },
  { seconds: 1800, label: '每 30 分鐘' },
  { seconds: 3600, label: '每 1 小時' },
  { seconds: 0, label: '關閉自動刷新' },
] as const;

const AUTO_REFRESH_STORAGE_KEY = 'github_open_auto_refresh_sec';

function loadInitialAutoRefreshSec(): number {
  try {
    const raw = window.localStorage.getItem(AUTO_REFRESH_STORAGE_KEY);
    if (raw === null) return 300;
    const parsed = Number(raw);
    if (AUTO_REFRESH_OPTIONS.some((o) => o.seconds === parsed)) return parsed;
  } catch {
    // Ignore storage errors in restricted environments
  }
  return 300;
}

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const LANGUAGE_DOT_COLORS: Record<string, string> = {
  Python: 'bg-blue-500',
  TypeScript: 'bg-sky-500',
  JavaScript: 'bg-amber-400',
  Go: 'bg-cyan-500',
  Rust: 'bg-orange-600',
  'C++': 'bg-pink-500',
  C: 'bg-slate-600',
  Java: 'bg-red-500',
  Swift: 'bg-orange-500',
  Kotlin: 'bg-purple-500',
  Shell: 'bg-emerald-500',
  'Jupyter Notebook': 'bg-orange-400',
  Dart: 'bg-teal-500',
  Vue: 'bg-emerald-600',
  Ruby: 'bg-rose-600',
  PHP: 'bg-indigo-500',
  Solidity: 'bg-slate-800',
};

type ActiveTab = 'catalog' | 'changes' | 'search' | 'watchlist';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [user, setUser] = useState<User | null>(null);
  const [authNotice, setAuthNotice] = useState<string>('');
  const [needsExternalBrowser, setNeedsExternalBrowser] = useState<boolean>(() =>
    isEmbeddedPreview()
  );

  // Public catalog collections
  const [repositories, setRepositories] = useState<RepositoryRecord[]>([]);
  const [changeLogs, setChangeLogs] = useState<ChangeLogRecord[]>([]);
  const [scanRuns, setScanRuns] = useState<ScanRunRecord[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // User-owned collections (only subscribed when authenticated)
  const [watchlist, setWatchlist] = useState<WatchlistTargetRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);

  // UI & Filter state
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedRepoKey, setSelectedRepoKey] = useState<string | null>(null);
  const [scanningNow, setScanningNow] = useState(false);
  const [checkingRepo, setCheckingRepo] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Auto-refresh state
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(loadInitialAutoRefreshSec);
  const [secondsLeft, setSecondsLeft] = useState<number>(loadInitialAutoRefreshSec);
  const [autoRefreshing, setAutoRefreshing] = useState(false);
  const [lastAutoRefreshedAt, setLastAutoRefreshedAt] = useState<string>('');
  const [showAutoRefreshMenu, setShowAutoRefreshMenu] = useState(false);
  const [, setClockTick] = useState(0);
  const autoRefreshMenuRef = useRef<HTMLDivElement | null>(null);
  const autoRefreshBusyRef = useRef(false);
  const lastRefreshEpochRef = useRef<number>(Date.now());

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const triggerAutoRefresh = useCallback(
    async (manualFeedback = false) => {
      if (autoRefreshBusyRef.current) return;
      autoRefreshBusyRef.current = true;
      setAutoRefreshing(true);
      try {
        const res = await fetch('/api/auto-refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const data = await res.json();
        const checkedAt = data?.checkedAt || new Date().toISOString();
        setLastAutoRefreshedAt(checkedAt);
        lastRefreshEpochRef.current = Date.now();
        setClockTick((t) => t + 1);

        if (res.ok) {
          if (data.snapshotSynced) {
            showToast(
              'ok',
              `自動刷新完成：已同步最新掃描快照（共 ${Number(data.syncedRepositories || 0).toLocaleString()} 個項目）`
            );
          } else if (data.changedCount > 0) {
            showToast(
              'ok',
              `自動刷新完成：檢查了 ${data.liveRefreshedCount} 個項目，偵測到 ${data.changedCount} 項更新／變動`
            );
          } else if (manualFeedback) {
            showToast(
              'ok',
              data.liveRefreshedCount > 0
                ? `刷新完成：已即時核對 ${data.liveRefreshedCount} 個項目，資料已是最新`
                : '刷新完成：所有開源分類與每日掃描資料已是最新狀態'
            );
          }
        } else if (manualFeedback) {
          showToast('err', data?.error || '自動刷新檢查失敗');
        }
      } catch {
        if (manualFeedback) {
          showToast('err', '無法連線刷新服務，請稍後再試');
        }
      } finally {
        autoRefreshBusyRef.current = false;
        setAutoRefreshing(false);
      }
    },
    [showToast]
  );

  const selectAutoRefreshInterval = (sec: number) => {
    setAutoRefreshSec(sec);
    setSecondsLeft(sec);
    setShowAutoRefreshMenu(false);
    try {
      window.localStorage.setItem(AUTO_REFRESH_STORAGE_KEY, String(sec));
    } catch {
      // Ignore storage errors
    }
    const opt = AUTO_REFRESH_OPTIONS.find((o) => o.seconds === sec);
    showToast(
      'ok',
      sec === 0
        ? '已暫停自動刷新（即時資料推播仍維持連線）'
        : `自動刷新已設為「${opt?.label || `${sec} 秒`}」`
    );
  };

  // Initial background sync check once on load + periodic relative-time clock tick
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      if (autoRefreshSec > 0) {
        triggerAutoRefresh(false);
      }
    }, 1500);

    const clockInterval = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 30_000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(clockInterval);
    };
  }, [triggerAutoRefresh, autoRefreshSec]);

  // Countdown timer + visibility-aware catch-up
  useEffect(() => {
    if (autoRefreshSec <= 0) {
      setSecondsLeft(0);
      return;
    }
    setSecondsLeft(autoRefreshSec);

    const tick = window.setInterval(() => {
      if (document.hidden) return;
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          triggerAutoRefresh(false);
          return autoRefreshSec;
        }
        return prev - 1;
      });
    }, 1000);

    const onVisibility = () => {
      if (!document.hidden) {
        const elapsedSec = (Date.now() - lastRefreshEpochRef.current) / 1000;
        if (elapsedSec >= autoRefreshSec) {
          triggerAutoRefresh(false);
          setSecondsLeft(autoRefreshSec);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [autoRefreshSec, triggerAutoRefresh]);

  // Close auto-refresh dropdown when clicking outside
  useEffect(() => {
    if (!showAutoRefreshMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        autoRefreshMenuRef.current &&
        !autoRefreshMenuRef.current.contains(e.target as Node)
      ) {
        setShowAutoRefreshMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showAutoRefreshMenu]);

  // Subscribe to public catalog collections
  useEffect(() => {
    const unsubRepos = onSnapshot(
      collection(db, 'repositories'),
      (snap) => {
        const list: RepositoryRecord[] = snap.docs.map((d) => ({
          ...(d.data() as RepositoryRecord),
          repoKey: d.id,
        }));
        setRepositories(list);
        setLoadingCatalog(false);
      },
      (err) => {
        setLoadingCatalog(false);
        handleFirestoreError(err, OperationType.LIST, 'repositories');
      }
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'changeLogs'), orderBy('detectedAt', 'desc'), limit(250)),
      (snap) => {
        const list: ChangeLogRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<ChangeLogRecord, 'id'>),
          id: d.id,
        }));
        setChangeLogs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'changeLogs')
    );

    const unsubRuns = onSnapshot(
      query(collection(db, 'scanRuns'), orderBy('startedAt', 'desc'), limit(20)),
      (snap) => {
        const list: ScanRunRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<ScanRunRecord, 'id'>),
          id: d.id,
        }));
        setScanRuns(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'scanRuns')
    );

    return () => {
      unsubRepos();
      unsubLogs();
      unsubRuns();
    };
  }, []);

  // Auth state + user-scoped listeners (never query private collections unauthenticated)
  useEffect(() => {
    let unsubWatchlist: Unsubscribe | null = null;
    let unsubBookmarks: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      unsubWatchlist?.();
      unsubBookmarks?.();
      unsubWatchlist = null;
      unsubBookmarks = null;

      if (!currentUser) {
        setWatchlist([]);
        setBookmarks([]);
        return;
      }

      setAuthNotice('');

      unsubWatchlist = onSnapshot(
        query(
          collection(db, 'watchlistTargets'),
          where('ownerId', '==', currentUser.uid)
        ),
        (snap) => {
          const list: WatchlistTargetRecord[] = snap.docs
            .map((d) => ({
              ...(d.data() as Omit<WatchlistTargetRecord, 'id'>),
              id: d.id,
            }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setWatchlist(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'watchlistTargets')
      );

      unsubBookmarks = onSnapshot(
        query(collection(db, 'bookmarks'), where('ownerId', '==', currentUser.uid)),
        (snap) => {
          const list: BookmarkRecord[] = snap.docs
            .map((d) => ({
              ...(d.data() as Omit<BookmarkRecord, 'id'>),
              id: d.id,
            }))
            .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
          setBookmarks(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bookmarks')
      );
    });

    return () => {
      unsubWatchlist?.();
      unsubBookmarks?.();
      unsubAuth();
    };
  }, []);

  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const res = await signInWithGoogle();
    if (res.needsExternalBrowser) {
      setNeedsExternalBrowser(true);
    }
    if (res.errorMessage) {
      setAuthNotice(res.errorMessage);
      showToast('err', res.errorMessage);
    }
    return res.user;
  };

  const handleSignInClick = async () => {
    await ensureSignedIn();
  };

  // Facets computed dynamically from real catalog
  const facets = useMemo(() => {
    const count = (items: RepositoryRecord[], getKey: (r: RepositoryRecord) => string) => {
      const m = new Map<string, number>();
      for (const r of items) {
        const k = getKey(r);
        if (!k) continue;
        m.set(k, (m.get(k) || 0) + 1);
      }
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
    };

    const subjectPool =
      filters.subject === 'ALL'
        ? repositories
        : repositories.filter((r) => r.subject === filters.subject);

    return {
      subjects: count(repositories, (r) => r.subject),
      useCases: count(subjectPool, (r) => r.useCase),
      companies: count(repositories, (r) => r.company),
      companyCategories: count(repositories, (r) => r.companyCategory),
      languages: count(repositories, (r) => r.language),
      licenses: count(repositories, (r) => r.license),
    };
  }, [repositories, filters.subject]);

  const kpiStats = useMemo(() => {
    let added = 0;
    let updated = 0;
    let modified = 0;
    let archivedOrDeleted = 0;
    for (const r of repositories) {
      if (r.lastChangeType === 'added') added++;
      else if (r.lastChangeType === 'updated') updated++;
      else if (r.lastChangeType === 'modified') modified++;
      if (r.status === 'deleted' || r.status === 'archived' || r.lastChangeType === 'deleted' || r.lastChangeType === 'archived') {
        archivedOrDeleted++;
      }
    }
    return {
      total: repositories.length,
      added,
      updated,
      modified,
      archivedOrDeleted,
    };
  }, [repositories]);

  const filteredRepos = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const now = Date.now();

    const matched = repositories.filter((r) => {
      if (filters.subject !== 'ALL' && r.subject !== filters.subject) return false;
      if (filters.useCase !== 'ALL' && r.useCase !== filters.useCase) return false;
      if (filters.company !== 'ALL' && r.company !== filters.company) return false;
      if (filters.companyCategory !== 'ALL' && r.companyCategory !== filters.companyCategory)
        return false;
      if (filters.changeType !== 'ALL' && r.lastChangeType !== filters.changeType) return false;
      if (filters.status !== 'ALL' && r.status !== filters.status) return false;
      if (filters.language !== 'ALL' && r.language !== filters.language) return false;
      if (filters.license !== 'ALL' && r.license !== filters.license) return false;
      if (filters.sourceType !== 'ALL' && r.sourceType !== filters.sourceType) return false;

      if (filters.starsTier !== 'ALL') {
        const s = r.stars || 0;
        if (filters.starsTier === '50k+' && s < 50000) return false;
        if (filters.starsTier === '10k-50k' && (s < 10000 || s >= 50000)) return false;
        if (filters.starsTier === '5k-10k' && (s < 5000 || s >= 10000)) return false;
        if (filters.starsTier === '1k-5k' && (s < 1000 || s >= 5000)) return false;
        if (filters.starsTier === '<1k' && s >= 1000) return false;
      }

      if (filters.activity !== 'ALL') {
        const pushedMs = Date.parse(r.pushedAt || '');
        const ageDays = Number.isNaN(pushedMs) ? 9999 : (now - pushedMs) / 86_400_000;
        if (filters.activity === '24h' && ageDays > 1) return false;
        if (filters.activity === '7d' && ageDays > 7) return false;
        if (filters.activity === '30d' && ageDays > 30) return false;
        if (filters.activity === 'stale1y' && ageDays < 365) return false;
      }

      if (q) {
        const hay = `${r.fullName} ${r.description} ${r.subject} ${r.useCase} ${r.company} ${r.language} ${(r.topics || []).join(' ')} ${(r.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    matched.sort((a, b) => {
      switch (filters.sortBy) {
        case 'starsDelta':
          return (b.starsDelta || 0) - (a.starsDelta || 0) || (b.stars || 0) - (a.stars || 0);
        case 'pushedAt':
          return (b.pushedAt || '').localeCompare(a.pushedAt || '');
        case 'lastChangedAt':
          return (b.lastChangedAt || '').localeCompare(a.lastChangedAt || '');
        case 'forks':
          return (b.forks || 0) - (a.forks || 0);
        case 'name':
          return a.fullName.localeCompare(b.fullName);
        case 'stars':
        default:
          return (b.stars || 0) - (a.stars || 0);
      }
    });

    return matched;
  }, [repositories, filters]);

  const PAGE_SIZE = viewMode === 'table' ? 40 : 24;
  const totalPages = Math.max(1, Math.ceil(filteredRepos.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRepos = filteredRepos.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [filters, viewMode]);

  const trackedKeys = useMemo(
    () => new Set(repositories.map((r) => r.repoKey)),
    [repositories]
  );

  const bookmarkByKey = useMemo(() => {
    const m = new Map<string, BookmarkRecord>();
    for (const bm of bookmarks) m.set(bm.repoKey, bm);
    return m;
  }, [bookmarks]);

  const selectedRepo = useMemo(
    () => repositories.find((r) => r.repoKey === selectedRepoKey) || null,
    [repositories, selectedRepoKey]
  );

  const latestScanRun = scanRuns[0] || null;

  const updateFilter = <K extends keyof FilterState>(key: K, val: FilterState[K]) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'subject') {
        next.useCase = 'ALL';
      }
      return next;
    });
  };

  const activeFilterChips = useMemo(() => {
    const chips: { key: keyof FilterState; label: string }[] = [];
    if (filters.subject !== 'ALL') chips.push({ key: 'subject', label: `科目: ${filters.subject}` });
    if (filters.useCase !== 'ALL') chips.push({ key: 'useCase', label: `用途: ${filters.useCase}` });
    if (filters.company !== 'ALL') chips.push({ key: 'company', label: `公司: ${filters.company}` });
    if (filters.companyCategory !== 'ALL')
      chips.push({ key: 'companyCategory', label: `機構類型: ${filters.companyCategory}` });
    if (filters.changeType !== 'ALL')
      chips.push({
        key: 'changeType',
        label: `變動: ${CHANGE_BADGE_META[filters.changeType as keyof typeof CHANGE_BADGE_META]?.label || filters.changeType}`,
      });
    if (filters.status !== 'ALL') chips.push({ key: 'status', label: `狀態: ${filters.status}` });
    if (filters.language !== 'ALL') chips.push({ key: 'language', label: `語言: ${filters.language}` });
    if (filters.license !== 'ALL') chips.push({ key: 'license', label: `授權: ${filters.license}` });
    if (filters.starsTier !== 'ALL') chips.push({ key: 'starsTier', label: `Stars: ${filters.starsTier}` });
    if (filters.activity !== 'ALL') chips.push({ key: 'activity', label: `活躍度: ${filters.activity}` });
    if (filters.sourceType !== 'ALL')
      chips.push({
        key: 'sourceType',
        label: `來源: ${filters.sourceType === 'custom' ? '自訂追蹤' : '系統總庫'}`,
      });
    return chips;
  }, [filters]);

  // Actions
  const handleSaveBookmark = async (repo: RepositoryRecord, note: string) => {
    const u = await ensureSignedIn();
    if (!u) return;
    const nowIso = new Date().toISOString();
    const docId = `${u.uid}__${repo.repoKey}`.slice(0, 220);
    const existing = bookmarkByKey.get(repo.repoKey);
    const payload = {
      ownerId: u.uid,
      repoKey: repo.repoKey,
      fullName: repo.fullName.slice(0, 200),
      subject: repo.subject.slice(0, 80),
      company: repo.company.slice(0, 80),
      note: note.trim().slice(0, 500),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    try {
      await setDoc(doc(db, 'bookmarks', docId), payload);
      showToast('ok', `已收藏 ${repo.fullName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bookmarks/${docId}`);
    }
  };

  const handleRemoveBookmark = async (repoKey: string) => {
    const u = await ensureSignedIn();
    if (!u) return;
    const existing = bookmarkByKey.get(repoKey);
    const docId = existing?.id || `${u.uid}__${repoKey}`.slice(0, 220);
    try {
      await deleteDoc(doc(db, 'bookmarks', docId));
      showToast('ok', '已移除收藏');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bookmarks/${docId}`);
    }
  };

  const handleAddWatchlistTarget = async (payload: {
    targetType: 'repo' | 'org' | 'topic';
    value: string;
    label: string;
    preferredSubject: string;
    notes: string;
  }) => {
    const u = await ensureSignedIn();
    if (!u) return;
    const nowIso = new Date().toISOString();
    const cleanId = `${u.uid}__${payload.targetType}__${payload.value.toLowerCase().replace(/[^a-z0-9._-]/g, '_')}`.slice(
      0,
      200
    );
    const existingTarget = watchlist.find((w) => w.id === cleanId);
    const docData = {
      ownerId: u.uid,
      targetType: payload.targetType,
      value: existingTarget?.value || payload.value,
      label: payload.label,
      preferredSubject: payload.preferredSubject,
      notes: payload.notes,
      enabled: true,
      createdAt: existingTarget?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    try {
      await setDoc(doc(db, 'watchlistTargets', cleanId), docData);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `watchlistTargets/${cleanId}`);
    }

    const headers = await getAuthHeader();
    const res = await fetch('/api/scan/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        targetType: payload.targetType,
        value: payload.value,
        preferredSubject: payload.preferredSubject,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || '即時掃描該目標失敗');
    }
    showToast(
      'ok',
      `已加入每日追蹤並同步 ${data.repositories?.length || 0} 個開源項目！`
    );
  };

  const handleToggleWatchlistTarget = async (target: WatchlistTargetRecord) => {
    const u = await ensureSignedIn();
    if (!u) return;
    try {
      await updateDoc(doc(db, 'watchlistTargets', target.id), {
        enabled: !target.enabled,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `watchlistTargets/${target.id}`);
    }
  };

  const handleDeleteWatchlistTarget = async (id: string) => {
    const u = await ensureSignedIn();
    if (!u) return;
    try {
      await deleteDoc(doc(db, 'watchlistTargets', id));
      showToast('ok', '已移除追蹤目標');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `watchlistTargets/${id}`);
    }
  };

  const handleTrackFromSearch = async (repo: RepositoryRecord) => {
    const u = await ensureSignedIn();
    if (!u) return;
    const headers = await getAuthHeader();
    const res = await fetch('/api/scan/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        targetType: 'repo',
        value: repo.fullName,
        preferredSubject: repo.subject,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('err', data.error || '加入追蹤失敗');
      return;
    }
    showToast('ok', `已將 ${repo.fullName} 納入每日掃描總庫！`);
  };

  const handleCheckRepoNow = async (fullName: string) => {
    const u = await ensureSignedIn();
    if (!u) return;
    setCheckingRepo(true);
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/scan/check-repo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ fullName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '檢查失敗');
      const label =
        CHANGE_BADGE_META[data.changeType as keyof typeof CHANGE_BADGE_META]?.label ||
        data.changeType;
      showToast('ok', `${fullName} 檢查完成：狀態「${label}」`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '即時核對失敗');
    } finally {
      setCheckingRepo(false);
    }
  };

  const handleRunLiveScan = async () => {
    const u = await ensureSignedIn();
    if (!u) return;
    setScanningNow(true);
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/scan/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ limit: 20 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '掃描失敗');
      const r = data.run;
      showToast(
        'ok',
        `即時抽檢完成（${r.totalScanned} 項）：新增 ${r.addedCount} · 更新 ${r.updatedCount} · 修改 ${r.modifiedCount} · 刪除 ${r.deletedCount}`
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '即時掃描失敗');
    } finally {
      setScanningNow(false);
    }
  };

  const exportFilteredCsv = () => {
    const headers = [
      'fullName',
      'subject',
      'useCase',
      'company',
      'companyCategory',
      'language',
      'license',
      'stars',
      'starsDelta',
      'forks',
      'status',
      'lastChangeType',
      'lastChangeSummary',
      'pushedAt',
      'htmlUrl',
      'description',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      headers.join(','),
      ...filteredRepos.map((r) =>
        [
          r.fullName,
          r.subject,
          r.useCase,
          r.company,
          r.companyCategory,
          r.language,
          r.license,
          r.stars,
          r.starsDelta,
          r.forks,
          r.status,
          r.lastChangeType,
          r.lastChangeSummary,
          r.pushedAt,
          r.htmlUrl,
          r.description,
        ]
          .map(esc)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `github-open-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ok', `已匯出 ${filteredRepos.length} 筆開源項目為 CSV`);
  };

  const renderFilterControls = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          多維度篩選器
        </h3>
        {activeFilterChips.length > 0 && (
          <button
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="text-xs font-medium text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            重設
          </button>
        )}
      </div>

      {/* Keyword */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">關鍵字搜尋</label>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder="名稱、描述、標籤..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Subject */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">科目 (Subject)</label>
        <select
          value={filters.subject}
          onChange={(e) => updateFilter('subject', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部科目 ({repositories.length})</option>
          {SUBJECT_LIST.map((s) => {
            const c = facets.subjects.find(([k]) => k === s)?.[1] || 0;
            return (
              <option key={s} value={s}>
                {s} ({c})
              </option>
            );
          })}
        </select>
      </div>

      {/* Use Case */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">用途 (Use Case)</label>
        <select
          value={filters.useCase}
          onChange={(e) => updateFilter('useCase', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部用途 ({facets.useCases.length} 類)</option>
          {facets.useCases.map(([uc, cnt]) => (
            <option key={uc} value={uc}>
              {uc} ({cnt})
            </option>
          ))}
        </select>
      </div>

      {/* Company */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">公司 / 組織 (Company)</label>
        <select
          value={filters.company}
          onChange={(e) => updateFilter('company', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部公司與組織 ({facets.companies.length})</option>
          {facets.companies.slice(0, 80).map(([comp, cnt]) => (
            <option key={comp} value={comp}>
              {comp} ({cnt})
            </option>
          ))}
        </select>
      </div>

      {/* Company Category */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">機構類型</label>
        <select
          value={filters.companyCategory}
          onChange={(e) => updateFilter('companyCategory', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部類型</option>
          {facets.companyCategories.map(([cat, cnt]) => (
            <option key={cat} value={cat}>
              {cat} ({cnt})
            </option>
          ))}
        </select>
      </div>

      {/* Change Type */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">每日變動狀態</label>
        <select
          value={filters.changeType}
          onChange={(e) => updateFilter('changeType', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部變動類型</option>
          <option value="added">新增收錄 (added)</option>
          <option value="updated">程式碼 / 星數更新 (updated)</option>
          <option value="modified">描述 / 標籤 / 授權修改 (modified)</option>
          <option value="archived">已封存 (archived)</option>
          <option value="deleted">已刪除 / 失效 (deleted)</option>
          <option value="unchanged">穩定無變動 (unchanged)</option>
        </select>
      </div>

      {/* Language */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">主要程式語言</label>
        <select
          value={filters.language}
          onChange={(e) => updateFilter('language', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部語言 ({facets.languages.length})</option>
          {facets.languages.slice(0, 40).map(([lang, cnt]) => (
            <option key={lang} value={lang}>
              {lang} ({cnt})
            </option>
          ))}
        </select>
      </div>

      {/* License */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">開源授權條款</label>
        <select
          value={filters.license}
          onChange={(e) => updateFilter('license', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部授權條款</option>
          {facets.licenses.slice(0, 25).map(([lic, cnt]) => (
            <option key={lic} value={lic}>
              {lic} ({cnt})
            </option>
          ))}
        </select>
      </div>

      {/* Stars Tier */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">Stars 熱度級別</label>
        <select
          value={filters.starsTier}
          onChange={(e) => updateFilter('starsTier', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">全部熱度</option>
          <option value="50k+">殿堂級 50,000+</option>
          <option value="10k-50k">高星熱門 10,000 – 50,000</option>
          <option value="5k-10k">進階成長 5,000 – 10,000</option>
          <option value="1k-5k">潛力開源 1,000 – 5,000</option>
          <option value="<1k">早期新秀 &lt; 1,000</option>
        </select>
      </div>

      {/* Activity */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">程式碼活躍度</label>
        <select
          value={filters.activity}
          onChange={(e) => updateFilter('activity', e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
        >
          <option value="ALL">不限時間</option>
          <option value="24h">近 24 小時有更新</option>
          <option value="7d">近 7 天有更新</option>
          <option value="30d">近 30 天有更新</option>
          <option value="stale1y">超過 1 年未更新</option>
        </select>
      </div>

      {/* Source & Status */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">存活狀態</label>
          <select
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
          >
            <option value="ALL">全部</option>
            <option value="active">活躍</option>
            <option value="archived">已封存</option>
            <option value="deleted">已刪除</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">追蹤來源</label>
          <select
            value={filters.sourceType}
            onChange={(e) => updateFilter('sourceType', e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
          >
            <option value="ALL">全部</option>
            <option value="catalog">系統總庫</option>
            <option value="custom">自訂追蹤</option>
          </select>
        </div>
      </div>

      <button
        onClick={exportFilteredCsv}
        disabled={filteredRepos.length === 0}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        匯出目前篩選結果 ({filteredRepos.length}) CSV
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-mono font-bold text-sm shrink-0">
              GO
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                  GitHub-open
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  每日自動掃描
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate hidden md:block">
                全球 GitHub 開源分類索引 · 已追蹤 {repositories.length.toLocaleString()} 項 · 最近掃描：
                {latestScanRun ? formatDateTime(latestScanRun.completedAt || latestScanRun.startedAt) : '準備中'}
              </p>
            </div>
          </div>

          {/* Primary Tabs (Desktop) */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {(
              [
                { id: 'catalog', label: '開源分類總庫', icon: FolderKanban },
                { id: 'changes', label: '每日變動日誌', icon: Activity },
                { id: 'search', label: '全站 GitHub 搜尋', icon: Globe },
                { id: 'watchlist', label: '我的追蹤與收藏', icon: Radar },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Auto-Refresh Control */}
            <div className="relative" ref={autoRefreshMenuRef}>
              <button
                type="button"
                onClick={() => setShowAutoRefreshMenu((open) => !open)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  autoRefreshSec > 0
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/80'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70'
                }`}
                title="自動刷新設定（定時檢查最新開源項目更新、修改與刪除）"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    autoRefreshing
                      ? 'bg-indigo-500 animate-ping'
                      : autoRefreshSec > 0
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-slate-400'
                  }`}
                />
                <span className="hidden xl:inline">Auto Refresh</span>
                <span className="font-mono text-[11px]">
                  {autoRefreshing
                    ? '同步中'
                    : autoRefreshSec > 0
                      ? formatCountdown(secondsLeft)
                      : 'OFF'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {showAutoRefreshMenu && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 z-50 space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Timer className="w-3.5 h-3.5 text-indigo-600" />
                      自動刷新 (Auto Refresh)
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        selectAutoRefreshInterval(autoRefreshSec > 0 ? 0 : 300)
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                        autoRefreshSec > 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {autoRefreshSec > 0 ? (
                        <>
                          <Pause className="w-2.5 h-2.5" /> 暫停
                        </>
                      ) : (
                        <>
                          <Play className="w-2.5 h-2.5" /> 啟用
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-500 space-y-0.5">
                    <div>
                      上次刷新：
                      <span className="font-medium text-slate-700">
                        {lastAutoRefreshedAt ? formatDateTime(lastAutoRefreshedAt) : '啟動中'}
                      </span>
                    </div>
                    <div>
                      狀態：
                      <span className="font-medium text-slate-700">
                        {autoRefreshSec > 0
                          ? `將於 ${formatCountdown(secondsLeft)} 後自動檢查`
                          : '已暫停定時刷新（仍即時接收推送）'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">刷新頻率</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AUTO_REFRESH_OPTIONS.map((opt) => {
                        const active = autoRefreshSec === opt.seconds;
                        return (
                          <button
                            key={opt.seconds}
                            type="button"
                            onClick={() => selectAutoRefreshInterval(opt.seconds)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={autoRefreshing}
                    onClick={() => {
                      setShowAutoRefreshMenu(false);
                      triggerAutoRefresh(true);
                      if (autoRefreshSec > 0) setSecondsLeft(autoRefreshSec);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${autoRefreshing ? 'animate-spin' : ''}`} />
                    {autoRefreshing ? '正在刷新資料...' : '立即自動刷新一次'}
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={handleRunLiveScan}
              disabled={scanningNow}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              title="即時抽檢追蹤項目與自訂名單是否有更新、修改或刪除"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanningNow ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{scanningNow ? '掃描中...' : '立即掃描檢查'}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-8 h-8 rounded-full border border-slate-200"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">
                    {(user.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <button
                  onClick={() => signOutUser()}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                  title={`登出 (${user.email})`}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleSignInClick}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Tabs */}
        <div className="lg:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'catalog', label: '分類總庫', icon: FolderKanban },
              { id: 'changes', label: '每日變動', icon: Activity },
              { id: 'search', label: '全站搜尋', icon: Globe },
              { id: 'watchlist', label: '追蹤/收藏', icon: Radar },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Auth / Embedded preview notice */}
      {(authNotice || (needsExternalBrowser && !user)) && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              {authNotice ||
                '如需收藏項目、新增自訂追蹤目標或觸發手動掃描，請在瀏覽器新分頁開啟進行 Google 登入。'}
            </span>
            <a
              href={getStandaloneUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-indigo-700 underline hover:text-indigo-900"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Browser to Sign In
            </a>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md">
          <div
            role="status"
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
              toast.type === 'ok'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-rose-600 text-white border-rose-700'
            }`}
          >
            {toast.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'catalog' && (
          <div className="space-y-5">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                {
                  label: '總追蹤開源項目',
                  value: kpiStats.total,
                  accent: 'text-slate-900',
                  active: filters.changeType === 'ALL' && filters.status === 'ALL',
                  onClick: () => {
                    updateFilter('changeType', 'ALL');
                    updateFilter('status', 'ALL');
                  },
                },
                {
                  label: '新增收錄',
                  value: kpiStats.added,
                  accent: 'text-emerald-600',
                  active: filters.changeType === 'added',
                  onClick: () => updateFilter('changeType', filters.changeType === 'added' ? 'ALL' : 'added'),
                },
                {
                  label: '有更新 (Commits/Stars)',
                  value: kpiStats.updated,
                  accent: 'text-sky-600',
                  active: filters.changeType === 'updated',
                  onClick: () => updateFilter('changeType', filters.changeType === 'updated' ? 'ALL' : 'updated'),
                },
                {
                  label: '有修改 (描述/標籤/授權)',
                  value: kpiStats.modified,
                  accent: 'text-amber-600',
                  active: filters.changeType === 'modified',
                  onClick: () => updateFilter('changeType', filters.changeType === 'modified' ? 'ALL' : 'modified'),
                },
                {
                  label: '已刪除 / 封存',
                  value: kpiStats.archivedOrDeleted,
                  accent: 'text-rose-600',
                  active: filters.status === 'deleted' || filters.status === 'archived',
                  onClick: () =>
                    updateFilter(
                      'status',
                      filters.status === 'deleted' ? 'archived' : filters.status === 'archived' ? 'ALL' : 'deleted'
                    ),
                },
              ].map((card, i) => (
                <button
                  key={i}
                  onClick={card.onClick}
                  className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    card.active
                      ? 'bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-medium text-slate-500 truncate">{card.label}</div>
                  <div className={`text-2xl font-bold mt-1 ${card.accent}`}>
                    {card.value.toLocaleString()}
                  </div>
                </button>
              ))}
            </div>

            {/* Subject Quick Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                onClick={() => updateFilter('subject', 'ALL')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border shrink-0 transition-colors cursor-pointer ${
                  filters.subject === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                全部科目 ({repositories.length})
              </button>
              {SUBJECT_LIST.map((subject) => {
                const cnt = facets.subjects.find(([k]) => k === subject)?.[1] || 0;
                const active = filters.subject === subject;
                return (
                  <button
                    key={subject}
                    onClick={() => updateFilter('subject', active ? 'ALL' : subject)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                    }`}
                  >
                    {subject} ({cnt})
                  </button>
                );
              })}
            </div>

            {/* Workspace Grid: Left Filter Sidebar + Right Catalog */}
            <div className="flex gap-6 items-start">
              {/* Desktop Sidebar */}
              <aside className="hidden lg:block w-72 shrink-0 bg-white border border-slate-200 rounded-2xl p-4 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto shadow-xs">
                {renderFilterControls()}
              </aside>

              {/* Main Catalog Area */}
              <div className="flex-1 min-w-0 space-y-4">
                {/* Toolbar */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      onClick={() => setShowFiltersMobile(true)}
                      className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      篩選 ({activeFilterChips.length})
                    </button>
                    <span className="text-sm text-slate-600">
                      顯示 <strong className="text-slate-900">{filteredRepos.length.toLocaleString()}</strong> 個開源項目
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    <select
                      value={filters.sortBy}
                      onChange={(e) =>
                        updateFilter('sortBy', e.target.value as FilterState['sortBy'])
                      }
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
                    >
                      <option value="stars">按 Stars 由高到低</option>
                      <option value="starsDelta">按最近星數增長</option>
                      <option value="pushedAt">按最近程式碼更新</option>
                      <option value="lastChangedAt">按最近偵測變動</option>
                      <option value="forks">按 Forks 數量</option>
                      <option value="name">按名稱 A–Z</option>
                    </select>

                    <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-100">
                      <button
                        onClick={() => setViewMode('cards')}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          viewMode === 'cards'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500'
                        }`}
                        title="卡片檢視"
                      >
                        <LayoutGrid className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setViewMode('table')}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          viewMode === 'table'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500'
                        }`}
                        title="精簡資料表檢視"
                      >
                        <TableIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Active Filter Chips */}
                {activeFilterChips.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeFilterChips.map((chip) => (
                      <span
                        key={chip.key}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-medium"
                      >
                        {chip.label}
                        <button
                          onClick={() => updateFilter(chip.key, 'ALL' as never)}
                          className="hover:text-indigo-950 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    <button
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                      className="text-xs text-slate-500 hover:text-slate-900 underline ml-1 cursor-pointer"
                    >
                      清除全部
                    </button>
                  </div>
                )}

                {/* Loading / Empty / Results */}
                {loadingCatalog ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-52 rounded-2xl bg-white border border-slate-200 p-4 animate-pulse"
                      >
                        <div className="h-4 w-2/3 bg-slate-200 rounded mb-3" />
                        <div className="h-3 w-full bg-slate-100 rounded mb-2" />
                        <div className="h-3 w-5/6 bg-slate-100 rounded mb-4" />
                        <div className="flex gap-2">
                          <div className="h-5 w-20 bg-slate-100 rounded-full" />
                          <div className="h-5 w-20 bg-slate-100 rounded-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : paginatedRepos.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                    <Sparkles className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                    <h3 className="text-base font-semibold text-slate-800">
                      沒有符合目前篩選條件的開源項目
                    </h3>
                    <p className="text-sm text-slate-500 mt-1 mb-4">
                      你可以放寬篩選條件，或前往「全站 GitHub 搜尋」即時檢索全 GitHub 超過 4 億個開源項目並一鍵加入追蹤。
                    </p>
                    <div className="flex justify-center gap-2">
                      <button
                        onClick={() => setFilters(DEFAULT_FILTERS)}
                        className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        重設篩選
                      </button>
                      <button
                        onClick={() => setActiveTab('search')}
                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                      >
                        前往全站 GitHub 搜尋
                      </button>
                    </div>
                  </div>
                ) : viewMode === 'cards' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {paginatedRepos.map((repo) => {
                      const badge =
                        CHANGE_BADGE_META[repo.lastChangeType] ||
                        CHANGE_BADGE_META.unchanged;
                      const isBookmarked = bookmarkByKey.has(repo.repoKey);
                      const langDot =
                        LANGUAGE_DOT_COLORS[repo.language] || 'bg-slate-400';

                      return (
                        <article
                          key={repo.repoKey}
                          onClick={() => setSelectedRepoKey(repo.repoKey)}
                          className={`group bg-white border rounded-2xl p-4 flex flex-col justify-between transition-all cursor-pointer ${
                            repo.status === 'deleted'
                              ? 'border-rose-200 bg-rose-50/20'
                              : 'border-slate-200 hover:border-indigo-300 hover:shadow-sm'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {repo.ownerAvatar ? (
                                  <img
                                    src={repo.ownerAvatar}
                                    alt={repo.owner}
                                    loading="lazy"
                                    className="w-8 h-8 rounded-lg border border-slate-200 shrink-0 bg-slate-50"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">
                                    {repo.owner.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 truncate">
                                    {repo.fullName}
                                  </h3>
                                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                                    <span>更新 {formatRelativeDate(repo.pushedAt)}</span>
                                    <span>·</span>
                                    <span>{repo.license}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full border ${badge.badgeClass}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                                  {badge.label}
                                </span>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isBookmarked) {
                                      handleRemoveBookmark(repo.repoKey);
                                    } else {
                                      handleSaveBookmark(repo, '');
                                    }
                                  }}
                                  className="p-1 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-50 cursor-pointer"
                                  title={isBookmarked ? '移除收藏' : '收藏項目'}
                                >
                                  <Bookmark
                                    className={`w-4 h-4 ${
                                      isBookmarked ? 'fill-amber-400 text-amber-500' : ''
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-slate-600 mt-2.5 line-clamp-2 min-h-[2.25rem]">
                              {repo.description || '無公開描述'}
                            </p>

                            {/* Classification badges */}
                            <div className="flex flex-wrap gap-1.5 mt-3">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateFilter('subject', repo.subject);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100 cursor-pointer"
                              >
                                <FolderKanban className="w-3 h-3" />
                                {repo.subject}
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateFilter('useCase', repo.useCase);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-100 hover:bg-sky-100 cursor-pointer"
                              >
                                <Layers className="w-3 h-3" />
                                {repo.useCase}
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateFilter('company', repo.company);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 cursor-pointer"
                              >
                                <Building2 className="w-3 h-3" />
                                {repo.company}
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-3 mt-3.5 border-t border-slate-100 text-xs text-slate-500">
                            <div className="flex items-center gap-3">
                              <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                                <Star className="w-3.5 h-3.5 text-amber-500" />
                                {formatCompactNumber(repo.stars)}
                                {repo.starsDelta > 0 && (
                                  <span className="text-[11px] font-semibold text-emerald-600">
                                    +{repo.starsDelta}
                                  </span>
                                )}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <GitFork className="w-3.5 h-3.5 text-slate-400" />
                                {formatCompactNumber(repo.forks)}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className={`w-2 h-2 rounded-full ${langDot}`} />
                                <span className="font-mono text-[11px]">{repo.language}</span>
                              </span>
                            </div>

                            <a
                              href={repo.htmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="p-1 text-slate-400 hover:text-indigo-600"
                              title="前往 GitHub"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  /* Table View */
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                            <th className="py-3 px-4 font-semibold">項目</th>
                            <th className="py-3 px-3 font-semibold">科目 / 用途</th>
                            <th className="py-3 px-3 font-semibold">公司 / 組織</th>
                            <th className="py-3 px-3 font-semibold">語言 / 授權</th>
                            <th className="py-3 px-3 font-semibold text-right">Stars</th>
                            <th className="py-3 px-3 font-semibold">變動狀態</th>
                            <th className="py-3 px-3 font-semibold text-right">最近更新</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {paginatedRepos.map((repo) => {
                            const badge =
                              CHANGE_BADGE_META[repo.lastChangeType] ||
                              CHANGE_BADGE_META.unchanged;
                            return (
                              <tr
                                key={repo.repoKey}
                                onClick={() => setSelectedRepoKey(repo.repoKey)}
                                className="hover:bg-indigo-50/40 cursor-pointer"
                              >
                                <td className="py-3 px-4 max-w-xs">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {repo.fullName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                    {repo.description || '—'}
                                  </div>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <div className="font-medium text-indigo-700">{repo.subject}</div>
                                  <div className="text-[11px] text-slate-500">{repo.useCase}</div>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-700">
                                  {repo.company}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <div className="font-mono text-slate-800">{repo.language}</div>
                                  <div className="text-[11px] text-slate-400">{repo.license}</div>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap text-right font-bold text-slate-900">
                                  {repo.stars.toLocaleString()}
                                  {repo.starsDelta > 0 && (
                                    <div className="text-[10px] font-semibold text-emerald-600">
                                      +{repo.starsDelta}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badge.badgeClass}`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                                    {badge.label}
                                  </span>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap text-right text-slate-500">
                                  {formatRelativeDate(repo.pushedAt)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-slate-500">
                      第 {safePage} / {totalPages} 頁（共 {filteredRepos.length.toLocaleString()} 筆）
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        上一頁
                      </button>
                      <button
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                      >
                        下一頁
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'changes' && (
          <ChangeLogTab
            changeLogs={changeLogs}
            scanRuns={scanRuns}
            onOpenRepoByKey={(key) => setSelectedRepoKey(key)}
          />
        )}

        {activeTab === 'search' && (
          <GlobalSearchTab
            trackedKeys={trackedKeys}
            onTrackRepo={handleTrackFromSearch}
            onSelectRepo={(r) => setSelectedRepoKey(r.repoKey)}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistTab
            user={user}
            needsExternalBrowser={needsExternalBrowser}
            onSignIn={handleSignInClick}
            watchlist={watchlist}
            bookmarks={bookmarks}
            onAddWatchlistTarget={handleAddWatchlistTarget}
            onToggleWatchlistTarget={handleToggleWatchlistTarget}
            onDeleteWatchlistTarget={handleDeleteWatchlistTarget}
            onRemoveBookmark={handleRemoveBookmark}
            onOpenRepoByKey={(key) => setSelectedRepoKey(key)}
          />
        )}
      </main>

      {/* Mobile Filter Drawer */}
      {showFiltersMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/40">
          <div className="w-80 max-w-[85vw] bg-white h-full p-5 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <span className="font-bold text-sm text-slate-900">篩選開源項目</span>
              <button
                onClick={() => setShowFiltersMobile(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderFilterControls()}
          </div>
          <div className="flex-1" onClick={() => setShowFiltersMobile(false)} />
        </div>
      )}

      {/* Repository Detail Drawer */}
      <RepoDetailDrawer
        repo={selectedRepo}
        changeLogs={changeLogs}
        bookmark={selectedRepo ? bookmarkByKey.get(selectedRepo.repoKey) : undefined}
        onClose={() => setSelectedRepoKey(null)}
        onSaveBookmark={handleSaveBookmark}
        onRemoveBookmark={handleRemoveBookmark}
        onCheckRepoNow={handleCheckRepoNow}
        checkingRepo={checkingRepo}
      />
    </div>
  );
}
