export interface VpsProviderConfig {
  id: 'hetzner' | 'hostinger' | 'digitalocean';
  name: string;
  tagline: string;
  baseUrl: string;
  affiliateUrl: string;
  affiliateEnabled: boolean;
  badge: string;
  tiers: {
    ramGb: number;
    vcpu: number;
    nvmeGb: number;
    planName: string;
    monthlyUsd: number;
  }[];
}

export interface MonetizationConfig {
  adsense: {
    enabled: boolean;
    publisherId: string;
    slots: {
      topBanner: string;
      midContent: string;
      sidebar: string;
    };
  };
  affiliates: {
    enabled: boolean;
    disclosureText: string;
    providers: VpsProviderConfig[];
  };
}

/**
 * Centralized monetization configuration.
 * All ad networks and affiliate tracking links are cleanly DISABLED by default.
 * Flip `enabled: true` and insert verified IDs/URLs when ready to monetize.
 */
export const MONETIZATION: MonetizationConfig = {
  adsense: {
    enabled: false,
    publisherId: 'ca-pub-0000000000000000',
    slots: {
      topBanner: '0000000001',
      midContent: '0000000002',
      sidebar: '0000000003',
    },
  },
  affiliates: {
    enabled: false,
    disclosureText:
      'Transparent FinOps note: VPS links may earn a referral commission at no extra cost to you when affiliate mode is active.',
    providers: [
      {
        id: 'hetzner',
        name: 'Hetzner Cloud',
        tagline: 'Best raw EUR/USD price-to-performance for EU & US self-hosting',
        baseUrl: 'https://www.hetzner.com/cloud',
        affiliateUrl: 'https://hetzner.cloud/?ref=YOUR_HETZNER_REF',
        affiliateEnabled: false,
        badge: 'Lowest TCO',
        tiers: [
          { ramGb: 4, vcpu: 2, nvmeGb: 40, planName: 'CX22', monthlyUsd: 5 },
          { ramGb: 8, vcpu: 4, nvmeGb: 80, planName: 'CX32', monthlyUsd: 9 },
          { ramGb: 16, vcpu: 8, nvmeGb: 160, planName: 'CX42', monthlyUsd: 19 },
          { ramGb: 32, vcpu: 16, nvmeGb: 320, planName: 'CX52', monthlyUsd: 38 },
        ],
      },
      {
        id: 'hostinger',
        name: 'Hostinger KVM VPS',
        tagline: 'Beginner-friendly Docker templates with global NVMe locations',
        baseUrl: 'https://www.hostinger.com/vps-hosting',
        affiliateUrl: 'https://www.hostinger.com/vps-hosting?ref=YOUR_HOSTINGER_REF',
        affiliateEnabled: false,
        badge: '1-Click Docker',
        tiers: [
          { ramGb: 4, vcpu: 1, nvmeGb: 50, planName: 'KVM 1', monthlyUsd: 6 },
          { ramGb: 8, vcpu: 2, nvmeGb: 100, planName: 'KVM 2', monthlyUsd: 9 },
          { ramGb: 16, vcpu: 4, nvmeGb: 200, planName: 'KVM 4', monthlyUsd: 13 },
          { ramGb: 32, vcpu: 8, nvmeGb: 400, planName: 'KVM 8', monthlyUsd: 24 },
        ],
      },
      {
        id: 'digitalocean',
        name: 'DigitalOcean Droplets',
        tagline: 'Managed snapshots, global regions, and familiar developer DX',
        baseUrl: 'https://www.digitalocean.com/products/droplets',
        affiliateUrl: 'https://m.do.co/c/YOUR_DO_REF',
        affiliateEnabled: false,
        badge: 'Developer Favorite',
        tiers: [
          { ramGb: 4, vcpu: 2, nvmeGb: 80, planName: 'Basic 4GB', monthlyUsd: 24 },
          { ramGb: 8, vcpu: 4, nvmeGb: 160, planName: 'Basic 8GB', monthlyUsd: 48 },
          { ramGb: 16, vcpu: 4, nvmeGb: 320, planName: 'Basic 16GB', monthlyUsd: 96 },
          { ramGb: 32, vcpu: 8, nvmeGb: 640, planName: 'General 32GB', monthlyUsd: 192 },
        ],
      },
    ],
  },
};

export function getProviderUrl(provider: VpsProviderConfig): string {
  if (MONETIZATION.affiliates.enabled && provider.affiliateEnabled && !provider.affiliateUrl.includes('YOUR_')) {
    return provider.affiliateUrl;
  }
  return provider.baseUrl;
}
