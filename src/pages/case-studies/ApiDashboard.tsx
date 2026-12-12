import { memo } from 'react';
import { CaseStudyNextFooter } from '../../components/case-study/CaseStudyNextFooter';
import {
  CaseStudySidebarNav,
  type TocSectionItem,
} from '../../components/case-study/CaseStudySidebarNav';
import { TransitionReveal } from '../../components/transition/TransitionReveal';

export interface ApiDashboardProps {
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
  onScrollToY?: (targetY: number) => void;
}

const TOC_SECTIONS: readonly TocSectionItem[] = [
  { id: 'api-dashboard-tldr', label: 'TL;DR' },
  { id: 'api-dashboard-problem', label: 'Problem' },
  { id: 'api-dashboard-research', label: 'Research' },
  { id: 'api-dashboard-solution', label: 'Solution' },
  { id: 'api-dashboard-approach', label: 'Approach' },
  { id: 'api-dashboard-outcome', label: 'Outcome' },
] as const;

const PRODUCT_GOALS = [
  'Give clients visibility into usage, tokens, and quotas',
  'Enable self-service',
  'Simplify monitoring',
  'Cut manual internal work',
  'Create sales signals for upsells',
] as const;

const KEY_LEARNINGS = [
  'Ownership',
  'Eliminating whole categories of tickets',
  'Building the upgrade trigger into the product',
] as const;

const BEFORE_VS_AFTER = [
  {
    label: 'Usage tracking',
    before: 'Stale',
    after: 'Real-time',
  },
  {
    label: 'Client response time',
    before: '24–48 hours',
    after: 'Self-serve',
  },
  {
    label: 'Upgrades',
    before: 'Only through sales',
    after: 'In-UI upgrade path',
  },
  {
    label: 'Developer time',
    before: '4–6 hours a week per client',
    after: 'About 30 minutes a week',
  },
] as const;

const OLD_PROCESS_STEPS = [
  'Client sends an email',
  'Team checks the spreadsheet',
  'Developer updates the token',
  'Client gets an answer 24–48 hours later',
] as const;

const PRIORITY_FLOWS = [
  'Checking usage',
  'Upgrading',
  'Debugging failed calls',
] as const;

const OVERVIEW_DECISIONS = [
  'Segmented usage bar',
  'Last reset date always visible',
  'Health gauges: error rate, latency, downtime',
  'Upgrade button in the header',
] as const;

const BILLING_DECISIONS = [
  'Renewal date shown prominently',
  'Plan comparison below the current plan',
  'Upsell built into the UI',
] as const;

const OVERVIEW_PLACEHOLDERS = [1, 2, 3, 4, 5] as const;

const BILLING_PLACEHOLDERS = [
  {
    index: 1,
    aspectClass: 'aspect-[3168/1698]',
    size: '3168 × 1698 px',
  },
  {
    index: 2,
    aspectClass: 'aspect-[2160/1158]',
    size: '2160 × 1158 px',
  },
  {
    index: 3,
    aspectClass: 'aspect-[2160/1158]',
    size: '2160 × 1158 px',
  },
] as const;

const OUTCOME_METRICS = [
  '70% fewer API-related support tickets',
  '3X upsell conversions among pilot clients',
  '+40% NPS',
  'Developer token-management time cut from 6 hours to 30 minutes a week',
] as const;

interface PlaceholderBoxProps {
  title: string;
  aspectClass: string;
  size: string;
  position: string;
  note?: string;
  className?: string;
}

function PlaceholderBox({
  title,
  aspectClass,
  size,
  position,
  note,
  className = '',
}: PlaceholderBoxProps) {
  return (
    <div
      role="img"
      aria-label={`${title} — ${size}`}
      className={[
        'w-full rounded-[22px] sm:rounded-[26px] bg-[#E5E5E7] flex flex-col items-center justify-center p-6 sm:p-8 text-center',
        aspectClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <p className="cs-item-title">{title}</p>
      {note ? <p className="mt-2 cs-meta-value">{note}</p> : null}
      <p className="mt-2 cs-meta-value">Size: {size}</p>
      <p className="mt-1 cs-meta-value">Position: {position}</p>
    </div>
  );
}

export const ApiDashboard = memo(function ApiDashboard({
  onBackToWork,
  onOpenNextProject,
  onScrollToY,
}: ApiDashboardProps) {
  return (
    <article
      data-testid="case-study-page"
      data-project-id="api-dashboard"
      className="w-full min-h-screen bg-white text-[#111111]"
    >
      <CaseStudySidebarNav
        sections={TOC_SECTIONS}
        onBackToWork={onBackToWork}
        onScrollToY={onScrollToY}
      />

      <div
        data-testid="case-study-content-container"
        className="w-full max-w-[840px] mx-auto lg:ml-[216px] lg:mr-6 xl:ml-[228px] xl:mr-auto min-[1420px]:mx-auto px-6 sm:px-10 lg:px-12 pt-24 sm:pt-28 pb-20 sm:pb-28"
      >
        <header>
          <TransitionReveal index={0}>
            <h1
              data-testid="case-study-title"
              className="cs-title [text-wrap:balance]"
            >
              API dashboard case study: self-serve usage dashboard that cut API support queries by 70%
            </h1>
          </TransitionReveal>

          <TransitionReveal index={1}>
            <p className="mt-4 sm:mt-5 cs-body">Sciflare</p>
          </TransitionReveal>

          {/* 4-Column Metadata Row with Individual Top Hairlines */}
          <TransitionReveal index={2}>
            <dl
              data-testid="case-study-meta-grid"
              className="mt-10 sm:mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7 sm:gap-8"
            >
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="cs-meta-label uppercase">Nature</dt>
                <dd className="mt-2 flex flex-col items-start text-left cs-meta-value">
                  {'Internal Tool'.split(', ').map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="cs-meta-label uppercase">Tools</dt>
                <dd className="mt-2 flex flex-col items-start text-left cs-meta-value">
                  {'Figma, Claude, Gemini, ChatGPT'.split(', ').map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="cs-meta-label uppercase">Methods</dt>
                <dd className="mt-2 flex flex-col items-start text-left cs-meta-value">
                  {'Competitor analysis, Wireframing, Usability testing'
                    .split(', ')
                    .map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                </dd>
              </div>
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="cs-meta-label uppercase">Timeline</dt>
                <dd className="mt-2 flex flex-col items-start text-left cs-meta-value">
                  {'4 weeks'.split(', ').map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
            </dl>
          </TransitionReveal>
        </header>

        {/* Hero Banner Placeholder */}
        <TransitionReveal index={3} className="mt-11 sm:mt-12">
          <div data-testid="case-study-hero-media">
            <PlaceholderBox
              title="Hero banner"
              aspectClass="aspect-[4202/3152]"
              size="4202 × 3152 px (large banner)"
              position="directly after the Nature / Tools / Methods / Timeline block"
            />
          </div>
        </TransitionReveal>

        {/* Below-the-Fold Editorial Case Study Content */}
        <div className="mt-16 sm:mt-20 space-y-16 sm:space-y-20">
          {/* ABOUT (TL;DR) */}
          <TransitionReveal index={4}>
            <section
              id="api-dashboard-tldr"
              aria-labelledby="api-dashboard-about-heading"
              className="scroll-mt-20"
            >
              <h2 id="api-dashboard-about-heading" className="cs-h-section">
                About
              </h2>
              <p className="mt-5 cs-body">
                Sciflare sells real-time sports data APIs to 30+ fantasy sports companies in India and Southeast Asia. Clients could not see their own token and quota usage, and the internal team tracked it by hand.
              </p>
            </section>
          </TransitionReveal>

          {/* PRODUCT GOALS & TARGET AUDIENCE (PROBLEM) */}
          <section
            id="api-dashboard-problem"
            aria-labelledby="api-dashboard-goals-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-14"
          >
            <div>
              <h2
                id="api-dashboard-goals-heading"
                className="mt-6 cs-h-section"
              >
                Product goals
              </h2>
              <ol className="mt-6 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                {PRODUCT_GOALS.map((goal, idx) => (
                  <li
                    key={goal}
                    className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                  >
                    <span className="cs-meta-value font-mono">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <p className="cs-body">{goal}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <h2 className="cs-h-section">Target audience</h2>
              <p className="mt-5 cs-body">
                Small-to-mid fantasy sports companies, not always technical, who asked the same three questions every month.
              </p>
            </div>
          </section>

          {/* RESEARCH & BEFORE VS AFTER */}
          <section
            id="api-dashboard-research"
            aria-labelledby="api-dashboard-research-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-14"
          >
            <div>
              <h2
                id="api-dashboard-research-heading"
                className="mt-6 cs-h-section"
              >
                Research
              </h2>
              <div className="mt-5 space-y-4">
                <p className="cs-body">
                  Three stakeholder interviews and two months of support ticket analysis.
                </p>
                <p className="cs-body">
                  <span className="cs-item-title">Competitors reviewed:</span>{' '}
                  Stripe, AWS CloudWatch, RapidAPI
                </p>
                <p className="cs-body">
                  None combined the three things needed: per-sport breakdown, multi-app tokens, and sales-linked upgrades.
                </p>
              </div>

              <div className="mt-10">
                <h3 className="cs-h-sub">Key learnings</h3>
                <p className="mt-3 cs-body">three learnings covering:</p>
                <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                  {KEY_LEARNINGS.map((learning, idx) => (
                    <li
                      key={learning}
                      className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                    >
                      <span className="cs-meta-value font-mono">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <p className="cs-body">{learning}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div>
              <h2 className="cs-h-section">Before vs after</h2>
              <div className="mt-6 border-t border-b border-[#EFEFF1] divide-y divide-[#EFEFF1]">
                <div className="hidden sm:grid sm:grid-cols-[200px_1fr_1fr] gap-6 py-4">
                  <div />
                  <p className="cs-item-title">Before</p>
                  <p className="cs-item-title">After</p>
                </div>
                {BEFORE_VS_AFTER.map((row) => (
                  <div
                    key={row.label}
                    className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[200px_1fr_1fr] gap-3 sm:gap-6 items-baseline"
                  >
                    <p className="cs-item-title">{row.label}</p>
                    <div className="grid grid-cols-2 sm:contents gap-4">
                      <div>
                        <p className="sm:hidden cs-meta-label">Before</p>
                        <p className="cs-body">{row.before}</p>
                      </div>
                      <div>
                        <p className="sm:hidden cs-meta-label">After</p>
                        <p className="cs-body">{row.after}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* OLD PROCESS FLOW, SOLUTION & ITERATIONS */}
          <section
            id="api-dashboard-solution"
            aria-labelledby="api-dashboard-old-process-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-14"
          >
            <div>
              <h2
                id="api-dashboard-old-process-heading"
                className="mt-6 cs-h-section"
              >
                Old process flow
              </h2>
              <p className="mt-5 cs-body">Four steps, repeated every month:</p>
              <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                {OLD_PROCESS_STEPS.map((step, idx) => (
                  <li
                    key={step}
                    className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                  >
                    <span className="cs-meta-value font-mono">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <p className="cs-body">{step}</p>
                  </li>
                ))}
              </ol>

              <PlaceholderBox
                title="Flow diagrams"
                aspectClass="aspect-[5536/2288]"
                note="flow diagram of the old and new process. Appears twice on the live page (likely desktop and mobile versions of the same block)."
                size="5536 × 2288 px"
                position="after the old process flow"
                className="mt-8"
              />
            </div>

            <div>
              <h2 className="cs-h-section">Solution</h2>
              <p className="mt-5 cs-body">Three priority flows:</p>
              <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                {PRIORITY_FLOWS.map((flow, idx) => (
                  <li
                    key={flow}
                    className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                  >
                    <span className="cs-meta-value font-mono">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <p className="cs-body">{flow}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-5 cs-body">
                Overview and logs launched first. Admin flows were deferred.
              </p>
            </div>

            <div>
              <h2 className="cs-h-section">Iterations</h2>
              <p className="mt-5 cs-body">
                An early single percentage ring hid which service used the quota. A segmented, color-coded usage bar replaced it and removed the top support query category.
              </p>

              <PlaceholderBox
                title="Usage bar iteration"
                aspectClass="aspect-[4400/2400]"
                note="before (single ring) and after (segmented bar). Appears twice on the live page."
                size="4400 × 2400 px"
                position="under Iterations"
                className="mt-8"
              />
            </div>
          </section>

          {/* DESIGN DECISIONS (APPROACH) */}
          <section
            id="api-dashboard-approach"
            aria-labelledby="api-dashboard-decisions-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-14"
          >
            <h2
              id="api-dashboard-decisions-heading"
              className="mt-6 cs-h-section"
            >
              Design decisions
            </h2>

            <div>
              <h3 className="cs-h-sub">Overview screen</h3>
              <ul className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                {OVERVIEW_DECISIONS.map((item) => (
                  <li key={item} className="py-4 sm:py-5">
                    <p className="cs-body">{item}</p>
                  </li>
                ))}
              </ul>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {OVERVIEW_PLACEHOLDERS.map((num) => (
                  <PlaceholderBox
                    key={num}
                    title={`Overview screens (${num} of 5)`}
                    aspectClass="aspect-[1400/1336]"
                    note="five overview screens or detail crops of the dashboard"
                    size="1400 × 1336 px each, 5 images"
                    position="under Overview decisions"
                  />
                ))}
              </div>
            </div>

            <div>
              <h3 className="cs-h-sub">Billing screen</h3>
              <ul className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                {BILLING_DECISIONS.map((item) => (
                  <li key={item} className="py-4 sm:py-5">
                    <p className="cs-body">{item}</p>
                  </li>
                ))}
              </ul>

              <div className="mt-8 space-y-6">
                {BILLING_PLACEHOLDERS.map((item) => (
                  <PlaceholderBox
                    key={item.index}
                    title={`Billing screens (${item.index} of 3)`}
                    aspectClass={item.aspectClass}
                    note="each appears twice on the live page"
                    size={item.size}
                    position="under Billing decisions"
                  />
                ))}
              </div>
            </div>
          </section>

          {/* OUTCOME / METRICS & CLOSING */}
          <section
            id="api-dashboard-outcome"
            aria-labelledby="api-dashboard-outcome-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-14"
          >
            <div>
              <h2
                id="api-dashboard-outcome-heading"
                className="mt-6 cs-h-section"
              >
                Outcome / Metrics
              </h2>
              <ol className="mt-6 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                {OUTCOME_METRICS.map((metric, idx) => (
                  <li
                    key={metric}
                    className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline"
                  >
                    <span className="cs-meta-value font-mono">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <p className="cs-body">{metric}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-5 cs-body">
                Validated with 5 pilot clients, then sold as a bundled offering.
              </p>
            </div>

            <div className="pt-10 border-t border-[#ECECEE] space-y-3">
              <h2 className="cs-h-section">Closing</h2>
              <p className="cs-body">
                <span className="cs-item-title">Summary:</span> the bundled launch and higher renewal rates
              </p>
              <p className="cs-body">
                <span className="cs-item-title">CTA:</span> invitation to get in touch
              </p>
            </div>
          </section>

          {/* Next Case Study Navigation */}
          <CaseStudyNextFooter
            onBackToWork={onBackToWork}
            nextSlug="kanakku-pos"
            nextLabel="kanakku pos — Keeping Indian shop counters billing through any Internet outage."
            nextPreloadImageSrc="/assets/aistudio/thumb_kanakku.webp"
            onOpenNextProject={onOpenNextProject}
          />
        </div>
      </div>
    </article>
  );
});
