import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  normalizeGitHubRepo,
  diffRepository,
  normalizeRepoKey,
} from './lib/classifier.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8')
);

const adminApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({ projectId: firebaseConfig.projectId });

const adminAuth = getAuth(adminApp);
const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const app = express();
app.use(express.json({ limit: '2mb' }));

const TRUSTED_GITHUB_RAW_BASE =
  'https://raw.githubusercontent.com/kingtmc314/GitHub-open/main/data';
const ADMIN_EMAIL = 'kingsleytsemc314@gmail.com';

let lastSyncAttemptMs = 0;

function isSafeSlug(val) {
  return (
    typeof val === 'string' &&
    val.length >= 1 &&
    val.length <= 100 &&
    /^[a-zA-Z0-9._-]+$/.test(val) &&
    val !== '.' &&
    val !== '..'
  );
}

function isSafeRepoFullName(val) {
  if (typeof val !== 'string' || val.length < 3 || val.length > 160) return false;
  const parts = val.split('/');
  if (parts.length !== 2) return false;
  return isSafeSlug(parts[0]) && isSafeSlug(parts[1]);
}

function getGitHubHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'GitHub-open-app/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchGitHubJson(endpoint) {
  const url = `https://api.github.com${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const res = await fetch(url, { headers: getGitHubHeaders() });
  if (res.status === 404 || res.status === 410 || res.status === 451) {
    return { notFound: true, status: res.status };
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const reset = res.headers.get('x-ratelimit-reset');
    return {
      rateLimited: true,
      status: res.status,
      remaining,
      reset,
    };
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status}: ${body.slice(0, 200)}`);
  }
  return { data: await res.json(), status: res.status };
}

async function verifyOptionalToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const decoded = await verifyOptionalToken(req);
  if (!decoded) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.user = decoded;
  return next();
}

function makeChangeLogId(scanRunId, repoKey, index = 0) {
  const cleanRun = String(scanRunId || 'scan').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  const cleanKey = String(repoKey || 'repo').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 80);
  return `${cleanRun}__${cleanKey}__${index}`.slice(0, 140);
}

async function commitBatches(operations) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const batch = db.batch();
    const slice = operations.slice(i, i + CHUNK_SIZE);
    for (const op of slice) {
      batch.set(op.ref, op.data, { merge: Boolean(op.merge) });
    }
    await batch.commit();
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'GitHub-open',
    timestamp: new Date().toISOString(),
  });
});

// Live Global GitHub Search across ALL public repositories
app.get('/api/github/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q || q.length > 200) {
      return res.status(400).json({ error: '請輸入 1–200 字元的搜尋關鍵字' });
    }
    const language = String(req.query.language || '').trim();
    const sort = ['stars', 'updated', 'forks', 'best-match'].includes(String(req.query.sort || ''))
      ? String(req.query.sort)
      : 'stars';
    const page = Math.min(Math.max(Number(req.query.page || 1), 1), 10);

    let fullQuery = `${q} is:public`;
    if (language && language !== 'ALL' && /^[a-zA-Z0-9+#._ -]{1,40}$/.test(language)) {
      fullQuery += ` language:"${language}"`;
    }

    const params = new URLSearchParams({
      q: fullQuery,
      per_page: '24',
      page: String(page),
    });
    if (sort !== 'best-match') {
      params.set('sort', sort);
      params.set('order', 'desc');
    }

    const ghRes = await fetchGitHubJson(`/search/repositories?${params.toString()}`);
    if (ghRes.rateLimited) {
      return res.status(429).json({
        error: 'GitHub 搜尋 API 暫時達速率上限，請稍候 1 分鐘再試。',
        rateLimited: true,
      });
    }

    const rawItems = ghRes.data?.items || [];
    const nowIso = new Date().toISOString();
    const normalized = rawItems.map((item) =>
      normalizeGitHubRepo(item, { nowIso, sourceType: 'search' })
    );

    // Check which results are already tracked in Firestore
    const trackedKeys = new Set();
    if (normalized.length > 0) {
      const refs = normalized.map((r) => db.collection('repositories').doc(r.repoKey));
      const snaps = await db.getAll(...refs);
      for (const snap of snaps) {
        if (snap.exists) trackedKeys.add(snap.id);
      }
    }

    const items = normalized.map((r) => ({
      ...r,
      isTracked: trackedKeys.has(r.repoKey),
    }));

    return res.json({
      totalCount: ghRes.data?.total_count || items.length,
      incompleteResults: Boolean(ghRes.data?.incomplete_results),
      page,
      items,
    });
  } catch (err) {
    console.error('Global GitHub search error:', err);
    return res.status(500).json({ error: err?.message || '搜尋 GitHub 時發生錯誤' });
  }
});

// Track a specific repository, organization, or topic live and persist to Firestore
app.post('/api/scan/track', requireAuth, async (req, res) => {
  try {
    const targetType = String(req.body?.targetType || 'repo').trim();
    const value = String(req.body?.value || '')
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\/$/, '');
    const preferredSubject = String(req.body?.preferredSubject || '').trim();

    if (!['repo', 'org', 'topic'].includes(targetType)) {
      return res.status(400).json({ error: 'targetType 必須為 repo、org 或 topic' });
    }
    if (targetType === 'repo' && !isSafeRepoFullName(value)) {
      return res.status(400).json({ error: '追蹤單一 Repo 請輸入有效的 owner/repo 格式（例如 openai/codex）' });
    }
    if ((targetType === 'org' || targetType === 'topic') && !isSafeSlug(value)) {
      return res.status(400).json({ error: '請輸入有效的組織或主題名稱（不可含斜線或特殊路徑符號）' });
    }

    const rawRepos = [];
    if (targetType === 'repo') {
      const [owner, repo] = value.split('/');
      const ghRes = await fetchGitHubJson(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
      );
      if (ghRes.rateLimited) {
        return res.status(429).json({ error: 'GitHub API 速率受限，請稍後再試' });
      }
      if (ghRes.notFound) {
        return res.status(404).json({ error: `找不到公開的 GitHub 專案：${value}` });
      }
      if (ghRes.data?.full_name) rawRepos.push(ghRes.data);
    } else if (targetType === 'org') {
      const qs = new URLSearchParams({
        q: `org:${value} is:public`,
        sort: 'stars',
        order: 'desc',
        per_page: '20',
      });
      const ghRes = await fetchGitHubJson(`/search/repositories?${qs.toString()}`);
      if (ghRes.rateLimited) {
        return res.status(429).json({ error: 'GitHub API 速率受限，請稍後再試' });
      }
      rawRepos.push(...(ghRes.data?.items || []));
    } else if (targetType === 'topic') {
      const qs = new URLSearchParams({
        q: `topic:${value} is:public`,
        sort: 'stars',
        order: 'desc',
        per_page: '20',
      });
      const ghRes = await fetchGitHubJson(`/search/repositories?${qs.toString()}`);
      if (ghRes.rateLimited) {
        return res.status(429).json({ error: 'GitHub API 速率受限，請稍後再試' });
      }
      rawRepos.push(...(ghRes.data?.items || []));
    }

    if (rawRepos.length === 0) {
      return res.status(404).json({ error: `找不到與 ${value} 相符的公開項目` });
    }

    const nowIso = new Date().toISOString();
    const runId = `track_${nowIso.replace(/[:.]/g, '-')}`;
    const ops = [];
    const results = [];
    const counts = { added: 0, updated: 0, modified: 0, archived: 0, deleted: 0, unchanged: 0 };

    const keys = rawRepos.map((r) => normalizeRepoKey(r.full_name));
    const refs = keys.map((k) => db.collection('repositories').doc(k));
    const snaps = await db.getAll(...refs);
    const prevByKey = new Map();
    for (const s of snaps) {
      if (s.exists) prevByKey.set(s.id, s.data());
    }

    rawRepos.forEach((raw, idx) => {
      const key = normalizeRepoKey(raw.full_name);
      const prev = prevByKey.get(key) || null;
      const normalized = normalizeGitHubRepo(raw, {
        nowIso,
        hintSubject: preferredSubject,
        sourceType: 'custom',
      });
      if (preferredSubject) {
        normalized.subject = preferredSubject;
      }
      const { record, changeLog, changeType } = diffRepository(prev, normalized, runId, nowIso);
      counts[changeType] = (counts[changeType] || 0) + 1;
      ops.push({ ref: db.collection('repositories').doc(record.repoKey), data: record });
      if (changeLog) {
        ops.push({
          ref: db.collection('changeLogs').doc(makeChangeLogId(runId, record.repoKey, idx)),
          data: changeLog,
        });
      }
      results.push(record);
    });

    ops.push({
      ref: db.collection('scanRuns').doc(runId),
      data: {
        runId,
        triggerSource: 'manual',
        status: 'completed',
        startedAt: nowIso,
        completedAt: new Date().toISOString(),
        totalScanned: results.length,
        addedCount: counts.added,
        updatedCount: counts.updated,
        modifiedCount: counts.modified,
        deletedCount: counts.deleted,
        archivedCount: counts.archived,
        unchangedCount: counts.unchanged,
        errorCount: 0,
        notes: `手動加入追蹤 ${targetType}:${value}（處理 ${results.length} 個項目）`,
      },
    });

    await commitBatches(ops);
    return res.json({ ok: true, runId, counts, repositories: results });
  } catch (err) {
    console.error('Track target error:', err);
    return res.status(500).json({ error: err?.message || '追蹤目標失敗' });
  }
});

// Immediately check one repository for updates, metadata modifications, archiving, or 404 deletion
app.post('/api/scan/check-repo', requireAuth, async (req, res) => {
  try {
    const fullName = String(req.body?.fullName || '').trim();
    if (!isSafeRepoFullName(fullName)) {
      return res.status(400).json({ error: '請提供有效的 owner/repo 名稱' });
    }
    const [owner, repoName] = fullName.split('/');
    const repoKey = normalizeRepoKey(fullName);
    const repoRef = db.collection('repositories').doc(repoKey);
    const prevSnap = await repoRef.get();
    const prev = prevSnap.exists ? prevSnap.data() : null;

    const ghRes = await fetchGitHubJson(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`
    );
    if (ghRes.rateLimited) {
      return res.status(429).json({ error: 'GitHub API 速率受限，請稍後再試' });
    }

    const nowIso = new Date().toISOString();
    const runId = `check_${nowIso.replace(/[:.]/g, '-')}`;

    let next = null;
    if (!ghRes.notFound && ghRes.data?.full_name) {
      let latestRelease = prev?.latestRelease || '';
      try {
        const relRes = await fetchGitHubJson(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/releases/latest`
        );
        if (relRes.data?.tag_name) latestRelease = String(relRes.data.tag_name).slice(0, 120);
      } catch {
        // Ignore repos without releases
      }
      next = normalizeGitHubRepo(ghRes.data, {
        nowIso,
        hintSubject: prev?.subject || '',
        sourceType: prev?.sourceType || 'catalog',
        latestRelease,
      });
    }

    if (!prev && !next) {
      return res.status(404).json({ error: `找不到公開專案 ${fullName}` });
    }

    const { record, changeLog, changeType } = diffRepository(prev, next, runId, nowIso);
    const ops = [{ ref: repoRef, data: record }];
    if (changeLog) {
      ops.push({
        ref: db.collection('changeLogs').doc(makeChangeLogId(runId, record.repoKey, 0)),
        data: changeLog,
      });
    }
    await commitBatches(ops);
    return res.json({ ok: true, changeType, record, changeLog });
  } catch (err) {
    console.error('Check single repo error:', err);
    return res.status(500).json({ error: err?.message || '即時檢查失敗' });
  }
});

// Authenticated user-triggered incremental scan (checks oldest-scanned repos + user watchlist)
app.post('/api/scan/run', requireAuth, async (req, res) => {
  try {
    const startedAt = new Date().toISOString();
    const runId = `manual_${startedAt.replace(/[:.]/g, '-')}`;
    const limit = Math.min(Math.max(Number(req.body?.limit || 18), 5), 35);

    const oldestSnap = await db
      .collection('repositories')
      .orderBy('lastScannedAt', 'asc')
      .limit(limit)
      .get();

    const watchlistSnap = await db
      .collection('watchlistTargets')
      .where('ownerId', '==', req.user.uid)
      .get();

    const toCheckMap = new Map();
    for (const docSnap of oldestSnap.docs) {
      const data = docSnap.data();
      if (!isSafeRepoFullName(data.fullName)) continue;
      toCheckMap.set(docSnap.id, { prev: data, fullName: data.fullName });
    }

    for (const docSnap of watchlistSnap.docs) {
      const target = docSnap.data();
      if (!target.enabled || target.targetType !== 'repo') continue;
      if (!isSafeRepoFullName(target.value)) continue;
      const key = normalizeRepoKey(target.value);
      if (!toCheckMap.has(key)) {
        const existing = await db.collection('repositories').doc(key).get();
        toCheckMap.set(key, {
          prev: existing.exists ? existing.data() : null,
          fullName: target.value,
          hintSubject: target.preferredSubject || '',
          sourceType: 'custom',
        });
      }
    }

    const nowIso = new Date().toISOString();
    const ops = [];
    const counts = { added: 0, updated: 0, modified: 0, archived: 0, deleted: 0, unchanged: 0 };
    let errorCount = 0;
    let scanned = 0;
    let idx = 0;

    for (const [key, item] of toCheckMap.entries()) {
      if (!isSafeRepoFullName(item.fullName)) continue;
      const [owner, repoName] = item.fullName.split('/');
      try {
        const ghRes = await fetchGitHubJson(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`
        );
        if (ghRes.rateLimited) {
          errorCount++;
          break;
        }
        const next =
          ghRes.notFound || !ghRes.data?.full_name
            ? null
            : normalizeGitHubRepo(ghRes.data, {
                nowIso,
                hintSubject: item.hintSubject || item.prev?.subject || '',
                sourceType: item.sourceType || item.prev?.sourceType || 'catalog',
              });

        if (!item.prev && !next) continue;
        const { record, changeLog, changeType } = diffRepository(item.prev, next, runId, nowIso);
        counts[changeType] = (counts[changeType] || 0) + 1;
        scanned++;
        ops.push({ ref: db.collection('repositories').doc(key), data: record });
        if (changeLog) {
          ops.push({
            ref: db.collection('changeLogs').doc(makeChangeLogId(runId, key, idx++)),
            data: changeLog,
          });
        }
      } catch (err) {
        errorCount++;
        console.error(`Scan check error for ${item.fullName}:`, err?.message || err);
      }
    }

    const runSummary = {
      runId,
      triggerSource: 'manual',
      status: 'completed',
      startedAt,
      completedAt: new Date().toISOString(),
      totalScanned: scanned,
      addedCount: counts.added,
      updatedCount: counts.updated,
      modifiedCount: counts.modified,
      deletedCount: counts.deleted,
      archivedCount: counts.archived,
      unchangedCount: counts.unchanged,
      errorCount,
      notes: `即時抽檢 ${scanned} 個追蹤項目與自訂名單（新增 ${counts.added} · 更新 ${counts.updated} · 修改 ${counts.modified} · 刪除 ${counts.deleted}）`,
    };
    ops.push({ ref: db.collection('scanRuns').doc(runId), data: runSummary });
    await commitBatches(ops);

    return res.json({ ok: true, run: runSummary });
  } catch (err) {
    console.error('Manual scan error:', err);
    return res.status(500).json({ error: err?.message || '掃描失敗' });
  }
});

// Idempotent daily sync endpoint: pulls ONLY from the trusted kingtmc314/GitHub-open repo snapshot
// Never accepts untrusted client catalog payloads; skips writes if summary.runId was already ingested.
app.post('/api/cron/sync', async (req, res) => {
  try {
    const decoded = await verifyOptionalToken(req);
    const isAdmin =
      Boolean(decoded) &&
      decoded.email === ADMIN_EMAIL &&
      decoded.email_verified === true;
    const force = isAdmin && Boolean(req.body?.force);

    const nowMs = Date.now();
    if (!isAdmin && nowMs - lastSyncAttemptMs < 30_000) {
      return res.status(429).json({ error: '同步冷卻中，請稍後再試' });
    }
    lastSyncAttemptMs = nowMs;

    const cacheBust = `?t=${nowMs}`;
    const sumRes = await fetch(`${TRUSTED_GITHUB_RAW_BASE}/summary.json${cacheBust}`);
    if (!sumRes.ok) {
      throw new Error(`Failed to fetch summary.json from GitHub-open (${sumRes.status})`);
    }
    const summary = await sumRes.json();
    const runId = String(summary?.runId || '');
    if (!/^scan_[0-9T-]+Z$/.test(runId)) {
      return res.status(400).json({ error: 'Invalid snapshot runId format' });
    }

    // Idempotency guard: if this exact daily scan run was already ingested, perform zero writes
    if (!force) {
      const existingRun = await db.collection('scanRuns').doc(runId).get();
      if (existingRun.exists) {
        return res.json({
          ok: true,
          alreadySynced: true,
          runId,
        });
      }
    }

    const [catRes, logRes] = await Promise.all([
      fetch(`${TRUSTED_GITHUB_RAW_BASE}/catalog.json${cacheBust}`),
      fetch(`${TRUSTED_GITHUB_RAW_BASE}/changelog.json${cacheBust}`),
    ]);
    if (!catRes.ok) {
      throw new Error(`Failed to fetch catalog.json from GitHub-open (${catRes.status})`);
    }
    const catalog = await catRes.json();
    const changelog = logRes.ok ? await logRes.json() : [];

    if (!Array.isArray(catalog) || catalog.length === 0) {
      throw new Error('Fetched catalog snapshot is empty');
    }

    const startedAt = new Date().toISOString();
    const ops = [];

    for (const repo of catalog) {
      if (!repo?.fullName || !isSafeRepoFullName(repo.fullName)) continue;
      const key = repo.repoKey || normalizeRepoKey(repo.fullName);
      ops.push({
        ref: db.collection('repositories').doc(key),
        data: { ...repo, repoKey: key },
      });
    }

    const recentLogs = (Array.isArray(changelog) ? changelog : []).slice(0, 250);
    recentLogs.forEach((log, idx) => {
      if (!log?.repoKey) return;
      const logId = makeChangeLogId(log.scanRunId || runId, log.repoKey, idx);
      ops.push({
        ref: db.collection('changeLogs').doc(logId),
        data: {
          scanRunId: log.scanRunId || runId,
          repoKey: log.repoKey,
          fullName: log.fullName || '',
          htmlUrl: log.htmlUrl || '',
          subject: log.subject || '',
          useCase: log.useCase || '',
          company: log.company || '',
          language: log.language || 'Unknown',
          changeType: log.changeType || 'added',
          summary: log.summary || '',
          changes: Array.isArray(log.changes) ? log.changes.slice(0, 8) : [],
          stars: Number(log.stars || 0),
          starsDelta: Number(log.starsDelta || 0),
          detectedAt: log.detectedAt || startedAt,
        },
      });
    });

    const scanRunDoc = {
      runId,
      triggerSource: summary?.triggerSource || 'scheduled',
      status: 'completed',
      startedAt: summary?.startedAt || startedAt,
      completedAt: summary?.completedAt || new Date().toISOString(),
      totalScanned: Number(summary?.totalScanned || catalog.length),
      addedCount: Number(summary?.addedCount || 0),
      updatedCount: Number(summary?.updatedCount || 0),
      modifiedCount: Number(summary?.modifiedCount || 0),
      deletedCount: Number(summary?.deletedCount || 0),
      archivedCount: Number(summary?.archivedCount || 0),
      unchangedCount: Number(summary?.unchangedCount || 0),
      errorCount: Number(summary?.errorCount || 0),
      notes:
        summary?.notes ||
        `每日自動同步完成，共索引 ${catalog.length} 個開源項目與 ${recentLogs.length} 筆變動紀錄。`,
    };
    ops.push({ ref: db.collection('scanRuns').doc(runId), data: scanRunDoc });

    await commitBatches(ops);
    return res.json({
      ok: true,
      alreadySynced: false,
      runId,
      syncedRepositories: catalog.length,
      syncedChangeLogs: recentLogs.length,
    });
  } catch (err) {
    console.error('Cron sync error:', err);
    return res.status(500).json({ error: err?.message || '每日同步失敗' });
  }
});

// Auto-refresh helper state (protects GitHub API quota across all open browser tabs)
let lastAutoSnapshotCheckMs = 0;
let lastAutoLiveRefreshMs = 0;
let autoRefreshInFlight = null;
const SNAPSHOT_CHECK_COOLDOWN_MS = 60_000; // 1 minute
const LIVE_REFRESH_COOLDOWN_MS = 10 * 60_000; // 10 minutes (6 repos / 10 min <= 36 req/hr safe unauth quota)

async function performAutoRefreshCycle() {
  const nowMs = Date.now();
  const checkedAt = new Date(nowMs).toISOString();
  let snapshotSynced = false;
  let syncedRepositories = 0;
  let liveRefreshedCount = 0;
  let changedCount = 0;

  // 1. Check if GitHub-open repository has a newer daily snapshot not yet in Firestore
  if (nowMs - lastAutoSnapshotCheckMs >= SNAPSHOT_CHECK_COOLDOWN_MS) {
    lastAutoSnapshotCheckMs = nowMs;
    try {
      const sumRes = await fetch(`${TRUSTED_GITHUB_RAW_BASE}/summary.json?t=${nowMs}`);
      if (sumRes.ok) {
        const summary = await sumRes.json();
        const runId = String(summary?.runId || '');
        if (/^scan_[0-9T-]+Z$/.test(runId)) {
          const existingRun = await db.collection('scanRuns').doc(runId).get();
          if (!existingRun.exists) {
            const [catRes, logRes] = await Promise.all([
              fetch(`${TRUSTED_GITHUB_RAW_BASE}/catalog.json?t=${nowMs}`),
              fetch(`${TRUSTED_GITHUB_RAW_BASE}/changelog.json?t=${nowMs}`),
            ]);
            if (catRes.ok) {
              const catalog = await catRes.json();
              const changelog = logRes.ok ? await logRes.json() : [];
              if (Array.isArray(catalog) && catalog.length > 0) {
                const ops = [];
                for (const repo of catalog) {
                  if (!repo?.fullName || !isSafeRepoFullName(repo.fullName)) continue;
                  const key = repo.repoKey || normalizeRepoKey(repo.fullName);
                  ops.push({
                    ref: db.collection('repositories').doc(key),
                    data: { ...repo, repoKey: key },
                  });
                }
                const recentLogs = (Array.isArray(changelog) ? changelog : []).slice(0, 250);
                recentLogs.forEach((log, idx) => {
                  if (!log?.repoKey) return;
                  const logId = makeChangeLogId(log.scanRunId || runId, log.repoKey, idx);
                  ops.push({
                    ref: db.collection('changeLogs').doc(logId),
                    data: {
                      scanRunId: log.scanRunId || runId,
                      repoKey: log.repoKey,
                      fullName: log.fullName || '',
                      htmlUrl: log.htmlUrl || '',
                      subject: log.subject || '',
                      useCase: log.useCase || '',
                      company: log.company || '',
                      language: log.language || 'Unknown',
                      changeType: log.changeType || 'added',
                      summary: log.summary || '',
                      changes: Array.isArray(log.changes) ? log.changes.slice(0, 8) : [],
                      stars: Number(log.stars || 0),
                      starsDelta: Number(log.starsDelta || 0),
                      detectedAt: log.detectedAt || checkedAt,
                    },
                  });
                });
                ops.push({
                  ref: db.collection('scanRuns').doc(runId),
                  data: {
                    runId,
                    triggerSource: summary?.triggerSource || 'scheduled',
                    status: 'completed',
                    startedAt: summary?.startedAt || checkedAt,
                    completedAt: summary?.completedAt || new Date().toISOString(),
                    totalScanned: Number(summary?.totalScanned || catalog.length),
                    addedCount: Number(summary?.addedCount || 0),
                    updatedCount: Number(summary?.updatedCount || 0),
                    modifiedCount: Number(summary?.modifiedCount || 0),
                    deletedCount: Number(summary?.deletedCount || 0),
                    archivedCount: Number(summary?.archivedCount || 0),
                    unchangedCount: Number(summary?.unchangedCount || 0),
                    errorCount: Number(summary?.errorCount || 0),
                    notes:
                      summary?.notes ||
                      `自動刷新同步最新掃描快照（共 ${catalog.length} 個項目）。`,
                  },
                });
                await commitBatches(ops);
                snapshotSynced = true;
                syncedRepositories = catalog.length;
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('Auto-refresh snapshot check failed:', err?.message || err);
    }
  }

  // 2. Periodically refresh the 6 oldest-scanned tracked repositories directly from GitHub
  if (nowMs - lastAutoLiveRefreshMs >= LIVE_REFRESH_COOLDOWN_MS) {
    lastAutoLiveRefreshMs = nowMs;
    try {
      const oldestSnap = await db
        .collection('repositories')
        .orderBy('lastScannedAt', 'asc')
        .limit(6)
        .get();

      const nowIso = new Date().toISOString();
      const runId = `auto_${nowIso.replace(/[:.]/g, '-')}`;
      const ops = [];
      let idx = 0;

      for (const docSnap of oldestSnap.docs) {
        const prev = docSnap.data();
        if (!isSafeRepoFullName(prev?.fullName)) continue;
        const [owner, repoName] = prev.fullName.split('/');
        const ghRes = await fetchGitHubJson(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`
        );
        if (ghRes.rateLimited) break;

        const next =
          ghRes.notFound || !ghRes.data?.full_name
            ? null
            : normalizeGitHubRepo(ghRes.data, {
                nowIso,
                hintSubject: prev.subject || '',
                sourceType: prev.sourceType || 'catalog',
              });

        const { record, changeLog, changeType } = diffRepository(prev, next, runId, nowIso);
        liveRefreshedCount++;
        ops.push({ ref: db.collection('repositories').doc(docSnap.id), data: record });
        if (changeLog && changeType !== 'unchanged') {
          changedCount++;
          ops.push({
            ref: db.collection('changeLogs').doc(makeChangeLogId(runId, docSnap.id, idx++)),
            data: changeLog,
          });
        }
      }

      if (ops.length > 0) {
        await commitBatches(ops);
      }
    } catch (err) {
      console.error('Auto-refresh live probe failed:', err?.message || err);
    }
  }

  return {
    ok: true,
    checkedAt,
    snapshotSynced,
    syncedRepositories,
    liveRefreshedCount,
    changedCount,
    nextLiveRefreshAt: new Date(lastAutoLiveRefreshMs + LIVE_REFRESH_COOLDOWN_MS).toISOString(),
  };
}

// Public rate-limited auto-refresh endpoint called automatically by open browser dashboards
app.post('/api/auto-refresh', async (_req, res) => {
  try {
    if (!autoRefreshInFlight) {
      autoRefreshInFlight = performAutoRefreshCycle().finally(() => {
        autoRefreshInFlight = null;
      });
    }
    const result = await autoRefreshInFlight;
    return res.json(result);
  } catch (err) {
    console.error('Auto-refresh error:', err);
    return res.status(500).json({ error: err?.message || '自動刷新失敗' });
  }
});

// Serve Vite-built SPA
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(PORT, host, () => {
  console.log(`GitHub-open server running at http://localhost:${PORT}`);
});
