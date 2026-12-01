import { memo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  SELECTED_WORK_PROJECTS,
  type SelectedWorkProject,
} from '../../config/portfolio';
import { preloadImageAsset } from '../../utils/imagePreloader';
import { InstantImage } from '../common/InstantImage';
import { TransitionReveal } from '../transition/TransitionReveal';
import { PixelWipeButton } from '../work/PixelWipeButton';

interface CaseStudyPageProps {
  project: SelectedWorkProject;
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
}

/**
 * Full-page case study view matching the editorial reference first fold:
 * - Clean pure white gallery canvas (no bottom nav, no CV card, no bot icon).
 * - Fixed top-left "Back to Work" pixel-wipe pill button that stays pinned on scroll
 *   and returns via the 4-phase card transition.
 * - Full 1140px editorial container matching Hero and Selected Work widths:
 *   uppercase monospace eyebrow, large crisp title, muted subtitle,
 *   3-column ROLE / TIMELINE / TEAM row with individual top hairlines, and rounded hero showcase frame.
 * - Editorial below-the-fold overview, numbered contributions, deliverables, and next case study link.
 */
export const CaseStudyPage = memo(function CaseStudyPage({
  project,
  onBackToWork,
  onOpenNextProject,
}: CaseStudyPageProps) {
  const currentIndex = SELECTED_WORK_PROJECTS.findIndex((p) => p.id === project.id);
  const nextProject =
    SELECTED_WORK_PROJECTS[(currentIndex + 1) % SELECTED_WORK_PROJECTS.length];

  return (
    <article
      data-testid="case-study-page"
      data-project-id={project.id}
      className="w-full min-h-screen bg-white text-[#111111]"
    >
      {/* Fixed Top-Left "Back to Work" Pill matching View case study default state */}
      <div className="fixed top-6 left-6 sm:top-7 sm:left-9 z-40">
        <TransitionReveal index={0} variant="button">
          <PixelWipeButton
            label="Back to Work"
            showArrow={false}
            onClick={onBackToWork}
            dataTestId="case-study-back-button"
          />
        </TransitionReveal>
      </div>

      {/* First Fold — Exact Reference Hierarchy (940px max-width: 100px inset on both sides from 1140px) */}
      <div
        data-testid="case-study-content-container"
        className="w-full max-w-[940px] mx-auto px-6 sm:px-10 lg:px-12 pt-24 sm:pt-28 pb-20 sm:pb-28"
      >
        <header>
          <TransitionReveal index={0}>
            <p
              data-testid="case-study-eyebrow"
              className="font-mono text-[12px] sm:text-[12.5px] font-medium tracking-[0.1em] uppercase text-[#66666B]"
            >
              {project.eyebrow}
            </p>
            <h1
              data-testid="case-study-title"
              className="mt-3 text-[clamp(2.2rem,4.7vw,3.6rem)] font-medium tracking-[-0.036em] leading-[1.08] text-[#111111] [text-wrap:balance]"
            >
              {project.title}
            </h1>
          </TransitionReveal>

          <TransitionReveal index={1}>
            <p className="mt-4 sm:mt-5 text-[16px] sm:text-[17.5px] leading-[1.55] font-normal tracking-[-0.008em] text-[#555559] max-w-[58ch]">
              {project.subtitle}
            </p>
          </TransitionReveal>

          {/* 3-Column Metadata Row with Individual Top Hairlines (ROLE / TIMELINE / TEAM) */}
          <TransitionReveal index={2}>
            <dl
              data-testid="case-study-meta-grid"
              className="mt-10 sm:mt-12 grid grid-cols-1 sm:grid-cols-3 gap-7 sm:gap-8"
            >
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]">
                  Role
                </dt>
                <dd className="mt-2 text-[14.5px] leading-[1.5] font-normal text-[#1D1D1F]">
                  {project.role}
                </dd>
              </div>

              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]">
                  Timeline
                </dt>
                <dd className="mt-2 text-[14.5px] leading-[1.5] font-normal text-[#1D1D1F]">
                  {project.timeline}
                </dd>
              </div>

              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]">
                  Team
                </dt>
                <dd className="mt-2 text-[14.5px] leading-[1.5] font-normal text-[#1D1D1F]">
                  {project.team}
                </dd>
              </div>
            </dl>
          </TransitionReveal>
        </header>

        {/* Rounded Full-Width Showcase Image peeking cleanly into the first fold */}
        <TransitionReveal index={3} className="mt-11 sm:mt-12">
          <div
            data-testid="case-study-hero-media"
            className="w-full overflow-hidden rounded-[22px] sm:rounded-[26px] border border-black/[0.06] bg-[#F7F7F9]"
          >
            <InstantImage
              src={project.thumbnailSrc}
              alt={project.thumbnailAlt}
              sizes="(max-width: 940px) 100vw, 940px"
              priority="high"
              loading="eager"
              draggable={false}
              className="w-full aspect-[577/390]"
              imgClassName="block h-full w-full object-cover object-center scale-[1.025]"
            />
          </div>
        </TransitionReveal>

        {/* Below-the-Fold Editorial Case Study Details */}
        <div className="mt-16 sm:mt-20 space-y-14 sm:space-y-16">
          <TransitionReveal index={4}>
            <section aria-labelledby="case-study-overview-heading">
              <h2
                id="case-study-overview-heading"
                className="font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
              >
                Overview
              </h2>
              <p className="mt-4 text-[17px] sm:text-[18px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]">
                {project.summary}
              </p>
            </section>
          </TransitionReveal>

          <section aria-labelledby="case-study-contributions-heading">
            <h2
              id="case-study-contributions-heading"
              className="font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
            >
              Key Contributions
            </h2>
            <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              {project.caseStudyPoints.map((point, idx) => (
                <li
                  key={point}
                  className="py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                >
                  <span className="font-mono text-[12px] font-medium text-[#86868B]">
                    0{idx + 1}
                  </span>
                  <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#2C2C2E] font-normal">
                    {point}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section
            aria-labelledby="case-study-deliverables-heading"
            className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-2"
          >
            <div className="border-t border-[#ECECEE] pt-4">
              <h2
                id="case-study-deliverables-heading"
                className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]"
              >
                Deliverables
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-[#1D1D1F]">
                {project.deliverables.join(' · ')}
              </p>
            </div>

            <div className="border-t border-[#ECECEE] pt-4">
              <h2 className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]">
                Outcome
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-[#1D1D1F]">
                {project.highlightBadge}
              </p>
            </div>
          </section>

          {/* Next Case Study Navigation */}
          <div className="pt-8 border-t border-[#ECECEE] flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToWork}
              className="text-[14px] font-medium text-[#6E6E73] hover:text-[#111111] transition-colors cursor-pointer"
            >
              ← All selected work
            </button>

            <button
              type="button"
              onClick={() => onOpenNextProject(nextProject.id)}
              onPointerEnter={() =>
                void preloadImageAsset(nextProject.thumbnailSrc, {
                  priority: 'high',
                  targetWidthPx: 940,
                })
              }
              onFocus={() =>
                void preloadImageAsset(nextProject.thumbnailSrc, {
                  priority: 'high',
                  targetWidthPx: 940,
                })
              }
              data-testid="case-study-next-button"
              className="group inline-flex items-center gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC] rounded-lg"
            >
              <div>
                <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#86868B]">
                  Next case study
                </span>
                <span className="mt-0.5 block text-[15px] sm:text-[16px] font-medium text-[#111111] group-hover:opacity-75 transition-opacity">
                  {nextProject.displayName} — {nextProject.title}
                </span>
              </div>
              <ArrowUpRight
                className="w-4 h-4 shrink-0 text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
});
