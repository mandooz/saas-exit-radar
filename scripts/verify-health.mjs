import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'src/data/saas-catalog.json');

const SLUG_RE = /^[a-z0-9-]+$/;
const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const DOCKER_IMAGE_RE = /^([a-z0-9.-]+(?::[0-9]+)?\/)?[a-z0-9._/-]+:[a-zA-Z0-9._-]+$/;
const SECRET_LEAK_RE = /(sk_live_|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})/;

async function verifyRequiredFiles(errors) {
  const requiredFiles = [
    'public/robots.txt',
    'public/ads.txt',
    'src/config/monetization.ts',
    'src/config/site.ts',
    'src/lib/calculator.ts',
    'src/lib/blueprint.ts',
  ];

  for (const rel of requiredFiles) {
    try {
      await fs.access(path.join(ROOT, rel));
    } catch {
      errors.push(`Missing required file: ${rel}`);
    }
  }
}

async function main() {
  const errors = [];
  await verifyRequiredFiles(errors);

  const raw = await fs.readFile(CATALOG_PATH, 'utf8');
  let catalog;
  try {
    catalog = JSON.parse(raw);
  } catch (err) {
    console.error(`[verify] Invalid JSON in saas-catalog.json: ${err.message}`);
    process.exit(1);
  }

  if (!Array.isArray(catalog)) {
    errors.push('saas-catalog.json root must be an array.');
  } else {
    if (catalog.length < 20) {
      errors.push(`Catalog must contain at least 20 SaaS tools; found ${catalog.length}.`);
    }

    const seenSlugs = new Set();
    const seenSubdomains = new Set();
    const seenRepos = new Set();

    catalog.forEach((tool, idx) => {
      const label = tool?.slug ? `[${tool.slug}]` : `[index ${idx}]`;

      if (typeof tool.slug !== 'string' || !SLUG_RE.test(tool.slug)) {
        errors.push(`${label} invalid slug: ${tool.slug}`);
      } else if (seenSlugs.has(tool.slug)) {
        errors.push(`${label} duplicate slug detected.`);
      } else {
        seenSlugs.add(tool.slug);
      }

      if (typeof tool.subdomain !== 'string' || !SLUG_RE.test(tool.subdomain)) {
        errors.push(`${label} invalid subdomain: ${tool.subdomain}`);
      } else if (seenSubdomains.has(tool.subdomain)) {
        errors.push(`${label} duplicate subdomain: ${tool.subdomain}`);
      } else {
        seenSubdomains.add(tool.subdomain);
      }

      if (typeof tool.ossRepo !== 'string' || !REPO_RE.test(tool.ossRepo)) {
        errors.push(`${label} invalid GitHub ossRepo: ${tool.ossRepo}`);
      } else if (seenRepos.has(tool.ossRepo.toLowerCase())) {
        errors.push(`${label} duplicate ossRepo: ${tool.ossRepo}`);
      } else {
        seenRepos.add(tool.ossRepo.toLowerCase());
      }

      if (typeof tool.saasName !== 'string' || tool.saasName.trim().length < 2) {
        errors.push(`${label} missing saasName.`);
      }
      if (typeof tool.ossName !== 'string' || tool.ossName.trim().length < 2) {
        errors.push(`${label} missing ossName.`);
      }
      if (typeof tool.category !== 'string' || tool.category.trim().length < 2) {
        errors.push(`${label} missing category.`);
      }
      if (typeof tool.ossLicense !== 'string' || tool.ossLicense.trim().length < 2) {
        errors.push(`${label} missing ossLicense.`);
      }

      if (tool.billingModel !== 'per-seat' && tool.billingModel !== 'flat-tier') {
        errors.push(`${label} invalid billingModel: ${tool.billingModel}`);
      }

      if (
        typeof tool.pricePerSeatMonthly !== 'number' ||
        !Number.isFinite(tool.pricePerSeatMonthly) ||
        tool.pricePerSeatMonthly < 0
      ) {
        errors.push(`${label} invalid pricePerSeatMonthly: ${tool.pricePerSeatMonthly}`);
      }
      if (
        typeof tool.baseMonthly !== 'number' ||
        !Number.isFinite(tool.baseMonthly) ||
        tool.baseMonthly < 0
      ) {
        errors.push(`${label} invalid baseMonthly: ${tool.baseMonthly}`);
      }
      if (tool.billingModel === 'per-seat' && tool.pricePerSeatMonthly <= 0) {
        errors.push(`${label} per-seat billingModel must have pricePerSeatMonthly > 0.`);
      }
      if (tool.billingModel === 'flat-tier' && tool.baseMonthly <= 0) {
        errors.push(`${label} flat-tier billingModel must have baseMonthly > 0.`);
      }
      if (
        typeof tool.annualHikePct !== 'number' ||
        tool.annualHikePct < 0 ||
        tool.annualHikePct > 50
      ) {
        errors.push(`${label} invalid annualHikePct: ${tool.annualHikePct}`);
      }

      if (typeof tool.dockerImage !== 'string' || !DOCKER_IMAGE_RE.test(tool.dockerImage)) {
        errors.push(`${label} invalid dockerImage: ${tool.dockerImage}`);
      }
      if (
        typeof tool.dockerPort !== 'number' ||
        !Number.isInteger(tool.dockerPort) ||
        tool.dockerPort < 1 ||
        tool.dockerPort > 65535
      ) {
        errors.push(`${label} invalid dockerPort: ${tool.dockerPort}`);
      }

      if (typeof tool.ramMb !== 'number' || tool.ramMb < 32 || tool.ramMb > 32768) {
        errors.push(`${label} invalid ramMb: ${tool.ramMb}`);
      }
      if (typeof tool.cpuCores !== 'number' || tool.cpuCores <= 0 || tool.cpuCores > 32) {
        errors.push(`${label} invalid cpuCores: ${tool.cpuCores}`);
      }
      if (typeof tool.needsPostgres !== 'boolean' || typeof tool.needsRedis !== 'boolean') {
        errors.push(`${label} needsPostgres and needsRedis must be booleans.`);
      }
      if (
        typeof tool.migrationDifficulty !== 'number' ||
        !Number.isInteger(tool.migrationDifficulty) ||
        tool.migrationDifficulty < 1 ||
        tool.migrationDifficulty > 10
      ) {
        errors.push(`${label} migrationDifficulty must be integer 1..10.`);
      }

      if (!Array.isArray(tool.envVars) || tool.envVars.length === 0) {
        errors.push(`${label} envVars must be a non-empty array.`);
      } else {
        for (const envStr of tool.envVars) {
          if (typeof envStr !== 'string' || !envStr.includes('=')) {
            errors.push(`${label} invalid envVar entry: ${envStr}`);
          }
          if (SECRET_LEAK_RE.test(envStr)) {
            errors.push(`${label} potential real secret detected in envVars.`);
          }
        }
      }

      if (!Array.isArray(tool.migrationSteps) || tool.migrationSteps.length < 3) {
        errors.push(`${label} must have at least 3 migrationSteps.`);
      }
      if (!Array.isArray(tool.comparisonPoints) || tool.comparisonPoints.length < 3) {
        errors.push(`${label} must have at least 3 comparisonPoints.`);
      }
      if (!Array.isArray(tool.faqs) || tool.faqs.length < 2) {
        errors.push(`${label} must have at least 2 FAQs.`);
      }

      if (typeof tool.stars !== 'number' || !Number.isFinite(tool.stars) || tool.stars < 0) {
        errors.push(`${label} invalid stars count: ${tool.stars}`);
      }
      if (typeof tool.latestVersion !== 'string' || tool.latestVersion.trim().length === 0) {
        errors.push(`${label} missing latestVersion.`);
      }
      if (typeof tool.lastSyncedAt !== 'string' || Number.isNaN(Date.parse(tool.lastSyncedAt))) {
        errors.push(`${label} invalid lastSyncedAt timestamp: ${tool.lastSyncedAt}`);
      }
    });
  }

  if (errors.length > 0) {
    console.error(`[verify] FAILED with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[verify] PASS: ${catalog.length} tools validated — 0 duplicates, valid Docker images, valid pricing & schemas.`
  );
}

main().catch((err) => {
  console.error('[verify] Unexpected error:', err);
  process.exit(1);
});
