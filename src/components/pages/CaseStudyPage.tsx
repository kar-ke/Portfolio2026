import { memo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  PORTFOLIO_COPY,
  SELECTED_WORK_PROJECTS,
  type SelectedWorkProject,
} from '../../config/portfolio';
import {
  buildDefaultAislemateRichContent,
  type CmsCaseStudyRecord,
  type RichCaseStudyContent,
} from '../../types/caseStudies';
import { preloadImageAsset } from '../../utils/imagePreloader';
import { InstantImage } from '../common/InstantImage';
import { TransitionReveal } from '../transition/TransitionReveal';
import { PixelWipeButton } from '../work/PixelWipeButton';

type CaseStudyProjectInput = SelectedWorkProject & {
  readonly richContent?: RichCaseStudyContent;
};

interface CaseStudyPageProps {
  project: CaseStudyProjectInput;
  allProjects?: readonly CaseStudyProjectInput[];
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
}

function ImagePlaceholder({
  label,
  aspectClass = 'aspect-[16/10]',
  className = '',
  dataTestId,
}: {
  label: string;
  aspectClass?: string;
  className?: string;
  dataTestId?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      data-testid={dataTestId}
      className={[
        'w-full rounded-[22px] sm:rounded-[26px] bg-[#E5E5E7]',
        aspectClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
}

function AislemateCaseStudyContent({
  project,
  study,
  onBackToWork,
  nextProject,
  onOpenNextProject,
}: {
  project: CaseStudyProjectInput;
  study: RichCaseStudyContent;
  onBackToWork: () => void;
  nextProject: CaseStudyProjectInput;
  onOpenNextProject: (projectId: string) => void;
}) {
  return (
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
            {study.pageTitle}
          </h1>
        </TransitionReveal>

        <TransitionReveal index={1}>
          <p className="mt-4 sm:mt-5 text-[16px] sm:text-[17.5px] leading-[1.55] font-normal tracking-[-0.008em] text-[#555559] max-w-[60ch]">
            {project.subtitle}
          </p>
        </TransitionReveal>

        {/* 4-Column Metadata Row with Individual Top Hairlines */}
        <TransitionReveal index={2}>
          <dl
            data-testid="case-study-meta-grid"
            className="mt-10 sm:mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7 sm:gap-8"
          >
            {study.metadata.map((item) => (
              <div key={item.label} className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]">
                  {item.label}
                </dt>
                <dd className="mt-2 text-[14.5px] leading-[1.5] font-normal text-[#1D1D1F]">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </TransitionReveal>
      </header>

      {/* Hero Showcase Placeholder */}
      <TransitionReveal index={3} className="mt-11 sm:mt-12">
        <ImagePlaceholder
          label="Aislemate app hero showcase placeholder"
          aspectClass="aspect-[577/390]"
          dataTestId="case-study-hero-media"
        />
      </TransitionReveal>

      {/* Below-the-Fold Editorial Case Study Content */}
      <div className="mt-16 sm:mt-20 space-y-16 sm:space-y-20">
        {/* SUMMARY */}
        <TransitionReveal index={4}>
          <section aria-labelledby="aislemate-summary-heading">
            <h2
              id="aislemate-summary-heading"
              className="font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
            >
              Summary
            </h2>
            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-7 sm:gap-8">
              {study.summary.map((item) => (
                <div key={item.label} className="border-t border-[#ECECEE] pt-4">
                  <dt className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]">
                    {item.label}
                  </dt>
                  <dd className="mt-2.5 text-[15px] leading-[1.66] font-normal text-[#2C2C2E]">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </TransitionReveal>

        {/* PROBLEM STATEMENT */}
        <section
          aria-labelledby="aislemate-problem-heading"
          className="pt-2 border-t border-[#EFEFF1]"
        >
          <h2
            id="aislemate-problem-heading"
            className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
          >
            Problem Statement
          </h2>
          <div className="mt-4 space-y-4">
            {study.problemStatement.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="text-[16px] sm:text-[17px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]"
              >
                {paragraph}
              </p>
            ))}
          </div>
          <blockquote className="mt-8 border-l-2 border-[#111111] pl-5 py-1">
            <p className="text-[18px] sm:text-[21px] leading-[1.48] tracking-[-0.02em] font-medium text-[#111111]">
              {study.problemStatement.hmw}
            </p>
          </blockquote>
        </section>

        {/* USER RESEARCH */}
        <section
          aria-labelledby="aislemate-research-heading"
          className="pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-14"
        >
          <div>
            <h2
              id="aislemate-research-heading"
              className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
            >
              User Research
            </h2>
            <div className="mt-4 space-y-4">
              {study.userResearch.introParagraphs.map((paragraph) => (
                <p
                  key={paragraph}
                  className="text-[16px] sm:text-[17px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </div>

          {/* Research Goals */}
          <div>
            <h3 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.022em] text-[#111111]">
              Research Goals
            </h3>
            <ol className="mt-4 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              {study.userResearch.goals.map((goal, idx) => (
                <li
                  key={goal}
                  className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                >
                  <span className="font-mono text-[12px] font-medium text-[#86868B]">
                    0{idx + 1}
                  </span>
                  <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#2C2C2E] font-normal">
                    {goal}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Qualitative Research */}
          <div>
            <h3 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.022em] text-[#111111]">
              Qualitative Research
            </h3>
            <div className="mt-3.5 space-y-4">
              {study.userResearch.qualitative.map((paragraph) => (
                <p
                  key={paragraph}
                  className="text-[15.5px] sm:text-[16.5px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </div>

          {/* Quantitative Research */}
          <div>
            <h3 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.022em] text-[#111111]">
              Quantitative Research
            </h3>
            <div className="mt-3.5 space-y-4">
              {study.userResearch.quantitative.map((paragraph) => (
                <p
                  key={paragraph}
                  className="text-[15.5px] sm:text-[16.5px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]"
                >
                  {paragraph}
                </p>
              ))}
            </div>
            <ImagePlaceholder
              label="Quantitative survey responses visual placeholder"
              aspectClass="aspect-[16/9]"
              className="mt-7"
            />
          </div>

          {/* Insights Derived from Survey Responses */}
          <div>
            <h3 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.022em] text-[#111111]">
              Insights Derived from Survey Responses
            </h3>
            <p className="mt-3.5 text-[15.5px] sm:text-[16.5px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]">
              {study.userResearch.surveyInsightsIntro}
            </p>
            <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              {study.userResearch.surveyInsights.map((insight, idx) => (
                <li
                  key={insight}
                  className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                >
                  <span className="font-mono text-[12px] font-medium text-[#86868B]">
                    0{idx + 1}
                  </span>
                  <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#2C2C2E] font-normal">
                    {insight}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Competitor Analysis */}
          <div>
            <h3 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.022em] text-[#111111]">
              Competitor Analysis
            </h3>
            <p className="mt-3.5 text-[15.5px] sm:text-[16.5px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]">
              {study.userResearch.competitorIntro}
            </p>
            <dl className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              {study.userResearch.competitors.map((comp) => (
                <div
                  key={comp.label}
                  className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[260px_1fr] gap-1.5 sm:gap-6 items-baseline"
                >
                  <dt className="text-[14.5px] font-medium text-[#111111]">
                    {comp.label}
                  </dt>
                  <dd className="text-[15px] sm:text-[15.5px] leading-[1.66] text-[#2C2C2E] font-normal">
                    {comp.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-[15.5px] sm:text-[16.5px] leading-[1.68] font-medium text-[#111111]">
              {study.userResearch.competitorGap}
            </p>
            <ImagePlaceholder
              label="Competitor analysis comparison visual placeholder"
              aspectClass="aspect-[16/9]"
              className="mt-7"
            />
          </div>

          {/* User Research Takeaways */}
          <div>
            <h3 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.022em] text-[#111111]">
              User Research Takeaways
            </h3>
            <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              {study.userResearch.takeaways.map((takeaway, idx) => (
                <li
                  key={takeaway}
                  className="border-t border-[#ECECEE] pt-3.5 flex items-baseline gap-3.5"
                >
                  <span className="font-mono text-[11.5px] font-medium text-[#86868B] shrink-0">
                    0{idx + 1}
                  </span>
                  <span className="text-[15px] sm:text-[15.5px] leading-[1.58] font-normal text-[#1D1D1F]">
                    {takeaway}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* UX SOLUTION */}
        <section
          aria-labelledby="aislemate-ux-solution-heading"
          className="pt-2 border-t border-[#EFEFF1]"
        >
          <h2
            id="aislemate-ux-solution-heading"
            className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
          >
            UX Solution
          </h2>
          <div className="mt-4 space-y-4">
            {study.uxSolution.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="text-[16px] sm:text-[17px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]"
              >
                {paragraph}
              </p>
            ))}
          </div>
          <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
            {study.uxSolution.pillars.map((pillar, idx) => (
              <li
                key={pillar}
                className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
              >
                <span className="font-mono text-[12px] font-medium text-[#86868B]">
                  0{idx + 1}
                </span>
                <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#2C2C2E] font-normal">
                  {pillar}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* IDEATION */}
        <section
          aria-labelledby="aislemate-ideation-heading"
          className="pt-2 border-t border-[#EFEFF1]"
        >
          <h2
            id="aislemate-ideation-heading"
            className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
          >
            Ideation
          </h2>
          <h3 className="mt-4 text-[19px] sm:text-[21px] font-medium tracking-[-0.022em] text-[#111111]">
            {study.ideation.subheading}
          </h3>
          <p className="mt-3.5 text-[16px] sm:text-[17px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]">
            {study.ideation.body}
          </p>
          <ImagePlaceholder
            label="Earliest user flows diagram placeholder"
            aspectClass="aspect-[16/9]"
            className="mt-7"
          />
        </section>

        {/* WIREFRAMES */}
        <section
          aria-labelledby="aislemate-wireframes-heading"
          className="pt-2 border-t border-[#EFEFF1]"
        >
          <h2
            id="aislemate-wireframes-heading"
            className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
          >
            Wireframes
          </h2>
          <p className="mt-4 text-[16px] sm:text-[17px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]">
            {study.wireframes.body}
          </p>
          <ImagePlaceholder
            label="Mid-fidelity wireframes placeholder"
            aspectClass="aspect-[16/9]"
            className="mt-7"
          />
        </section>

        {/* USER INTERFACE DESIGN */}
        <section
          aria-labelledby="aislemate-ui-design-heading"
          className="pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-16"
        >
          <div>
            <h2
              id="aislemate-ui-design-heading"
              className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
            >
              User Interface Design
            </h2>
            <p className="mt-4 text-[16px] sm:text-[17px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]">
              {study.uiDesign.intro}
            </p>
            <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              {study.uiDesign.flows.map((flow, idx) => (
                <li
                  key={flow.label}
                  className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_170px_1fr] gap-1.5 sm:gap-4 items-baseline"
                >
                  <span className="font-mono text-[12px] font-medium text-[#86868B]">
                    0{idx + 1}
                  </span>
                  <span className="text-[15px] font-medium text-[#111111]">
                    {flow.label}
                  </span>
                  <p className="text-[15px] sm:text-[15.5px] leading-[1.66] text-[#2C2C2E] font-normal">
                    {flow.value}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Design Decisions 1–5 */}
          <div className="space-y-14 sm:space-y-16">
            {study.uiDesign.decisions.map((decision) => (
              <div key={decision.number} className="space-y-6">
                <div>
                  <p className="font-mono text-[11.5px] font-medium tracking-[0.1em] uppercase text-[#6E6E73]">
                    Design Decision {decision.number}
                  </p>
                  <h3 className="mt-2 text-[20px] sm:text-[23px] font-medium tracking-[-0.025em] leading-[1.28] text-[#111111]">
                    {decision.title}
                  </h3>
                </div>

                <ImagePlaceholder
                  label={decision.placeholderLabel}
                  aspectClass="aspect-[16/10]"
                />

                <dl className="divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                  {decision.details.map((detail) => (
                    <div
                      key={detail.label}
                      className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline"
                    >
                      <dt className="font-mono text-[11.5px] font-medium tracking-[0.09em] uppercase text-[#6E6E73]">
                        {detail.label}
                      </dt>
                      <dd className="text-[15px] sm:text-[15.5px] leading-[1.68] font-normal text-[#2C2C2E]">
                        {detail.text}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        {/* VALIDATION AND SUCCESS METRICS */}
        <section
          aria-labelledby="aislemate-validation-heading"
          className="pt-2 border-t border-[#EFEFF1]"
        >
          <h2
            id="aislemate-validation-heading"
            className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
          >
            Validation and Success Metrics
          </h2>
          <p className="mt-4 text-[16px] sm:text-[17px] leading-[1.72] tracking-[-0.008em] font-normal text-[#2C2C2E]">
            {study.validation.intro}
          </p>
          <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
            {study.validation.metrics.map((metric, idx) => (
              <li
                key={metric}
                className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
              >
                <span className="font-mono text-[12px] font-medium text-[#86868B]">
                  0{idx + 1}
                </span>
                <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#2C2C2E] font-normal">
                  {metric}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-[15.5px] sm:text-[16.5px] leading-[1.68] font-medium text-[#111111]">
            {study.validation.nextStep}
          </p>
        </section>

        {/* WHAT'S NEXT */}
        <section
          aria-labelledby="aislemate-whats-next-heading"
          className="pt-2 border-t border-[#EFEFF1]"
        >
          <h2
            id="aislemate-whats-next-heading"
            className="mt-12 font-mono text-[11.5px] font-medium tracking-[0.11em] uppercase text-[#6E6E73]"
          >
            What&apos;s Next
          </h2>
          <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
            {study.whatsNext.map((item, idx) => (
              <li
                key={item}
                className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
              >
                <span className="font-mono text-[12px] font-medium text-[#86868B]">
                  0{idx + 1}
                </span>
                <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#2C2C2E] font-normal">
                  {item}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* CLOSING EMAIL CTA */}
        <section
          aria-labelledby="aislemate-contact-cta-heading"
          className="pt-10 border-t border-[#ECECEE]"
        >
          <h2
            id="aislemate-contact-cta-heading"
            className="text-[22px] sm:text-[26px] font-medium tracking-[-0.028em] leading-[1.2] text-[#111111]"
          >
            {study.closingCta.heading}
          </h2>
          <p className="mt-2.5 text-[15.5px] sm:text-[16.5px] leading-[1.65] font-normal text-[#555559]">
            {study.closingCta.body}{' '}
            <a
              href={`mailto:${PORTFOLIO_COPY.contactEmail}`}
              className="font-medium text-[#111111] underline underline-offset-4 decoration-black/25 hover:decoration-black transition-colors"
            >
              {PORTFOLIO_COPY.contactEmail}
            </a>
          </p>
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
  );
}

/**
 * Full-page case study view matching the editorial reference first fold:
 * - Clean pure white gallery canvas (no bottom nav, no CV card, no bot icon).
 * - Fixed top-left "Back to Work" pixel-wipe pill button that stays pinned on scroll
 *   and returns via the 4-phase card transition.
 * - Full 940px editorial container with uppercase monospace eyebrow, large crisp title,
 *   muted subtitle, hairline metadata grid, showcase media, editorial sections, and next project link.
 */
export const CaseStudyPage = memo(function CaseStudyPage({
  project,
  allProjects = SELECTED_WORK_PROJECTS as readonly CmsCaseStudyRecord[],
  onBackToWork,
  onOpenNextProject,
}: CaseStudyPageProps) {
  const list = allProjects.length > 0 ? allProjects : [project];
  const currentIndex = Math.max(
    0,
    list.findIndex((p) => p.id === project.id),
  );
  const nextProject = list[(currentIndex + 1) % list.length] ?? project;
  const resolvedRichContent =
    project.richContent ??
    (project.id === 'getset11' ? buildDefaultAislemateRichContent() : undefined);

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

      {resolvedRichContent ? (
        <AislemateCaseStudyContent
          project={project}
          study={resolvedRichContent}
          onBackToWork={onBackToWork}
          nextProject={nextProject}
          onOpenNextProject={onOpenNextProject}
        />
      ) : (
        /* First Fold — Exact Reference Hierarchy (940px max-width: 100px inset on both sides from 1140px) */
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
      )}
    </article>
  );
});
