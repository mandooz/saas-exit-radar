import catalogData from '../data/saas-catalog.json';
import type { SaasTool } from '../types/saas';

export const SAAS_CATALOG: SaasTool[] = catalogData as SaasTool[];

export const CATEGORIES: string[] = Array.from(
  new Set(SAAS_CATALOG.map((tool) => tool.category))
);

export function getToolBySlug(slug: string): SaasTool | undefined {
  return SAAS_CATALOG.find((tool) => tool.slug === slug);
}

export function getToolsByCategory(category: string): SaasTool[] {
  return SAAS_CATALOG.filter((tool) => tool.category === category);
}

export function getRelatedTools(tool: SaasTool, limit = 4): SaasTool[] {
  const sameCategory = SAAS_CATALOG.filter(
    (item) => item.category === tool.category && item.slug !== tool.slug
  );
  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }
  const others = SAAS_CATALOG.filter(
    (item) => item.category !== tool.category && item.slug !== tool.slug
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export function formatStars(stars: number): string {
  if (stars >= 1000) {
    return `${(stars / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(stars);
}
