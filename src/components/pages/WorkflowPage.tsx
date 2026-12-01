import { memo } from 'react';
import { ArrowUpRight, Compass, Cpu, Layers, Sparkles } from 'lucide-react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import { TransitionReveal } from '../transition/TransitionReveal';

interface WorkflowPageProps {
  onSayHi: () => void;
  onGoToWork: () => void;
}

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Discover & Frame',
    description:
      'Audit constraints, map user mental models, and strip away noise until the real product bottleneck is impossible to miss.',
    tools: 'User Interviews · Flow Audits · IA Mapping',
    Icon: Compass,
  },
  {
    step: '02',
    title: 'Visual Systems & Craft',
    description:
      'Establish strict typographic hierarchy, reusable component tokens, and calm surfaces that scale effortlessly across web and mobile.',
    tools: 'Figma Variables · Auto Layout · Design Systems',
    Icon: Layers,
  },
  {
    step: '03',
    title: 'Interactive Prototyping',
    description:
      'Prototype real physics, scroll choreography, and micro-interactions directly in the browser so every transition feels tactile before handoff.',
    tools: 'React · TypeScript · Motion · Canvas',
    Icon: Sparkles,
  },
  {
    step: '04',
    title: 'Design Engineering & Ship',
    description:
      'Pair Figma MCP with modern front-end tooling to ship accessible, 60fps production UI alongside engineering teams.',
    tools: 'Figma MCP · Tailwind CSS · Production QA',
    Icon: Cpu,
  },
] as const;

/** Dedicated "Workflow" route page showcasing Karthikeyan's design + engineering process. */
export const WorkflowPage = memo(function WorkflowPage({
  onSayHi,
  onGoToWork,
}: WorkflowPageProps) {
  return (
    <div data-testid="workflow-page" className="w-full min-h-screen bg-[#FCFCFB] pt-32 pb-28 sm:pt-36 lg:pt-40">
      <div className="w-full max-w-[1140px] mx-auto px-6 sm:px-10 lg:px-12">
        <div className="max-w-[680px]">
          <TransitionReveal index={0}>
            <p className="font-mono text-[12px] sm:text-[12.5px] uppercase tracking-[0.16em] text-[#6E6E73]">
              Workflow · Design to Production
            </p>
            <h1 className="mt-4 text-[clamp(2.1rem,4.1vw,3.35rem)] font-bold tracking-[-0.036em] leading-[1.09] text-[#111111] [text-wrap:balance]">
              How ideas move from rough sketch to shipped pixels.
            </h1>
          </TransitionReveal>

          <TransitionReveal index={1}>
            <p className="mt-5 text-[16.5px] sm:text-[17.5px] leading-[1.68] tracking-[-0.008em] text-[#515154] font-medium max-w-[54ch]">
              My workflow stays deliberately tight: clear problem framing, tactile interactive prototypes, and direct code collaboration so visual details survive all the way to production.
            </p>
          </TransitionReveal>

          <TransitionReveal index={2} variant="button" className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onSayHi}
              className={[
                'inline-flex items-center justify-center gap-2 rounded-full h-[48px] sm:h-[52px] px-7',
                'bg-[#111111] hover:bg-black text-white text-[14.5px] font-semibold tracking-[-0.01em] whitespace-nowrap cursor-pointer',
                'shadow-[0_4px_14px_-4px_rgba(17,17,17,0.22)] transition-colors duration-200',
              ].join(' ')}
            >
              <span>{PORTFOLIO_COPY.ctaLabel}</span>
              <ArrowUpRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onGoToWork}
              className="inline-flex items-center justify-center rounded-full h-[48px] sm:h-[52px] px-6 bg-[#F1F1F3] hover:bg-[#E5E5EA] text-[#111111] text-[14.5px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer"
            >
              View selected work
            </button>
          </TransitionReveal>
        </div>

        <div className="mt-14 sm:mt-16 grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {WORKFLOW_STEPS.map((item, idx) => {
            const StepIcon = item.Icon;
            return (
              <TransitionReveal key={item.step} index={3 + idx}>
                <article className="h-full rounded-[28px] bg-white border border-[#E5E5E7] p-7 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[12px] font-semibold tracking-[0.14em] text-[#86868B]">
                        {item.step}
                      </span>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5F5F7] text-[#111111]">
                        <StepIcon className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />
                      </span>
                    </div>

                    <h2 className="mt-6 text-[20px] sm:text-[21px] font-semibold tracking-[-0.024em] text-[#1D1D1F]">
                      {item.title}
                    </h2>
                    <p className="mt-2.5 text-[15.5px] leading-[1.66] text-[#515154] font-medium">
                      {item.description}
                    </p>
                  </div>

                  <p className="mt-6 pt-4 border-t border-black/[0.06] font-mono text-[11.5px] tracking-[0.04em] text-[#7A7A80]">
                    {item.tools}
                  </p>
                </article>
              </TransitionReveal>
            );
          })}
        </div>
      </div>
    </div>
  );
});
