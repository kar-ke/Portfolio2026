import { AISLEMATE_CASE_STUDY } from '../config/aislemateCaseStudy';
import {
  SELECTED_WORK_PROJECTS,
  type ProjectThumbnailVariant,
  type SelectedWorkProject,
} from '../config/portfolio';

export interface RichMetaItem {
  readonly label: string;
  readonly value: string;
}

export interface RichDecisionDetail {
  readonly label: string;
  readonly text: string;
}

export interface RichDesignDecision {
  readonly number: string;
  readonly title: string;
  readonly placeholderLabel: string;
  readonly details: readonly RichDecisionDetail[];
}

export interface RichCaseStudyContent {
  readonly pageTitle: string;
  readonly metadata: readonly RichMetaItem[];
  readonly summary: readonly RichMetaItem[];
  readonly problemStatement: {
    readonly paragraphs: readonly string[];
    readonly hmw: string;
  };
  readonly userResearch: {
    readonly introParagraphs: readonly string[];
    readonly goals: readonly string[];
    readonly qualitative: readonly string[];
    readonly quantitative: readonly string[];
    readonly surveyInsightsIntro: string;
    readonly surveyInsights: readonly string[];
    readonly competitorIntro: string;
    readonly competitors: readonly RichMetaItem[];
    readonly competitorGap: string;
    readonly takeaways: readonly string[];
  };
  readonly uxSolution: {
    readonly paragraphs: readonly string[];
    readonly pillars: readonly string[];
  };
  readonly ideation: {
    readonly subheading: string;
    readonly body: string;
  };
  readonly wireframes: {
    readonly body: string;
  };
  readonly uiDesign: {
    readonly intro: string;
    readonly flows: readonly RichMetaItem[];
    readonly decisions: readonly RichDesignDecision[];
  };
  readonly validation: {
    readonly intro: string;
    readonly metrics: readonly string[];
    readonly nextStep: string;
  };
  readonly whatsNext: readonly string[];
  readonly closingCta: {
    readonly heading: string;
    readonly body: string;
  };
}

export interface CmsCaseStudyRecord extends SelectedWorkProject {
  readonly id: string;
  readonly company: string;
  readonly displayName: string;
  readonly brandMonogram: string;
  readonly brandBgClass: string;
  readonly title: string;
  readonly summary: string;
  readonly highlightBadge: string;
  readonly badges: readonly [string, string];
  readonly ctaLabel: string;
  readonly role: string;
  readonly timeline: string;
  readonly team: string;
  readonly eyebrow: string;
  readonly subtitle: string;
  readonly deliverables: readonly string[];
  readonly caseStudyPoints: readonly string[];
  readonly thumbnailVariant: ProjectThumbnailVariant;
  readonly thumbnailSrc: string;
  readonly thumbnailAlt: string;
  readonly iconSrc?: string;
  readonly lastUpdated: string;
  readonly richContent?: RichCaseStudyContent;
}

export interface CmsCaseStudiesListResponse {
  readonly items: readonly CmsCaseStudyRecord[];
  readonly writable: boolean;
}

export interface CmsCaseStudyCardUpdatePayload {
  readonly displayName: string;
  readonly company: string;
  readonly title: string;
  readonly summary: string;
  readonly ctaLabel: string;
  readonly thumbnailAlt: string;
  readonly thumbnailDataUrl?: string;
  readonly iconDataUrl?: string;
  readonly clearIcon?: boolean;
}

export interface CmsCaseStudyContentUpdatePayload {
  readonly eyebrow: string;
  readonly subtitle: string;
  readonly role: string;
  readonly timeline: string;
  readonly team: string;
  readonly highlightBadge: string;
  readonly summary: string;
  readonly deliverables: readonly string[];
  readonly caseStudyPoints: readonly string[];
  readonly richContent?: RichCaseStudyContent;
}

export function buildDefaultAislemateRichContent(): RichCaseStudyContent {
  return {
    pageTitle: AISLEMATE_CASE_STUDY.title,
    metadata: AISLEMATE_CASE_STUDY.metadata.map((m) => ({ ...m })),
    summary: AISLEMATE_CASE_STUDY.summary.map((s) => ({ ...s })),
    problemStatement: {
      paragraphs: [...AISLEMATE_CASE_STUDY.problemStatement.paragraphs],
      hmw: AISLEMATE_CASE_STUDY.problemStatement.hmw,
    },
    userResearch: {
      introParagraphs: [...AISLEMATE_CASE_STUDY.userResearch.introParagraphs],
      goals: [...AISLEMATE_CASE_STUDY.userResearch.goals],
      qualitative: [...AISLEMATE_CASE_STUDY.userResearch.qualitative],
      quantitative: [...AISLEMATE_CASE_STUDY.userResearch.quantitative],
      surveyInsightsIntro: AISLEMATE_CASE_STUDY.userResearch.surveyInsightsIntro,
      surveyInsights: [...AISLEMATE_CASE_STUDY.userResearch.surveyInsights],
      competitorIntro: AISLEMATE_CASE_STUDY.userResearch.competitorIntro,
      competitors: AISLEMATE_CASE_STUDY.userResearch.competitors.map((c) => ({ ...c })),
      competitorGap: AISLEMATE_CASE_STUDY.userResearch.competitorGap,
      takeaways: [...AISLEMATE_CASE_STUDY.userResearch.takeaways],
    },
    uxSolution: {
      paragraphs: [...AISLEMATE_CASE_STUDY.uxSolution.paragraphs],
      pillars: [...AISLEMATE_CASE_STUDY.uxSolution.pillars],
    },
    ideation: {
      subheading: AISLEMATE_CASE_STUDY.ideation.subheading,
      body: AISLEMATE_CASE_STUDY.ideation.body,
    },
    wireframes: {
      body: AISLEMATE_CASE_STUDY.wireframes.body,
    },
    uiDesign: {
      intro: AISLEMATE_CASE_STUDY.uiDesign.intro,
      flows: AISLEMATE_CASE_STUDY.uiDesign.flows.map((f) => ({ ...f })),
      decisions: AISLEMATE_CASE_STUDY.uiDesign.decisions.map((d) => ({
        number: d.number,
        title: d.title,
        placeholderLabel: d.placeholderLabel,
        details: d.details.map((det) => ({ ...det })),
      })),
    },
    validation: {
      intro: AISLEMATE_CASE_STUDY.validation.intro,
      metrics: [...AISLEMATE_CASE_STUDY.validation.metrics],
      nextStep: AISLEMATE_CASE_STUDY.validation.nextStep,
    },
    whatsNext: [...AISLEMATE_CASE_STUDY.whatsNext],
    closingCta: {
      heading: AISLEMATE_CASE_STUDY.closingCta.heading,
      body: AISLEMATE_CASE_STUDY.closingCta.body,
    },
  };
}

export function buildDefaultCaseStudyRecords(
  seedTimestamp = '2026-12-02T08:00:00.000Z',
): CmsCaseStudyRecord[] {
  return SELECTED_WORK_PROJECTS.map((project, index) => ({
    ...project,
    badges: [project.badges[0], project.badges[1]] as const,
    deliverables: [...project.deliverables],
    caseStudyPoints: [...project.caseStudyPoints],
    lastUpdated: seedTimestamp,
    ...(index === 0 ? { richContent: buildDefaultAislemateRichContent() } : {}),
  }));
}
