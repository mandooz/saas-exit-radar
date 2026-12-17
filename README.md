# SaaS Exit Radar

**Subscription Bleed Calculator & 1-Click Self-Hosted Docker Exit Blueprint Generator** built with Astro 5 static generation.

## Features
- **22 Verified SaaS &rarr; Open-Source Self-Hosted Replacements** (`src/data/saas-catalog.json`) with realistic pricing, RAM/CPU budgets, shared DB dependency flags, migration difficulty scores, side-by-side comparisons, and FAQs.
- **Interactive FinOps Bleed Calculator** (`/` and `/stack-builder`):
  - Team size (`1–200` seats) and expected annual vendor price hike (`0–25%`, default `8%`).
  - Live monthly cost, annual run rate, compounded 3-year SaaS bleed, 3-year net savings, and engineering-adjusted payback days.
  - Automated VPS right-sizing (+25% RAM headroom, shared PostgreSQL 16 & Redis 7 only when required).
- **1-Click Production Blueprint Generator**:
  - Dynamically generates `docker-compose.yml`, `.env.example`, and automatic-HTTPS `Caddyfile` with Copy & Download controls.
- **High-Intent Static SEO Pages**: `/replace/[slug]` for every tool with `FAQPage`, `SoftwareApplication`, and `BreadcrumbList` JSON-LD (zero fake ratings).
- **100% Automated Weekly Pipeline**: `.github/workflows/weekly-update.yml` syncs GitHub star counts & latest releases every Monday at 06:30 UTC, validates dataset health, builds, and commits updates automatically.

## Commands
```bash
npm install
npm run verify   # Validate catalog integrity, docker images & pricing
npm run sync     # Refresh GitHub stars & releases (optional GITHUB_TOKEN)
npm run build    # astro check && astro build
npm run dev      # Start local Astro dev server
```

## Monetization Config
AdSense and VPS affiliate links are centrally managed in `src/config/monetization.ts` and **disabled by default**. Flip `enabled: true` and supply verified publisher/referral IDs when ready.
