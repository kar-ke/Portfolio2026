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
  readonly logoSrc?: string;
  readonly statusChip?: string;
  readonly externalUrl?: string;
}

export const SELECTED_WORK_PROJECTS: readonly SelectedWorkProject[] = [
  {
    id: 'aislemate',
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
    id: 'getset11',
    company: 'Getset11',
    displayName: 'Getset11',
    brandMonogram: 'SF',
    brandBgClass: 'bg-[#5B47E0] text-white',
    logoSrc: '/assets/aistudio/logo_getset11.webp',
    title: 'Designing a mobile first fantasy football experience.',
    summary:
      'Owning design from concept to launch, I shaped 80+ screens across 12 flows, prototype to handoff, from contests, wallet, and multi-currency payments to Meta and Google PMax campaigns. I also built a marketing website that improves onboarding, trust, and feature discovery.',
    highlightBadge: '+20% Client Retention · 4 Inbound Clients',
    badges: ['+20% Client Retention', '4 Inbound Clients'],
    ctaLabel: 'View design',
    externalUrl:
      'https://www.figma.com/design/calvZFCzAuW6TF3OG3yzt1/Portfolio?node-id=2557-96539&t=JTTIgulYBjJz0ER0-11',
    thumbnailVariant: 'sciflare',
    thumbnailSrc: '/assets/aistudio/thumb_getset11_2.webp',
    thumbnailAlt: 'Getset11 project banner',
  },
  {
    id: 'api-dashboard',
    company: 'Api Dashboard',
    displayName: 'Api Dashboard',
    brandMonogram: 'I11',
    brandBgClass: 'bg-[#0F766E] text-white',
    logoSrc: '/assets/aistudio/logo_api_dashboard.webp',
    statusChip: 'Writing',
    title: 'Turning API support tickets into a self-serve dashboard',
    summary:
      'Grounded in support ticket analysis and stakeholder interviews, I designed a client-facing dashboard that shows API usage, tokens, and billing at a glance, with a built-in upgrade path. It cut support tickets by 70% and developer token work from 6 hours to 30 minutes a week.',
    highlightBadge: 'Design + Front-End Engineering',
    badges: ['Design + Front-End', 'Figma MCP Workflow'],
    ctaLabel: 'View case study',
    thumbnailVariant: 'invictus11',
    thumbnailSrc: '/assets/aistudio/thumb_api_dashboard.webp',
    thumbnailAlt: 'Api Dashboard project thumbnail',
  },
  {
    id: 'kanakku-pos',
    company: 'kanakku pos',
    displayName: 'kanakku pos',
    brandMonogram: 'DC',
    brandBgClass: 'bg-[#1D4ED8] text-white',
    logoSrc: '/assets/aistudio/kanakku_logo_07804b07.webp',
    title: 'Keeping Indian shop counters billing through any Internet outage.',
    summary:
      "Designed, engineered, and launched Kanakku end to end, a Windows billing app for grocery, hardware, and bakery shops that works with no internet. It covers scan-and-weigh billing, UPI, khata, GST invoices, WhatsApp stock reorders, and estimates on a shop's own letterhead.",
    highlightBadge: '16+ Data-Heavy Analytics Views',
    badges: ['16+ Analytics Views', 'ReactJS & Chart.js'],
    ctaLabel: 'View product',
    externalUrl: 'https://pos-website-delta.vercel.app/',
    thumbnailVariant: 'deductiveclouds',
    thumbnailSrc: '/assets/aistudio/thumb_kanakku.webp',
    thumbnailAlt: 'kanakku pos project banner',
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
                <div className="relative w-full sm:w-[560px]">
                  {project.externalUrl ? (
                    <a
                      href={project.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onFocus={() => warmCaseStudyAsset(project.thumbnailSrc)}
                      aria-label={`${project.ctaLabel} for ${project.company} - ${project.title}`}
                      className="block w-full sm:w-[560px] text-left rounded-[34px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC]"
                    >
                      <ProjectThumbnailFrame
                        variant={project.thumbnailVariant}
                        src={project.thumbnailSrc}
                        alt={project.thumbnailAlt}
                      />
                    </a>
                  ) : (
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
                  )}
                  {project.statusChip ? (
                    <span className="pointer-events-none absolute top-3 right-3 z-10 rounded-full bg-white/90 border border-black/10 px-2.5 py-1 font-mono text-label uppercase text-[#1D293D]">
                      {project.statusChip}
                    </span>
                  ) : null}
                </div>

                {/* Right Column - Company Eyebrow, Hero-Matched Title & Description, and Pixel Wipe CTA */}
                <div className="min-w-0 flex flex-col items-start text-left">
                  {project.logoSrc ? (
                    <div className="flex items-center gap-2">
                      <img
                        src={project.logoSrc}
                        alt={`${project.displayName} logo`}
                        className="h-5 w-auto object-contain shrink-0 logo-squircle"
                      />
                      <span className="font-mono text-label font-medium uppercase text-[#66666B] leading-none">
                        {project.company}
                      </span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2.5">
                      <ProjectCardIcon
                        iconSrc={project.iconSrc}
                        company={project.displayName}
                      />
                      <span className="font-mono text-label font-medium uppercase text-[#66666B] leading-none">
                        {project.company}
                      </span>
                    </div>
                  )}

                  <h3 className="mt-3.5 font-sans text-l font-semibold text-[#1D1D1F] [text-wrap:balance] max-w-[30ch]">
                    {project.externalUrl ? (
                      <a
                        href={project.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-left cursor-pointer hover:opacity-75 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC] rounded-sm"
                      >
                        {project.title}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenCaseStudy(project.id)}
                        className="text-left cursor-pointer hover:opacity-75 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC] rounded-sm"
                      >
                        {project.title}
                      </button>
                    )}
                  </h3>

                  <p className="mt-2.5 sm:mt-3 font-sans text-m font-medium text-[#515154] max-w-[48ch]">
                    {project.summary}
                  </p>

                  <div
                    data-testid={`project-cta-${project.id}`}
                    className="mt-6"
                  >
                    {project.externalUrl ? (
                      <PixelWipeButton
                        label={project.ctaLabel}
                        href={project.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    ) : (
                      <PixelWipeButton
                        label={project.ctaLabel}
                        onClick={() => onOpenCaseStudy(project.id)}
                      />
                    )}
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
