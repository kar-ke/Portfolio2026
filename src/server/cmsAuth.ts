import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';

const DEFAULT_ADMIN_USERNAME_HINT = 'karke__';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 10;

export interface CmsSessionPayload {
  readonly sub: string;
  readonly role: 'admin';
  readonly jti: string;
  readonly iat: number;
  readonly exp: number;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Constant-time string comparison using SHA-256 digests so lengths never leak.
 */
export function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Hashes a password with Node's built-in scrypt (N=16384, r=8, p=1, 64-byte derived key).
 */
export function hashPasswordScrypt(
  password: string,
  saltHex?: string,
): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return { salt, hash: derived.toString('hex') };
}

/**
 * Constant-time scrypt password verification.
 */
export function verifyPasswordScrypt(
  password: string,
  saltHex: string,
  expectedHashHex: string,
): boolean {
  if (!saltHex || !expectedHashHex) return false;
  try {
    const derived = crypto.scryptSync(password, saltHex, 64, {
      N: 16384,
      r: 8,
      p: 1,
    });
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Signs a stateless HMAC-SHA256 Bearer session token.
 */
export function createSignedSessionToken(
  username: string,
  secret: Buffer,
  nowSec: number = Math.floor(Date.now() / 1000),
): { token: string; payload: CmsSessionPayload } {
  const payload: CmsSessionPayload = {
    sub: username,
    role: 'admin',
    jti: crypto.randomBytes(16).toString('base64url'),
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${sig}`,
    payload,
  };
}

/**
 * Verifies an HMAC-SHA256 Bearer session token signature, expiry, and revocation status.
 */
export function verifySignedSessionToken(
  token: string,
  secret: Buffer,
  revokedJtis: ReadonlySet<string>,
  nowSec: number = Math.floor(Date.now() / 1000),
): CmsSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const sigA = Buffer.from(providedSig, 'utf8');
  const sigB = Buffer.from(expectedSig, 'utf8');
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<CmsSessionPayload>;
    if (
      typeof parsed.sub !== 'string' ||
      parsed.role !== 'admin' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= nowSec) return null;
    if (revokedJtis.has(parsed.jti)) return null;
    return parsed as CmsSessionPayload;
  } catch {
    return null;
  }
}

/**
 * Validates that an incoming Origin header matches the request's host headers,
 * blocking cross-origin requests and malformed hostnames.
 */
export function isSameOriginRequest(
  originHeader: string | undefined,
  forwardedHostHeader: string | undefined,
  hostHeader: string | undefined,
): boolean {
  if (!originHeader) return true;

  const rawHost = (forwardedHostHeader ?? hostHeader ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!rawHost) return false;

  const hostWithoutPort = rawHost.replace(/:\d+$/, '');
  if (!/^[a-z0-9.-]+$/.test(hostWithoutPort) || hostWithoutPort.includes('..')) {
    return false;
  }

  try {
    const parsedOrigin = new URL(originHeader);
    if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
      return false;
    }
    return parsedOrigin.hostname.toLowerCase() === hostWithoutPort;
  } catch {
    return false;
  }
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const password = (process.env.CMS_ADMIN_PASSWORD ?? '').trim();
  if (!password) return null;
  const username =
    (process.env.CMS_ADMIN_USERNAME ?? '').trim() || DEFAULT_ADMIN_USERNAME_HINT;
  return { username, password };
}

export interface CmsAuthSystem {
  readonly router: Router;
  readonly requireSession: (req: Request, res: Response, next: NextFunction) => void;
  readonly enforceSameOrigin: (req: Request, res: Response, next: NextFunction) => void;
}

/**
 * Single-admin username + password CMS authentication system.
 * Exposes router plus shared requireSession and enforceSameOrigin middleware
 * for protecting authenticated CMS asset routes.
 */
export function createCmsAuthSystem(): CmsAuthSystem {
  const router = express.Router();

  // Ephemeral in-memory fallback when CMS_SESSION_SECRET is not provided via environment
  const sessionSecret = process.env.CMS_SESSION_SECRET
    ? crypto.createHash('sha256').update(process.env.CMS_SESSION_SECRET, 'utf8').digest()
    : crypto.randomBytes(32);

  const revokedJtis = new Set<string>();
  const revokedJtiExpirySec = new Map<string, number>();
  const rateLimits = new Map<string, RateLimitBucket>();

  const pruneExpiredRevocations = () => {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [jti, expSec] of revokedJtiExpirySec.entries()) {
      if (expSec <= nowSec) {
        revokedJtiExpirySec.delete(jti);
        revokedJtis.delete(jti);
      }
    }
  };

  const checkRateLimit = (req: Request, res: Response): boolean => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    if (rateLimits.size > 200) {
      for (const [key, entry] of rateLimits.entries()) {
        if (entry.resetAt <= now) {
          rateLimits.delete(key);
        }
      }
    }
    const bucket = rateLimits.get(ip);
    if (!bucket || bucket.resetAt <= now) {
      rateLimits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
      return true;
    }
    if (bucket.count >= RATE_LIMIT_MAX_ATTEMPTS) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      });
      return false;
    }
    bucket.count += 1;
    return true;
  };

  const enforceSameOrigin = (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    const ok = isSameOriginRequest(
      req.get('origin'),
      req.get('x-forwarded-host'),
      req.get('host'),
    );
    if (!ok) {
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    }
    next();
  };

  const requireSession = (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    const authHeader = req.get('authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifySignedSessionToken(token, sessionSecret, revokedJtis);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    (req as Request & { cmsSession?: CmsSessionPayload }).cmsSession = payload;
    next();
  };

  router.use(express.json({ limit: '64kb' }));
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Public status check: never exposes credentials or hashes
  router.get('/status', (_req, res) => {
    const enforceAuth = process.env.CMS_ENFORCE_AUTH === 'true';
    const envConfigured = getEnvAdminCredentials() !== null;
    res.json({
      configured: true,
      envManaged: enforceAuth && envConfigured,
      previewMode: !enforceAuth,
      usernameHint: DEFAULT_ADMIN_USERNAME_HINT,
    });
  });

  // Single-admin username + password sign-in (no new-user registration)
  router.post('/login', enforceSameOrigin, (req, res) => {
    if (!checkRateLimit(req, res)) return;

    const body = req.body as { username?: unknown; password?: unknown };
    const username =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim()
        : DEFAULT_ADMIN_USERNAME_HINT;
    const password = typeof body.password === 'string' ? body.password : '';

    if (!password) {
      res.status(400).json({ error: 'Please enter a password.' });
      return;
    }

    const enforceAuth = process.env.CMS_ENFORCE_AUTH === 'true';
    const envCreds = getEnvAdminCredentials();
    let resolvedUsername = username;

    if (enforceAuth && envCreds) {
      const userOk = timingSafeStringEqual(username, envCreds.username);
      const passOk = timingSafeStringEqual(password, envCreds.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      resolvedUsername = envCreds.username;
    }

    const { token } = createSignedSessionToken(resolvedUsername, sessionSecret);
    res.json({
      token,
      user: { username: resolvedUsername, displayName: 'Karke' },
    });
  });

  // Verify active Bearer session
  router.get('/session', requireSession, (req, res) => {
    const session = (req as Request & { cmsSession: CmsSessionPayload }).cmsSession;
    res.json({
      authenticated: true,
      user: { username: session.sub, displayName: 'Karke' },
    });
  });

  // Revoke active Bearer session
  router.post('/logout', enforceSameOrigin, requireSession, (req, res) => {
    const session = (req as Request & { cmsSession: CmsSessionPayload }).cmsSession;
    pruneExpiredRevocations();
    revokedJtis.add(session.jti);
    revokedJtiExpirySec.set(session.jti, session.exp);
    res.json({ ok: true });
  });

  return { router, requireSession, enforceSameOrigin };
}

export function createCmsAuthRouter(): Router {
  return createCmsAuthSystem().router;
}
