import { ArrowUpRight } from 'lucide-react';
import { preloadImageAsset } from '../../utils/imagePreloader';

interface CaseStudyNextFooterProps {
  onBackToWork: () => void;
  nextSlug: string;
  nextLabel: string;
  nextPreloadImageSrc?: string;
  onOpenNextProject: (projectId: string) => void;
}

export function CaseStudyNextFooter({
  onBackToWork,
  nextSlug,
  nextLabel,
  nextPreloadImageSrc,
  onOpenNextProject,
}: CaseStudyNextFooterProps) {
  const handlePreload = () => {
    if (!nextPreloadImageSrc) return;
    void preloadImageAsset(nextPreloadImageSrc, {
      priority: 'high',
      targetWidthPx: 940,
    });
  };

  return (
    <div className="pt-8 border-t border-[#ECECEE] flex flex-wrap items-center justify-between gap-4">
      <button
        type="button"
        onClick={onBackToWork}
        className="text-s font-medium text-[#6E6E73] hover:text-[#111111] transition-colors cursor-pointer"
      >
        ← All selected work
      </button>

      <button
        type="button"
        onClick={() => onOpenNextProject(nextSlug)}
        onPointerEnter={handlePreload}
        onFocus={handlePreload}
        data-testid="case-study-next-button"
        className="group inline-flex items-center gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0066CC] rounded-lg"
      >
        <div>
          <span className="block font-mono text-label uppercase text-[#86868B]">
            Next case study
          </span>
          <span className="mt-0.5 block text-m font-semibold text-[#111111] group-hover:opacity-75 transition-opacity">
            {nextLabel}
          </span>
        </div>
        <ArrowUpRight
          className="w-4 h-4 shrink-0 text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
