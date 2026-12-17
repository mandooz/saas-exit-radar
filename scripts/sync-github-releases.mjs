import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CATALOG_PATH = path.resolve(__dirname, '../src/data/saas-catalog.json');

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
const REQUEST_DELAY_MS = GITHUB_TOKEN ? 180 : 500;

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'saas-exit-radar-weekly-sync/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }
  return headers;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithGuard(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(url, {
      headers: buildHeaders(),
      signal: controller.signal,
    });

    const remaining = Number(res.headers.get('x-ratelimit-remaining') ?? '100');
    const resetEpoch = Number(res.headers.get('x-ratelimit-reset') ?? '0');

    if (res.status === 403 || res.status === 429) {
      return { ok: false, rateLimited: true, status: res.status, remaining, resetEpoch, data: null };
    }

    if (!res.ok) {
      return { ok: false, rateLimited: false, status: res.status, remaining, resetEpoch, data: null };
    }

    const data = await res.json();
    return { ok: true, rateLimited: false, status: res.status, remaining, resetEpoch, data };
  } catch (error) {
    return {
      ok: false,
      rateLimited: false,
      status: 0,
      remaining: 100,
      resetEpoch: 0,
      data: null,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function syncTool(tool) {
  const repoUrl = `https://api.github.com/repos/${tool.ossRepo}`;
  const repoRes = await fetchJsonWithGuard(repoUrl);

  if (repoRes.rateLimited) {
    return { updated: false, rateLimited: true, reason: `Rate limited (${repoRes.status})` };
  }

  if (!repoRes.ok || !repoRes.data) {
    return {
      updated: false,
      rateLimited: false,
      reason: repoRes.error || `HTTP ${repoRes.status}`,
    };
  }

  const nextStars =
    typeof repoRes.data.stargazers_count === 'number' && repoRes.data.stargazers_count >= 0
      ? repoRes.data.stargazers_count
      : tool.stars;

  let nextVersion = tool.latestVersion;

  // Try latest official release first, then fall back to most recent tag
  const releaseRes = await fetchJsonWithGuard(
    `https://api.github.com/repos/${tool.ossRepo}/releases/latest`
  );

  if (releaseRes.rateLimited) {
    return {
      updated: true,
      rateLimited: true,
      stars: nextStars,
      latestVersion: nextVersion,
      reason: 'Stars synced; hit rate limit before release lookup',
    };
  }

  if (releaseRes.ok && releaseRes.data && typeof releaseRes.data.tag_name === 'string' && releaseRes.data.tag_name.trim()) {
    nextVersion = releaseRes.data.tag_name.trim();
  } else {
    const tagsRes = await fetchJsonWithGuard(
      `https://api.github.com/repos/${tool.ossRepo}/tags?per_page=1`
    );
    if (tagsRes.ok && Array.isArray(tagsRes.data) && tagsRes.data[0]?.name) {
      nextVersion = String(tagsRes.data[0].name).trim();
    }
  }

  return {
    updated: true,
    rateLimited: releaseRes.remaining <= 2,
    stars: nextStars,
    latestVersion: nextVersion,
    remaining: releaseRes.remaining,
  };
}

async function main() {
  const raw = await fs.readFile(CATALOG_PATH, 'utf8');
  const catalog = JSON.parse(raw);

  if (!Array.isArray(catalog) || catalog.length === 0) {
    throw new Error('Catalog JSON is empty or invalid.');
  }

  console.log(
    `[sync] Starting GitHub metadata sync for ${catalog.length} tools (auth: ${GITHUB_TOKEN ? 'GITHUB_TOKEN' : 'anonymous public API'})...`
  );

  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  let updatedCount = 0;
  let fallbackCount = 0;

  for (const tool of catalog) {
    const result = await syncTool(tool);

    if (result.updated) {
      tool.stars = result.stars;
      tool.latestVersion = result.latestVersion;
      tool.lastSyncedAt = nowIso;
      updatedCount += 1;
      console.log(
        `  [ok] ${tool.ossRepo} -> ★ ${tool.stars} | ${tool.latestVersion}`
      );
    } else {
      fallbackCount += 1;
      console.warn(
        `  [fallback] ${tool.ossRepo} preserved existing values (${result.reason})`
      );
    }

    if (result.rateLimited) {
      console.warn(
        '[sync] GitHub API rate limit reached — preserving cached values for remaining entries.'
      );
      break;
    }

    await sleep(REQUEST_DELAY_MS);
  }

  if (updatedCount > 0) {
    await fs.writeFile(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
    console.log(
      `[sync] Wrote updated catalog: ${updatedCount} refreshed, ${fallbackCount} kept on fallback.`
    );
  } else {
    console.log(
      `[sync] No live updates applied (${fallbackCount} kept on safe cached fallback). Catalog unchanged.`
    );
  }
}

main().catch((err) => {
  console.error('[sync] Fatal error:', err);
  process.exit(1);
});
