import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { TransitionReveal } from '../transition/TransitionReveal';

export interface TocSectionItem {
  readonly id: string;
  readonly label: string;
}

function ExpandableBackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Back to home"
      data-testid="case-study-back-button"
      className={[
        'group inline-flex items-center h-[40px] max-w-[40px] hover:max-w-[168px] focus-visible:max-w-[168px]',
        'overflow-hidden rounded-full bg-white/95 backdrop-blur-sm',
        'border border-[#DCDCE0] hover:border-[#C5C5CB] hover:bg-[#F7F7F8]',
        'text-[#111111]',
        'transition-[max-width,background-color,border-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]',
        'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066CC]',
      ].join(' ')}
    >
      <span className="w-[40px] h-[40px] shrink-0 inline-flex items-center justify-center">
        <ArrowLeft
          className="w-[17px] h-[17px] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-0.5"
          strokeWidth={1.9}
          aria-hidden="true"
        />
      </span>
      <span className="-ml-1 pr-4 text-[13.5px] font-medium tracking-[-0.01em] text-[#111111] whitespace-nowrap opacity-0 -translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-[opacity,transform] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]">
        Back to home
      </span>
    </button>
  );
}

export function CaseStudySidebarNav({
  sections,
  onBackToWork,
  onScrollToY,
}: {
  sections: readonly TocSectionItem[];
  onBackToWork: () => void;
  onScrollToY?: (targetY: number) => void;
}) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '');

  useEffect(() => {
    setActiveId(sections[0]?.id ?? '');
  }, [sections]);

  useEffect(() => {
    if (typeof window === 'undefined' || sections.length === 0) return;

    let rafId: number | null = null;

    const updateActiveSection = () => {
      rafId = null;

      const docEl = document.documentElement;
      const nearBottom =
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= docEl.scrollHeight - 28;

      if (nearBottom) {
        setActiveId(sections[sections.length - 1].id);
        return;
      }

      const thresholdPx = Math.min(220, window.innerHeight * 0.28);
      let currentActive = sections[0].id;

      for (const section of sections) {
        const el = document.getElementById(section.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= thresholdPx) {
          currentActive = section.id;
        } else {
          break;
        }
      }

      setActiveId(currentActive);
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [sections]);

  const handleJump = useCallback(
    (sectionId: string) => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      setActiveId(sectionId);
      const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 64);
      if (onScrollToY) {
        onScrollToY(targetTop);
      } else {
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    },
    [onScrollToY],
  );

  return (
    <aside
      aria-label="Case study navigation"
      className="fixed top-6 left-6 sm:top-7 sm:left-8 z-40 flex flex-col items-start pointer-events-none"
    >
      <div className="pointer-events-auto">
        <TransitionReveal index={0} variant="button">
          <ExpandableBackButton onClick={onBackToWork} />
        </TransitionReveal>
      </div>

      {sections.length > 0 && (
        <nav
          aria-label="Table of contents"
          data-testid="case-study-toc"
          className="hidden lg:block mt-7 pl-3 w-[184px] xl:w-[196px] pointer-events-auto"
        >
          <ul className="flex flex-col items-start space-y-2.5">
            {sections.map((section) => {
              const isActive = activeId === section.id;
              return (
                <li key={section.id} className="w-full">
                  <button
                    type="button"
                    onClick={() => handleJump(section.id)}
                    aria-current={isActive ? 'location' : undefined}
                    data-active={isActive ? 'true' : 'false'}
                    className={[
                      'block w-full text-left text-[14px] leading-[1.42] tracking-[-0.006em] transition-colors duration-200 cursor-pointer',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066CC] rounded-sm',
                      isActive
                        ? 'text-[#111111] font-medium'
                        : 'text-[#8E8E93] hover:text-[#48484A] font-normal',
                    ].join(' ')}
                  >
                    {section.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </aside>
  );
}
