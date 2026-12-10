import type { ComponentType } from 'react';
import { Deductiveclouds } from './Deductiveclouds';
import { Getset11 } from './Aislemate';
import { Invictus11 } from './Invictus11';
import { Sciflare } from './Sciflare';

export interface CaseStudyPageProps {
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
  onScrollToY?: (targetY: number) => void;
}

export interface CaseStudyRegistryEntry {
  readonly slug: 'getset11' | 'sciflare' | 'invictus11' | 'deductiveclouds';
  readonly nextSlug: 'getset11' | 'sciflare' | 'invictus11' | 'deductiveclouds';
  readonly Component: ComponentType<CaseStudyPageProps>;
}

export const CASE_STUDY_ENTRIES: readonly CaseStudyRegistryEntry[] = [
  {
    slug: 'getset11',
    nextSlug: 'sciflare',
    Component: Getset11,
  },
  {
    slug: 'sciflare',
    nextSlug: 'invictus11',
    Component: Sciflare,
  },
  {
    slug: 'invictus11',
    nextSlug: 'deductiveclouds',
    Component: Invictus11,
  },
  {
    slug: 'deductiveclouds',
    nextSlug: 'getset11',
    Component: Deductiveclouds,
  },
] as const;

export const CASE_STUDY_SLUGS = CASE_STUDY_ENTRIES.map((entry) => entry.slug);

export function getCaseStudyEntry(slug: string): CaseStudyRegistryEntry {
  return (
    CASE_STUDY_ENTRIES.find((entry) => entry.slug === slug) ??
    CASE_STUDY_ENTRIES[0]
  );
}
