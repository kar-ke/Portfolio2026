import { memo, useContext, useMemo, useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import { PageCardContext, TransitionReveal } from '../transition/TransitionReveal';
import { FigmaDesignerStage } from '../hero/FigmaDesignerStage';
import { MultilingualGreeting } from '../hero/MultilingualGreeting';
import { PolaroidPortrait } from '../hero/PolaroidPortrait';
import { VisitorCursor } from '../hero/VisitorCursor';

export interface GreetingItem {
  readonly text: string;
  readonly englishVersion: string;
  readonly language: string;
  readonly langCode: string;
}

export interface HeroCompanyMention {
  readonly name: string;
  readonly logoSrc: string;
}

/**
 * Single photo reference — swap this path (or import a new image)
 * to replace the Polaroid portrait with your own photograph.
 */
export const HERO_PORTRAIT_SRC = '/assets/aistudio/image_3c6051a0.png';

export const HERO_PORTRAIT_DESCRIPTION =
  'Hero Polaroid portrait of Karthikeyan';

export const HERO_PORTRAIT_ALT =
  'Black-and-white portrait of Karthikeyan looking upward in profile';

export const HERO_PORTRAIT_CAPTION = 'me_01.jpg';

export const HERO_COPY = {
  nameHeading: 'I am Karthikeyan',
  roleHeading: 'Product & Visual Designer.',
  introParagraph:
    'Based in India, designing thoughtful digital experiences. Previously at Sciflare, where I worked on how fans build teams and play fantasy sports. On the side, Im building Kanakku, an open-source POS',
} as const;

export const HERO_INTRO_COMPANIES: readonly HeroCompanyMention[] = [
  {
    name: 'Sciflare',
    logoSrc: '/assets/aistudio/sciflare_logo_f1e53634.webp',
  },
  {
    name: 'Kanakku',
    logoSrc: '/assets/aistudio/kanakku_logo_07804b07.webp',
  },
] as const;

export const MULTILINGUAL_GREETINGS: readonly GreetingItem[] = [
  { text: 'Hello', englishVersion: 'hello', language: 'English', langCode: 'en' },
  { text: 'Hola', englishVersion: 'hola', language: 'Spanish', langCode: 'es' },
  { text: 'Olá', englishVersion: 'ola', language: 'Portuguese', langCode: 'pt' },
  { text: 'Ciao', englishVersion: 'ciao', language: 'Italian', langCode: 'it' },
  { text: 'Hallo', englishVersion: 'hallo', language: 'German', langCode: 'de' },
  { text: 'Bonjour', englishVersion: 'bonjour', language: 'French', langCode: 'fr' },
  { text: 'வணக்கம்', englishVersion: 'vanakkam', language: 'Tamil', langCode: 'ta' },
  { text: 'こんにちは', englishVersion: 'konnichiwa', language: 'Japanese', langCode: 'ja' },
  { text: 'നമസ്കാരം', englishVersion: 'namaskaram', language: 'Malayalam', langCode: 'ml' },
  { text: 'ನಮಸ್ಕಾರ', englishVersion: 'namaskara', language: 'Kannada', langCode: 'kn' },
  { text: 'नमस्ते', englishVersion: 'namaste', language: 'Hindi', langCode: 'hi' },
  { text: 'నమస్కారం', englishVersion: 'namaskaram', language: 'Telugu', langCode: 'te' },
] as const;

const HERO_COMPANY_BY_NAME = new Map(
  HERO_INTRO_COMPANIES.map((company) => [company.name, company]),
);

function splitHeroIntro(text: string): string[] {
  if (HERO_INTRO_COMPANIES.length === 0) return [text];
  const escaped = HERO_INTRO_COMPANIES.map((company) =>
    company.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  const pattern = new RegExp(`(${escaped.join('|')})`, 'g');
  return text.split(pattern);
}

interface HeroProps {
  onSayHi: () => void;
  onResumeClick: () => void;
}

export const Hero = memo(function Hero({
  onSayHi,
  onResumeClick,
}: HeroProps) {
  const { role } = useContext(PageCardContext);
  const isIdle = role === 'idle';
  const heroRef = useRef<HTMLElement>(null);
  const roleTextRef = useRef<HTMLSpanElement>(null);
  const sayHiBtnRef = useRef<HTMLButtonElement>(null);
  const polaroidCaptionRef = useRef<HTMLElement>(null);
  const [polaroidLayerSelected, setPolaroidLayerSelected] = useState(false);
  const introSegments = useMemo(
    () => splitHeroIntro(HERO_COPY.introParagraph),
    [],
  );

  return (
    <section
      ref={heroRef}
      id="top"
      aria-label="Introduction"
      className="relative w-full min-h-[88svh] lg:min-h-[90vh] flex items-center pt-32 pb-16 sm:pt-36 sm:pb-20 lg:pt-32 lg:pb-14 overflow-x-clip"
    >
      <div className="relative z-10 w-full max-w-[1140px] mx-auto px-6 sm:px-10 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-14 sm:gap-16 lg:gap-10 xl:gap-12">
          {/* Left Column — Editorial Composition matching Reference */}
          <div className="order-2 lg:order-1 lg:col-span-7 flex flex-col items-center text-center lg:items-start lg:text-left">
            <TransitionReveal index={0} className="w-full">
              <div
                className={[
                  'mb-1 sm:mb-1.5 flex justify-center lg:justify-start',
                  isIdle ? 'animate-hero-reveal' : '',
                ].join(' ')}
                style={isIdle ? { animationDelay: '40ms' } : undefined}
              >
                <MultilingualGreeting />
              </div>

              <h1
                className={[
                  'text-display font-bold text-[#111111] [text-wrap:balance]',
                  isIdle ? 'animate-hero-reveal' : '',
                ].join(' ')}
                style={isIdle ? { animationDelay: '130ms' } : undefined}
              >
                <span>{HERO_COPY.nameHeading}</span>
                <span
                  role="img"
                  aria-label="waving hand"
                  style={{
                    fontFamily:
                      '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
                  }}
                  className="inline-block ml-2.5 align-[-0.04em] text-[0.88em] leading-none select-none"
                >
                  👋
                </span>
              </h1>
            </TransitionReveal>

            <TransitionReveal index={1}>
              <p
                className={[
                  'mt-6 sm:mt-7 text-m sm:text-l font-semibold text-[#1D1D1F]',
                  isIdle ? 'animate-hero-reveal' : '',
                ].join(' ')}
                style={isIdle ? { animationDelay: '220ms' } : undefined}
              >
                <span ref={roleTextRef} className="inline-block">
                  {HERO_COPY.roleHeading}
                </span>
              </p>
            </TransitionReveal>

            <TransitionReveal index={2}>
              <p
                className={[
                  'mt-2.5 sm:mt-3 mx-auto lg:mx-0 text-m text-[#515154] max-w-[50ch] font-medium',
                  isIdle ? 'animate-hero-reveal' : '',
                ].join(' ')}
                style={isIdle ? { animationDelay: '300ms' } : undefined}
              >
                {introSegments.map((segment, idx) => {
                  const company = HERO_COMPANY_BY_NAME.get(segment);
                  if (!company) {
                    return <span key={idx}>{segment}</span>;
                  }
                  return (
                    <span
                      key={idx}
                      className="inline whitespace-nowrap font-semibold text-[#111111]"
                    >
                      <img
                        src={company.logoSrc}
                        alt=""
                        aria-hidden="true"
                        width={20}
                        height={20}
                        decoding="async"
                        className="inline-block w-[1.15em] h-[1.15em] mr-[0.28em] align-[-0.21em] object-contain select-none"
                      />
                      <span>{company.name}</span>
                    </span>
                  );
                })}
              </p>
            </TransitionReveal>

            {/* Primary Hero Pill Actions matching Reference */}
            <TransitionReveal index={3} variant="button" className="w-full lg:w-auto">
              <div
                className={[
                  'mt-8 sm:mt-10 flex flex-nowrap sm:flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3.5 w-full lg:w-auto',
                  isIdle ? 'animate-hero-reveal' : '',
                ].join(' ')}
                style={isIdle ? { animationDelay: '380ms' } : undefined}
              >
                <button
                  ref={sayHiBtnRef}
                  type="button"
                  onClick={onSayHi}
                  data-testid="say-hi-button"
                  className={[
                    'inline-flex items-center justify-center gap-2 rounded-full h-[50px] sm:h-[54px] flex-1 max-w-[164px] min-w-0 px-4 sm:flex-none sm:max-w-none sm:min-w-[176px] sm:px-8',
                    'bg-[#F1F1F3] hover:bg-[#FBE99B] text-[#111111] text-s font-semibold whitespace-nowrap sm:shrink-0 cursor-pointer',
                    'hover:shadow-[0_8px_20px_-8px_rgba(234,200,72,0.38)]',
                    'hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.985]',
                    'transition-[background-color,color,transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                  ].join(' ')}
                >
                  <span>Say hi</span>
                </button>

                <button
                  type="button"
                  onClick={onResumeClick}
                  data-testid="resume-download-link"
                  className={[
                    'inline-flex items-center justify-center gap-2 rounded-full h-[50px] sm:h-[54px] flex-1 max-w-[164px] min-w-0 px-4 sm:flex-none sm:max-w-none sm:min-w-[176px] sm:px-8',
                    'bg-[#242426] hover:bg-[#111111] text-white text-s font-semibold whitespace-nowrap sm:shrink-0 cursor-pointer',
                    'shadow-[0_4px_14px_-4px_rgba(17,17,17,0.22)] hover:shadow-[0_8px_22px_-6px_rgba(17,17,17,0.28)]',
                    'hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.985]',
                    'transition-[background-color,transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                  ].join(' ')}
                >
                  <span>Resume</span>
                  <FileText className="w-4 h-4 opacity-85" strokeWidth={1.85} aria-hidden="true" />
                </button>
              </div>
            </TransitionReveal>
          </div>

          {/* Right Column — Right-Tilted Polaroid Portrait with Subtle Parallax */}
          <TransitionReveal
            index={0}
            className="order-1 lg:order-2 lg:col-span-5 flex justify-center lg:justify-end"
          >
            <div
              className={isIdle ? 'animate-hero-reveal' : ''}
              style={isIdle ? { animationDelay: '250ms' } : undefined}
            >
              <PolaroidPortrait
                captionRef={polaroidCaptionRef}
                isLayerSelected={polaroidLayerSelected}
              />
            </div>
          </TransitionReveal>
        </div>
      </div>

      {/* Live cursor layers only run when the page is settled (never duplicated on transition snapshots) */}
      {isIdle && (
        <>
          <FigmaDesignerStage
            heroRef={heroRef}
            roleTextRef={roleTextRef}
            sayHiBtnRef={sayHiBtnRef}
            polaroidCaptionRef={polaroidCaptionRef}
            onPolaroidSelectedChange={setPolaroidLayerSelected}
          />
          <VisitorCursor containerRef={heroRef} />
        </>
      )}
    </section>
  );
});
