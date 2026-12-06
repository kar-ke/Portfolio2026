import { memo } from 'react';
import { CaseStudyNextFooter } from '../../components/case-study/CaseStudyNextFooter';
import {
  CaseStudySidebarNav,
  type TocSectionItem,
} from '../../components/case-study/CaseStudySidebarNav';
import { InstantImage } from '../../components/common/InstantImage';
import { TransitionReveal } from '../../components/transition/TransitionReveal';

export interface SciflareProps {
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
  onScrollToY?: (targetY: number) => void;
}

const TOC_SECTIONS: readonly TocSectionItem[] = [
  { id: 'case-study-overview', label: 'Overview' },
  { id: 'case-study-contributions', label: 'Key Contributions' },
  { id: 'case-study-deliverables', label: 'Deliverables' },
] as const;

export const Sciflare = memo(function Sciflare({
  onBackToWork,
  onOpenNextProject,
  onScrollToY,
}: SciflareProps) {
  return (
    <article
      data-testid="case-study-page"
      data-project-id="sciflare"
      className="w-full min-h-screen bg-white text-[#111111]"
    >
      <CaseStudySidebarNav
        sections={TOC_SECTIONS}
        onBackToWork={onBackToWork}
        onScrollToY={onScrollToY}
      />

      {/* First Fold — Exact Reference Hierarchy (940px max-width) */}
      <div
        data-testid="case-study-content-container"
        className="w-full max-w-[940px] mx-auto lg:ml-[216px] lg:mr-6 xl:ml-[228px] xl:mr-auto min-[1420px]:mx-auto px-6 sm:px-10 lg:px-12 pt-24 sm:pt-28 pb-20 sm:pb-28"
      >
        <header>
          <TransitionReveal index={0}>
            <p
              data-testid="case-study-eyebrow"
              className="font-eyebrow text-label sm:text-s font-medium uppercase text-[#326ed6]"
            >
              B2B SPORTS TECH, 2025
            </p>
            <h1
              data-testid="case-study-title"
              className="mt-3 text-display font-bold text-[#111111] [text-wrap:balance]"
            >
              Sports API monitoring &amp; white-label fantasy suite
            </h1>
          </TransitionReveal>

          <TransitionReveal index={1}>
            <p className="mt-4 sm:mt-5 text-m font-medium text-[#666666] max-w-[58ch]">
              Real-time API observability and white-label fantasy experiences
            </p>
          </TransitionReveal>

          {/* 3-Column Metadata Row with Individual Top Hairlines (ROLE / TIMELINE / TEAM) */}
          <TransitionReveal index={2}>
            <dl
              data-testid="case-study-meta-grid"
              className="mt-10 sm:mt-12 grid grid-cols-1 sm:grid-cols-3 gap-7 sm:gap-8"
            >
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                  Role
                </dt>
                <dd className="mt-2 text-m font-medium text-[#1D1D1F]">
                  UI/UX Designer
                </dd>
              </div>

              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                  Timeline
                </dt>
                <dd className="mt-2 text-m font-medium text-[#1D1D1F]">
                  Nov 2024 – Sep 2025
                </dd>
              </div>

              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                  Team
                </dt>
                <dd className="mt-2 text-m font-medium text-[#1D1D1F]">
                  2 UI/UX Designers &amp; 2 Product Managers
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
              src="/assets/aistudio/img_2_15f535c0.png"
              alt="Selected work project 2 mobile interface showcase"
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
            <section
              id="case-study-overview"
              aria-labelledby="case-study-overview-heading"
              className="scroll-mt-20"
            >
              <h2
                id="case-study-overview-heading"
                className="text-l sm:text-xl font-bold text-[#111111]"
              >
                Overview
              </h2>
              <p className="mt-4 text-m font-medium text-[#666666] max-w-[65ch]">
                Redesigned the company brand, website, and positioning while crafting white-label fantasy sports products (Krazy11, Scorecard) across web and mobile. Introduced an API monitoring dashboard that boosted B2B client retention.
              </p>
            </section>
          </TransitionReveal>

          <section
            id="case-study-contributions"
            aria-labelledby="case-study-contributions-heading"
            className="scroll-mt-20"
          >
            <h2
              id="case-study-contributions-heading"
              className="text-l sm:text-xl font-bold text-[#111111]"
            >
              Key Contributions
            </h2>
            <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              <li className="py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  01
                </span>
                <p className="text-m font-medium text-[#666666] max-w-[62ch]">
                  Introduced a live API monitoring dashboard for sports API clients that contributed to a 20% increase in client retention.
                </p>
              </li>
              <li className="py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  02
                </span>
                <p className="text-m font-medium text-[#666666] max-w-[62ch]">
                  Redesigned the company website, logo, and positioning, helping drive 4 major inbound clients including Dream11.
                </p>
              </li>
              <li className="py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  03
                </span>
                <p className="text-m font-medium text-[#666666] max-w-[62ch]">
                  Designed cross-platform white-label fantasy sports products including Krazy11 and Scorecard, plus the InnovateX visual system for 200+ attendees.
                </p>
              </li>
            </ol>
          </section>

          <section
            id="case-study-deliverables"
            aria-labelledby="case-study-deliverables-heading"
            className="scroll-mt-20 grid grid-cols-1 sm:grid-cols-2 gap-8 pt-2"
          >
            <div className="border-t border-[#ECECEE] pt-4">
              <h2
                id="case-study-deliverables-heading"
                className="font-mono text-label font-medium uppercase text-[#6E6E73]"
              >
                Deliverables
              </h2>
              <p className="mt-2.5 text-m font-medium text-[#1D1D1F]">
                B2B Dashboard · White-Label Apps · Brand Redesign
              </p>
            </div>

            <div className="border-t border-[#ECECEE] pt-4">
              <h2 className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                Outcome
              </h2>
              <p className="mt-2.5 text-m font-medium text-[#1D1D1F]">
                +20% Client Retention · 4 Inbound Clients
              </p>
            </div>
          </section>

          {/* Next Case Study Navigation */}
          <CaseStudyNextFooter
            onBackToWork={onBackToWork}
            nextSlug="invictus11"
            nextLabel="Invictus11 — Design engineering web app & launch site"
            nextPreloadImageSrc="/assets/aistudio/img_3_0b02b75d.png"
            onOpenNextProject={onOpenNextProject}
          />
        </div>
      </div>
    </article>
  );
});
