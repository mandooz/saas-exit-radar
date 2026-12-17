export type BillingModel = 'per-seat' | 'flat-tier';

export interface ComparisonPoint {
  feature: string;
  saas: string;
  oss: string;
}

export interface ToolFaq {
  question: string;
  answer: string;
}

export interface SaasTool {
  slug: string;
  saasName: string;
  saasTierNote: string;
  category: string;
  pricePerSeatMonthly: number;
  baseMonthly: number;
  billingModel: BillingModel;
  annualHikePct: number;
  ossName: string;
  ossAltNote?: string;
  ossRepo: string;
  ossLicense: string;
  dockerImage: string;
  dockerPort: number;
  subdomain: string;
  ramMb: number;
  cpuCores: number;
  needsPostgres: boolean;
  needsRedis: boolean;
  migrationDifficulty: number;
  migrationSummary: string;
  migrationNotes: string;
  migrationSteps: string[];
  comparisonPoints: ComparisonPoint[];
  faqs: ToolFaq[];
  envVars: string[];
  volumes: string[];
  stars: number;
  latestVersion: string;
  lastSyncedAt: string;
}

export interface VpsRecommendation {
  tierRamGb: number;
  tierVcpu: number;
  requiredRamMb: number;
  requiredCpuCores: number;
  baselineMonthlyUsd: number;
  providers: {
    id: string;
    name: string;
    badge: string;
    planName: string;
    ramGb: number;
    vcpu: number;
    nvmeGb: number;
    monthlyUsd: number;
    url: string;
  }[];
}

export interface BleedCalculation {
  selectedTools: SaasTool[];
  teamSize: number;
  annualHikePct: number;
  currentMonthlyUsd: number;
  currentAnnualUsd: number;
  year1SaasUsd: number;
  year2SaasUsd: number;
  year3SaasUsd: number;
  threeYearSaasBleedUsd: number;
  vpsMonthlyUsd: number;
  threeYearSelfHostUsd: number;
  threeYearNetSavingsUsd: number;
  paybackDays: number;
  avgMigrationDifficulty: number;
  totalRamMb: number;
  totalCpuCores: number;
  needsPostgres: boolean;
  needsRedis: boolean;
  vpsRecommendation: VpsRecommendation;
}

export interface GeneratedBlueprint {
  dockerCompose: string;
  envExample: string;
  caddyfile: string;
}
