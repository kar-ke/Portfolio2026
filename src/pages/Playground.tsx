import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ArrowDown } from 'lucide-react';
import brandIdentityImg from '../assets/images/playground_brand_identity_1796455171053.jpg';
import editorialBookImg from '../assets/images/playground_editorial_book_1796455172996.jpg';
import mobileWeatherImg from '../assets/images/playground_mobile_weather_1796455172625.jpg';
import spatialIconsImg from '../assets/images/playground_spatial_icons_1796455174389.jpg';
import swissPosterImg from '../assets/images/playground_swiss_poster_1796455170570.jpg';
import tactileHardwareImg from '../assets/images/playground_tactile_hardware_1796455171992.jpg';
import { ConstructionBanner } from '../components/playground/ConstructionBanner';
import {
  PlaygroundLightbox,
  type PlaygroundLightboxItem,
} from '../components/playground/PlaygroundLightbox';
import {
  PlaygroundVisualArtifact,
  type PlaygroundArtifactKind,
} from '../components/playground/PlaygroundVisualArtifact';
import { PageCardContext } from '../components/transition/TransitionReveal';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import type {
  ScrollProgressListener,
  SmoothScrollToOptions,
} from '../hooks/useSmoothScroll';
import {
  computeFloatingCardTransform,
  computePlaygroundScrollProgress,
  computeSecondaryCardReveal,
  type PlaygroundHeroAnchorSpec,
  type RectBox,
} from '../utils/playgroundMotion';

export type PlaygroundFilterId = 'all' | 'ui' | 'brand-print' | 'objects-type';

export interface PlaygroundGalleryPost extends PlaygroundLightboxItem {
  readonly category: Exclude<PlaygroundFilterId, 'all'>;
  /** Preferred 0-indexed column in the 4-column desktop masonry grid */
  readonly desktopColumn: 0 | 1 | 2 | 3;
  /** When present, this card orbits around the hero text and morphs down into its grid slot on scroll */
  readonly heroAnchor?: PlaygroundHeroAnchorSpec;
}

const FILTER_TABS: readonly { id: PlaygroundFilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'ui', label: 'UI & Product' },
  { id: 'brand-print', label: 'Brand & Print' },
  { id: 'objects-type', label: 'Objects & Type' },
] as const;

export const PLAYGROUND_POSTS: readonly PlaygroundGalleryPost[] = [
  // Column 0 — tall poster (1.50) + landscape UI (0.75) + square type specimen (1.00) = 3.25
  {
    id: 'swiss-poster',
    title: 'Swiss Grid Exhibition Poster',
    discipline: 'Poster · Print',
    year: '2026',
    category: 'brand-print',
    desktopColumn: 0,
    aspectClass: 'aspect-[2/3]',
    imageSrc: swissPosterImg,
    imageAlt:
      'Swiss modernist typographic exhibition poster with ink-black geometric blocks and a vermilion circle on cotton paper',
    note: 'Asymmetric Swiss modular grid study exploring tension between geometric ink mass, negative space, and a single vermilion anchor.',
    heroAnchor: {
      xPct: 0.145,
      yPct: 0.28,
      heroWidthPx: 138,
      tiltDeg: -7.5,
      orbitRx: 14,
      orbitRy: 11,
      orbitSpeed: 0.44,
      orbitPhase: 0.3,
      staggerStart: 0.0,
      staggerEnd: 0.84,
      arcX: -28,
      heroLayer: 'front',
    },
  },
  {
    id: 'aislemate-ui',
    title: 'Aislemate In-Store Flow',
    discipline: 'Mobile UI · Product',
    year: '2026',
    category: 'ui',
    desktopColumn: 0,
    aspectClass: 'aspect-[4/3]',
    imageSrc: '/assets/aistudio/img_1_f642dcc5.png',
    imageAlt: 'Aislemate smart grocery shopping mobile interface showcase',
    note: 'In-store aisle navigation and scan-as-you-pick mobile UI crafted for zero-friction one-handed grocery trips.',
  },
  {
    id: 'type-specimen',
    title: 'Optical Type Specimen 01',
    discipline: 'Typography · System',
    year: '2025',
    category: 'objects-type',
    desktopColumn: 0,
    aspectClass: 'aspect-[1/1]',
    artifactKind: 'type-specimen' as PlaygroundArtifactKind,
    note: 'Pairing geometric neo-grotesque display weights with high-contrast italic serif accents across tight editorial tracking scales.',
  },

  // Column 1 — landscape identity (0.75) + portrait icons (1.33) + tall web UI (1.25) = 3.33
  {
    id: 'brand-identity',
    title: 'Aurora Roasters Identity',
    discipline: 'Identity · Packaging',
    year: '2026',
    category: 'brand-print',
    desktopColumn: 1,
    aspectClass: 'aspect-[4/3]',
    imageSrc: brandIdentityImg,
    imageAlt:
      'Aurora Roasters blind-embossed cream packaging box, matte forest-green coffee canister, and stationery on travertine stone',
    note: 'Tactile packaging and stationery direction pairing blind-embossed cotton board with matte forest aluminum.',
    heroAnchor: {
      xPct: 0.34,
      yPct: 0.18,
      heroWidthPx: 168,
      tiltDeg: 4.5,
      orbitRx: 12,
      orbitRy: 14,
      orbitSpeed: 0.38,
      orbitPhase: 1.7,
      staggerStart: 0.04,
      staggerEnd: 0.88,
      arcX: -14,
      heroLayer: 'back',
    },
  },
  {
    id: 'spatial-icons',
    title: 'Tactile Material Icon Set',
    discipline: 'Iconography · 3D Craft',
    year: '2026',
    category: 'objects-type',
    desktopColumn: 1,
    aspectClass: 'aspect-[3/4]',
    imageSrc: spatialIconsImg,
    imageAlt:
      'Four sculptural rounded-square app icons crafted in brushed aluminum, frosted glass, ceramic white, and cobalt metal',
    note: 'Material exploration for spatial and desktop app icons comparing satin aluminum, frosted glass, ceramic, and anodized cobalt.',
    heroAnchor: {
      xPct: 0.2,
      yPct: 0.74,
      heroWidthPx: 140,
      tiltDeg: 6.2,
      orbitRx: 15,
      orbitRy: 10,
      orbitSpeed: 0.41,
      orbitPhase: 4.8,
      staggerStart: 0.08,
      staggerEnd: 0.94,
      arcX: -22,
      heroLayer: 'front',
    },
  },
  {
    id: 'invictus-ui',
    title: 'Invictus11 Launch Interface',
    discipline: 'Web UI · Motion',
    year: '2026',
    category: 'ui',
    desktopColumn: 1,
    aspectClass: 'aspect-[4/5]',
    imageSrc: '/assets/aistudio/img_3_0b02b75d.png',
    imageAlt: 'Invictus11 web application and launch site visual design showcase',
    note: 'Modular responsive product interface engineered directly from Figma tokens into production components.',
  },

  // Column 2 — portrait mobile UI (1.33) + wide editorial spread (0.67) + portrait stamps (1.25) = 3.25
  {
    id: 'mobile-weather',
    title: 'Atmosphere Weather & Sound',
    discipline: 'iOS UI · Visual Study',
    year: '2026',
    category: 'ui',
    desktopColumn: 2,
    aspectClass: 'aspect-[3/4]',
    imageSrc: mobileWeatherImg,
    imageAlt:
      'Light-mode iOS weather and ambient sound mobile app interface with frosted translucent glass cards',
    note: 'Calm light-mode iOS visual study combining atmospheric sky tints, translucent frosted surfaces, and ambient audio playback.',
    heroAnchor: {
      xPct: 0.835,
      yPct: 0.27,
      heroWidthPx: 144,
      tiltDeg: 6.8,
      orbitRx: 15,
      orbitRy: 11,
      orbitSpeed: 0.4,
      orbitPhase: 2.9,
      staggerStart: 0.05,
      staggerEnd: 0.9,
      arcX: 24,
      heroLayer: 'front',
    },
  },
  {
    id: 'editorial-book',
    title: 'Monochrome Architecture Spread',
    discipline: 'Editorial · Grid',
    year: '2025',
    category: 'brand-print',
    desktopColumn: 2,
    aspectClass: 'aspect-[3/2]',
    imageSrc: editorialBookImg,
    imageAlt:
      'Open architectural monograph book spread featuring Swiss column typography and monochrome photography',
    note: 'Multi-column editorial pacing balancing dense Swiss commentary with wide breathing margins and stark concrete photography.',
    heroAnchor: {
      xPct: 0.54,
      yPct: 0.81,
      heroWidthPx: 174,
      tiltDeg: -4.2,
      orbitRx: 14,
      orbitRy: 9,
      orbitSpeed: 0.36,
      orbitPhase: 3.6,
      staggerStart: 0.11,
      staggerEnd: 0.98,
      arcX: 12,
      heroLayer: 'back',
    },
  },
  {
    id: 'stamp-collection',
    title: 'Digital Stamp Collectibles',
    discipline: 'Illustration · Visual',
    year: '2025',
    category: 'objects-type',
    desktopColumn: 2,
    aspectClass: 'aspect-[4/5]',
    imageSrc: '/assets/aistudio/img_4_1f9fbb52.png',
    imageAlt: 'Digital stamp collection visual interface study',
    note: 'Playful collectible card micro-world exploring perforated paper edges, layered badges, and calm archival color palettes.',
  },

  // Column 3 — square hardware (1.00) + landscape sports UI (0.75) + portrait tokens (1.33) = 3.08
  {
    id: 'tactile-hardware',
    title: 'Rotary Dial Hardware Study',
    discipline: 'Industrial · Object',
    year: '2026',
    category: 'objects-type',
    desktopColumn: 3,
    aspectClass: 'aspect-[1/1]',
    imageSrc: tactileHardwareImg,
    imageAlt:
      'Matte silver anodized aluminum rotary desktop audio controller with micro-etched tick marks and orange indicator dot',
    note: 'Dieter Rams-inspired machined aluminum desk dial studying knurled tactile resistance and minimal single-dot feedback.',
    heroAnchor: {
      xPct: 0.805,
      yPct: 0.72,
      heroWidthPx: 148,
      tiltDeg: -5.4,
      orbitRx: 13,
      orbitRy: 12,
      orbitSpeed: 0.43,
      orbitPhase: 5.5,
      staggerStart: 0.09,
      staggerEnd: 0.96,
      arcX: 28,
      heroLayer: 'front',
    },
  },
  {
    id: 'sciflare-ui',
    title: 'Sciflare Fantasy Live Cards',
    discipline: 'Sports UI · Dashboard',
    year: '2025',
    category: 'ui',
    desktopColumn: 3,
    aspectClass: 'aspect-[4/3]',
    imageSrc: '/assets/aistudio/img_2_15f535c0.png',
    imageAlt: 'Sciflare fantasy sports mobile interface showcase',
    note: 'High-clarity match telemetry and team builder cards designed to stay scannable during live match moments.',
  },
  {
    id: 'surface-tokens',
    title: 'Surface & Optical Token Sheet',
    discipline: 'Design System · Color',
    year: '2025',
    category: 'objects-type',
    desktopColumn: 3,
    aspectClass: 'aspect-[3/4]',
    artifactKind: 'surface-tokens' as PlaygroundArtifactKind,
    note: 'Light-mode neutral surface elevation scale calibrated for subtle warmth, hairline definition, and WCAG AA readability.',
  },
] as const;

interface PlaygroundProps {
  onSayHi?: () => void;
  onGoToWork?: () => void;
  subscribeScrollProgress?: (listener: ScrollProgressListener) => () => void;
  scrollToY?: (targetY: number, options?: SmoothScrollToOptions) => void;
}

function getColumnCountForWidth(width: number): 1 | 2 | 4 {
  if (width >= 1024) return 4;
  if (width >= 640) return 2;
  return 1;
}

/**
 * Measures an element's untransformed layout box relative to `ancestor` so
 * calculations stay immune to ancestor page-transition CSS transforms.
 */
function measureRelativeLayoutBox(
  element: HTMLElement,
  ancestor: HTMLElement,
): RectBox {
  let left = 0;
  let top = 0;
  let current: HTMLElement | null = element;
  let reachedAncestor = false;

  while (current) {
    if (current === ancestor) {
      reachedAncestor = true;
      break;
    }
    left += current.offsetLeft;
    top += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }

  if (reachedAncestor) {
    return {
      left,
      top,
      width: element.offsetWidth,
      height: element.offsetHeight,
    };
  }

  const ancestorRect = ancestor.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();
  const scaleX =
    ancestor.offsetWidth > 0 ? ancestorRect.width / ancestor.offsetWidth : 1;
  const scaleY =
    ancestor.offsetHeight > 0 ? ancestorRect.height / ancestor.offsetHeight : 1;

  return {
    left: (elementRect.left - ancestorRect.left) / (scaleX || 1),
    top: (elementRect.top - ancestorRect.top) / (scaleY || 1),
    width: element.offsetWidth || elementRect.width / (scaleX || 1),
    height: element.offsetHeight || elementRect.height / (scaleY || 1),
  };
}

/**
 * Light-mode Playground showcasing visual design explorations:
 * - Fold 1: Centered "Visual design" eyebrow + giant "Playground" headline over a quiet light-mode dot grid,
 *   framed by 6 small tilted visual design pieces gently circling around the hero text.
 * - Scroll transition: Scrolling toward Fold 2 smoothly un-orbits and glides those floating cards down
 *   into their exact slots inside a 4-column equal-width, dynamic-height masonry gallery.
 */
export const Playground = memo(function Playground({
  subscribeScrollProgress,
  scrollToY,
}: PlaygroundProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const pageCardContext = useContext(PageCardContext);
  const isIncomingTransitionCard = pageCardContext.role === 'incoming';
  const [activeFilter, setActiveFilter] = useState<PlaygroundFilterId>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [columnCount, setColumnCount] = useState<1 | 2 | 4>(() =>
    typeof window !== 'undefined'
      ? getColumnCountForWidth(window.innerWidth)
      : 4,
  );

  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const heroCopyRef = useRef<HTMLDivElement>(null);
  const scrollCueRef = useRef<HTMLButtonElement>(null);
  const gallerySectionRef = useRef<HTMLElement>(null);

  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const metricsRef = useRef<{
    heroRect: RectBox;
    slotRects: Record<string, RectBox>;
    transitionDistancePx: number;
  }>({
    heroRect: { left: 0, top: 0, width: 0, height: 0 },
    slotRects: {},
    transitionDistancePx: 540,
  });

  const scrollYRef = useRef<number>(
    typeof window !== 'undefined' ? window.scrollY : 0,
  );

  const visiblePosts = useMemo(() => {
    if (activeFilter === 'all') return PLAYGROUND_POSTS;
    return PLAYGROUND_POSTS.filter((post) => post.category === activeFilter);
  }, [activeFilter]);

  const columns = useMemo(() => {
    const cols: PlaygroundGalleryPost[][] = Array.from(
      { length: columnCount },
      () => [],
    );

    if (columnCount === 4 && activeFilter === 'all') {
      for (const post of visiblePosts) {
        cols[post.desktopColumn].push(post);
      }
      return cols;
    }

    visiblePosts.forEach((post, index) => {
      cols[index % columnCount].push(post);
    });
    return cols;
  }, [activeFilter, columnCount, visiblePosts]);

  // Keep responsive column count synced cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setColumnCount(getColumnCountForWidth(window.innerWidth));
    };
    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const measureGeometry = useCallback(() => {
    const wrapper = stageWrapperRef.current;
    const hero = heroSectionRef.current;
    if (!wrapper || !hero) return;

    const heroRect = measureRelativeLayoutBox(hero, wrapper);
    const slotRects: Record<string, RectBox> = {};

    for (const post of PLAYGROUND_POSTS) {
      const slotEl = slotRefs.current[post.id];
      if (slotEl) {
        slotRects[post.id] = measureRelativeLayoutBox(slotEl, wrapper);
      }
    }

    metricsRef.current = {
      heroRect,
      slotRects,
      transitionDistancePx: Math.max(360, heroRect.height * 0.78),
    };
  }, []);

  const isChoreographyActive = activeFilter === 'all' && !prefersReducedMotion;

  // Measure on layout changes, resizes, and column updates
  useEffect(() => {
    measureGeometry();

    const wrapper = stageWrapperRef.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') {
      const timerId = window.setTimeout(measureGeometry, 120);
      return () => window.clearTimeout(timerId);
    }

    const observer = new ResizeObserver(() => {
      measureGeometry();
    });
    observer.observe(wrapper);
    if (heroSectionRef.current) {
      observer.observe(heroSectionRef.current);
    }

    // Re-measure shortly after mount in case fonts or page transitions settled
    const settleTimer = window.setTimeout(measureGeometry, 260);
    return () => {
      observer.disconnect();
      window.clearTimeout(settleTimer);
    };
  }, [columnCount, activeFilter, measureGeometry]);

  // Sync live scrollY from custom smooth scroll engine or native window scroll
  useEffect(() => {
    if (typeof window === 'undefined') return;
    scrollYRef.current = isIncomingTransitionCard ? 0 : window.scrollY;

    const handleNativeScroll = () => {
      if (!isIncomingTransitionCard) {
        scrollYRef.current = window.scrollY;
      }
    };

    window.addEventListener('scroll', handleNativeScroll, { passive: true });
    const unsubscribeSmooth = subscribeScrollProgress?.((_progress, scrollY) => {
      if (!isIncomingTransitionCard) {
        scrollYRef.current = scrollY;
      }
    });

    return () => {
      window.removeEventListener('scroll', handleNativeScroll);
      unsubscribeSmooth?.();
    };
  }, [isIncomingTransitionCard, subscribeScrollProgress]);

  // 60fps compositor-only animation loop: orbits hero cards at scroll 0 and lands them in the 4-column grid on scroll
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Reset inline transforms cleanly whenever choreography is disabled (reduced motion or filtered tab)
    if (!isChoreographyActive) {
      for (const post of PLAYGROUND_POSTS) {
        const cardEl = cardRefs.current[post.id];
        if (!cardEl) continue;
        cardEl.style.transform = '';
        cardEl.style.opacity = '1';
        cardEl.style.zIndex = '';
        cardEl.style.boxShadow = '';
        cardEl.dataset.floatingState = 'settled';
      }
      if (heroCopyRef.current) {
        heroCopyRef.current.style.transform = '';
        heroCopyRef.current.style.opacity = '1';
      }
      if (scrollCueRef.current) {
        scrollCueRef.current.style.opacity = '1';
      }
      return;
    }

    let rafId: number | null = null;
    const startTimeMs = performance.now();

    const renderFrame = (nowMs: number) => {
      const elapsedSec = (nowMs - startTimeMs) / 1000;
      const { heroRect, slotRects, transitionDistancePx } = metricsRef.current;
      const rawProgress = computePlaygroundScrollProgress(
        scrollYRef.current,
        transitionDistancePx,
      );

      // Subtle upward drift & fade on hero typography as Fold 2 arrives
      if (heroCopyRef.current) {
        const heroLift = rawProgress * -36;
        const heroOpacity = Math.max(0.18, 1 - rawProgress * 0.82);
        heroCopyRef.current.style.transform = `translate3d(0, ${heroLift.toFixed(2)}px, 0)`;
        heroCopyRef.current.style.opacity = heroOpacity.toFixed(3);
      }

      if (scrollCueRef.current) {
        const cueOpacity = Math.max(0, 1 - rawProgress * 4.5);
        scrollCueRef.current.style.opacity = cueOpacity.toFixed(3);
        scrollCueRef.current.style.pointerEvents =
          cueOpacity > 0.1 ? 'auto' : 'none';
      }

      const secondaryState = computeSecondaryCardReveal(rawProgress, false);

      for (const post of PLAYGROUND_POSTS) {
        const cardEl = cardRefs.current[post.id];
        if (!cardEl) continue;

        if (post.heroAnchor) {
          const slotRect = slotRects[post.id];
          if (!slotRect || heroRect.width <= 0) continue;

          const frame = computeFloatingCardTransform({
            rawProgress,
            elapsedSec,
            spec: post.heroAnchor,
            heroRect,
            slotRect,
            reducedMotion: false,
          });

          if (frame.isSettled) {
            cardEl.style.transform = '';
            cardEl.style.zIndex = '';
            cardEl.style.boxShadow = '';
            cardEl.style.opacity = '1';
            cardEl.dataset.floatingState = 'settled';
          } else {
            cardEl.style.transform = `translate3d(${frame.translateX.toFixed(2)}px, ${frame.translateY.toFixed(2)}px, 0) rotate(${frame.rotateDeg.toFixed(2)}deg) scale(${frame.scale.toFixed(4)})`;
            cardEl.style.opacity = '1';
            cardEl.style.zIndex =
              frame.localProgress > 0.22
                ? '25'
                : post.heroAnchor.heroLayer === 'front'
                  ? '30'
                  : '10';
            const shadowStrength = (1 - frame.localProgress).toFixed(3);
            cardEl.style.boxShadow = `0 22px 46px -14px rgba(17, 17, 17, ${(0.22 * Number(shadowStrength)).toFixed(3)}), 0 6px 16px -4px rgba(17, 17, 17, ${(0.09 * Number(shadowStrength)).toFixed(3)})`;
            cardEl.dataset.floatingState =
              frame.localProgress < 0.05 ? 'orbiting' : 'gliding';
          }
        } else {
          if (rawProgress >= 0.995) {
            cardEl.style.transform = '';
            cardEl.style.opacity = '1';
          } else {
            cardEl.style.transform = `translate3d(0, ${secondaryState.translateY.toFixed(2)}px, 0)`;
            cardEl.style.opacity = secondaryState.opacity.toFixed(3);
          }
          cardEl.style.zIndex = '';
          cardEl.style.boxShadow = '';
          cardEl.dataset.floatingState = 'settled';
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [isChoreographyActive]);

  const handleScrollToGallery = useCallback(() => {
    const galleryEl = gallerySectionRef.current;
    if (!galleryEl) return;
    const targetTop = Math.max(
      0,
      galleryEl.getBoundingClientRect().top + window.scrollY - 84,
    );
    if (scrollToY) {
      scrollToY(targetTop);
    } else {
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  }, [scrollToY]);

  const handleOpenPost = useCallback(
    (postId: string) => {
      const idx = visiblePosts.findIndex((item) => item.id === postId);
      if (idx >= 0) {
        setLightboxIndex(idx);
      }
    },
    [visiblePosts],
  );

  return (
    <div
      ref={stageWrapperRef}
      data-testid="workflow-page"
      data-theme="light"
      className="relative w-full min-h-screen overflow-x-clip bg-[#FCFCFB] text-[#111111]"
    >
      {/* FOLD 1: Light-mode Centered Playground Hero with Orbiting Visual Design Cards */}
      <section
        ref={heroSectionRef}
        aria-label="Visual design Playground"
        data-testid="playground-hero"
        className="relative w-full h-[86svh] min-h-[560px] max-h-[820px] flex flex-col items-center justify-center px-6 sm:px-10 pt-20 pb-10 select-none"
      >
        {/* Subtle light-mode square micro-dot matrix echoing Reference 2 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage:
              'radial-gradient(rgba(17, 17, 17, 0.11) 1.15px, transparent 1.15px)',
            backgroundSize: '24px 24px',
            maskImage:
              'radial-gradient(ellipse 78% 72% at 50% 48%, black 35%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 78% 72% at 50% 48%, black 35%, transparent 100%)',
          }}
        />

        {/* Centered Eyebrow + Hero Big Display Text */}
        <div
          ref={heroCopyRef}
          className="relative z-20 flex flex-col items-center text-center max-w-[820px] will-change-[transform,opacity]"
        >
          <p
            data-testid="playground-eyebrow"
            className="text-s sm:text-m font-medium text-[#6E6E73]"
          >
            Visual design
          </p>
          <h1
            data-testid="playground-title"
            className="mt-2.5 sm:mt-3 text-display font-bold text-[#111111] [text-wrap:balance]"
          >
            Playground
          </h1>
        </div>

        {/* Quiet scroll-to-gallery affordance */}
        <button
          ref={scrollCueRef}
          type="button"
          onClick={handleScrollToGallery}
          aria-label="Scroll to visual design gallery"
          className="absolute bottom-7 sm:bottom-9 z-20 inline-flex items-center gap-1.5 text-label font-medium text-[#6E6E73] hover:text-[#111111] transition-colors cursor-pointer px-3 py-2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066CC]"
        >
          <span>Scroll to explore</span>
          <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
        </button>
      </section>

      {/* FOLD 2: 4-Column Equal-Width, Dynamic-Height Visual Design Masonry Gallery */}
      <section
        ref={gallerySectionRef}
        id="playground-gallery"
        aria-label="Visual design gallery"
        data-testid="playground-gallery"
        className="relative w-full max-w-[1260px] mx-auto px-5 sm:px-8 lg:px-12 pt-4 pb-24 sm:pb-32"
      >
        {/* Quiet light-mode gallery header + functional discipline filter tabs */}
        <div className="mb-7 sm:mb-9 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-black/[0.06] pt-6">
          <div className="flex items-baseline gap-2.5 text-s text-[#6E6E73]">
            <span className="font-semibold text-[#111111] tracking-[-0.015em]">
              Selected explorations
            </span>
            <span aria-hidden="true" className="text-[#C7C7CC]">
              ·
            </span>
            <span className="tabular-nums">
              {visiblePosts.length}{' '}
              {visiblePosts.length === 1 ? 'study' : 'studies'}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Filter visual design posts"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F2F4] self-start sm:self-auto overflow-x-auto max-w-full"
          >
            {FILTER_TABS.map((tab) => {
              const isSelected = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveFilter(tab.id);
                    setLightboxIndex(null);
                  }}
                  className={[
                    'px-3.5 py-1.5 rounded-lg text-label font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066CC]',
                    isSelected
                      ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(17,17,17,0.08)]'
                      : 'text-[#6E6E73] hover:text-[#111111]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Equal-Width Columns with Dynamic Heights (overflow visible so floating hero cards glide cleanly into place) */}
        <div
          data-testid="playground-masonry-grid"
          data-columns={String(columnCount)}
          className={[
            'grid items-start gap-4 sm:gap-[18px]',
            columnCount === 4
              ? 'grid-cols-4'
              : columnCount === 2
                ? 'grid-cols-2'
                : 'grid-cols-1',
          ].join(' ')}
        >
          {columns.map((columnPosts, colIdx) => (
            <div
              key={`col-${colIdx}`}
              data-testid={`playground-column-${colIdx}`}
              className="flex flex-col gap-4 sm:gap-[18px] min-w-0"
            >
              {columnPosts.map((post) => {
                const hasImageError = Boolean(failedImages[post.id]);
                const isFloatingCapable = Boolean(post.heroAnchor);

                return (
                  <div
                    key={post.id}
                    ref={(node) => {
                      slotRefs.current[post.id] = node;
                    }}
                    data-testid={`playground-slot-${post.id}`}
                    className={['relative w-full', post.aspectClass].join(' ')}
                  >
                    <button
                      ref={(node) => {
                        cardRefs.current[post.id] = node;
                      }}
                      type="button"
                      onClick={() => handleOpenPost(post.id)}
                      aria-label={`Inspect ${post.title}`}
                      data-testid={`playground-card-${post.id}`}
                      data-hero-floating={isFloatingCapable ? 'true' : 'false'}
                      data-floating-state="settled"
                      className={[
                        'group relative block w-full h-full overflow-hidden rounded-[16px]',
                        'bg-[#F2F2F4] ring-1 ring-black/[0.06] text-left cursor-pointer',
                        'will-change-transform origin-center',
                        'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#0066CC]',
                      ].join(' ')}
                    >
                      {post.imageSrc && !hasImageError ? (
                        <img
                          src={post.imageSrc}
                          alt={post.imageAlt ?? post.title}
                          loading={isFloatingCapable ? 'eager' : 'lazy'}
                          decoding="async"
                          draggable={false}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [post.id]: true,
                            }))
                          }
                          className="block w-full h-full object-cover object-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                        />
                      ) : post.artifactKind ? (
                        <div className="w-full h-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02]">
                          <PlaygroundVisualArtifact kind={post.artifactKind} />
                        </div>
                      ) : (
                        <div className="w-full h-full flex flex-col justify-between p-5 bg-[#F2F2F4] text-[#111111]">
                          <span className="text-label font-mono text-[#6E6E73]">
                            {post.year}
                          </span>
                          <div>
                            <p className="text-m font-semibold">
                              {post.title}
                            </p>
                            <p className="mt-0.5 text-label text-[#6E6E73]">
                              {post.discipline}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Measured dark contrast scrim + quiet caption on hover when settled */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pt-12 pb-3.5 bg-gradient-to-t from-black/75 via-black/32 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200"
                      >
                        <p className="text-s font-semibold text-white leading-snug truncate">
                          {post.title}
                        </p>
                        <p className="mt-0.5 text-label font-medium text-white/80 truncate">
                          {post.discipline} · {post.year}
                        </p>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      <PlaygroundLightbox
        items={visiblePosts}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
      <ConstructionBanner />
    </div>
  );
});