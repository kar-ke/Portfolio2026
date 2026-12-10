import { memo, useCallback } from 'react';
import { preloadImageAsset } from '../../utils/imagePreloader';
import { TransitionReveal } from '../transition/TransitionReveal';
import { PixelWipeButton } from '../work/PixelWipeButton';
import { ProjectThumbnailFrame } from '../work/ProjectThumbnails';

export type ProjectThumbnailVariant =
  | 'getset11'
  | 'sciflare'
  | 'invictus11'
  | 'deductiveclouds';

export interface SelectedWorkProject {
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
  readonly thumbnailVariant: ProjectThumbnailVariant;
  readonly thumbnailSrc: string;
  readonly thumbnailAlt: string;
  readonly iconSrc?: string;
}

export const SELECTED_WORK_PROJECTS: readonly SelectedWorkProject[] = [
  {
    id: 'getset11',
    company: 'AISLEMATE',
    displayName: 'Aislemate',
    brandMonogram: 'AM',
    brandBgClass: 'bg-[#111827] text-white',
    iconSrc: '/assets/aistudio/aislemate_fevicon_8f83cfec.webp',
    title: 'Turning grocery lists into aisle routes & one-tap checkout',
    summary:
      'Grounded in research with 60+ shoppers, I designed an in-store companion that eliminates blind aisle hunting and checkout queues—turning any shopping list into a live aisle-by-aisle route, building your bill as you scan, and letting you pay in one tap.',
    highlightBadge: '60+ Shoppers Researched · 3 End-to-End Flows',
    badges: ['60+ Shoppers Researched', '3 End-to-End Flows'],
    ctaLabel: 'View case study',
    thumbnailVariant: 'getset11',
    thumbnailSrc: '/assets/aistudio/aislemate_thumbnail_70114150.webp',
    thumbnailAlt: 'Aislemate smart grocery shopping mobile app showcase',
  },
  {
    id: 'sciflare',
    company: 'SCIFLARE',
    displayName: 'Sciflare',
    brandMonogram: 'SF',
    brandBgClass: 'bg-[#5B47E0] text-white',
    title: 'Sports API monitoring & white-label fantasy suite',
    summary:
      'Redesigned the company brand, website, and positioning while crafting white-label fantasy sports products (Krazy11, Scorecard) across web and mobile. Introduced an API monitoring dashboard that boosted B2B client retention.',
    highlightBadge: '+20% Client Retention · 4 Inbound Clients',
    badges: ['+20% Client Retention', '4 Inbound Clients'],
    ctaLabel: 'View case study',
    thumbnailVariant: 'sciflare',
    thumbnailSrc: '/assets/aistudio/img_2_15f535c0.png',
    thumbnailAlt: 'Selected work project 2 mobile interface showcase',
  },
  {
    id: 'invictus11',
    company: 'INVICTUS11',
    displayName: 'Invictus11',
    brandMonogram: 'I11',
    brandBgClass: 'bg-[#0F766E] text-white',
    title: 'Design engineering web app & launch site',
    summary:
      'Embedded in the core product team handling both visual design and front-end engineering for the web app and marketing website. Built modular, production-ready interfaces rapidly using Figma MCP and Claude Code.',
    highlightBadge: 'Design + Front-End Engineering',
    badges: ['Design + Front-End', 'Figma MCP Workflow'],
    ctaLabel: 'View case study',
    thumbnailVariant: 'invictus11',
    thumbnailSrc: '/assets/aistudio/img_3_0b02b75d.png',
    thumbnailAlt: 'Selected work project 3 mobile interface showcase',
  },
  {
    id: 'deductiveclouds',
    company: 'DEDUCTIVECLOUDS',
    displayName: 'Deductiveclouds',
    brandMonogram: 'DC',
    brandBgClass: 'bg-[#1D4ED8] text-white',
    title: 'Visualizing AI analytics for enterprise teams',
    summary:
      'Designed and built the front-end of X-ray, an AI-driven analytics platform in ReactJS. Turned raw CSV model outputs into clear interactive charts and accessible tables across 16+ data-heavy views for faster decisions.',
    highlightBadge: '16+ Data-Heavy Analytics Views',
    badges: ['16+ Analytics Views', 'ReactJS & Chart.js'],
    ctaLabel: 'View case study',
    thumbnailVariant: 'deductiveclouds',
    thumbnailSrc: '/assets/aistudio/img_4_1f9fbb52.png',
    thumbnailAlt: 'Selected work project 4 mobile stamp collection showcase',
  },
] as const;

interface SelectedWorkProps {
  projects?: readonly SelectedWorkProject[];
  onOpenCaseStudy: (projectId: string) => void;
}

/** App icon for each Selected Work card (uses provided favicon when available). */
function ProjectCardIcon({
  iconSrc,
  company,
}: {
  iconSrc?: string;
  company: string;
}) {
  if (iconSrc) {
    return (
      <img
        src={iconSrc}
        alt={`${company} app icon`}
        width={23}
        height={23}
        loading="eager"
        decoding="async"
        draggable={false}
        className="h-[23px] w-[23px] rounded-[6px] object-cover shrink-0 select-none shadow-[0_2px_6px_-2px_rgba(17,17,17,0.32)]"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={[
        'inline-flex flex-col items-center justify-center shrink-0 select-none text-white',
        'bg-gradient-to-b from-[#A34EF5] via-[#7A27DF] to-[#5714B6]',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_2px_6px_-2px_rgba(87,20,182,0.42)]',
        'h-[23px] w-[23px] rounded-[6px]',
      ].join(' ')}
    >
      <span className="font-bold tracking-[-0.04em] leading-none text-[5.8px]">
        district
      </span>
      <span className="font-semibold tracking-[0.04em] uppercase opacity-80 leading-none mt-[1px] text-[2.7px]">
        BY ZOMATO
      </span>
    </span>
  );
}

export const SelectedWork = memo(function SelectedWork({
  projects = SELECTED_WORK_PROJECTS,
  onOpenCaseStudy,
}: SelectedWorkProps) {
  const warmCaseStudyAsset = useCallback((thumbnailSrc: string) => {
    void preloadImageAsset(thumbnailSrc, {
      priority: 'high',
      targetWidthPx: 940,
    });
  }, []);

  return (
    <section
      id="work"
      aria-labelledby="selected-work-heading"
      data-testid="selected-work-section"
      className="relative w-full scroll-mt-24"
    >
      <div className="w-full max-w-[1140px] mx-auto px-6 sm:px-10 lg:px-12">
        <div className="py-16 sm:py-22 lg:py-26">
          <TransitionReveal index={0} className="mb-12 sm:mb-16 lg:mb-20">
            <h2
              id="selected-work-heading"
              className="text-xl lg:text-2xl font-bold text-[#1D1D1F]"
            >
              Selected work
            </h2>
          </TransitionReveal>

          <TransitionReveal index={1} className="space-y-[76px] sm:space-y-[94px] lg:space-y-28">
            {projects.map((project) => (
              <article
                key={project.id}
                data-testid={`project-card-${project.id}`}
                onPointerEnter={() => warmCaseStudyAsset(project.thumbnailSrc)}
                className="grid grid-cols-1 lg:grid-cols-[560px_1fr] items-center gap-8 sm:gap-10 lg:gap-14 xl:gap-16 lg:min-h-[392px]"
              >
                {/* Left Column - Fixed-Dimension 34px Rounded Thumbnail */}
                <div className="w-full sm:w-[560px]">
                  <button
                    type="button"
                    onClick={() => onOpenCaseStudy(project.id)}
                    onFocus={() => warmCaseStudyAsset(project.thumbnailSrc)}
                    aria-label={`Open case study for ${project.company} - ${project.title}`}
                    className="block w-full sm:w-[560px] text-left rounded-[34px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC]"
                  >
                    <ProjectThumbnailFrame
                      variant={project.thumbnailVariant}
                      src={project.thumbnailSrc}
                      alt={project.thumbnailAlt}
                    />
                  </button>
                </div>

                {/* Right Column - Company Eyebrow, Hero-Matched Title & Description, and Pixel Wipe CTA */}
                <div className="min-w-0 flex flex-col items-start text-left">
                  <div className="inline-flex items-center gap-2.5">
                    <ProjectCardIcon
                      iconSrc={project.iconSrc}
                      company={project.displayName}
                    />
                    <span className="font-mono text-label font-medium uppercase text-[#66666B] leading-none">
                      {project.company}
                    </span>
                  </div>

                  <h3 className="mt-3.5 font-sans text-l font-semibold text-[#1D1D1F] [text-wrap:balance] max-w-[30ch]">
                    <button
                      type="button"
                      onClick={() => onOpenCaseStudy(project.id)}
                      className="text-left cursor-pointer hover:opacity-75 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC] rounded-sm"
                    >
                      {project.title}
                    </button>
                  </h3>

                  <p className="mt-2.5 sm:mt-3 font-sans text-m font-medium text-[#515154] max-w-[48ch]">
                    {project.summary}
                  </p>

                  <div
                    data-testid={`project-cta-${project.id}`}
                    className="mt-6"
                  >
                    <PixelWipeButton
                      label={project.ctaLabel}
                      onClick={() => onOpenCaseStudy(project.id)}
                    />
                  </div>
                </div>
              </article>
            ))}
          </TransitionReveal>
        </div>
      </div>
    </section>
  );
});
