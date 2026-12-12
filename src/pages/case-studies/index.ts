import type { ComponentType } from 'react';
import { Deductiveclouds } from './KanakkuPos';
import { Getset11 } from './Aislemate';
import { ApiDashboard } from './ApiDashboard';
import { Sciflare } from './Getset11';

export interface CaseStudyPageProps {
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
  onScrollToY?: (targetY: number) => void;
}

export type CaseStudySlug =
  | 'aislemate'
  | 'getset11'
  | 'api-dashboard'
  | 'kanakku-pos';

export interface CaseStudyRegistryEntry {
  readonly slug: CaseStudySlug;
  readonly nextSlug: CaseStudySlug;
  readonly Component: ComponentType<CaseStudyPageProps>;
}

export const CASE_STUDY_ENTRIES: readonly CaseStudyRegistryEntry[] = [
  {
    slug: 'aislemate',
    nextSlug: 'getset11',
    Component: Getset11,
  },
  {
    slug: 'getset11',
    nextSlug: 'api-dashboard',
    Component: Sciflare,
  },
  {
    slug: 'api-dashboard',
    nextSlug: 'kanakku-pos',
    Component: ApiDashboard,
  },
  {
    slug: 'kanakku-pos',
    nextSlug: 'aislemate',
    Component: Deductiveclouds,
  },
] as const;

export const CASE_STUDY_REDIRECTS: Readonly<Record<string, CaseStudySlug>> = {
  sciflare: 'getset11',
  apidashboard: 'api-dashboard',
  invictus11: 'api-dashboard',
  deductiveclouds: 'kanakku-pos',
};

export const CASE_STUDY_SLUGS = CASE_STUDY_ENTRIES.map((entry) => entry.slug);

export function getCaseStudyEntry(slug: string): CaseStudyRegistryEntry {
  const resolvedSlug = CASE_STUDY_REDIRECTS[slug] ?? slug;
  return (
    CASE_STUDY_ENTRIES.find((entry) => entry.slug === resolvedSlug) ??
    CASE_STUDY_ENTRIES[0]
  );
}
