import { memo } from 'react';
import {
  EDUCATION_ITEMS,
  EXPERIENCE_ROLES,
  EXPERIENCE_SKILLS,
} from '../../config/portfolio';

interface ExperienceSectionProps {
  sectionId?: string;
}

/**
 * Editorial "Experience" section revealed directly after the pinned photo wall scrolls up.
 * Matches the minimalist light typography, 3-column hairline rows, and soft skill pills.
 */
export const ExperienceSection = memo(function ExperienceSection({
  sectionId = 'experience',
}: ExperienceSectionProps) {
  return (
    <section
      id={sectionId}
      aria-labelledby={`${sectionId}-heading`}
      data-testid="experience-section"
      className="relative z-10 w-full bg-[#FCFCFB] overflow-x-clip scroll-mt-20"
    >
      <div className="w-full max-w-[920px] mx-auto px-6 sm:px-10 py-16 sm:py-20 lg:py-24">
        {/* Eyebrow & Main Heading */}
        <p className="text-[13.5px] sm:text-[14px] font-normal tracking-[-0.005em] text-[#7A7A80] mb-1.5">
          And what more?
        </p>
        <h2
          id={`${sectionId}-heading`}
          className="text-[36px] sm:text-[42px] lg:text-[44px] font-medium tracking-[-0.032em] leading-[1.08] text-[#111111] mb-10 sm:mb-11"
        >
          Experience
        </h2>

        {/* Professional experience */}
        <div data-testid="experience-roles-block">
          <h3 className="text-[12.5px] sm:text-[13px] font-normal text-[#7A7A80] mb-3">
            Professional experience
          </h3>
          <ul className="border-t border-black/[0.09]">
            {EXPERIENCE_ROLES.map((item) => (
              <li
                key={item.id}
                className="border-b border-black/[0.09] py-4 sm:py-[19px] grid grid-cols-1 sm:grid-cols-[1.35fr_1fr_124px] items-baseline gap-y-1 gap-x-6"
              >
                <span className="text-[15.5px] sm:text-[16.5px] font-medium tracking-[-0.015em] text-[#1D1D1F]">
                  {item.role}
                </span>
                <span className="text-[14px] sm:text-[15px] font-normal text-[#6E6E73]">
                  {item.company}
                </span>
                <span className="text-[14px] sm:text-[15px] font-normal text-[#6E6E73] sm:text-right tabular-nums whitespace-nowrap">
                  {item.period}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Education */}
        <div data-testid="experience-education-block" className="mt-11 sm:mt-13">
          <h3 className="text-[12.5px] sm:text-[13px] font-normal text-[#7A7A80] mb-3">
            Education
          </h3>
          <ul className="border-t border-black/[0.09]">
            {EDUCATION_ITEMS.map((item) => (
              <li
                key={item.id}
                className="border-b border-black/[0.09] py-4 sm:py-[19px] grid grid-cols-1 sm:grid-cols-[1.35fr_1fr_124px] items-baseline gap-y-1 gap-x-6"
              >
                <span className="text-[15.5px] sm:text-[16.5px] font-medium tracking-[-0.015em] text-[#1D1D1F]">
                  {item.degree}
                </span>
                <span className="text-[14px] sm:text-[15px] font-normal text-[#6E6E73]">
                  {item.institution}
                </span>
                <span className="text-[14px] sm:text-[15px] font-normal text-[#6E6E73] sm:text-right tabular-nums whitespace-nowrap">
                  {item.period}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Skills */}
        <div data-testid="experience-skills-block" className="mt-11 sm:mt-13">
          <h3 className="text-[12.5px] sm:text-[13px] font-normal text-[#7A7A80] mb-3.5">
            Skills
          </h3>
          <ul className="flex flex-wrap items-center gap-2.5">
            {EXPERIENCE_SKILLS.map((skill) => (
              <li
                key={skill}
                className="rounded-full bg-[#F2F2F4] px-4 py-2 text-[13.5px] font-normal tracking-[-0.005em] text-[#2C2C2E]"
              >
                {skill}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
});
