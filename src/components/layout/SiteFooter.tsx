import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import { FooterTetrisGame } from './FooterTetrisGame';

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
 * Midnight pixel-dithered footer composition matching the reference layout:
 * - Deep navy-charcoal micro-pixel dither with soft steel-blue registration dots
 * - Top row: "Let’s build together" + X / LinkedIn / GitHub icons stacked on left,
 *   email + Copy pill on right
 * - Center: Wide recessed dark midnight chamber housing the playable monochrome Tetris game
 * - Bottom: Centered "@2026 Karthikeyan Ramesh" copyright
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
    }, 2000);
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

      {/* Reference 3-Band Vertical Composition */}
      <div className="relative z-10 w-full max-w-[1320px] mx-auto px-6 sm:px-10 lg:px-14 pt-12 sm:pt-14 lg:pt-16 pb-10 sm:pb-12">
        {/* Band 1: Top-left stacked heading + social icons | Top-right email + Copy pill */}
        <div className="mb-8 sm:mb-10 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          {/* Left: "Let’s build together" stacked above X, LinkedIn, GitHub icons */}
          <div className="flex flex-col items-start">
            <p
              data-testid="footer-heading"
              className="text-[22px] sm:text-[26px] font-medium tracking-[-0.025em] leading-[1.2] text-white/45 select-none"
            >
              Let’s build together
            </p>
            <div className="mt-4 sm:mt-5 flex items-center gap-5 text-white/45">
              <a
                href={PORTFOLIO_COPY.xUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X (Twitter)"
                className="inline-flex items-center justify-center p-0.5 text-white/45 hover:text-white/90 transition-colors"
              >
                <XIcon />
              </a>
              <a
                href={PORTFOLIO_COPY.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="inline-flex items-center justify-center p-0.5 text-white/45 hover:text-white/90 transition-colors"
              >
                <LinkedInIcon />
              </a>
              <a
                href={PORTFOLIO_COPY.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                className="inline-flex items-center justify-center p-0.5 text-white/45 hover:text-white/90 transition-colors"
              >
                <GitHubIcon />
              </a>
            </div>
          </div>

          {/* Right: Email + Copy Pill */}
          <div className="flex items-center gap-3.5 flex-wrap sm:flex-nowrap sm:pt-1">
            <a
              href={`mailto:${PORTFOLIO_COPY.contactEmail}`}
              className="text-[13.5px] sm:text-[14px] font-normal tracking-[-0.01em] text-white/55 hover:text-white/90 transition-colors whitespace-nowrap"
            >
              {PORTFOLIO_COPY.contactEmail}
            </a>
            <button
              type="button"
              onClick={handleCopyEmail}
              data-testid="footer-copy-email-btn"
              className="inline-flex items-center justify-center h-[38px] min-w-[74px] px-5 rounded-full bg-white/[0.12] hover:bg-white/[0.18] border border-white/[0.24] text-[12.5px] font-medium text-white/92 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Band 2: Wide rounded recessed dark midnight Tetris game arena */}
        <FooterTetrisGame />

        {/* Band 3: Centered Copyright */}
        <p className="mt-8 sm:mt-10 text-center text-[13.5px] sm:text-[14px] font-normal tracking-[-0.01em] text-white/35">
          @{new Date().getFullYear()} Karthikeyan Ramesh
        </p>
      </div>
    </footer>
  );
});
