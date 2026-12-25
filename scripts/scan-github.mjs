#!/usr/bin/env node
/**
 * GitHub-open Automated Scanner & Daily Diff Engine
 *
 * Scans GitHub across all domains, major tech companies, trending repos, and every
 * previously tracked repository to detect:
 *  - added    (newly discovered open-source repositories)
 *  - updated  (new commits, releases, or star changes)
 *  - modified (description, topics, license, homepage, branch, rename)
 *  - archived (repository newly archived)
 *  - deleted  (404 / removed / made private)
 *
 * Outputs:
 *  - data/catalog.json   (full deduplicated classified repository catalog)
 *  - data/changelog.json (rolling daily diff history, newest first)
 *  - data/summary.json   (latest scan run summary & facet statistics)
 *  - CATALOG.md          (human-readable categorized Markdown index for GitHub repo)
 *
 * Auth:
 *  - Uses GITHUB_TOKEN env var when provided (e.g. GitHub Actions),
 *    or falls back to `gh api` when `gh` CLI is available locally.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  normalizeGitHubRepo,
  diffRepository,
  normalizeRepoKey,
  SUBJECTS,
} from '../lib/classifier.mjs';
import { DISCOVERY_QUERIES, buildTrendingQueries } from '../lib/catalog-seeds.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');

const args = process.argv.slice(2);
const triggerSource = getArg('--trigger-source', process.env.GITHUB_ACTIONS ? 'github_actions' : 'manual');
const maxRefreshCheck = Number(getArg('--max-recheck', '250'));
const dryRun = args.includes('--dry-run');

function getArg(flag, fallback) {
  const hit = args.find((a) => a.startsWith(`${flag}=`));
  return hit ? hit.slice(flag.length + 1) : fallback;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let useGhCli = !process.env.GITHUB_TOKEN;

async function githubApiGet(endpoint) {
  const urlPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  if (process.env.GITHUB_TOKEN) {
    const res = await fetch(`https://api.github.com${urlPath}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        'User-Agent': 'GitHub-open-scanner/1.0',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    if (res.status === 404 || res.status === 410 || res.status === 451) {
      return { notFound: true, status: res.status };
    }
    if (res.status === 403 || res.status === 429) {
      const reset = Number(res.headers.get('x-ratelimit-reset') || 0);
      const retryAfter = Number(res.headers.get('retry-after') || 0);
      return { rateLimited: true, status: res.status, reset, retryAfter };
    }
    if (!res.ok) {
      throw new Error(`GitHub API ${res.status} on ${urlPath}`);
    }
    return { data: await res.json(), status: res.status };
  }

  if (useGhCli) {
    try {
      const { stdout } = await execFileAsync(
        'gh',
        ['api', '-H', 'Accept: application/vnd.github+json', urlPath],
        { maxBuffer: 25 * 1024 * 1024 }
      );
      return { data: JSON.parse(stdout), status: 200 };
    } catch (err) {
      const msg = `${err.stderr || ''} ${err.message || ''}`;
      if (msg.includes('HTTP 404') || msg.includes('Not Found') || msg.includes('HTTP 451')) {
        return { notFound: true, status: 404 };
      }
      if (msg.includes('HTTP 403') || msg.includes('HTTP 429') || msg.includes('rate limit')) {
        return { rateLimited: true, status: 403, retryAfter: 15 };
      }
      throw new Error(`gh api failed on ${urlPath}: ${msg.slice(0, 200)}`);
    }
  }

  // Fallback unauthenticated fetch
  const res = await fetch(`https://api.github.com${urlPath}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'GitHub-open-scanner/1.0',
    },
  });
  if (res.status === 404 || res.status === 410) return { notFound: true, status: res.status };
  if (res.status === 403 || res.status === 429) return { rateLimited: true, status: res.status, retryAfter: 30 };
  if (!res.ok) throw new Error(`GitHub API ${res.status} on ${urlPath}`);
  return { data: await res.json(), status: res.status };
}

async function searchWithRetry(queryObj) {
  const qs = new URLSearchParams({
    q: queryObj.q,
    sort: queryObj.sort || 'stars',
    order: 'desc',
    per_page: String(Math.min(queryObj.perPage || 30, 100)),
  });
  const endpoint = `/search/repositories?${qs.toString()}`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await githubApiGet(endpoint);
    if (res.rateLimited) {
      const waitSec = Math.min(Math.max(res.retryAfter || 25, 10), 65);
      console.log(`  [rate-limit] Waiting ${waitSec}s before retrying "${queryObj.label}" (attempt ${attempt})...`);
      await sleep(waitSec * 1000);
      continue;
    }
    return res.data?.items || [];
  }
  console.warn(`  [warn] Skipping "${queryObj.label}" after rate-limit retries.`);
  return [];
}

async function loadJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function buildCatalogMarkdown(repos, summary) {
  const activeRepos = repos.filter((r) => r.status !== 'deleted');
  const deletedRepos = repos.filter((r) => r.status === 'deleted');
  const bySubject = new Map();
  for (const s of SUBJECTS) bySubject.set(s, []);
  for (const r of activeRepos) {
    if (!bySubject.has(r.subject)) bySubject.set(r.subject, []);
    bySubject.get(r.subject).push(r);
  }

  const lines = [
    '# GitHub-open 開源項目分類總覽',
    '',
    `> 最後自動掃描時間：**${summary.completedAt}** | 總追蹤項目：**${repos.length}**（活躍：${activeRepos.length}，已刪除/失效：${deletedRepos.length}）`,
    `> 最近掃描變動：新增 **${summary.addedCount}** · 更新 **${summary.updatedCount}** · 修改 **${summary.modifiedCount}** · 封存 **${summary.archivedCount}** · 刪除 **${summary.deletedCount}**`,
    '',
    '## 各科目分佈',
    '',
    '| 科目 (Subject) | 項目數 | 代表項目 |',
    '|---|---:|---|',
  ];

  for (const [subject, list] of bySubject.entries()) {
    const sorted = list.slice().sort((a, b) => b.stars - a.stars);
    const sample = sorted
      .slice(0, 4)
      .map((r) => `[${r.fullName}](${r.htmlUrl})`)
      .join(', ');
    lines.push(`| ${subject} | ${sorted.length} | ${sample || '—'} |`);
  }

  lines.push('', '---', '');

  for (const [subject, list] of bySubject.entries()) {
    const sorted = list.slice().sort((a, b) => b.stars - a.stars);
    if (!sorted.length) continue;
    lines.push(`## ${subject} (${sorted.length})`, '');
    lines.push('| 項目 | 公司 / 組織 | 用途 | 語言 | Stars | 授權 | 狀態 |');
    lines.push('|---|---|---|---|---:|---|---|');
    for (const r of sorted.slice(0, 40)) {
      const desc = (r.description || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').slice(0, 72);
      lines.push(
        `| [**${r.fullName}**](${r.htmlUrl})<br><sub>${desc}</sub> | ${r.company} | ${r.useCase} | ${r.language} | ${r.stars.toLocaleString()} | ${r.license} | ${r.lastChangeType} |`
      );
    }
    if (sorted.length > 40) {
      lines.push('', `*…完整 ${sorted.length} 個項目請見 \`data/catalog.json\` 或 GitHub-open 網頁儀表板。*`);
    }
    lines.push('');
  }

  if (deletedRepos.length > 0) {
    lines.push(`## 已偵測刪除 / 失效項目 (${deletedRepos.length})`, '');
    for (const r of deletedRepos) {
      lines.push(`- \`${r.fullName}\` (${r.subject} · ${r.company}) — 偵測刪除時間: ${r.deletedAt || r.lastScannedAt}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

async function main() {
  const startedAt = new Date().toISOString();
  const runId = `scan_${startedAt.replace(/[:.]/g, '-')}`;
  console.log(`[GitHub-open] Starting scan ${runId} (trigger: ${triggerSource})...`);

  await fs.mkdir(DATA_DIR, { recursive: true });

  const prevCatalog = await loadJsonSafe(path.join(DATA_DIR, 'catalog.json'), []);
  const prevChangelog = await loadJsonSafe(path.join(DATA_DIR, 'changelog.json'), []);
  const customWatchlist = await loadJsonSafe(path.join(DATA_DIR, 'watchlist.json'), []);

  const prevMap = new Map();
  for (const r of prevCatalog) {
    prevMap.set(r.repoKey || normalizeRepoKey(r.fullName), r);
  }
  console.log(`[GitHub-open] Loaded ${prevMap.size} previously tracked repositories.`);

  const discoveredMap = new Map(); // repoKey -> { raw, hintSubject, sourceType }
  let errorCount = 0;

  const queries = [...DISCOVERY_QUERIES, ...buildTrendingQueries(new Date())];

  // Add custom watchlist orgs/topics to discovery queries
  for (const target of customWatchlist) {
    if (!target.enabled) continue;
    if (target.targetType === 'org') {
      queries.push({
        label: `自訂組織 ${target.value}`,
        q: `org:${target.value} is:public`,
        sort: 'stars',
        perPage: 30,
        hintSubject: target.preferredSubject || '',
        sourceType: 'custom',
      });
    } else if (target.targetType === 'topic') {
      queries.push({
        label: `自訂主題 ${target.value}`,
        q: `topic:${target.value} is:public`,
        sort: 'stars',
        perPage: 30,
        hintSubject: target.preferredSubject || '',
        sourceType: 'custom',
      });
    }
  }

  console.log(`[GitHub-open] Running ${queries.length} discovery searches across all domains & companies...`);

  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    try {
      const items = await searchWithRetry(q);
      let newInBatch = 0;
      for (const item of items) {
        if (!item?.full_name) continue;
        const key = normalizeRepoKey(item.full_name);
        if (!discoveredMap.has(key)) {
          discoveredMap.set(key, {
            raw: item,
            hintSubject: q.hintSubject || '',
            sourceType: q.sourceType || 'catalog',
          });
          newInBatch++;
        }
      }
      console.log(`  [${i + 1}/${queries.length}] ${q.label}: ${items.length} fetched (+${newInBatch} unique, total ${discoveredMap.size})`);
      // Search API allows 30 req/min authenticated -> pace ~2.15s between search queries so we NEVER stall!
      if (i < queries.length - 1) {
        await sleep(2200);
      }
    } catch (err) {
      errorCount++;
      console.error(`  [error] Query "${q.label}": ${err.message}`);
    }
  }

  // Also explicitly fetch custom repo targets
  for (const target of customWatchlist) {
    if (!target.enabled || target.targetType !== 'repo') continue;
    const key = normalizeRepoKey(target.value);
    if (discoveredMap.has(key)) continue;
    try {
      const res = await githubApiGet(`/repos/${target.value}`);
      if (res.data?.full_name) {
        discoveredMap.set(key, {
          raw: res.data,
          hintSubject: target.preferredSubject || '',
          sourceType: 'custom',
        });
      }
    } catch (err) {
      errorCount++;
      console.error(`  [error] Custom repo "${target.value}": ${err.message}`);
    }
  }

  // Now verify previously tracked repositories that did NOT appear in today's search queries
  // (This is how we catch deletions / 404s / metadata modifications / archiving on all tracked repos!)
  const missingFromSearch = [];
  for (const [key, prev] of prevMap.entries()) {
    if (!discoveredMap.has(key)) {
      missingFromSearch.push([key, prev]);
    }
  }

  const deletedKeys = new Set();
  if (missingFromSearch.length > 0) {
    const toRecheck = missingFromSearch.slice(0, maxRefreshCheck);
    console.log(`[GitHub-open] Verifying ${toRecheck.length}/${missingFromSearch.length} existing repos not in search hits for updates/modifications/deletions...`);
    for (let i = 0; i < toRecheck.length; i++) {
      const [key, prev] = toRecheck[i];
      try {
        const res = await githubApiGet(`/repos/${prev.fullName}`);
        if (res.notFound) {
          deletedKeys.add(key);
          console.log(`  [DELETED] ${prev.fullName} returned HTTP ${res.status}`);
        } else if (res.data?.full_name) {
          discoveredMap.set(key, {
            raw: res.data,
            hintSubject: prev.subject || '',
            sourceType: prev.sourceType || 'catalog',
          });
        } else if (res.rateLimited) {
          console.warn('  [rate-limit] Stopping remaining direct rechecks early.');
          break;
        }
        if ((i + 1) % 25 === 0) {
          console.log(`  Verified ${i + 1}/${toRecheck.length}...`);
        }
      } catch (err) {
        errorCount++;
        console.error(`  [error] Rechecking ${prev.fullName}: ${err.message}`);
      }
    }
  }

  // Compute diffs across all repositories
  const nowIso = new Date().toISOString();
  const finalMap = new Map();
  const newLogs = [];
  const counters = {
    added: 0,
    updated: 0,
    modified: 0,
    archived: 0,
    deleted: 0,
    unchanged: 0,
  };

  for (const [key, entry] of discoveredMap.entries()) {
    const prev = prevMap.get(key) || null;
    const normalized = normalizeGitHubRepo(entry.raw, {
      nowIso,
      hintSubject: entry.hintSubject,
      sourceType: entry.sourceType,
    });
    const { record, changeLog, changeType } = diffRepository(prev, normalized, runId, nowIso);
    finalMap.set(key, record);
    counters[changeType] = (counters[changeType] || 0) + 1;
    if (changeLog) newLogs.push(changeLog);
  }

  // Handle repos explicitly confirmed deleted (404) or unchecked carry-overs
  for (const [key, prev] of prevMap.entries()) {
    if (finalMap.has(key)) continue;
    if (deletedKeys.has(key)) {
      const { record, changeLog, changeType } = diffRepository(prev, null, runId, nowIso);
      finalMap.set(key, record);
      counters[changeType] = (counters[changeType] || 0) + 1;
      if (changeLog) newLogs.push(changeLog);
    } else {
      finalMap.set(key, prev);
      counters.unchanged++;
    }
  }

  const finalCatalog = Array.from(finalMap.values()).sort((a, b) => b.stars - a.stars);

  // Keep up to 1,500 most recent diff events in rolling changelog.json
  // On initial seed (prevMap.size === 0), keep top 150 added entries in changelog so it stays crisp
  const logsToKeep =
    prevMap.size === 0
      ? newLogs.sort((a, b) => b.stars - a.stars).slice(0, 150)
      : newLogs.sort((a, b) => b.stars - a.stars).slice(0, 500);

  const mergedChangelog = [...logsToKeep, ...prevChangelog].slice(0, 1500);

  // Compute facet stats
  const countBy = (keyFn) => {
    const map = {};
    for (const r of finalCatalog) {
      const k = keyFn(r);
      if (!k) continue;
      map[k] = (map[k] || 0) + 1;
    }
    return map;
  };

  const summary = {
    runId,
    triggerSource,
    status: 'completed',
    startedAt,
    completedAt: nowIso,
    totalScanned: finalCatalog.length,
    addedCount: counters.added,
    updatedCount: counters.updated,
    modifiedCount: counters.modified,
    archivedCount: counters.archived,
    deletedCount: counters.deleted,
    unchangedCount: counters.unchanged,
    errorCount,
    notes: `跨 ${queries.length} 組領域與企業查詢完成掃描，共索引 ${finalCatalog.length} 個開源項目。`,
    facets: {
      subjects: countBy((r) => r.subject),
      useCases: countBy((r) => r.useCase),
      companies: countBy((r) => r.company),
      languages: countBy((r) => r.language),
      licenses: countBy((r) => r.license),
      statuses: countBy((r) => r.status),
      changeTypes: countBy((r) => r.lastChangeType),
    },
  };

  console.log('\n[GitHub-open] Scan Summary:');
  console.log(JSON.stringify({
    runId: summary.runId,
    totalScanned: summary.totalScanned,
    added: summary.addedCount,
    updated: summary.updatedCount,
    modified: summary.modifiedCount,
    archived: summary.archivedCount,
    deleted: summary.deletedCount,
    unchanged: summary.unchangedCount,
    errors: summary.errorCount,
    subjects: summary.facets.subjects,
  }, null, 2));

  if (!dryRun) {
    await fs.writeFile(path.join(DATA_DIR, 'catalog.json'), JSON.stringify(finalCatalog, null, 2) + '\n');
    await fs.writeFile(path.join(DATA_DIR, 'changelog.json'), JSON.stringify(mergedChangelog, null, 2) + '\n');
    await fs.writeFile(path.join(DATA_DIR, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
    await fs.writeFile(path.join(ROOT_DIR, 'CATALOG.md'), buildCatalogMarkdown(finalCatalog, summary) + '\n');
    console.log('[GitHub-open] Saved data/catalog.json, data/changelog.json, data/summary.json, and CATALOG.md.');
  }

  // Optional webhook push to deployed Cloud Run app (used by GitHub Actions daily workflow)
  if (process.env.CLOUD_RUN_SYNC_URL && process.env.SCAN_CRON_SECRET && !dryRun) {
    console.log(`[GitHub-open] Syncing fresh catalog to Cloud Run (${process.env.CLOUD_RUN_SYNC_URL})...`);
    const syncRes = await fetch(`${process.env.CLOUD_RUN_SYNC_URL.replace(/\/$/, '')}/api/cron/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Cron-Secret': process.env.SCAN_CRON_SECRET,
      },
      body: JSON.stringify({
        source: 'github_actions',
        summary,
      }),
    });
    const text = await syncRes.text();
    console.log(`[GitHub-open] Cloud Run sync response (${syncRes.status}): ${text.slice(0, 300)}`);
    if (!syncRes.ok) {
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error('[GitHub-open] Fatal scanner error:', err);
  process.exit(1);
});
