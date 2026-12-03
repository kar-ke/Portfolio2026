import { memo, useCallback } from 'react';
import {
  SELECTED_WORK_PROJECTS,
  type SelectedWorkProject,
} from '../../config/portfolio';
import { preloadImageAsset } from '../../utils/imagePreloader';
import { TransitionReveal } from '../transition/TransitionReveal';
import { PixelWipeButton } from './PixelWipeButton';
import { ProjectThumbnailFrame } from './ProjectThumbnails';

interface SelectedWorkSectionProps {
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

export const SelectedWorkSection = memo(function SelectedWorkSection({
  projects = SELECTED_WORK_PROJECTS,
  onOpenCaseStudy,
}: SelectedWorkSectionProps) {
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
              className="text-[22px] sm:text-[25px] lg:text-[27px] font-bold tracking-[-0.03em] leading-[1.16] text-[#1D1D1F]"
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
                <div className="w-full sm:w-[560px] mx-auto lg:mx-0">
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
                </div>

                {/* Right Column - Company Eyebrow, Hero-Matched Title & Description, and Pixel Wipe CTA */}
                <div className="min-w-0 flex flex-col items-center text-center lg:items-start lg:text-left">
                  <div className="inline-flex items-center justify-center lg:justify-start gap-2.5">
                    <ProjectCardIcon
                      iconSrc={project.iconSrc}
                      company={project.displayName}
                    />
                    <span className="font-sans text-[18px] sm:text-[20px] font-semibold tracking-[-0.02em] leading-[1.35] text-[#1D1D1F] lg:font-mono lg:text-[13.5px] lg:font-medium lg:tracking-[0.12em] lg:uppercase lg:text-[#66666B] lg:leading-none">
                      {project.company}
                    </span>
                  </div>

                  <h3 className="mt-3.5 font-sans text-[16px] sm:text-[17px] font-semibold tracking-[-0.008em] leading-[1.68] text-[#515154] lg:text-[20px] lg:font-semibold lg:tracking-[-0.02em] lg:leading-[1.35] lg:text-[#1D1D1F] [text-wrap:balance] max-w-[30ch]">
                    <button
                      type="button"
                      onClick={() => onOpenCaseStudy(project.id)}
                      className="text-center lg:text-left cursor-pointer hover:opacity-75 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC] rounded-sm"
                    >
                      {project.title}
                    </button>
                  </h3>

                  <p className="mt-2.5 sm:mt-3 font-sans text-[16px] sm:text-[17px] leading-[1.68] tracking-[-0.008em] font-medium text-[#515154] max-w-[48ch]">
                    {project.summary}
                  </p>

                  <div
                    data-testid={`project-cta-${project.id}`}
                    className="mt-6"
                  >
                    <PixelWipeButton
                      label={project.ctaLabel}
                      onClick={() => onOpenCaseStudy(project.id)}
                    />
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
