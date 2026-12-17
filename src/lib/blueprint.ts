import type { GeneratedBlueprint, SaasTool } from '../types/saas';

function sanitizeServiceName(tool: SaasTool): string {
  const map: Record<string, string> = {
    slack: 'mattermost',
    notion: 'outline',
    zapier: 'n8n',
    airtable: 'nocodb',
    calendly: 'calcom',
    mixpanel: 'umami',
    'google-analytics': 'plausible',
    mailchimp: 'listmonk',
    typeform: 'formbricks',
    intercom: 'chatwoot',
    dropbox: 'nextcloud',
    docusign: 'docuseal',
    retool: 'appsmith',
    sentry: 'glitchtip',
    linear: 'plane',
    bitly: 'shlink',
    loom: 'peertube',
    hubspot: 'twenty',
    auth0: 'authentik',
    datadog: 'uptime-kuma',
    figma: 'penpot',
    '1password': 'vaultwarden',
  };
  return (
    map[tool.slug] ??
    tool.ossName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

function sanitizeEnvPrefix(serviceName: string): string {
  return serviceName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function sanitizeDomain(domain: string): string {
  const cleaned = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9.-]/g, '');
  return cleaned.length > 0 && cleaned.includes('.') ? cleaned : 'exit.example.com';
}

function getPostgresDbName(tool: SaasTool): string {
  return sanitizeServiceName(tool).replace(/-/g, '_');
}

export function generateBlueprint(
  selectedTools: SaasTool[],
  rawBaseDomain = 'exit.example.com'
): GeneratedBlueprint {
  const baseDomain = sanitizeDomain(rawBaseDomain);

  if (selectedTools.length === 0) {
    return {
      dockerCompose: '# Select at least one SaaS tool above to generate your docker-compose.yml blueprint.\n',
      envExample: '# Select at least one SaaS tool above to generate your .env.example file.\n',
      caddyfile: '# Select at least one SaaS tool above to generate your automatic-HTTPS Caddyfile.\n',
    };
  }

  const needsPostgres = selectedTools.some((t) => t.needsPostgres);
  const needsRedis = selectedTools.some((t) => t.needsRedis);
  const postgresDbs = selectedTools
    .filter((t) => t.needsPostgres)
    .map((t) => getPostgresDbName(t));

  const composeLines: string[] = [];
  const envLines: string[] = [];
  const caddyLines: string[] = [];
  const namedVolumes: string[] = ['caddy_data', 'caddy_config'];

  // Header comments
  composeLines.push('# =============================================================================');
  composeLines.push('# SaaS Exit Radar — Self-Hosted Exit Blueprint (docker-compose.yml)');
  composeLines.push(`# Replaces: ${selectedTools.map((t) => `${t.saasName} -> ${t.ossName}`).join(', ')}`);
  composeLines.push('# Quick start:');
  composeLines.push('#   1. cp .env.example .env  (replace every CHANGE_ME_* value with strong secrets)');
  composeLines.push('#   2. Point DNS A records for subdomains below to your VPS public IP');
  composeLines.push('#   3. docker compose up -d');
  composeLines.push('# =============================================================================');
  composeLines.push('');
  composeLines.push('networks:');
  composeLines.push('  exit_net:');
  composeLines.push('    driver: bridge');
  composeLines.push('');
  composeLines.push('services:');

  // Caddy Reverse Proxy (Automatic HTTPS via Let's Encrypt)
  composeLines.push('  caddy:');
  composeLines.push('    image: caddy:2-alpine');
  composeLines.push('    restart: unless-stopped');
  composeLines.push('    ports:');
  composeLines.push('      - "80:80"');
  composeLines.push('      - "443:443"');
  composeLines.push('      - "443:443/udp"');
  composeLines.push('    environment:');
  composeLines.push('      BASE_DOMAIN: ${BASE_DOMAIN}');
  composeLines.push('      ACME_EMAIL: ${ACME_EMAIL}');
  composeLines.push('    volumes:');
  composeLines.push('      - ./Caddyfile:/etc/caddy/Caddyfile:ro');
  composeLines.push('      - caddy_data:/data');
  composeLines.push('      - caddy_config:/config');
  composeLines.push('    networks:');
  composeLines.push('      - exit_net');
  composeLines.push('');

  // Shared PostgreSQL (only if needed)
  if (needsPostgres) {
    namedVolumes.push('postgres_data');
    composeLines.push('  # Shared PostgreSQL 16 instance for stateful services');
    composeLines.push(`  # Create databases on first boot: ${postgresDbs.join(', ')}`);
    composeLines.push('  postgres:');
    composeLines.push('    image: postgres:16-alpine');
    composeLines.push('    restart: unless-stopped');
    composeLines.push('    environment:');
    composeLines.push('      POSTGRES_USER: postgres');
    composeLines.push('      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}');
    composeLines.push('      POSTGRES_DB: postgres');
    composeLines.push('    volumes:');
    composeLines.push('      - postgres_data:/var/lib/postgresql/data');
    composeLines.push('    healthcheck:');
    composeLines.push('      test: ["CMD-SHELL", "pg_isready -U postgres"]');
    composeLines.push('      interval: 10s');
    composeLines.push('      timeout: 5s');
    composeLines.push('      retries: 5');
    composeLines.push('    networks:');
    composeLines.push('      - exit_net');
    composeLines.push('');
  }

  // Shared Redis (only if needed)
  if (needsRedis) {
    namedVolumes.push('redis_data');
    composeLines.push('  # Shared Redis 7 cache & background queue broker');
    composeLines.push('  redis:');
    composeLines.push('    image: redis:7-alpine');
    composeLines.push('    restart: unless-stopped');
    composeLines.push('    command: ["redis-server", "--appendonly", "yes"]');
    composeLines.push('    volumes:');
    composeLines.push('      - redis_data:/data');
    composeLines.push('    healthcheck:');
    composeLines.push('      test: ["CMD", "redis-cli", "ping"]');
    composeLines.push('      interval: 10s');
    composeLines.push('      timeout: 5s');
    composeLines.push('      retries: 5');
    composeLines.push('    networks:');
    composeLines.push('      - exit_net');
    composeLines.push('');
  }

  // Global .env.example header
  envLines.push('# =============================================================================');
  envLines.push('# SaaS Exit Radar — Environment Blueprint (.env.example)');
  envLines.push('# Copy to .env and replace all CHANGE_ME_* placeholders before running compose.');
  envLines.push('# Tip: generate random hex keys with `openssl rand -hex 32`');
  envLines.push('# =============================================================================');
  envLines.push('');
  envLines.push('# --- Global Domain & TLS ---');
  envLines.push(`BASE_DOMAIN=${baseDomain}`);
  envLines.push(`ACME_EMAIL=ops@${baseDomain}`);
  envLines.push('TZ=UTC');
  if (needsPostgres) {
    envLines.push('');
    envLines.push('# --- Shared PostgreSQL ---');
    envLines.push('POSTGRES_PASSWORD=CHANGE_ME_STRONG_POSTGRES_PASSWORD');
    envLines.push(`# Databases to initialize inside Postgres: ${postgresDbs.join(', ')}`);
  }

  // Caddyfile header
  caddyLines.push('# =============================================================================');
  caddyLines.push('# SaaS Exit Radar — Automatic HTTPS Reverse Proxy (Caddyfile)');
  caddyLines.push('# Caddy automatically provisions & renews Let\'s Encrypt TLS certificates.');
  caddyLines.push('# =============================================================================');
  caddyLines.push('');
  caddyLines.push('{');
  caddyLines.push('    email {$ACME_EMAIL}');
  caddyLines.push('}');
  caddyLines.push('');
  caddyLines.push('(security_headers) {');
  caddyLines.push('    header {');
  caddyLines.push('        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"');
  caddyLines.push('        X-Content-Type-Options "nosniff"');
  caddyLines.push('        Referrer-Policy "strict-origin-when-cross-origin"');
  caddyLines.push('        -Server');
  caddyLines.push('    }');
  caddyLines.push('}');
  caddyLines.push('');

  // Render each selected tool
  for (const tool of selectedTools) {
    const svc = sanitizeServiceName(tool);
    const prefix = sanitizeEnvPrefix(svc);

    composeLines.push(`  # ${tool.ossName} (replaces ${tool.saasName} — ${tool.ossLicense})`);
    composeLines.push(`  ${svc}:`);
    composeLines.push(`    image: ${tool.dockerImage}`);
    composeLines.push('    restart: unless-stopped');

    if (tool.needsPostgres || tool.needsRedis) {
      composeLines.push('    depends_on:');
      if (tool.needsPostgres) {
        composeLines.push('      postgres:');
        composeLines.push('        condition: service_healthy');
      }
      if (tool.needsRedis) {
        composeLines.push('      redis:');
        composeLines.push('        condition: service_healthy');
      }
    }

    const secretEntriesForEnv: string[] = [];
    if (tool.envVars.length > 0) {
      composeLines.push('    environment:');
      for (const rawEnv of tool.envVars) {
        const eqIndex = rawEnv.indexOf('=');
        if (eqIndex === -1) continue;
        const key = rawEnv.slice(0, eqIndex);
        const value = rawEnv.slice(eqIndex + 1);

        if (value.includes('CHANGE_ME_')) {
          const scopedEnvKey = key.startsWith(prefix) ? key : `${prefix}_${key}`;
          composeLines.push(`      ${key}: \${${scopedEnvKey}}`);
          secretEntriesForEnv.push(`${scopedEnvKey}=${value}`);
        } else {
          composeLines.push(`      ${key}: "${value}"`);
        }
      }
    }

    if (secretEntriesForEnv.length > 0) {
      envLines.push('');
      envLines.push(`# --- ${tool.ossName} (replaces ${tool.saasName}) ---`);
      for (const line of secretEntriesForEnv) {
        envLines.push(line);
      }
    }

    if (tool.volumes.length > 0) {
      composeLines.push('    volumes:');
      for (const vol of tool.volumes) {
        composeLines.push(`      - ${vol}`);
        const volName = vol.split(':')[0];
        if (volName && !volName.startsWith('.') && !volName.startsWith('/') && !namedVolumes.includes(volName)) {
          namedVolumes.push(volName);
        }
      }
    }

    composeLines.push('    networks:');
    composeLines.push('      - exit_net');
    composeLines.push('');

    // Caddy route block
    caddyLines.push(`# ${tool.ossName} (replaces ${tool.saasName})`);
    caddyLines.push(`${tool.subdomain}.{$BASE_DOMAIN} {`);
    caddyLines.push('    import security_headers');
    caddyLines.push('    encode zstd gzip');
    caddyLines.push(`    reverse_proxy ${svc}:${tool.dockerPort}`);
    caddyLines.push('}');
    caddyLines.push('');
  }

  // Named volumes footer
  composeLines.push('volumes:');
  for (const vol of namedVolumes) {
    composeLines.push(`  ${vol}:`);
  }
  composeLines.push('');

  return {
    dockerCompose: composeLines.join('\n'),
    envExample: `${envLines.join('\n')}\n`,
    caddyfile: caddyLines.join('\n'),
  };
}
