import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { HERO_PORTRAIT_SRC, PORTFOLIO_COPY } from '../../config/portfolio';
import { InstantImage } from '../common/InstantImage';

const GOOGLE_AI_STUDIO_ICON_URL =
  'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/aistudio.svg';

interface SiteFooterProps {
  onCopyNotice?: (message: string) => void;
}

function XIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M4.98 3.5a2.48 2.48 0 1 1 0 4.96 2.48 2.48 0 0 1 0-4.96zM3 9h3.96v12H3V9zm6.6 0h3.79v1.64h.05c.53-1 1.82-2.06 3.74-2.06 4 0 4.74 2.63 4.74 6.06V21h-3.96v-5.64c0-1.35-.03-3.08-1.88-3.08-1.88 0-2.17 1.47-2.17 2.98V21H9.6V9z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

/**
 * Minimal midnight pixel-dithered footer:
 * - Deep navy-charcoal micro-pixel dither with spaced steel-blue registration dots
 * - Centered hero heading ("Let’s build together") above a unified smoked-glass email capsule
 *   with an embedded concentric Copy pill that fills with an animated emerald liquid wave
 *   and morphs into "Copied" on click
 * - Bottom row: copyright on the left, X / LinkedIn / GitHub icons on the right
 */
export const SiteFooter = memo(function SiteFooter({
  onCopyNotice,
}: SiteFooterProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyEmail = useCallback(async () => {
    const email = PORTFOLIO_COPY.contactEmail;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(email);
      } else {
        const temp = document.createElement('textarea');
        temp.value = email;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
    } catch {
      // Clipboard API may be blocked in restricted contexts; still confirm action visually
    }

    setCopied(true);
    onCopyNotice?.('Email copied to clipboard');

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2400);
  }, [onCopyNotice]);

  const ditherTileUrl =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='6'%3E%3Crect width='6' height='6' fill='%230A0E1A'/%3E%3Crect x='0' y='0' width='2' height='2' fill='%23101727'/%3E%3Crect x='3' y='3' width='2' height='2' fill='%23121A2C'/%3E%3Crect x='3' y='0' width='1' height='1' fill='%230D1322'/%3E%3Crect x='0' y='3' width='1' height='1' fill='%230D1322'/%3E%3C/svg%3E\")";
  const dotGridTileUrl =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='88'%3E%3Crect x='94' y='4' width='2' height='2' fill='rgba(116,152,224,0.28)'/%3E%3C/svg%3E\")";

  return (
    <footer
      data-testid="site-footer"
      className="relative w-full overflow-hidden bg-[#0A0E1A] text-white"
    >
      {/* Midnight micro-pixel dither + steel-blue pinpoint registration dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `${dotGridTileUrl}, ${ditherTileUrl}`,
          backgroundRepeat: 'repeat, repeat',
          backgroundSize: '160px 88px, 6px 6px',
        }}
      />

      <div className="relative z-10 w-full max-w-[1320px] min-h-[430px] sm:min-h-[490px] lg:min-h-[540px] mx-auto px-6 sm:px-10 lg:px-16 pt-20 sm:pt-24 pb-10 sm:pb-12 flex flex-col justify-between">
        {/* Centered Headline + Unified Smoked-Glass Email Capsule */}
        <div className="flex-1 flex flex-col items-center justify-center py-8 sm:py-12">
          <h2
            data-testid="footer-heading"
            className="text-center text-[34px] sm:text-[46px] lg:text-[54px] font-medium tracking-[-0.03em] leading-[1.1] text-[#F5F6FA] select-none"
          >
            Let’s build together
          </h2>

          {/* Unified translucent smoked-glass email + concentric liquid Copy pill */}
          <div
            className={[
              'mt-6 sm:mt-8 inline-flex items-center max-w-full rounded-full',
              'pl-5 sm:pl-6 pr-1.5 py-1.5 gap-3 sm:gap-4',
              'bg-white/[0.12] backdrop-blur-xl backdrop-saturate-[140%]',
              'transition-[border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
              copied
                ? 'border border-emerald-400/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_0_30px_-8px_rgba(34,197,94,0.45),0_14px_34px_-12px_rgba(0,0,0,0.55)]'
                : 'border border-white/[0.24] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_14px_34px_-12px_rgba(0,0,0,0.55)]',
            ].join(' ')}
          >
            <a
              href={`mailto:${PORTFOLIO_COPY.contactEmail}`}
              className="text-[13px] sm:text-[14.5px] font-normal tracking-[-0.01em] text-white/85 hover:text-white transition-colors truncate"
            >
              {PORTFOLIO_COPY.contactEmail}
            </a>

            <button
              type="button"
              onClick={handleCopyEmail}
              data-testid="footer-copy-email-btn"
              data-copied={copied ? 'true' : 'false'}
              aria-live="polite"
              className={[
                'relative isolate overflow-hidden inline-flex items-center justify-center shrink-0',
                'h-[36px] sm:h-[38px] min-w-[74px] sm:min-w-[82px] px-4 sm:px-5 rounded-full',
                'text-[12.5px] sm:text-[13px] font-medium tracking-[-0.01em] cursor-pointer select-none whitespace-nowrap',
                'transition-[border-color,background-color,box-shadow,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                copied
                  ? 'footer-liquid-copy-squish border border-emerald-300/65 bg-emerald-600/35 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.52),0_0_22px_-3px_rgba(34,197,94,0.7)]'
                  : 'border border-white/[0.28] bg-white/[0.11] hover:bg-white/[0.18] text-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
              ].join(' ')}
            >
              {/* Animated rising emerald liquid body with dual sinusoidal wave crests */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[-6%] -bottom-[6%] h-[150%] z-0 transition-transform duration-[640ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform: copied
                    ? 'translate3d(0, 8%, 0)'
                    : 'translate3d(0, 112%, 0)',
                }}
              >
                {/* Back translucent mint-emerald wave crest */}
                <svg
                  viewBox="0 0 240 28"
                  preserveAspectRatio="none"
                  className="footer-liquid-wave-back absolute left-0 -top-[11px] w-[200%] h-[18px]"
                >
                  <path
                    d="M0,14 C20,4 40,24 60,14 C80,4 100,24 120,14 C140,4 160,24 180,14 C200,4 220,24 240,14 L240,28 L0,28 Z"
                    fill="rgba(74, 222, 128, 0.58)"
                  />
                </svg>

                {/* Front glossy emerald wave crest */}
                <svg
                  viewBox="0 0 240 28"
                  preserveAspectRatio="none"
                  className="footer-liquid-wave-front absolute left-0 -top-[9px] w-[200%] h-[18px]"
                >
                  <path
                    d="M0,13 C20,23 40,3 60,13 C80,23 100,3 120,13 C140,23 160,3 180,13 C200,23 220,3 240,13 L240,28 L0,28 Z"
                    fill="#22C55E"
                  />
                </svg>

                {/* Rich liquid body gradient */}
                <span className="block w-full h-full bg-gradient-to-b from-[#22C55E] via-[#16A34A] to-[#15803D]" />
              </span>

              {/* Specular glass reflection & caustic sweep across the liquid surface */}
              <span
                aria-hidden="true"
                className={[
                  'pointer-events-none absolute inset-0 z-10 rounded-full transition-opacity duration-500',
                  copied ? 'opacity-100' : 'opacity-0',
                ].join(' ')}
              >
                <span className="absolute inset-x-2 top-[1px] h-[45%] rounded-full bg-gradient-to-b from-white/40 via-white/10 to-transparent" />
                <span className="animate-liquid-sheen absolute inset-y-[-20%] left-0 w-[60%] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
              </span>

              {/* Smooth cross-sliding Copy / Copied label */}
              <span className="relative z-20 inline-grid place-items-center overflow-hidden leading-none">
                <span
                  aria-hidden={copied}
                  className={[
                    'col-start-1 row-start-1 transition-[transform,opacity,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    copied
                      ? '-translate-y-2.5 opacity-0 blur-[2px]'
                      : 'translate-y-0 opacity-100 blur-0',
                  ].join(' ')}
                >
                  Copy
                </span>
                <span
                  aria-hidden={!copied}
                  className={[
                    'col-start-1 row-start-1 font-semibold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)] transition-[transform,opacity,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    copied
                      ? 'translate-y-0 opacity-100 blur-0'
                      : 'translate-y-2.5 opacity-0 blur-[2px]',
                  ].join(' ')}
                >
                  Copied
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Copyright (left), Built with AI Studio + Avatar squircle (center), Social links (right) */}
        <div className="w-full pt-8 grid grid-cols-1 sm:grid-cols-3 items-center gap-4">
          <p className="text-[13.5px] sm:text-[14px] font-normal tracking-[-0.01em] text-white/38 text-center sm:text-left">
            @{new Date().getFullYear()} Karthikeyan Ramesh
          </p>

          <div
            data-testid="footer-built-with"
            className="inline-flex items-center justify-center gap-2 text-[13px] sm:text-[13.5px] font-normal tracking-[-0.01em] text-white/45 select-none"
          >
            <span>Built with</span>
            <span
              title="Google AI Studio"
              className="footer-squircle inline-flex items-center justify-center w-[24px] h-[24px] bg-white/[0.12] shrink-0"
            >
              <img
                src={GOOGLE_AI_STUDIO_ICON_URL}
                alt="Google AI Studio"
                width={14}
                height={14}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-[14px] h-[14px] object-contain brightness-0 invert opacity-90"
              />
            </span>
            <span aria-hidden="true" className="text-[12px] text-white/35 font-medium">
              +
            </span>
            <span
              title="Karthikeyan"
              className="footer-squircle inline-block w-[24px] h-[24px] bg-white/[0.12] overflow-hidden shrink-0"
            >
              <InstantImage
                src={HERO_PORTRAIT_SRC}
                alt="Karthikeyan avatar"
                sizes="24px"
                loading="lazy"
                disableBlurUp
                className="block w-full h-full"
                imgClassName="block w-full h-full object-cover object-top"
              />
            </span>
          </div>

          <div className="flex items-center justify-center sm:justify-end gap-5 sm:gap-6 text-white/45">
            <a
              href={PORTFOLIO_COPY.xUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="X (Twitter)"
              className="inline-flex items-center justify-center p-0.5 text-white/45 hover:text-white/95 transition-colors"
            >
              <XIcon />
            </a>
            <a
              href={PORTFOLIO_COPY.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              className="inline-flex items-center justify-center p-0.5 text-white/45 hover:text-white/95 transition-colors"
            >
              <LinkedInIcon />
            </a>
            <a
              href={PORTFOLIO_COPY.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="inline-flex items-center justify-center p-0.5 text-white/45 hover:text-white/95 transition-colors"
            >
              <GitHubIcon />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
});
