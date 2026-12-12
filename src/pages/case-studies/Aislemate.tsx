import { memo, useEffect, useRef } from 'react';
import { CaseStudyNextFooter } from '../../components/case-study/CaseStudyNextFooter';
import {
  CaseStudySidebarNav,
  type TocSectionItem,
} from '../../components/case-study/CaseStudySidebarNav';
import { ImagePlaceholder } from '../../components/case-study/ImagePlaceholder';
import { TransitionReveal } from '../../components/transition/TransitionReveal';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export interface Getset11Props {
  onBackToWork: () => void;
  onOpenNextProject: (projectId: string) => void;
  onScrollToY?: (targetY: number) => void;
}

const TOC_SECTIONS: readonly TocSectionItem[] = [
  { id: 'aislemate-tldr', label: 'TL;DR' },
  { id: 'aislemate-problem', label: 'Problem Statement' },
  { id: 'aislemate-research', label: 'User Research' },
  { id: 'aislemate-ux-solution', label: 'UX Solution' },
  { id: 'aislemate-ideation', label: 'Ideation' },
  { id: 'aislemate-wireframes', label: 'Wireframes' },
  { id: 'aislemate-ui-design', label: 'User Interface Design' },
  { id: 'aislemate-validation', label: 'Validation & Metrics' },
  { id: 'aislemate-whats-next', label: "What's Next" },
] as const;

const CASUAL_RESEARCH_PHOTOS = [
  {
    src: '/assets/aistudio/aislemate_casual_research_1.webp',
    alt: 'Casual research session photo 1 of 3',
    frameClass: 'sm:min-w-0 sm:flex-[0.9192_1_12px] lg:flex-none',
    imgClass: 'aspect-[239/260] h-[200px] sm:w-full sm:h-auto lg:w-auto lg:h-[108px]',
    stackClass: 'research-stack-item-1',
  },
  {
    src: '/assets/aistudio/aislemate_casual_research_2.webp',
    alt: 'Casual research session photo 2 of 3',
    frameClass: 'sm:min-w-0 sm:flex-[1.0654_1_12px] lg:flex-none',
    imgClass: 'aspect-[277/260] h-[200px] sm:w-full sm:h-auto lg:w-auto lg:h-[108px]',
    stackClass: 'research-stack-item-2',
  },
  {
    src: '/assets/aistudio/aislemate_casual_research_3.webp',
    alt: 'Casual research session photo 3 of 3',
    frameClass: 'sm:min-w-0 sm:flex-[1.7808_1_12px] lg:flex-none',
    imgClass: 'aspect-[463/260] h-[200px] sm:w-full sm:h-auto lg:w-auto lg:h-[108px]',
    stackClass: 'research-stack-item-3',
  },
] as const;

function CasualResearchPhotos() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    if (prefersReducedMotion) {
      el.style.removeProperty('--stack-p1');
      el.style.removeProperty('--stack-p2');
      el.style.removeProperty('--stack-p3');
      return;
    }

    const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

    const computeTarget = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const denom = 0.5 * vh + rect.height * 0.5;
      return denom > 0 ? clamp01((vh - rect.top) / denom) : 1;
    };

    const applyProgress = (value: number) => {
      const eased = value * value * (3 - 2 * value);
      const p1 = clamp01(eased / 0.88);
      const p2 = clamp01((eased - 0.06) / 0.88);
      const p3 = clamp01((eased - 0.12) / 0.88);
      el.style.setProperty('--stack-p1', p1.toFixed(4));
      el.style.setProperty('--stack-p2', p2.toFixed(4));
      el.style.setProperty('--stack-p3', p3.toFixed(4));
    };

    let current = computeTarget();
    let target = current;
    let rafId = 0;
    let lastTime = 0;

    applyProgress(current);

    const tick = (now: number) => {
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;
      target = computeTarget();
      const alpha = 1 - Math.exp(-dt * 18);
      current += (target - current) * alpha;

      if (Math.abs(target - current) < 0.0005) {
        current = target;
        applyProgress(current);
        rafId = 0;
        lastTime = 0;
        return;
      }

      applyProgress(current);
      rafId = window.requestAnimationFrame(tick);
    };

    const schedule = () => {
      target = computeTarget();
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      target = computeTarget();
      current = target;
      applyProgress(current);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        lastTime = 0;
      }
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', handleResize);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={wrapperRef}
      className="mt-7 sm:mt-12 lg:mt-14 mb-12 sm:mb-16 lg:mb-20 lg:flex lg:items-center"
    >
      <div className="-mx-6 px-6 py-3 sm:py-0 flex items-stretch gap-4 overflow-x-auto snap-x snap-mandatory scroll-pl-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:overflow-visible sm:snap-none sm:w-full lg:w-auto lg:shrink-0">
        {CASUAL_RESEARCH_PHOTOS.map((photo) => (
          <div
            key={photo.src}
            className={[
              'shrink-0 snap-start research-liquid-glass-frame',
              photo.stackClass,
              photo.frameClass,
            ].join(' ')}
          >
            <img
              src={photo.src}
              loading="lazy"
              alt={photo.alt}
              className={[
                'block max-w-none sm:max-w-full object-cover research-liquid-glass-media',
                photo.imgClass,
              ].join(' ')}
            />
          </div>
        ))}
      </div>

      <svg
        viewBox="0 0 120 84"
        fill="none"
        stroke="#326ed6"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="hidden lg:block w-16 shrink-0 mx-5"
      >
        <path d="M4 58 C20 50 44 56 40 70 C37 82 20 78 26 64 C34 46 66 34 114 24" />
        <path d="M102 16 L114 24 L103 33" />
      </svg>

      <p className="mt-3 sm:mt-6 lg:mt-0 lg:flex-1 font-handwriting text-[#326ed6] text-[16px] font-normal leading-[1.6] text-left">
        People usually open up more in relaxed conversations than in formal interviews. So I kept the setup casual, more like tea, stories, and room to rant than a structured Q&amp;A.
      </p>
    </div>
  );
}

interface PieChartCardProps {
  percentage: number;
  before: string;
  highlight: string;
  after?: string;
}

const SURVEY_INSIGHT_PIES: readonly PieChartCardProps[] = [
  {
    percentage: 63,
    before: '63% of shoppers ',
    highlight: 'depend on rough planning',
    after: ' instead of structured lists',
  },
  {
    percentage: 55,
    before: '55% of shoppers ',
    highlight: 'ask staff',
    after: ' when they cannot find a product',
  },
  {
    percentage: 95,
    before: '95% found indoor ',
    highlight: 'product location useful',
  },
  {
    percentage: 75,
    before: '75% would ',
    highlight: 'use their phone',
    after: ' if shopping became easier',
  },
  {
    percentage: 64,
    before: '64% of shoppers identified ',
    highlight: 'finding products',
    after: ' as a key challenge',
  },
  {
    percentage: 75,
    before: '75% would ',
    highlight: 'definitely use their phone',
    after: ' if shopping became easier',
  },
] as const;

function PieChartCard({
  percentage,
  before,
  highlight,
  after,
}: PieChartCardProps) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const cx = 80;
  const cy = 80;
  const r = 80;
  const emptyAngle = ((100 - clamped) / 100) * Math.PI * 2;
  const endX = cx + r * Math.sin(emptyAngle);
  const endY = cy - r * Math.cos(emptyAngle);
  const largeArcFlag = clamped > 50 ? 1 : 0;
  const slicePath = `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${largeArcFlag} 0 ${endX.toFixed(2)} ${endY.toFixed(2)} Z`;

  const labelAngle =
    clamped >= 85
      ? (112 * Math.PI) / 180
      : Math.min((135 * Math.PI) / 180, Math.max((96 * Math.PI) / 180, (clamped / 100) * Math.PI));
  const labelRadius = 32;
  const labelX = cx - labelRadius * Math.sin(labelAngle);
  const labelY = cy - labelRadius * Math.cos(labelAngle);

  return (
    <div className="flex flex-col items-center text-center">
      <svg
        viewBox="0 0 160 160"
        role="img"
        aria-label={`${clamped}%`}
        className="w-[144px] h-[144px] shrink-0"
      >
        <circle cx={cx} cy={cy} r={r} fill="#F0F0F0" />
        {clamped >= 100 ? (
          <circle cx={cx} cy={cy} r={r} fill="#648DDB" />
        ) : clamped > 0 ? (
          <path d={slicePath} fill="#648DDB" />
        ) : null}
        <text
          x={labelX.toFixed(1)}
          y={labelY.toFixed(1)}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#FFFFFF"
          fontSize="14"
          fontWeight="500"
        >
          {clamped}%
        </text>
      </svg>
      <p className="mt-6 text-m font-medium text-[#666666] text-center">
        {before}
        <span className="font-semibold text-[#111111]">{highlight}</span>
        {after}
      </p>
    </div>
  );
}

export const Getset11 = memo(function Getset11({
  onBackToWork,
  onOpenNextProject,
  onScrollToY,
}: Getset11Props) {
  return (
    <article
      data-testid="case-study-page"
      data-project-id="aislemate"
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
              className="text-xl md:text-2xl lg:text-3xl font-bold text-[#111111] [text-wrap:balance]"
            >
              Aislemate: A smart grocery shopping app
            </h1>
          </TransitionReveal>

          <TransitionReveal index={1}>
            <p className="mt-4 sm:mt-5 text-m font-medium text-[#666666]">
              An in-store grocery companion connecting planning, navigation, item validation, and self-checkout
            </p>
          </TransitionReveal>

          {/* 4-Column Metadata Row with Individual Top Hairlines */}
          <TransitionReveal index={2}>
            <dl
              data-testid="case-study-meta-grid"
              className="mt-10 sm:mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7 sm:gap-8"
            >
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#326ed6]">
                  Role
                </dt>
                <dd className="mt-2 flex flex-col items-start text-left text-[14px] font-medium text-[#666666]">
                  {'Researcher, UI Designer'.split(', ').map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#326ed6]">
                  Timeline
                </dt>
                <dd className="mt-2 flex flex-col items-start text-left text-[14px] font-medium text-[#666666]">
                  {'4 Weeks'.split(', ').map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#326ed6]">
                  Nature
                </dt>
                <dd className="mt-2 flex flex-col items-start text-left text-[14px] font-medium text-[#666666]">
                  {'Concept Design, Mobile App'.split(', ').map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
              <div className="border-t border-[#E5E5EA] pt-4">
                <dt className="font-mono text-label font-medium uppercase text-[#326ed6]">
                  Methods
                </dt>
                <dd className="mt-2 flex flex-col items-start text-left text-[14px] font-medium text-[#666666]">
                  {'Surveys, Interviews, Competitor Analysis'.split(', ').map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
            </dl>
          </TransitionReveal>
        </header>

        {/* Hero Showcase */}
        <TransitionReveal index={3} className="mt-11 sm:mt-12">
          <div
            data-testid="case-study-hero-media"
            className="w-full aspect-[577/390] rounded-[22px] sm:rounded-[26px] overflow-hidden bg-[#E5E5E7]"
          >
            <img
              src="/assets/aistudio/aislemate_thumbnail_70114150.webp"
              alt="Aislemate smart grocery shopping mobile app showcase"
              className="w-full h-full object-cover"
            />
          </div>
        </TransitionReveal>

        {/* Below-the-Fold Editorial Case Study Content */}
        <div className="mt-16 sm:mt-20 space-y-16 sm:space-y-20">
          {/* TL;DR */}
          <TransitionReveal index={4}>
            <section
              id="aislemate-tldr"
              aria-labelledby="aislemate-tldr-heading"
              className="scroll-mt-20"
            >
              <h2
                id="aislemate-tldr-heading"
                className="text-xl lg:text-2xl font-semibold text-[#111111]"
              >
                TL;DR
              </h2>
              <dl className="mt-6 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                <div className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-1.5 sm:gap-6 items-baseline">
                  <dt className="text-s sm:text-m font-semibold text-[#111111]">
                    What
                  </dt>
                  <dd className="text-m font-medium text-[#666666]">
                    I designed Aislemate, an in-store grocery app that turns lists into aisle-by-aisle routes, tracks your bill as you scan items, and lets you pay with one tap.
                  </dd>
                </div>
                <div className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-1.5 sm:gap-6 items-baseline">
                  <dt className="text-s sm:text-m font-semibold text-[#111111]">
                    Why
                  </dt>
                  <dd className="text-m font-medium text-[#666666]">
                    Shoppers enter stores unsure where items are or how long queues will take. Among 60+ surveyed shoppers, most said finding a product takes longer than deciding to buy it.
                  </dd>
                </div>
                <div className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-1.5 sm:gap-6 items-baseline">
                  <dt className="text-s sm:text-m font-semibold text-[#111111]">
                    Outcome
                  </dt>
                  <dd className="text-m font-medium text-[#666666]">
                    Not tested with live shoppers yet, though nearly all 60+ surveyed shoppers said they were open to an in-store app. Next is a test with 5–6 shoppers in a real store.
                  </dd>
                </div>
                <div className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-1.5 sm:gap-6 items-baseline">
                  <dt className="text-s sm:text-m font-semibold text-[#111111]">
                    My Role
                  </dt>
                  <dd className="text-m font-medium text-[#666666]">
                    Solo researcher and UI designer over 4 weeks, covering interviews, a 60+ person survey, competitor analysis, wireframes, and three core in-store flows.
                  </dd>
                </div>
              </dl>
            </section>
          </TransitionReveal>

          {/* PROBLEM STATEMENT */}
          <section
            id="aislemate-problem"
            aria-labelledby="aislemate-problem-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1]"
          >
            <h2
              id="aislemate-problem-heading"
              className="mt-6 text-xl lg:text-2xl font-semibold text-[#111111]"
            >
              Problem Statement
            </h2>
            <div className="mt-5 space-y-4">
              <p className="text-m font-medium text-[#666666]">
                Quick commerce has set expectations for speed and visibility. But in physical stores, shoppers still walk in without knowing where items are, whether they&apos;re in stock, or how long checkout will take.
              </p>
              <p className="text-m font-medium text-[#666666]">
                Even small shopping trips turn into time-consuming tasks, with people walking through multiple aisles and waiting in unpredictable queues.
              </p>
              <p className="text-m font-medium text-[#666666]">
                Despite this, the in-store experience, where most grocery shopping in India still happens, remains largely unsupported by digital products.
              </p>
            </div>
            <blockquote className="mt-16 sm:mt-20 border-l-2 border-[#111111] pl-5 py-1">
              <p className="text-l font-semibold text-[#111111]">
                How might we bring the speed and convenience of online grocery shopping to the in-store experience?
              </p>
            </blockquote>
          </section>

          {/* USER RESEARCH */}
          <section
            id="aislemate-research"
            aria-labelledby="aislemate-research-heading"
            className="scroll-mt-20 space-y-12 sm:space-y-14"
          >
            <div>
              <h2
                id="aislemate-research-heading"
                className="text-xl lg:text-2xl font-semibold text-[#111111]"
              >
                User Research
              </h2>
              <div className="mt-5 space-y-4">
                <p className="text-m font-medium text-[#666666]">
                  Before moving into design, I conducted detailed user research to understand users&apos; needs, behaviours, and shopping preferences. Rather than designing based on assumptions, I prioritised uncovering user motivations, pain points, and decision-making patterns to ensure design decisions were grounded in real user needs.
                </p>
                <p className="text-m font-medium text-[#666666]">
                  To build a balanced understanding, I combined qualitative and quantitative research methods, using interviews to capture emotional context and survey data to validate patterns with measurable insights.
                </p>
              </div>
            </div>

            {/* Research Goals */}
            <div>
              <h3 className="text-m sm:text-l font-semibold text-[#1D1D1F] text-left">
                Research Goals :
              </h3>
              <div className="mt-5 w-full max-w-full flex flex-col md:flex-row gap-6 [&:has(div:hover)>div:not(:hover)]:blur-[3px]">
                <div className="relative group/card hover:z-20 flex-1 min-w-0 bg-[#F6F6F6] rounded-[8px] py-12 px-8 flex items-center justify-center text-center transition-[filter] duration-300 ease-out motion-reduce:transition-none">
                  <p className="text-m font-medium text-[#1D1D1F]">
                    Understand shoppers&apos; planning behaviours before entering a supermarket.
                  </p>
                  <span className="pointer-events-none absolute z-10 right-[-12px] bottom-[-36px] w-max max-w-[320px] -rotate-3 text-left font-handwriting text-[#326ed6] text-[32px] font-normal leading-[1.3] opacity-0 translate-y-1 transition-[opacity,translate] duration-300 ease-out group-hover/card:opacity-100 group-hover/card:translate-y-0 motion-reduce:transition-none">
                    do they plan at home, or wing it once inside?
                  </span>
                </div>
                <div className="relative group/card hover:z-20 flex-1 min-w-0 bg-[#F6F6F6] rounded-[8px] py-12 px-8 flex items-center justify-center text-center transition-[filter] duration-300 ease-out motion-reduce:transition-none">
                  <p className="text-m font-medium text-[#1D1D1F]">
                    Identify the biggest pain points during in-store navigation and product discovery.
                  </p>
                  <span className="pointer-events-none absolute z-10 right-[-12px] bottom-[-36px] w-max max-w-[320px] -rotate-3 text-left font-handwriting text-[#326ed6] text-[32px] font-normal leading-[1.3] opacity-0 translate-y-1 transition-[opacity,translate] duration-300 ease-out group-hover/card:opacity-100 group-hover/card:translate-y-0 motion-reduce:transition-none">
                    where exactly do people get stuck or lose time?
                  </span>
                </div>
                <div className="relative group/card hover:z-20 flex-1 min-w-0 bg-[#F6F6F6] rounded-[8px] py-12 px-8 flex items-center justify-center text-center transition-[filter] duration-300 ease-out motion-reduce:transition-none">
                  <p className="text-m font-medium text-[#1D1D1F]">
                    Explore how shoppers manage shopping lists and remember items throughout their trip.
                  </p>
                  <span className="pointer-events-none absolute z-10 right-[-12px] bottom-[-36px] w-max max-w-[320px] -rotate-3 text-left font-handwriting text-[#326ed6] text-[32px] font-normal leading-[1.3] opacity-0 translate-y-1 transition-[opacity,translate] duration-300 ease-out group-hover/card:opacity-100 group-hover/card:translate-y-0 motion-reduce:transition-none">
                    paper, WhatsApp or memory: what actually works?
                  </span>
                </div>
              </div>
            </div>

            {/* Qualitative Research */}
            <div>
              <h3 className="text-l lg:text-xl font-semibold text-[#1D1D1F]">
                Qualitative Research
              </h3>
              <div className="mt-4 space-y-4">
                <p className="text-m font-medium text-[#666666]">
                  For qualitative research, I held informal chats, both face-to-face and virtual, averaging 20 minutes each and powered by countless cups of tea, to learn more about their shopping journey. Rather than asking scripted questions, I encouraged people to talk through their real shopping experience, which helped uncover candid behaviours and pain points they often didn&apos;t consciously notice.
                </p>
              </div>
              <CasualResearchPhotos />
              <div className="mt-10">
                <h4 className="text-m sm:text-l font-semibold text-[#1D1D1F]">
                  Identified Pain Points from Qualitative Research
                </h4>
                <p className="mt-4 text-m font-medium text-[#666666]">
                  After analysing the interview data, I identified and summarised six recurring pain points that emerged as the most critical issues to address.
                </p>
                <div className="hidden sm:block mt-7 rounded-[22px] sm:rounded-[26px] overflow-hidden">
                  <img
                    src="/assets/aistudio/aislemate_pain_points.webp"
                    width={1793}
                    height={1523}
                    loading="lazy"
                    alt="Illustrated storyboard of six pain points from qualitative research"
                    className="block w-full h-auto"
                  />
                </div>
                <div className="mt-7 -mx-6 px-6 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-pl-6 sm:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="shrink-0 snap-start w-[240px] rounded-[22px] overflow-hidden">
                    <img
                      src="/assets/aistudio/aislemate_pain_point_1.webp"
                      width={960}
                      height={1054}
                      loading="lazy"
                      alt="Pain point 1 of 6 from qualitative research"
                      className="block w-full h-auto"
                    />
                  </div>
                  <div className="shrink-0 snap-start w-[240px] rounded-[22px] overflow-hidden">
                    <img
                      src="/assets/aistudio/aislemate_pain_point_2.webp"
                      width={960}
                      height={1054}
                      loading="lazy"
                      alt="Pain point 2 of 6 from qualitative research"
                      className="block w-full h-auto"
                    />
                  </div>
                  <div className="shrink-0 snap-start w-[240px] rounded-[22px] overflow-hidden">
                    <img
                      src="/assets/aistudio/aislemate_pain_point_3.webp"
                      width={960}
                      height={1054}
                      loading="lazy"
                      alt="Pain point 3 of 6 from qualitative research"
                      className="block w-full h-auto"
                    />
                  </div>
                  <div className="shrink-0 snap-start w-[240px] rounded-[22px] overflow-hidden">
                    <img
                      src="/assets/aistudio/aislemate_pain_point_4.webp"
                      width={960}
                      height={1054}
                      loading="lazy"
                      alt="Pain point 4 of 6 from qualitative research"
                      className="block w-full h-auto"
                    />
                  </div>
                  <div className="shrink-0 snap-start w-[240px] rounded-[22px] overflow-hidden">
                    <img
                      src="/assets/aistudio/aislemate_pain_point_5.webp"
                      width={960}
                      height={1054}
                      loading="lazy"
                      alt="Pain point 5 of 6 from qualitative research"
                      className="block w-full h-auto"
                    />
                  </div>
                  <div className="shrink-0 snap-start w-[240px] rounded-[22px] overflow-hidden">
                    <img
                      src="/assets/aistudio/aislemate_pain_point_6.webp"
                      width={960}
                      height={1054}
                      loading="lazy"
                      alt="Pain point 6 of 6 from qualitative research"
                      className="block w-full h-auto"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Quantitative Research */}
            <div>
              <h3 className="text-l lg:text-xl font-semibold text-[#1D1D1F]">
                Quantitative Research
              </h3>
              <div className="mt-4 space-y-4">
                <p className="text-m font-medium text-[#666666]">
                  To support interview insights with measurable data, I created an online survey and gathered responses from 60+ participants aged 20–55, including working professionals, homemakers, and students who regularly shop at retail stores.
                </p>
                <p className="text-m font-medium text-[#666666]">
                  To capture diverse perspectives, the survey was shared across WhatsApp groups of family, friends, college communities, and office colleagues, helping reach people with varied shopping habits and routines.
                </p>
                <p className="text-m font-medium text-[#666666]">
                  The survey explored shopping behaviour, planning patterns, product discovery challenges, checkout experiences, and openness to mobile-assisted shopping.
                </p>
              </div>
              <div className="my-[50px] overflow-hidden">
                <img
                  src="/assets/aistudio/aislemate_quant_1.webp"
                  width={1184}
                  height={482}
                  loading="lazy"
                  alt="Quantitative survey responses visual"
                  className="block w-full h-auto aspect-[1184/482]"
                />
              </div>
            </div>

            {/* Insights Derived from Survey Responses */}
            <div>
              <h3 className="text-l lg:text-xl font-semibold text-[#1D1D1F]">
                Insights Derived from Survey Responses
              </h3>
              <p className="mt-4 text-m font-medium text-[#666666]">
                While interviews uncovered personal experiences and emotions, survey responses helped measure how common those frustrations were. The following findings highlight the strongest patterns that emerged across participants.
              </p>
              <div className="my-[50px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12">
                {SURVEY_INSIGHT_PIES.map((item, idx) => (
                  <PieChartCard
                    key={`${item.percentage}-${idx}`}
                    percentage={item.percentage}
                    before={item.before}
                    highlight={item.highlight}
                    after={item.after}
                  />
                ))}
              </div>
            </div>

            {/* Competitor Analysis */}
            <div>
              <h3 className="text-l lg:text-xl font-semibold text-[#1D1D1F]">
                Competitor Analysis
              </h3>
              <p className="mt-4 text-m font-medium text-[#666666]">
                I reviewed how existing apps support shoppers, and found a gap between planning, finding and paying.
              </p>
              <dl className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                <div className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[260px_1fr] gap-1.5 sm:gap-6 items-baseline">
                  <dt className="text-m font-semibold text-[#111111]">
                    Delivery apps (e.g. Blinkit, Zepto, BigBasket)
                  </dt>
                  <dd className="text-m font-medium text-[#666666]">
                    strong discovery and speed, but no in-store support.
                  </dd>
                </div>
                <div className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[260px_1fr] gap-1.5 sm:gap-6 items-baseline">
                  <dt className="text-m font-semibold text-[#111111]">
                    Scan-and-go apps (e.g. Walmart Scan &amp; Go)
                  </dt>
                  <dd className="text-m font-medium text-[#666666]">
                    solve checkout, but not finding items.
                  </dd>
                </div>
                <div className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[260px_1fr] gap-1.5 sm:gap-6 items-baseline">
                  <dt className="text-m font-semibold text-[#111111]">
                    Retailer apps
                  </dt>
                  <dd className="text-m font-medium text-[#666666]">
                    mostly promotions and loyalty, with little navigation.
                  </dd>
                </div>
              </dl>
              <p className="mt-5 text-m font-semibold text-[#111111]">
                Gap: no product connects the list, the route and the checkout into one flow.
              </p>
              <div
                className="mt-7 w-full aspect-[16/9] rounded-[22px] sm:rounded-[26px] bg-[#efefef] bg-[radial-gradient(circle,#c9c9c9_1px,transparent_1.5px)] bg-[length:20px_20px] flex items-center justify-center p-6"
              >
                <div className="flex flex-wrap items-center justify-center gap-6">
                  {[
                    { name: 'Blinkit', src: '/assets/aistudio/competitors/blinkit.svg' },
                    { name: 'Zepto', src: '/assets/aistudio/competitors/zepto.svg' },
                    { name: 'BigBasket', src: '/assets/aistudio/competitors/bigbasket.svg' },
                    { name: 'Walmart', src: '/assets/aistudio/competitors/walmart.svg' },
                  ].map((brand) => (
                    <div
                      key={brand.name}
                      className="bg-white p-3 logo-squircle flex items-center justify-center"
                    >
                      <img
                        src={brand.src}
                        alt={`${brand.name} logo`}
                        loading="lazy"
                        className="w-[72px] h-[72px] object-contain"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* User Research Takeaways */}
            <div className="bg-[#F1F1F3] rounded-[22px] sm:rounded-[26px] p-6 sm:p-8">
              <h3 className="text-l lg:text-xl font-semibold text-[#1D1D1F]">
                User Research Takeaways
              </h3>
              <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                <li className="border-t border-[#ECECEE] pt-3.5 flex items-baseline gap-3.5">
                  <span className="font-mono text-label font-medium text-[#86868B] shrink-0">
                    01
                  </span>
                  <span className="text-m font-medium text-[#666666]">
                    Finding products is harder than choosing them
                  </span>
                </li>
                <li className="border-t border-[#ECECEE] pt-3.5 flex items-baseline gap-3.5">
                  <span className="font-mono text-label font-medium text-[#86868B] shrink-0">
                    02
                  </span>
                  <span className="text-m font-medium text-[#666666]">
                    Lists help people remember, but not navigate
                  </span>
                </li>
                <li className="border-t border-[#ECECEE] pt-3.5 flex items-baseline gap-3.5">
                  <span className="font-mono text-label font-medium text-[#86868B] shrink-0">
                    03
                  </span>
                  <span className="text-m font-medium text-[#666666]">
                    Shoppers lose time walking and backtracking
                  </span>
                </li>
                <li className="border-t border-[#ECECEE] pt-3.5 flex items-baseline gap-3.5">
                  <span className="font-mono text-label font-medium text-[#86868B] shrink-0">
                    04
                  </span>
                  <span className="text-m font-medium text-[#666666]">
                    Mobile assistance is widely accepted
                  </span>
                </li>
                <li className="border-t border-[#ECECEE] pt-3.5 flex items-baseline gap-3.5">
                  <span className="font-mono text-label font-medium text-[#86868B] shrink-0">
                    05
                  </span>
                  <span className="text-m font-medium text-[#666666]">
                    Queues and checkout disrupt the shopping flow
                  </span>
                </li>
                <li className="border-t border-[#ECECEE] pt-3.5 flex items-baseline gap-3.5">
                  <span className="font-mono text-label font-medium text-[#86868B] shrink-0">
                    06
                  </span>
                  <span className="text-m font-medium text-[#666666]">
                    Users want shopping to feel faster and simpler
                  </span>
                </li>
              </ul>
            </div>
          </section>

          {/* UX SOLUTION */}
          <section
            id="aislemate-ux-solution"
            aria-labelledby="aislemate-ux-solution-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1]"
          >
            <h2
              id="aislemate-ux-solution-heading"
              className="mt-12 text-xl lg:text-2xl font-semibold text-[#111111]"
            >
              UX Solution
            </h2>
            <div className="mt-5 space-y-4">
              <p className="text-m font-medium text-[#666666]">
                Instead of building another delivery app, I focused on what actually happens inside the store. The goal was simple: help people get in, find what they need, and get out without wasting time.
              </p>
              <p className="text-m font-medium text-[#666666]">
                So the experience was designed to connect everything into one flow, instead of leaving users to figure things out on their own.
              </p>
              <p className="text-m font-medium text-[#666666]">
                This came down to three key parts:
              </p>
            </div>
            <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  01
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Turning shopping lists into something you can actually use inside the store
                </p>
              </li>
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  02
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Helping people find items without walking every aisle or asking for help
                </p>
              </li>
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  03
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Reducing guesswork with real-time info, like product details and checkout wait time
                </p>
              </li>
            </ol>
          </section>

          {/* IDEATION */}
          <section
            id="aislemate-ideation"
            aria-labelledby="aislemate-ideation-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1]"
          >
            <h2
              id="aislemate-ideation-heading"
              className="mt-12 text-xl lg:text-2xl font-semibold text-[#111111]"
            >
              Ideation
            </h2>
            <p className="mt-3.5 text-m font-medium text-[#666666]">
              My first flow treated checkout as a separate stage after shopping. While sketching it, I realised the cart could build as the user picks items, which removed an entire step and led to the scan-as-you-pick approach.
            </p>
            <iframe
              style={{ border: '1px solid rgba(0,0,0,0.1)' }}
              className="mt-7 w-full aspect-[16/9]"
              src="https://embed.figma.com/board/uC51Z1l4mqtyFg34rcZs04/Aislemate?node-id=2-379&embed-host=share"
              allowFullScreen
              loading="lazy"
              title="Aislemate user flow board"
            />
            <p className="mt-3 text-center text-[14px] font-normal leading-[1.6] text-[#9AA0A6]">
              Earliest form of user flows
            </p>
          </section>

          {/* WIREFRAMES */}
          <section
            id="aislemate-wireframes"
            aria-labelledby="aislemate-wireframes-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1]"
          >
            <h2
              id="aislemate-wireframes-heading"
              className="mt-12 text-l sm:text-xl font-bold text-[#111111]"
            >
              Wireframes
            </h2>
            <p className="mt-5 text-m font-medium text-[#666666]">
              I translated ideas into mid-fidelity wireframes early, before committing to visual design. This helped me test the core flows and catch structural issues before they became expensive to fix at the hi-fi stage.
            </p>
            <img
              src="/assets/aistudio/aislemate_wireframes_1.webp"
              alt="Mid-fidelity wireframes placeholder"
              loading="lazy"
              className="mt-7 block w-full h-auto aspect-[2552/1269] rounded-[22px] sm:rounded-[26px]"
            />
          </section>

          {/* USER INTERFACE DESIGN */}
          <section
            id="aislemate-ui-design"
            aria-labelledby="aislemate-ui-design-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1] space-y-12 sm:space-y-16"
          >
            <div>
              <h2
                id="aislemate-ui-design-heading"
                className="mt-12 text-xl lg:text-2xl font-semibold text-[#111111]"
              >
                User Interface Design
              </h2>
              <p className="mt-5 text-m font-medium text-[#666666]">
                Based on early research, I identified three core flows that cover most in-store shopping behaviours:
              </p>
              <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_170px_1fr] gap-1.5 sm:gap-4 items-baseline">
                  <span className="font-mono text-label font-medium text-[#86868B]">
                    01
                  </span>
                  <span className="text-m font-semibold text-[#111111]">
                    List to basket
                  </span>
                  <p className="text-m font-medium text-[#666666]">
                    Create a shopping list → navigate in-store → scan items → self-checkout
                  </p>
                </li>
                <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_170px_1fr] gap-1.5 sm:gap-4 items-baseline">
                  <span className="font-mono text-label font-medium text-[#86868B]">
                    02
                  </span>
                  <span className="text-m font-semibold text-[#111111]">
                    Search to basket
                  </span>
                  <p className="text-m font-medium text-[#666666]">
                    Search for a product → view aisle location and stock → navigate → scan → checkout
                  </p>
                </li>
                <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_170px_1fr] gap-1.5 sm:gap-4 items-baseline">
                  <span className="font-mono text-label font-medium text-[#86868B]">
                    03
                  </span>
                  <span className="text-m font-semibold text-[#111111]">
                    Discover
                  </span>
                  <p className="text-m font-medium text-[#666666]">
                    Browse deals, check crowd timings, and explore recipes while planning the visit
                  </p>
                </li>
              </ol>
            </div>

            {/* Design Decisions 1–5 */}
            <div className="space-y-14 sm:space-y-16">
              {/* Design Decision 01 */}
              <div className="space-y-6">
                <div>
                  <p className="font-eyebrow text-label font-medium uppercase text-[#326ed6]">
                    Design Decision 01
                  </p>
                  <h3 className="mt-2 text-l font-semibold text-[#111111]">
                    Three ways to create a list
                  </h3>
                </div>
                <ImagePlaceholder
                  label="Design Decision 1 UI screens placeholder"
                  aspectClass="aspect-[16/10]"
                />
                <dl className="divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Insight
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      People already keep grocery lists in different ways, like WhatsApp, notes, or photos, and won&apos;t rewrite them.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Decision
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Instead of changing that habit, the app supports it. Users can type, paste, or scan a list. The scan option turns a handwritten list into items, so there&apos;s no need to rewrite anything.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Considered
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      A single in-app list builder. It would be cleaner, but it forces a behaviour change.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Tradeoff
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Handwriting recognition will sometimes misread items, so scanned items are shown for quick confirmation before the list is saved.
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Design Decision 02 */}
              <div className="space-y-6">
                <div>
                  <p className="font-eyebrow text-label font-medium uppercase text-[#326ed6]">
                    Design Decision 02
                  </p>
                  <h3 className="mt-2 text-l font-semibold text-[#111111]">
                    List items map to aisles and guide you through the store
                  </h3>
                </div>
                <ImagePlaceholder
                  label="Design Decision 2 UI screens placeholder"
                  aspectClass="aspect-[16/10]"
                />
                <dl className="divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Insight
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Lists help people remember but not navigate, so shoppers backtrack.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Decision
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Once a list is saved, each item is linked to a store location and arranged into a simple walking route. The &quot;Up next&quot; bar shows what to pick next, where to go, and how far it is.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Why this matters
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Without this, the list is just a checklist. With it, the list becomes a navigation system. This is the product&apos;s core value proposition: the moment where the app saves real time and reduces the cognitive load of remembering &quot;where did I see that?&quot;
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Considered
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      A full store map with a pin for every item. It looks impressive but demands attention while walking and pushing a trolley.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Tradeoff
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      A fixed route doesn&apos;t suit shoppers who browse, so users can skip or reorder items and the route recalculates.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Edge case
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      If stock data is wrong, an item can be marked &quot;not found&quot; and removed from the route.
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Design Decision 03 */}
              <div className="space-y-6">
                <div>
                  <p className="font-eyebrow text-label font-medium uppercase text-[#326ed6]">
                    Design Decision 03
                  </p>
                  <h3 className="mt-2 text-l font-semibold text-[#111111]">
                    Scan as you pick, because &quot;checkout is already done by the time you&apos;re done shopping&quot;
                  </h3>
                </div>
                <ImagePlaceholder
                  label="Design Decision 3 UI screens placeholder"
                  aspectClass="aspect-[16/10]"
                />
                <dl className="divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Insight
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Queues break the shopping flow, and the wait is unpredictable.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Decision
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      As users pick items, they scan the barcode and the cart builds automatically in the background. By the time they&apos;re done, the bill is ready. Payment takes a single tap, with no queue and no re-scanning.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Considered
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Smart carts or camera-based item detection. Both need hardware the store doesn&apos;t have.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Tradeoff
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Self-scanning relies on shopper honesty, so stores will want a spot check or random audit at exit. I designed the shopper side and flagged this as a store-side requirement.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Edge case
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      If a barcode doesn&apos;t work, users can enter the product number manually, so checkout doesn&apos;t get blocked.
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Design Decision 04 */}
              <div className="space-y-6">
                <div>
                  <p className="font-eyebrow text-label font-medium uppercase text-[#326ed6]">
                    Design Decision 04
                  </p>
                  <h3 className="mt-2 text-l font-semibold text-[#111111]">
                    Search and product details are designed for in-store use
                  </h3>
                </div>
                <ImagePlaceholder
                  label="Design Decision 4 UI screens placeholder"
                  aspectClass="aspect-[16/10]"
                />
                <dl className="divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Insight
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      In a store, people need a fast answer to &quot;where is it, and should I buy it&quot;, not a long product page.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Decision
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      When users search for a product, the result shows what matters inside the store: aisle location, shelf position, stock, expiry, price, and a short, useful description. A &quot;Navigate&quot; action takes them directly to the item.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Why this matters
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      In a store, users don&apos;t need long product pages. They need quick, relevant information. Showing the right details at the right time helps them decide faster without walking around or overthinking.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Considered
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Reviews, ratings and full descriptions. I cut them because they slow decisions at the shelf.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Tradeoff
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Showing less information means users must trust the data, so accuracy depends on deeper POS integration (see What&apos;s Next).
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Design Decision 05 */}
              <div className="space-y-6">
                <div>
                  <p className="font-eyebrow text-label font-medium uppercase text-[#326ed6]">
                    Design Decision 05
                  </p>
                  <h3 className="mt-2 text-l font-semibold text-[#111111]">
                    The home screen as a planning tool
                  </h3>
                </div>
                <ImagePlaceholder
                  label="Design Decision 5 UI screens placeholder"
                  aspectClass="aspect-[16/10]"
                />
                <dl className="divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Insight
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      People want to avoid queues but have no way of knowing when a store is busy.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Decision
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Instead of promotions, the home screen helps users decide when and where to shop. It shows crowd timings upfront so users can avoid peak hours, and lets them compare nearby stores by distance and opening status. This helps users plan their visit before leaving home, saving time and avoiding long queues.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Considered
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      A deals-first home screen, which is the convention in retail apps.
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1.5 sm:gap-6 items-baseline">
                    <dt className="font-mono text-label font-medium uppercase text-[#6E6E73]">
                      Tradeoff
                    </dt>
                    <dd className="text-m font-medium text-[#666666]">
                      Less promotional space has a business cost, so deals live in the Discover flow instead.
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>

          {/* VALIDATION AND SUCCESS METRICS */}
          <section
            id="aislemate-validation"
            aria-labelledby="aislemate-validation-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1]"
          >
            <h2
              id="aislemate-validation-heading"
              className="mt-12 text-xl lg:text-2xl font-semibold text-[#111111]"
            >
              Validation and Success Metrics
            </h2>
            <p className="mt-5 text-m font-medium text-[#666666]">
              This is a concept project, so I haven&apos;t tested it with live shoppers. If I took it forward, I would measure:
            </p>
            <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  01
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Time from store entry to exit, compared with a normal trip
                </p>
              </li>
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  02
                </span>
                <p className="text-m font-medium text-[#666666]">
                  List completion rate (items found out of items listed)
                </p>
              </li>
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  03
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Time spent at checkout
                </p>
              </li>
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  04
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Scan failure rate and manual-entry fallback usage
                </p>
              </li>
            </ol>
            <p className="mt-5 text-m font-semibold text-[#111111]">
              Next step: a moderated prototype test with 5–6 shoppers inside a real store.
            </p>
          </section>

          {/* WHAT'S NEXT */}
          <section
            id="aislemate-whats-next"
            aria-labelledby="aislemate-whats-next-heading"
            className="scroll-mt-20 pt-2 border-t border-[#EFEFF1]"
          >
            <h2
              id="aislemate-whats-next-heading"
              className="mt-12 text-l sm:text-xl font-bold text-[#111111]"
            >
              What&apos;s Next
            </h2>
            <ol className="mt-5 divide-y divide-[#EFEFF1] border-t border-b border-[#EFEFF1]">
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  01
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Improve the real-time accuracy of stock, crowd data, and aisle mapping through deeper POS integration.
                </p>
              </li>
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  02
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Expand accessibility with features like voice-guided navigation and simplified interactions for elderly users.
                </p>
              </li>
              <li className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[56px_1fr] gap-2 sm:gap-4 items-baseline">
                <span className="font-mono text-label font-medium text-[#86868B]">
                  03
                </span>
                <p className="text-m font-medium text-[#666666]">
                  Introduce smarter assistance, like recipe-based lists and in-store product comparison, to support better decisions.
                </p>
              </li>
            </ol>
          </section>

          {/* CLOSING EMAIL CTA */}
          <section
            aria-labelledby="aislemate-contact-cta-heading"
            className="pt-10 border-t border-[#ECECEE]"
          >
            <h2
              id="aislemate-contact-cta-heading"
              className="text-xl font-bold text-[#111111]"
            >
              Interested in working together?
            </h2>
            <p className="mt-3 text-m font-medium text-[#666666]">
              Shoot me an email if you&apos;d like to chat.{' '}
              <a
                href="mailto:karthikramesh.work@gmail.com"
                className="font-semibold text-[#111111] underline underline-offset-4 decoration-black/25 hover:decoration-black transition-colors"
              >
                karthikramesh.work@gmail.com
              </a>
            </p>
          </section>

          {/* Next Case Study Navigation */}
          <CaseStudyNextFooter
            onBackToWork={onBackToWork}
            nextSlug="getset11"
            nextLabel="Sciflare — Sports API monitoring & white-label fantasy suite"
            nextPreloadImageSrc="/assets/aistudio/img_2_15f535c0.png"
            onOpenNextProject={onOpenNextProject}
          />
        </div>
      </div>
    </article>
  );
});
