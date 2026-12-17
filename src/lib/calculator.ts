import { MONETIZATION, getProviderUrl } from '../config/monetization';
import type { BleedCalculation, SaasTool, VpsRecommendation } from '../types/saas';

const BASE_OS_CADDY_RAM_MB = 384;
const BASE_OS_CADDY_CPU = 0.25;
const SHARED_POSTGRES_RAM_MB = 512;
const SHARED_POSTGRES_CPU = 0.35;
const SHARED_REDIS_RAM_MB = 192;
const SHARED_REDIS_CPU = 0.15;
const SAFETY_HEADROOM_MULTIPLIER = 1.25;
const MIGRATION_HOURLY_RATE_USD = 65;

export function calculateToolMonthlyCost(tool: SaasTool, teamSize: number): number {
  const clampedSeats = Math.max(1, Math.min(200, Math.round(teamSize)));
  if (tool.billingModel === 'per-seat') {
    return tool.baseMonthly + tool.pricePerSeatMonthly * clampedSeats;
  }
  return tool.baseMonthly;
}

export function recommendVps(
  requiredRamMb: number,
  requiredCpuCores: number
): VpsRecommendation {
  if (requiredRamMb <= 0) {
    return {
      tierRamGb: 0,
      tierVcpu: 0,
      requiredRamMb: 0,
      requiredCpuCores: 0,
      baselineMonthlyUsd: 0,
      providers: [],
    };
  }

  const targetRamGb = Math.max(4, requiredRamMb / 1024);
  const targetVcpu = Math.max(1, Math.ceil(requiredCpuCores));

  const providers = MONETIZATION.affiliates.providers.map((provider) => {
    const matchedTier =
      provider.tiers.find(
        (tier) => tier.ramGb >= targetRamGb && tier.vcpu >= Math.min(targetVcpu, 8)
      ) ?? provider.tiers[provider.tiers.length - 1];

    const nodeCount =
      targetRamGb > matchedTier.ramGb
        ? Math.ceil(targetRamGb / matchedTier.ramGb)
        : 1;

    return {
      id: provider.id,
      name: provider.name,
      badge: provider.badge,
      planName: nodeCount > 1 ? `${nodeCount}x ${matchedTier.planName}` : matchedTier.planName,
      ramGb: matchedTier.ramGb * nodeCount,
      vcpu: matchedTier.vcpu * nodeCount,
      nvmeGb: matchedTier.nvmeGb * nodeCount,
      monthlyUsd: matchedTier.monthlyUsd * nodeCount,
      url: getProviderUrl(provider),
    };
  });

  const cheapest = providers.reduce((min, item) =>
    item.monthlyUsd < min.monthlyUsd ? item : min
  );

  return {
    tierRamGb: cheapest.ramGb,
    tierVcpu: cheapest.vcpu,
    requiredRamMb: Math.round(requiredRamMb),
    requiredCpuCores: Number(requiredCpuCores.toFixed(2)),
    baselineMonthlyUsd: cheapest.monthlyUsd,
    providers,
  };
}

export function calculateBleed(
  selectedTools: SaasTool[],
  teamSize: number,
  annualHikePct: number
): BleedCalculation {
  const clampedSeats = Math.max(1, Math.min(200, Math.round(teamSize)));
  const clampedHike = Math.max(0, Math.min(35, annualHikePct));

  if (selectedTools.length === 0) {
    return {
      selectedTools: [],
      teamSize: clampedSeats,
      annualHikePct: clampedHike,
      currentMonthlyUsd: 0,
      currentAnnualUsd: 0,
      year1SaasUsd: 0,
      year2SaasUsd: 0,
      year3SaasUsd: 0,
      threeYearSaasBleedUsd: 0,
      vpsMonthlyUsd: 0,
      threeYearSelfHostUsd: 0,
      threeYearNetSavingsUsd: 0,
      paybackDays: 0,
      avgMigrationDifficulty: 0,
      totalRamMb: 0,
      totalCpuCores: 0,
      needsPostgres: false,
      needsRedis: false,
      vpsRecommendation: recommendVps(0, 0),
    };
  }

  const currentMonthlyUsd = selectedTools.reduce(
    (sum, tool) => sum + calculateToolMonthlyCost(tool, clampedSeats),
    0
  );
  const currentAnnualUsd = currentMonthlyUsd * 12;

  const rate = clampedHike / 100;
  const year1SaasUsd = currentAnnualUsd;
  const year2SaasUsd = currentAnnualUsd * (1 + rate);
  const year3SaasUsd = currentAnnualUsd * Math.pow(1 + rate, 2);
  const threeYearSaasBleedUsd = year1SaasUsd + year2SaasUsd + year3SaasUsd;

  const needsPostgres = selectedTools.some((t) => t.needsPostgres);
  const needsRedis = selectedTools.some((t) => t.needsRedis);

  const rawRamMb =
    BASE_OS_CADDY_RAM_MB +
    (needsPostgres ? SHARED_POSTGRES_RAM_MB : 0) +
    (needsRedis ? SHARED_REDIS_RAM_MB : 0) +
    selectedTools.reduce((sum, t) => sum + t.ramMb, 0);

  const rawCpuCores =
    BASE_OS_CADDY_CPU +
    (needsPostgres ? SHARED_POSTGRES_CPU : 0) +
    (needsRedis ? SHARED_REDIS_CPU : 0) +
    selectedTools.reduce((sum, t) => sum + t.cpuCores, 0);

  const totalRamMb = Math.round(rawRamMb * SAFETY_HEADROOM_MULTIPLIER);
  const totalCpuCores = Number((rawCpuCores * SAFETY_HEADROOM_MULTIPLIER).toFixed(2));

  const vpsRecommendation = recommendVps(totalRamMb, totalCpuCores);
  const vpsMonthlyUsd = vpsRecommendation.baselineMonthlyUsd;
  const threeYearSelfHostUsd = vpsMonthlyUsd * 36;
  const threeYearNetSavingsUsd = Math.max(0, threeYearSaasBleedUsd - threeYearSelfHostUsd);

  const avgMigrationDifficulty = Number(
    (
      selectedTools.reduce((sum, t) => sum + t.migrationDifficulty, 0) /
      selectedTools.length
    ).toFixed(1)
  );

  // Payback calculation: initial setup effort (1.25h per difficulty point per tool @ $65/hr) + 1st month VPS + $12 domain
  const estimatedMigrationHours = selectedTools.reduce(
    (sum, t) => sum + t.migrationDifficulty * 1.15,
    0
  );
  const oneTimeMigrationCostUsd =
    estimatedMigrationHours * MIGRATION_HOURLY_RATE_USD + vpsMonthlyUsd + 12;
  const netMonthlySavingsUsd = currentMonthlyUsd - vpsMonthlyUsd;
  const paybackDays =
    netMonthlySavingsUsd > 0
      ? Math.max(1, Math.ceil((oneTimeMigrationCostUsd / netMonthlySavingsUsd) * 30))
      : 0;

  return {
    selectedTools,
    teamSize: clampedSeats,
    annualHikePct: clampedHike,
    currentMonthlyUsd: Number(currentMonthlyUsd.toFixed(2)),
    currentAnnualUsd: Number(currentAnnualUsd.toFixed(2)),
    year1SaasUsd: Number(year1SaasUsd.toFixed(2)),
    year2SaasUsd: Number(year2SaasUsd.toFixed(2)),
    year3SaasUsd: Number(year3SaasUsd.toFixed(2)),
    threeYearSaasBleedUsd: Number(threeYearSaasBleedUsd.toFixed(2)),
    vpsMonthlyUsd,
    threeYearSelfHostUsd,
    threeYearNetSavingsUsd: Number(threeYearNetSavingsUsd.toFixed(2)),
    paybackDays,
    avgMigrationDifficulty,
    totalRamMb,
    totalCpuCores,
    needsPostgres,
    needsRedis,
    vpsRecommendation,
  };
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatUsdPrecise(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
