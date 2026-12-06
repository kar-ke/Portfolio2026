import { memo } from 'react';
import { CaseStudyNextFooter } from '../../components/case-study/CaseStudyNextFooter';
import {
  CaseStudySidebarNav,
  type TocSectionItem,
} from '../../components/case-study/CaseStudySidebarNav';
import { InstantImage } from '../../components/common/InstantImage';
import { TransitionReveal } from '../../components/transition/TransitionReveal';

export interface DeductivecloudsProps {
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
  onScrollToY?: (targetY: number) => void;
}

const TOC_SECTIONS: readonly TocSectionItem[] = [
  { id: 'case-study-overview', label: 'Overview' },
  { id: 'case-study-contributions', label: 'Key Contributions' },
  { id: 'case-study-deliverables', label: 'Deliverables' },
] as const;

export const Deductiveclouds = memo(function Deductiveclouds({
  onBackToWork,
  onOpenNextProject,
  onScrollToY,
}: DeductivecloudsProps) {
  return (
    <article
      data-testid="case-study-page"
      data-project-id="deductiveclouds"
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
              AI ANALYTICS PLATFORM, 2023
            </p>
            <h1
              data-testid="case-study-title"
              className="mt-3 text-display font-bold text-[#111111] [text-wrap:balance]"
            >
              Visualizing AI analytics for enterprise teams
            </h1>
          </TransitionReveal>

          <TransitionReveal index={1}>
            <p className="mt-4 sm:mt-5 text-m font-medium text-[#666666] max-w-[58ch]">
              Turning raw AI model outputs into scannable enterprise dashboards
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
                  UI Developer
                </dd>
              </div>

              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                  Timeline
                </dt>
                <dd className="mt-2 text-m font-medium text-[#1D1D1F]">
                  Feb 2022 – Sep 2023
                </dd>
              </div>

              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                  Team
                </dt>
                <dd className="mt-2 text-m font-medium text-[#1D1D1F]">
                  1 UI Developer, 2 Data Scientists &amp; 3 Engineers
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
              src="/assets/aistudio/img_4_1f9fbb52.png"
              alt="Selected work project 4 mobile stamp collection showcase"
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
                Designed and built the front-end of X-ray, an AI-driven analytics platform in ReactJS. Turned raw CSV model outputs into clear interactive charts and accessible tables across 16+ data-heavy views for faster decisions.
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
                  Designed and built 16+ data-intensive interfaces including filterable tables and KPI views for business stakeholders.
                </p>
              </li>
              <li className="py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  02
                </span>
                <p className="text-m font-medium text-[#666666] max-w-[62ch]">
                  Converted raw AI CSV outputs into clear, interactive visualizations using Highcharts and Chart.js.
                </p>
              </li>
              <li className="py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  03
                </span>
                <p className="text-m font-medium text-[#666666] max-w-[62ch]">
                  Improved scanability and decision speed across complex analytics workflows using HTML, CSS, JavaScript, and ReactJS.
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
                ReactJS Front-End · Data Visualization · Enterprise UI
              </p>
            </div>

            <div className="border-t border-[#ECECEE] pt-4">
              <h2 className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                Outcome
              </h2>
              <p className="mt-2.5 text-m font-medium text-[#1D1D1F]">
                16+ Data-Heavy Analytics Views
              </p>
            </div>
          </section>

          {/* Next Case Study Navigation */}
          <CaseStudyNextFooter
            onBackToWork={onBackToWork}
            nextSlug="getset11"
            nextLabel="Aislemate — Turning grocery lists into aisle routes & one-tap checkout"
            nextPreloadImageSrc="/assets/aistudio/img_1_f642dcc5.png"
            onOpenNextProject={onOpenNextProject}
          />
        </div>
      </div>
    </article>
  );
});
