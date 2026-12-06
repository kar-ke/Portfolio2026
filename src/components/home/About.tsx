import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlignLeft, ListFilter } from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export type AboutReadingMode = 'story' | 'tldr';

export interface AboutStorySegment {
  readonly text: string;
  readonly keepInTldr: boolean;
}

export interface AboutStoryParagraph {
  readonly id: string;
  readonly segments: readonly AboutStorySegment[];
}

export const ABOUT_STORY_PARAGRAPHS: readonly AboutStoryParagraph[] = [
  {
    id: 'origins-2015',
    segments: [
      {
        text: 'It all started in 2015, when my dad bought our first Android phone. ',
        keepInTldr: false,
      },
      {
        text: 'I was just a curious kid who went down a rabbit hole of apps',
        keepInTldr: true,
      },
      {
        text: ', launchers, widgets, and icon packs. While everyone else used their phones, I was busy redesigning mine every week. ',
        keepInTldr: false,
      },
      {
        text: 'Looking back, I was probably doing UI exploration before I even knew what UI was.',
        keepInTldr: true,
      },
    ],
  },
  {
    id: 'college-days',
    segments: [
      {
        text: 'In my college days, I was heavily into fine arts, dance, and photography, doing everything I could to get an OD and bunk classes. On a random day, I somehow won a Photoshop competition despite knowing little more than the Pen Tool, a victory that still surprises me.',
        keepInTldr: false,
      },
    ],
  },
  {
    id: 'ddc-lockdown',
    segments: [
      {
        text: 'After graduation, I joined DDC as a UI Developer. But while building products, I found myself far more interested in the screens than the code behind them. During the lockdown, I finally connected the dots. ',
        keepInTldr: false,
      },
      {
        text: 'I realized that building digital products combined everything I loved: how things work, how they look, and how they make people feel.',
        keepInTldr: true,
      },
    ],
  },
  {
    id: 'sciflare-switch',
    segments: [
      {
        text: 'That realization eventually led me to switch careers and join Sciflare as a UI UX Designer.',
        keepInTldr: true,
      },
    ],
  },
  {
    id: 'today-craft',
    segments: [
      {
        text: 'Today, I design digital products for the same reason I spent hours customizing Android phones as a kid.',
        keepInTldr: false,
      },
    ],
  },
] as const;

export function getFullAboutText(
  paragraphs: readonly AboutStoryParagraph[] = ABOUT_STORY_PARAGRAPHS,
): string {
  return paragraphs
    .map((p) => p.segments.map((s) => s.text).join(''))
    .join('\n\n');
}

export function getTldrAboutText(
  paragraphs: readonly AboutStoryParagraph[] = ABOUT_STORY_PARAGRAPHS,
): string {
  return paragraphs
    .map((p) =>
      p.segments
        .filter((s) => s.keepInTldr)
        .map((s) => s.text.trim())
        .join(' '),
    )
    .filter((line) => line.length > 0)
    .join('\n\n');
}

interface ThumbMetrics {
  left: number;
  width: number;
  ready: boolean;
}

interface AboutProps {
  sectionId?: string;
  className?: string;
  variant?: 'default' | 'frosted-overlay';
  externalMode?: AboutReadingMode;
  onModeChange?: (mode: AboutReadingMode) => void;
}

export const About = memo(function About({
  sectionId = 'about',
  className = '',
  variant = 'default',
  externalMode,
  onModeChange,
}: AboutProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [mode, setMode] = useState<AboutReadingMode>(externalMode ?? 'story');
  const [flowPulseKey, setFlowPulseKey] = useState(0);

  const trackRef = useRef<HTMLDivElement>(null);
  const storyBtnRef = useRef<HTMLButtonElement>(null);
  const tldrBtnRef = useRef<HTMLButtonElement>(null);

  const [thumb, setThumb] = useState<ThumbMetrics>({
    left: 4,
    width: 96,
    ready: false,
  });

  const syncThumb = useCallback((targetMode: AboutReadingMode) => {
    const activeBtn =
      targetMode === 'story' ? storyBtnRef.current : tldrBtnRef.current;
    if (!activeBtn) return;

    setThumb({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, []);

  useLayoutEffect(() => {
    syncThumb(mode);
  }, [mode, syncThumb]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      syncThumb(mode);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [mode, syncThumb]);

  const handleSelectMode = useCallback(
    (nextMode: AboutReadingMode, notifyParent = false) => {
      setMode((prev) => {
        if (nextMode === prev) return prev;
        if (!prefersReducedMotion) {
          setFlowPulseKey((k) => k + 1);
        }
        return nextMode;
      });
      if (notifyParent) {
        onModeChange?.(nextMode);
      }
    },
    [onModeChange, prefersReducedMotion],
  );

  // Sync scroll-driven Story <-> TL;DR switches while preserving direct user clicks inside a zone
  useEffect(() => {
    if (!externalMode) return;
    handleSelectMode(externalMode, false);
  }, [externalMode, handleSelectMode]);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next: AboutReadingMode = mode === 'story' ? 'tldr' : 'story';
      handleSelectMode(next, true);
      if (next === 'story') {
        storyBtnRef.current?.focus();
      } else {
        tldrBtnRef.current?.focus();
      }
    }
  };

  const isTldr = mode === 'tldr';
  const isFrostedOverlay = variant === 'frosted-overlay';

  return (
    <section
      id={sectionId}
      aria-labelledby={`${sectionId}-heading`}
      data-testid="about-section"
      data-reading-mode={mode}
      data-about-variant={variant}
      className={[
        'relative w-full scroll-mt-24',
        isFrostedOverlay ? 'pointer-events-none' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="w-full max-w-[1140px] mx-auto px-5 sm:px-8 lg:px-12">
        <div
          className={
            isFrostedOverlay
              ? 'py-0'
              : 'py-16 sm:py-22 lg:py-26'
          }
        >
          <div
            data-testid={isFrostedOverlay ? 'about-frosted-card' : undefined}
            className={
              isFrostedOverlay
                ? [
                    'pointer-events-auto max-w-[880px] mx-auto',
                    'rounded-[28px] px-7 py-6 sm:px-10 sm:py-8 lg:px-12 lg:py-9',
                    'bg-[#FCFCFB] border border-black/[0.07]',
                    'shadow-[0_24px_64px_-24px_rgba(17,17,17,0.16),0_2px_8px_rgba(17,17,17,0.04)]',
                    'max-h-[calc(100svh-32px)] overflow-y-auto',
                  ].join(' ')
                : 'max-w-[780px] mx-auto'
            }
          >
            {/* Header row: About me heading + plain frosted-white rounded liquid toggle */}
            <div
              className={[
                'flex flex-wrap items-center justify-between gap-4',
                isFrostedOverlay ? 'mb-5 sm:mb-6' : 'mb-9 sm:mb-11',
              ].join(' ')}
            >
              <h2
                id={`${sectionId}-heading`}
                className="text-xl lg:text-2xl font-bold text-[#1D1D1F]"
              >
                About me
              </h2>

              {/* Plain frosted-white rounded segmented toggle matching DynamicNavbar */}
              <div
                ref={trackRef}
                role="tablist"
                aria-label="About reading mode"
                data-testid="about-mode-toggle"
                onKeyDown={handleTabKeyDown}
                className={[
                  'relative inline-flex items-center p-1 rounded-full select-none',
                  'bg-[#F1F1F3]/78 backdrop-blur-2xl backdrop-saturate-[160%]',
                  'border border-black/[0.08]',
                  'shadow-[inset_0_1px_2px_rgba(17,17,17,0.04),inset_0_1px_0_rgba(255,255,255,0.85),0_10px_28px_-14px_rgba(29,29,31,0.10),0_2px_6px_rgba(29,29,31,0.04)]',
                ].join(' ')}
              >
                {/* Sliding plain frosted white liquid thumb (zero color tint) */}
                <span
                  aria-hidden="true"
                  data-testid="about-liquid-thumb"
                  style={{
                    width: `${thumb.width}px`,
                    transform: `translate3d(${thumb.left}px, 0, 0)`,
                  }}
                  className={[
                    'pointer-events-none absolute top-1 bottom-1 left-0 rounded-full will-change-[transform,width]',
                    thumb.ready && !prefersReducedMotion
                      ? 'transition-[transform,width] duration-[520ms] ease-[cubic-bezier(0.32,1.18,0.42,1)]'
                      : '',
                  ].join(' ')}
                >
                  <span
                    key={flowPulseKey}
                    className={[
                      'relative block w-full h-full rounded-full overflow-hidden',
                      'bg-white/92 backdrop-blur-xl border border-white/95 ring-1 ring-black/[0.045]',
                      'shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_12px_-2px_rgba(17,17,17,0.10),0_1px_3px_rgba(17,17,17,0.05)]',
                      flowPulseKey > 0 && !prefersReducedMotion
                        ? 'animate-liquid-thumb-flow'
                        : '',
                    ].join(' ')}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-1.5 top-[1px] h-[44%] rounded-full bg-gradient-to-b from-white/90 via-white/30 to-transparent"
                    />
                  </span>
                </span>

                <button
                  ref={storyBtnRef}
                  type="button"
                  role="tab"
                  id="about-tab-story"
                  aria-selected={!isTldr}
                  aria-controls="about-story-panel"
                  data-testid="about-toggle-story"
                  onClick={() => handleSelectMode('story', true)}
                  className={[
                    'relative z-10 inline-flex items-center justify-center gap-1.5 h-[34px] sm:h-[36px] px-4 rounded-full',
                    'text-s whitespace-nowrap cursor-pointer',
                    'transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    !isTldr
                      ? 'font-semibold text-[#1D1D1F]'
                      : 'font-medium text-[#7A7A80] hover:text-[#2C2C2E]',
                  ].join(' ')}
                >
                  <AlignLeft
                    className="w-[14px] h-[14px] shrink-0"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <span>Story</span>
                </button>

                <button
                  ref={tldrBtnRef}
                  type="button"
                  role="tab"
                  id="about-tab-tldr"
                  aria-selected={isTldr}
                  aria-controls="about-story-panel"
                  data-testid="about-toggle-tldr"
                  onClick={() => handleSelectMode('tldr', true)}
                  className={[
                    'relative z-10 inline-flex items-center justify-center gap-1.5 h-[34px] sm:h-[36px] px-4 rounded-full',
                    'text-s whitespace-nowrap cursor-pointer',
                    'transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    isTldr
                      ? 'font-semibold text-[#1D1D1F]'
                      : 'font-medium text-[#7A7A80] hover:text-[#2C2C2E]',
                  ].join(' ')}
                >
                  <ListFilter
                    className="w-[14px] h-[14px] shrink-0"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <span>TL;DR</span>
                </button>
              </div>
            </div>

            {/* Editorial Story / In-Place TL;DR Light-Blue Marker Highlights */}
            <div
              id="about-story-panel"
              role="tabpanel"
              aria-labelledby={isTldr ? 'about-tab-tldr' : 'about-tab-story'}
              className={
                isFrostedOverlay
                  ? 'space-y-4 sm:space-y-[18px] text-m font-medium text-[#424245]'
                  : 'space-y-6 text-m font-medium text-[#424245]'
              }
            >
              {(() => {
                let highlightOrder = 0;
                return ABOUT_STORY_PARAGRAPHS.map((paragraph) => (
                  <p key={paragraph.id}>
                    {paragraph.segments.map((segment, segmentIndex) => {
                      if (segment.keepInTldr) {
                        const orderIndex = highlightOrder++;
                        return (
                          <span
                            key={`${paragraph.id}-${segmentIndex}`}
                            data-tldr-keep="true"
                            data-tldr-highlighted={isTldr ? 'true' : 'false'}
                            style={
                              !prefersReducedMotion
                                ? {
                                    transitionDelay: isTldr
                                      ? `${orderIndex * 70}ms`
                                      : '0ms',
                                  }
                                : undefined
                            }
                            className={[
                              'story-marker-span',
                              isTldr
                                ? 'story-marker-span--active'
                                : 'text-[#424245]',
                            ].join(' ')}
                          >
                            {segment.text}
                          </span>
                        );
                      }

                      return (
                        <span
                          key={`${paragraph.id}-${segmentIndex}`}
                          data-tldr-muted={isTldr ? 'true' : 'false'}
                          className={[
                            'story-secondary-span text-[#424245]',
                            isTldr ? 'story-secondary-span--dimmed' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {segment.text}
                        </span>
                      );
                    })}
                  </p>
                ));
              })()}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
