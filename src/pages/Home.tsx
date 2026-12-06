import { memo } from 'react';
import { Experience } from '../components/home/Experience';
import { Hero } from '../components/home/Hero';
import { PhotoWall } from '../components/home/PhotoWall';
import { SelectedWork } from '../components/home/SelectedWork';
import { SiteFooter } from '../components/layout/SiteFooter';
import {
  type ScrollProgressListener,
  type SmoothScrollToOptions,
} from '../hooks/useSmoothScroll';

interface HomeProps {
  onSayHi: () => void;
  onResumeClick: () => void;
  onOpenCaseStudy: (projectId: string) => void;
  onCopyNotice: (message: string) => void;
  subscribeScrollProgress: (listener: ScrollProgressListener) => () => void;
  scrollToY: (targetY: number, options?: SmoothScrollToOptions) => void;
  jumpToY: (targetY: number) => void;
  notifyScrollIntent: (direction: 'down' | 'up') => void;
  autoZoomRequestId: number | null;
  onConsumeAutoZoomRequest: () => void;
  releaseLockSeq: number;
}

export const Home = memo(function Home({
  onSayHi,
  onResumeClick,
  onOpenCaseStudy,
  onCopyNotice,
  subscribeScrollProgress,
  scrollToY,
  jumpToY,
  notifyScrollIntent,
  autoZoomRequestId,
  onConsumeAutoZoomRequest,
  releaseLockSeq,
}: HomeProps) {
  return (
    <>
      <Hero onSayHi={onSayHi} onResumeClick={onResumeClick} />

      <div
        aria-hidden="true"
        data-testid="hero-work-divider"
        className="w-full max-w-[1140px] mx-auto px-6 sm:px-10 lg:px-12"
      >
        <div className="h-px w-full bg-black/[0.07]" />
      </div>

      <SelectedWork onOpenCaseStudy={onOpenCaseStudy} />

      <PhotoWall
        subscribeScrollProgress={subscribeScrollProgress}
        scrollToY={scrollToY}
        jumpToY={jumpToY}
        notifyScrollIntent={notifyScrollIntent}
        autoZoomRequestId={autoZoomRequestId}
        onConsumeAutoZoomRequest={onConsumeAutoZoomRequest}
        releaseLockSeq={releaseLockSeq}
      />

      <Experience />

      <SiteFooter onCopyNotice={onCopyNotice} />
    </>
  );
});
