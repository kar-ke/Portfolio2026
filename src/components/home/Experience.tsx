import { memo } from 'react';

export interface ExperienceRoleItem {
  readonly id: string;
  readonly role: string;
  readonly company: string;
  readonly period: string;
}

export interface EducationItem {
  readonly id: string;
  readonly degree: string;
  readonly institution: string;
  readonly period: string;
}

export interface DailyToolItem {
  readonly id: string;
  readonly name: string;
  readonly logoUrl: string;
}

export const EXPERIENCE_ROLES: readonly ExperienceRoleItem[] = [
  {
    id: 'invictus11',
    role: 'Freelance Design Engineer',
    company: 'Invictus11',
    period: '2026',
  },
  {
    id: 'getset11',
    role: 'Freelance Product Designer',
    company: 'GetSet11',
    period: '2025 – 2026',
  },
  {
    id: 'sciflare',
    role: 'UI/UX Designer',
    company: 'Sciflare Technologies',
    period: '2024 – 2025',
  },
  {
    id: 'deductiveclouds',
    role: 'UI Developer',
    company: 'Deductiveclouds Solutions',
    period: '2022 – 2023',
  },
] as const;

export const EDUCATION_ITEMS: readonly EducationItem[] = [
  {
    id: 'kongu-bsc',
    degree: 'BSc in Computer Science',
    institution: 'Kongu Arts and Science College',
    period: '2017 – 2020',
  },
] as const;

export const EXPERIENCE_SKILLS: readonly string[] = [
  'UI/UX Design',
  'Figma',
  'Product Thinking',
  'Design Systems',
  'Prototyping',
  'AI Prototyping',
  'React & Front-End',
] as const;

export const DAILY_TOOL_STACK: readonly DailyToolItem[] = [
  {
    id: 'figma',
    name: 'Figma',
    logoUrl:
      'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/figma/figma-original.svg',
  },
  {
    id: 'framer',
    name: 'Framer',
    logoUrl: 'https://cdn.simpleicons.org/framer/111111',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    logoUrl: 'https://cdn.simpleicons.org/cursor/111111',
  },
  {
    id: 'google-ai-studio',
    name: 'Google AI Studio',
    logoUrl:
      'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/aistudio.svg',
  },
  {
    id: 'claude',
    name: 'Claude',
    logoUrl:
      'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/claude-color.svg',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    logoUrl:
      'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/openai.svg',
  },
  {
    id: 'adobe-photoshop',
    name: 'Adobe Photoshop',
    logoUrl:
      'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/photoshop/photoshop-original.svg',
  },
  {
    id: 'adobe-illustrator',
    name: 'Adobe Illustrator',
    logoUrl:
      'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/illustrator/illustrator-original.svg',
  },
  {
    id: 'lottiefiles',
    name: 'LottieFiles',
    logoUrl: 'https://cdn.simpleicons.org/lottiefiles/00DDB3',
  },
] as const;

interface ExperienceProps {
  sectionId?: string;
}

/**
 * Editorial "Experience" section revealed directly after the pinned photo wall scrolls up.
 * Matches the minimalist light typography, 3-column hairline rows, and soft skill pills.
 */
export const Experience = memo(function Experience({
  sectionId = 'experience',
}: ExperienceProps) {
  return (
    <section
      id={sectionId}
      aria-labelledby={`${sectionId}-heading`}
      data-testid="experience-section"
      className="relative z-10 w-full bg-[#FCFCFB] overflow-x-clip scroll-mt-20"
    >
      <div className="w-full max-w-[920px] mx-auto px-6 sm:px-10 py-16 sm:py-20 lg:py-24">
        {/* Eyebrow & Main Heading */}
        <p className="text-s font-normal text-[#7A7A80] mb-1.5">
          And what more?
        </p>
        <h2
          id={`${sectionId}-heading`}
          className="text-3xl font-medium text-[#111111] mb-10 sm:mb-11"
        >
          Experience
        </h2>

        {/* Professional experience */}
        <div data-testid="experience-roles-block">
          <h3 className="text-label sm:text-s font-normal text-[#7A7A80] mb-3">
            Professional experience
          </h3>
          <ul className="border-t border-black/[0.09]">
            {EXPERIENCE_ROLES.map((item) => (
              <li
                key={item.id}
                className="border-b border-black/[0.09] py-4 sm:py-[19px] grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[1.35fr_1fr_124px] items-baseline gap-y-1 gap-x-4 sm:gap-x-6"
              >
                <span className="order-1 sm:order-none min-w-0 text-m font-medium text-[#1D1D1F]">
                  {item.role}
                </span>
                <span className="order-3 col-span-2 sm:order-none sm:col-span-1 text-s font-normal text-[#6E6E73]">
                  {item.company}
                </span>
                <span className="order-2 sm:order-none text-s font-normal text-[#6E6E73] text-right tabular-nums whitespace-nowrap shrink-0">
                  {item.period}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Education */}
        <div data-testid="experience-education-block" className="mt-11 sm:mt-13">
          <h3 className="text-label sm:text-s font-normal text-[#7A7A80] mb-3">
            Education
          </h3>
          <ul className="border-t border-black/[0.09]">
            {EDUCATION_ITEMS.map((item) => (
              <li
                key={item.id}
                className="border-b border-black/[0.09] py-4 sm:py-[19px] grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[1.35fr_1fr_124px] items-baseline gap-y-1 gap-x-4 sm:gap-x-6"
              >
                <span className="order-1 sm:order-none min-w-0 text-m font-medium text-[#1D1D1F]">
                  {item.degree}
                </span>
                <span className="order-3 col-span-2 sm:order-none sm:col-span-1 text-s font-normal text-[#6E6E73]">
                  {item.institution}
                </span>
                <span className="order-2 sm:order-none text-s font-normal text-[#6E6E73] text-right tabular-nums whitespace-nowrap shrink-0">
                  {item.period}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Skills */}
        <div data-testid="experience-skills-block" className="mt-11 sm:mt-13">
          <h3 className="text-label sm:text-s font-normal text-[#7A7A80] mb-3.5">
            Skills
          </h3>
          <ul className="flex flex-wrap items-center gap-2.5">
            {EXPERIENCE_SKILLS.map((skill) => (
              <li
                key={skill}
                className="rounded-full bg-[#F2F2F4] px-4 py-2 text-s font-normal text-[#2C2C2E]"
              >
                {skill}
              </li>
            ))}
          </ul>
        </div>

        {/* Daily tool stack */}
        <div data-testid="experience-tool-stack-block" className="mt-11 sm:mt-13">
          <h3 className="text-label sm:text-s font-normal text-[#7A7A80] mb-3.5">
            Daily tool stack
          </h3>
          <ul className="flex flex-wrap items-center gap-2.5">
            {DAILY_TOOL_STACK.map((tool) => (
              <li
                key={tool.id}
                data-testid={`tool-stack-${tool.id}`}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-white border border-black/[0.08] px-3.5 py-2 text-s font-normal text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-black/[0.16] hover:-translate-y-[1px] transition-all duration-200"
              >
                <img
                  src={tool.logoUrl}
                  alt={`${tool.name} logo`}
                  width={18}
                  height={18}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-[18px] h-[18px] object-contain shrink-0"
                />
                <span>{tool.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
});
