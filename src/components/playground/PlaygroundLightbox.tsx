import { memo, useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  PlaygroundVisualArtifact,
  type PlaygroundArtifactKind,
} from './PlaygroundVisualArtifact';

export interface PlaygroundLightboxItem {
  readonly id: string;
  readonly title: string;
  readonly discipline: string;
  readonly year: string;
  readonly note: string;
  readonly aspectClass: string;
  readonly imageSrc?: string;
  readonly imageAlt?: string;
  readonly artifactKind?: PlaygroundArtifactKind;
}

interface PlaygroundLightboxProps {
  items: readonly PlaygroundLightboxItem[];
  activeIndex: number | null;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

export const PlaygroundLightbox = memo(function PlaygroundLightbox({
  items,
  activeIndex,
  onClose,
  onSelectIndex,
}: PlaygroundLightboxProps) {
  const isOpen = activeIndex !== null && items[activeIndex] !== undefined;
  const activeItem = isOpen ? items[activeIndex] : null;

  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onSelectIndex((activeIndex + 1) % items.length);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onSelectIndex((activeIndex - 1 + items.length) % items.length);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIndex, isOpen, items.length, onSelectIndex]);

  if (!isOpen || !activeItem || activeIndex === null) return null;

  const handlePrev = () => {
    onSelectIndex((activeIndex - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    onSelectIndex((activeIndex + 1) % items.length);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeItem.title}
      data-testid="playground-lightbox"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-white/88 backdrop-blur-xl px-4 sm:px-8 py-8 animate-sheet-reveal"
    >
      {/* Top-right close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close gallery preview"
        data-testid="playground-lightbox-close"
        className="fixed top-5 right-5 sm:top-7 sm:right-7 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white border border-black/[0.1] text-[#111111] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" strokeWidth={1.8} aria-hidden="true" />
      </button>

      {/* Previous / Next controls */}
      {items.length > 1 && (
        <>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handlePrev();
            }}
            aria-label="Previous visual study"
            className="hidden sm:inline-flex fixed left-5 lg:left-8 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-full bg-white border border-black/[0.1] text-[#111111] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={1.8} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleNext();
            }}
            aria-label="Next visual study"
            className="hidden sm:inline-flex fixed right-5 lg:right-8 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-full bg-white border border-black/[0.1] text-[#111111] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </>
      )}

      {/* Lightbox Stage */}
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-[820px] flex flex-col items-center"
      >
        <div className="w-full max-h-[72vh] flex items-center justify-center">
          {activeItem.imageSrc ? (
            <img
              src={activeItem.imageSrc}
              alt={activeItem.imageAlt ?? activeItem.title}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] w-auto max-w-full rounded-[20px] object-contain border border-black/[0.08] bg-[#F4F4F5] shadow-[0_28px_72px_-24px_rgba(17,17,17,0.22)]"
            />
          ) : activeItem.artifactKind ? (
            <div className="w-full max-w-[520px] aspect-[4/5] max-h-[72vh] rounded-[20px] overflow-hidden border border-black/[0.08] shadow-[0_28px_72px_-24px_rgba(17,17,17,0.22)]">
              <PlaygroundVisualArtifact kind={activeItem.artifactKind} expanded />
            </div>
          ) : null}
        </div>

        {/* Clean unboxed editorial metadata */}
        <div className="mt-5 w-full max-w-[640px] text-center px-2">
          <h2 className="text-m sm:text-l font-semibold text-[#111111]">
            {activeItem.title}
          </h2>
          <p className="mt-1 text-s font-medium text-[#6E6E73] tabular-nums">
            <span>{activeItem.discipline}</span>
            <span aria-hidden="true" className="mx-2 text-[#C7C7CC]">
              ·
            </span>
            <span>{activeItem.year}</span>
            <span aria-hidden="true" className="mx-2 text-[#C7C7CC]">
              ·
            </span>
            <span>
              {activeIndex + 1} / {items.length}
            </span>
          </p>
          <p className="mt-2 text-s text-[#515154]">
            {activeItem.note}
          </p>

          {/* Compact mobile prev/next row */}
          {items.length > 1 && (
            <div className="mt-4 flex sm:hidden items-center justify-center gap-3">
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex h-10 px-4 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white text-s font-medium text-[#111111]"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex h-10 px-4 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white text-s font-medium text-[#111111]"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
