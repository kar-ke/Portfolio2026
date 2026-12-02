import {
  memo,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import { PixelWipeButton } from '../work/PixelWipeButton';
import { CmsDashboard } from './CmsDashboard';

interface CmsLoginPageProps {
  onBackToPortfolio?: () => void;
}

interface CmsAuthStatus {
  readonly configured: boolean;
  readonly envManaged: boolean;
  readonly usernameHint: string;
}

interface CmsSessionUser {
  readonly username: string;
  readonly displayName: string;
}

interface AuthResponsePayload {
  readonly token?: string;
  readonly user?: CmsSessionUser;
  readonly error?: string;
}

interface CachedCmsStatus {
  readonly envManaged: boolean;
  readonly staticPreviewMode: boolean;
  readonly usernameHint: string;
}

let cachedCmsStatus: CachedCmsStatus | null = null;

/**
 * Standalone single-admin CMS login & Dashboard shell sharing Karthikeyan's portfolio design language
 * (#FCFCFB gallery canvas, Satoshi + Playfair Display + JetBrains Mono, Apple frosted glass card).
 *
 * - Username + password sign-in only (no new-user registration or passkey flows).
 * - Session Bearer token stays strictly in React memory (never localStorage/sessionStorage).
 */
export const CmsLoginPage = memo(function CmsLoginPage({
  onBackToPortfolio,
}: CmsLoginPageProps) {
  const [envManaged, setEnvManaged] = useState(
    () => cachedCmsStatus?.envManaged ?? false,
  );
  const [username, setUsername] = useState(
    () => cachedCmsStatus?.usernameHint || 'karke__',
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Session Bearer token held strictly in memory (never written to web storage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<CmsSessionUser | null>(null);
  const [staticPreviewMode, setStaticPreviewMode] = useState(
    () => cachedCmsStatus?.staticPreviewMode ?? false,
  );

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/cms/auth/status', {
        cache: 'no-store',
      });
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('application/json')) {
        cachedCmsStatus = {
          envManaged: false,
          staticPreviewMode: true,
          usernameHint: 'karke__',
        };
        setStaticPreviewMode(true);
        setEnvManaged(false);
        return;
      }
      const data = (await response.json()) as CmsAuthStatus;
      const hint = data.usernameHint || 'karke__';
      cachedCmsStatus = {
        envManaged: Boolean(data.envManaged),
        staticPreviewMode: false,
        usernameHint: hint,
      };
      setStaticPreviewMode(false);
      setEnvManaged(Boolean(data.envManaged));
      setUsername((prev) => (prev ? prev : hint));
    } catch {
      cachedCmsStatus = {
        envManaged: false,
        staticPreviewMode: true,
        usernameHint: 'karke__',
      };
      setStaticPreviewMode(true);
      setEnvManaged(false);
    }
  }, []);

  useEffect(() => {
    document.title = `CMS — ${PORTFOLIO_COPY.brandName}`;
    if (!cachedCmsStatus) {
      void loadStatus();
    }
  }, [loadStatus]);

  const handlePasswordSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (submitting) return;

      const trimmedUser = username.trim() || 'karke__';
      if (!password) {
        setErrorMessage('Please enter your password.');
        return;
      }

      setSubmitting(true);
      setErrorMessage(null);

      if (staticPreviewMode) {
        setSessionToken('static-preview-session');
        setUser({ username: trimmedUser, displayName: 'Karke' });
        setPassword('');
        setSubmitting(false);
        return;
      }

      try {
        const response = await fetch('/api/cms/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: trimmedUser,
            password,
          }),
        });

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          setStaticPreviewMode(true);
          setSessionToken('static-preview-session');
          setUser({ username: trimmedUser, displayName: 'Karke' });
          setPassword('');
          return;
        }

        const payload = (await response.json()) as AuthResponsePayload;
        if (!response.ok || !payload.token || !payload.user) {
          setErrorMessage(payload.error || 'Sign-in failed. Check your credentials.');
          return;
        }

        setSessionToken(payload.token);
        setUser(payload.user);
        setPassword('');
      } catch {
        setErrorMessage('Network error while signing in. Please try again.');
      } finally {
        setSubmitting(false);
      }
    },
    [password, staticPreviewMode, submitting, username],
  );

  const handleLogout = useCallback(async () => {
    const activeToken = sessionToken;
    setSessionToken(null);
    setUser(null);
    setErrorMessage(null);

    const isServerToken =
      activeToken &&
      !staticPreviewMode &&
      activeToken !== 'static-preview-session';

    if (isServerToken) {
      try {
        await fetch('/api/cms/auth/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({}),
        });
      } catch {
        // Session is already cleared locally
      }
    }
    if (!staticPreviewMode) {
      void loadStatus();
    }
  }, [loadStatus, sessionToken, staticPreviewMode]);

  if (sessionToken && user) {
    return (
      <CmsDashboard
        username={user.username}
        sessionToken={sessionToken}
        staticPreviewMode={staticPreviewMode}
        envManaged={envManaged}
        onLogout={handleLogout}
        onBackToPortfolio={onBackToPortfolio}
      />
    );
  }

  return (
    <div
      data-testid="cms-page"
      className="relative min-h-screen w-full bg-[#FCFCFB] text-[#111111] flex flex-col justify-between overflow-x-clip selection:bg-black selection:text-white"
    >
      {/* Subtle gallery ambient light wash matching the main portfolio atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-36 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full opacity-70"
          style={{
            background:
              'radial-gradient(closest-side, rgba(236, 236, 240, 0.72), rgba(252, 252, 251, 0))',
          }}
        />
      </div>

      {/* Minimal top header matching the DynamicNavbar brand typography */}
      <header className="relative z-10 w-full max-w-[1140px] mx-auto px-6 sm:px-10 pt-6 flex items-center justify-between">
        <div className="inline-flex items-center gap-2.5">
          <span className="text-[16px] font-bold tracking-[-0.03em] text-[#111111]">
            {PORTFOLIO_COPY.brandName}
          </span>
          <span className="h-3.5 w-px bg-black/[0.12]" aria-hidden="true" />
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#6E6E73]">
            CMS
          </span>
        </div>

        <PixelWipeButton
          label="Back to portfolio"
          arrowDirection="left"
          dataTestId="cms-back-to-portfolio-btn"
          onClick={() => {
            if (onBackToPortfolio) {
              onBackToPortfolio();
            } else {
              window.location.href = '/';
            }
          }}
          className="!px-[18px] !py-[9px] !text-[13px]"
        />
      </header>

      {/* Main centered login card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-12">
        <section
          data-testid="cms-login-card"
          className="w-full max-w-[408px]"
        >
          <div className="rounded-[28px] bg-white/94 backdrop-blur-[28px] backdrop-saturate-[140%] border border-black/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_22px_54px_-16px_rgba(0,0,0,0.09),0_4px_14px_-2px_rgba(0,0,0,0.04)] px-7 py-8 sm:px-9 sm:py-10">
            {/* Header */}
            <div className="mb-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7A7A80] mb-2">
                Portfolio CMS
              </p>
              <h1 className="text-[28px] sm:text-[31px] font-bold tracking-[-0.032em] leading-[1.12] text-[#111111]">
                Sign in to{' '}
                <span className="font-serif italic font-normal">Karke</span>
              </h1>
              <p className="mt-2 text-[14px] leading-[1.55] text-[#6E6E73]">
                Manage your portfolio analytics and media library.
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="cms-username"
                  className="block text-[12.5px] font-semibold tracking-[-0.01em] text-[#2C2C2E] mb-1.5"
                >
                  Username
                </label>
                <input
                  id="cms-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="karke__"
                  className="w-full h-[46px] px-4 rounded-2xl bg-[#F5F5F7]/85 border border-black/[0.08] text-[14.5px] font-medium text-[#111111] placeholder:text-[#9A9AA0] focus:outline-none focus:bg-white focus:border-[#111111]/35 focus:ring-4 focus:ring-black/[0.045] transition-all duration-200"
                />
              </div>

              <div>
                <label
                  htmlFor="cms-password"
                  className="block text-[12.5px] font-semibold tracking-[-0.01em] text-[#2C2C2E] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="cms-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full h-[46px] pl-4 pr-11 rounded-2xl bg-[#F5F5F7]/85 border border-black/[0.08] text-[14.5px] font-medium text-[#111111] placeholder:text-[#9A9AA0] focus:outline-none focus:bg-white focus:border-[#111111]/35 focus:ring-4 focus:ring-black/[0.045] transition-all duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-xl text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.05] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  data-testid="cms-error-message"
                  className="rounded-2xl bg-red-50/90 border border-red-200/80 px-3.5 py-2.5 text-[13px] leading-[1.45] font-medium text-red-700"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                data-testid="cms-login-submit"
                disabled={submitting}
                className={[
                  'w-full h-[46px] mt-1 inline-flex items-center justify-center gap-2 rounded-full cursor-pointer',
                  'bg-[#111111] text-white text-[14px] font-semibold tracking-[-0.01em]',
                  'shadow-[0_2px_8px_rgba(0,0,0,0.14)] hover:bg-black hover:shadow-[0_8px_20px_-4px_rgba(17,17,17,0.28)] hover:-translate-y-[0.5px] active:translate-y-0',
                  'transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed',
                ].join(' ')}
              >
                {submitting && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* Quiet minimal footer */}
      <footer className="relative z-10 w-full py-5 text-center">
        <p className="font-mono text-[11px] tracking-[0.06em] text-[#8E8E93]">
          {PORTFOLIO_COPY.brandName} · Private Asset Studio
        </p>
      </footer>
    </div>
  );
});
