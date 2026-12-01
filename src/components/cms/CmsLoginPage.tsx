import {
  memo,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import {
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  LogOut,
} from 'lucide-react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import { PixelWipeButton } from '../work/PixelWipeButton';

interface CmsLoginPageProps {
  onBackToPortfolio?: () => void;
}

interface CmsAuthStatus {
  readonly configured: boolean;
  readonly setupRequired: boolean;
  readonly envManaged: boolean;
  readonly hasPasskey: boolean;
  readonly passkeyCount: number;
  readonly usernameHint: string;
}

interface CmsSessionUser {
  readonly username: string;
  readonly displayName: string;
}

interface AuthResponsePayload {
  readonly token?: string;
  readonly user?: CmsSessionUser;
  readonly hasPasskey?: boolean;
  readonly passkeyCount?: number;
  readonly error?: string;
}

function getFriendlyPasskeyError(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === 'NotAllowedError') {
      return 'Touch ID prompt was cancelled or timed out. Try again when ready.';
    }
    if (err.name === 'InvalidStateError') {
      return 'This Mac Touch ID passkey is already linked to your CMS.';
    }
    if (err.name === 'SecurityError') {
      return 'Passkeys require opening the CMS directly in its own browser tab over HTTPS or localhost.';
    }
    if (err.message) {
      return err.message;
    }
  }
  return 'Could not complete Touch ID passkey verification.';
}

/**
 * Standalone CMS login & Welcome screen sharing Karthikeyan's portfolio design language
 * (#FCFCFB gallery canvas, Satoshi + Playfair Display + JetBrains Mono, Apple frosted glass card).
 *
 * - Credentials & WebAuthn assertions are verified strictly on the server (/api/cms/auth/*).
 * - Session Bearer token stays strictly in React memory (never localStorage/sessionStorage).
 */
export const CmsLoginPage = memo(function CmsLoginPage({
  onBackToPortfolio,
}: CmsLoginPageProps) {
  const [status, setStatus] = useState<CmsAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [username, setUsername] = useState('karke__');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Session Bearer token held strictly in memory (never written to web storage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<CmsSessionUser | null>(null);
  const [passkeyCount, setPasskeyCount] = useState(0);
  const [platformAuthAvailable, setPlatformAuthAvailable] = useState(false);
  const [webAuthnSupported, setWebAuthnSupported] = useState(false);
  const [staticPreviewMode, setStaticPreviewMode] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/cms/auth/status', {
        cache: 'no-store',
      });
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('application/json')) {
        setStaticPreviewMode(true);
        setStatus({
          configured: true,
          setupRequired: false,
          envManaged: false,
          hasPasskey: false,
          passkeyCount: 0,
          usernameHint: 'karke__',
        });
        setPasskeyCount(0);
        setErrorMessage(null);
        return;
      }
      const data = (await response.json()) as CmsAuthStatus;
      setStaticPreviewMode(false);
      setStatus(data);
      setPasskeyCount(data.passkeyCount);
      setUsername((prev) => (prev ? prev : data.usernameHint || ''));
    } catch {
      setStaticPreviewMode(true);
      setStatus({
        configured: true,
        setupRequired: false,
        envManaged: false,
        hasPasskey: false,
        passkeyCount: 0,
        usernameHint: 'karke__',
      });
      setPasskeyCount(0);
      setErrorMessage(null);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = `CMS — ${PORTFOLIO_COPY.brandName}`;
    void loadStatus();

    const supported = browserSupportsWebAuthn();
    setWebAuthnSupported(supported);
    if (supported) {
      void platformAuthenticatorIsAvailable()
        .then((available) => setPlatformAuthAvailable(available))
        .catch(() => setPlatformAuthAvailable(false));
    }
  }, [loadStatus]);

  const handlePasswordSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (submitting || passkeyBusy) return;

      const trimmedUser = username.trim() || 'karke__';
      if (!password) {
        setErrorMessage('Please enter your password.');
        return;
      }

      setSubmitting(true);
      setErrorMessage(null);
      setInfoMessage(null);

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
        setPasskeyCount(payload.passkeyCount ?? (payload.hasPasskey ? 1 : 0));
        setPassword('');
        setStatus((prev) =>
          prev
            ? {
                ...prev,
                configured: true,
                setupRequired: false,
                hasPasskey: Boolean(payload.hasPasskey),
                passkeyCount: payload.passkeyCount ?? prev.passkeyCount,
              }
            : prev,
        );
      } catch {
        setErrorMessage('Network error while signing in. Please try again.');
      } finally {
        setSubmitting(false);
      }
    },
    [passkeyBusy, password, staticPreviewMode, submitting, username],
  );

  const handlePasskeyLogin = useCallback(async () => {
    if (passkeyBusy || submitting) return;
    setErrorMessage(null);
    setInfoMessage(null);

    if (staticPreviewMode) {
      setInfoMessage(
        'Touch ID passkeys require a live backend server. Use password sign-in above for static preview testing.',
      );
      return;
    }

    if (!webAuthnSupported) {
      setErrorMessage('This browser does not support Passkeys / Touch ID.');
      return;
    }

    if (status?.setupRequired) {
      setInfoMessage(
        'Complete first-time sign-in above once, then pair your Mac Touch ID passkey.',
      );
      return;
    }

    setPasskeyBusy(true);
    try {
      const optionsRes = await fetch('/api/cms/auth/passkey/login/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const optionsPayload = (await optionsRes.json()) as {
        challengeId?: string;
        options?: PublicKeyCredentialRequestOptionsJSON;
        error?: string;
      };

      if (!optionsRes.ok || !optionsPayload.challengeId || !optionsPayload.options) {
        setErrorMessage(
          optionsPayload.error ||
            'No Touch ID passkey linked yet. Sign in with your password once to enable fingerprint login.',
        );
        return;
      }

      const assertion = await startAuthentication({
        optionsJSON: optionsPayload.options,
      });

      const verifyRes = await fetch('/api/cms/auth/passkey/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: optionsPayload.challengeId,
          response: assertion,
        }),
      });
      const verifyPayload = (await verifyRes.json()) as AuthResponsePayload;

      if (!verifyRes.ok || !verifyPayload.token || !verifyPayload.user) {
        setErrorMessage(
          verifyPayload.error || 'Touch ID verification failed. Please try again.',
        );
        return;
      }

      setSessionToken(verifyPayload.token);
      setUser(verifyPayload.user);
      setPasskeyCount(verifyPayload.passkeyCount ?? 1);
      setPassword('');
    } catch (err) {
      setErrorMessage(getFriendlyPasskeyError(err));
    } finally {
      setPasskeyBusy(false);
    }
  }, [passkeyBusy, staticPreviewMode, status?.setupRequired, submitting, webAuthnSupported]);

  const handleRegisterPasskey = useCallback(async () => {
    if (!sessionToken || passkeyBusy) return;
    setErrorMessage(null);
    setInfoMessage(null);

    if (staticPreviewMode) {
      setInfoMessage(
        'Passkey enrollment requires a live backend server to verify and store your public key.',
      );
      return;
    }

    if (!webAuthnSupported) {
      setErrorMessage('This browser does not support WebAuthn Passkeys.');
      return;
    }

    setPasskeyBusy(true);
    try {
      const optionsRes = await fetch('/api/cms/auth/passkey/register/options', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({}),
      });
      const optionsPayload = (await optionsRes.json()) as {
        challengeId?: string;
        options?: PublicKeyCredentialCreationOptionsJSON;
        error?: string;
      };

      if (!optionsRes.ok || !optionsPayload.challengeId || !optionsPayload.options) {
        setErrorMessage(
          optionsPayload.error || 'Unable to initialize Mac Touch ID enrollment.',
        );
        return;
      }

      const attestation = await startRegistration({
        optionsJSON: optionsPayload.options,
      });

      const verifyRes = await fetch('/api/cms/auth/passkey/register/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          challengeId: optionsPayload.challengeId,
          response: attestation,
        }),
      });
      const verifyPayload = (await verifyRes.json()) as {
        verified?: boolean;
        passkeyCount?: number;
        error?: string;
      };

      if (!verifyRes.ok || !verifyPayload.verified) {
        setErrorMessage(
          verifyPayload.error || 'Could not save Touch ID passkey.',
        );
        return;
      }

      const nextCount = verifyPayload.passkeyCount ?? passkeyCount + 1;
      setPasskeyCount(nextCount);
      setStatus((prev) =>
        prev
          ? { ...prev, hasPasskey: true, passkeyCount: nextCount }
          : prev,
      );
      setInfoMessage('Mac Touch ID passkey saved. You can sign in with fingerprint next time.');
    } catch (err) {
      setErrorMessage(getFriendlyPasskeyError(err));
    } finally {
      setPasskeyBusy(false);
    }
  }, [passkeyBusy, passkeyCount, sessionToken, staticPreviewMode, webAuthnSupported]);

  const handleLogout = useCallback(async () => {
    const activeToken = sessionToken;
    setSessionToken(null);
    setUser(null);
    setErrorMessage(null);
    setInfoMessage(null);

    if (activeToken && !staticPreviewMode) {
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

  const isAuthenticated = Boolean(sessionToken && user);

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

      {/* Main centered workspace */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-12">
        {isAuthenticated ? (
          <section
            data-testid="cms-welcome-screen"
            className="w-full max-w-[460px] text-center animate-sheet-reveal"
          >
            <div className="rounded-[28px] bg-white/94 backdrop-blur-[28px] backdrop-saturate-[140%] border border-black/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_22px_54px_-16px_rgba(0,0,0,0.09),0_4px_14px_-2px_rgba(0,0,0,0.04)] px-8 py-12 sm:px-11 sm:py-14">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] border border-black/[0.06] px-3 py-1 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-[#111111]" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#5A5A60]">
                  Signed in
                </span>
              </div>

              <h1
                data-testid="cms-welcome-heading"
                className="text-[34px] sm:text-[42px] font-bold tracking-[-0.035em] leading-[1.1] text-[#111111]"
              >
                Welcome{' '}
                <span className="font-serif italic font-normal">Karke</span>
              </h1>

              {infoMessage && (
                <p
                  role="status"
                  className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] px-4 py-2.5 text-[13px] font-medium text-[#1D1D1F]"
                >
                  <Check className="w-3.5 h-3.5 shrink-0 text-[#111111]" strokeWidth={2.2} aria-hidden="true" />
                  <span>{infoMessage}</span>
                </p>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="mt-5 rounded-2xl bg-red-50/90 border border-red-200/80 px-4 py-2.5 text-[13px] font-medium text-red-700"
                >
                  {errorMessage}
                </p>
              )}

              <div className="mt-8 flex flex-col items-center gap-3">
                {webAuthnSupported && (
                  <button
                    type="button"
                    data-testid="cms-register-passkey-btn"
                    onClick={handleRegisterPasskey}
                    disabled={passkeyBusy}
                    className={[
                      'w-full inline-flex items-center justify-center gap-2 h-[44px] px-5 rounded-full text-[13.5px] font-semibold tracking-[-0.01em] cursor-pointer',
                      'bg-[#F5F5F7] text-[#111111] border border-black/[0.08]',
                      'hover:bg-[#ECECEF] active:scale-[0.99] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed',
                    ].join(' ')}
                  >
                    {passkeyBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Fingerprint className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                    )}
                    <span>
                      {passkeyCount > 0
                        ? `Touch ID Passkey active (${passkeyCount}) · Add device`
                        : platformAuthAvailable
                          ? 'Enable Mac Touch ID Passkey'
                          : 'Register Passkey on this device'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="cms-logout-btn"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.045] transition-colors duration-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section
            data-testid="cms-login-card"
            className="w-full max-w-[408px] animate-sheet-reveal"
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
                  Manage your portfolio assets and media library.
                </p>
              </div>

              {statusLoading ? (
                <div className="py-12 flex items-center justify-center text-[#6E6E73]">
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                </div>
              ) : (
                <>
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
                        autoComplete="username webauthn"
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

                    {infoMessage && (
                      <div
                        role="status"
                        className="rounded-2xl bg-[#F5F5F7] border border-black/[0.06] px-3.5 py-2.5 text-[13px] leading-[1.45] font-medium text-[#3A3A3C]"
                      >
                        {infoMessage}
                      </div>
                    )}

                    <button
                      type="submit"
                      data-testid="cms-login-submit"
                      disabled={submitting || passkeyBusy}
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

                  {/* Hairline separator */}
                  <div className="my-5 flex items-center gap-3" aria-hidden="true">
                    <div className="h-px flex-1 bg-black/[0.08]" />
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#8E8E93]">
                      or
                    </span>
                    <div className="h-px flex-1 bg-black/[0.08]" />
                  </div>

                  {/* Mac Touch ID / Passkey Sign-in Button */}
                  <button
                    type="button"
                    data-testid="cms-passkey-login-btn"
                    onClick={handlePasskeyLogin}
                    disabled={passkeyBusy || submitting}
                    className={[
                      'w-full h-[46px] inline-flex items-center justify-center gap-2.5 rounded-full cursor-pointer',
                      'bg-[#F5F5F7] text-[#111111] border border-black/[0.08]',
                      'text-[14px] font-semibold tracking-[-0.01em]',
                      'hover:bg-[#ECECEF] hover:border-black/[0.14] hover:-translate-y-[0.5px] active:translate-y-0',
                      'transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed',
                    ].join(' ')}
                  >
                    {passkeyBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Fingerprint
                        className="w-[18px] h-[18px] text-[#111111]"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {passkeyBusy ? 'Waiting for Touch ID…' : 'Login with Passkey'}
                    </span>
                  </button>

                  {status && !status.hasPasskey && !status.setupRequired && (
                    <p className="mt-3 text-center text-[12px] text-[#8E8E93]">
                      Sign in once with password to pair Mac Touch ID
                    </p>
                  )}
                </>
              )}
            </div>
          </section>
        )}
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
