import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
  WebAuthnCredential,
} from '@simplewebauthn/server';

const DEFAULT_ADMIN_USERNAME_HINT = 'karke__';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const CHALLENGE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 10;

export interface StoredPasskey {
  readonly id: string;
  readonly publicKeyBase64Url: string;
  readonly counter: number;
  readonly transports?: WebAuthnCredential['transports'];
  readonly deviceType?: string;
  readonly backedUp?: boolean;
  readonly createdAt: string;
}

export interface StoredAdminRecord {
  readonly username: string;
  readonly passwordSalt: string;
  readonly passwordHash: string;
  readonly claimedAt: string;
}

export interface CmsAuthStoreData {
  admin?: StoredAdminRecord;
  passkeys: StoredPasskey[];
}

export interface CmsSessionPayload {
  readonly sub: string;
  readonly role: 'admin';
  readonly jti: string;
  readonly iat: number;
  readonly exp: number;
}

interface PendingChallenge {
  readonly challenge: string;
  readonly kind: 'registration' | 'authentication';
  readonly rpID: string;
  readonly expectedOrigin: string;
  readonly username: string;
  readonly expiresAt: number;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface WebAuthnRequestContext {
  readonly rpID: string;
  readonly expectedOrigin: string;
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
 * Resolves and validates WebAuthn rpID and expectedOrigin from request headers,
 * blocking cross-origin requests and malformed hostnames.
 */
export function resolveWebAuthnContextFromHeaders(
  originHeader: string | undefined,
  forwardedHostHeader: string | undefined,
  hostHeader: string | undefined,
  forwardedProtoHeader: string | undefined,
): WebAuthnRequestContext | null {
  const rawHost = (forwardedHostHeader ?? hostHeader ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!rawHost) return null;

  const hostWithoutPort = rawHost.replace(/:\d+$/, '');
  if (!/^[a-z0-9.-]+$/.test(hostWithoutPort) || hostWithoutPort.includes('..')) {
    return null;
  }

  const rawProto = (forwardedProtoHeader ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const fallbackProto =
    rawProto === 'https' || rawProto === 'http'
      ? rawProto
      : hostWithoutPort === 'localhost' || hostWithoutPort === '127.0.0.1'
        ? 'http'
        : 'https';

  if (originHeader) {
    try {
      const parsedOrigin = new URL(originHeader);
      if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
        return null;
      }
      if (parsedOrigin.hostname.toLowerCase() !== hostWithoutPort) {
        return null;
      }
      return {
        rpID: hostWithoutPort,
        expectedOrigin: parsedOrigin.origin,
      };
    } catch {
      return null;
    }
  }

  return {
    rpID: hostWithoutPort,
    expectedOrigin: `${fallbackProto}://${rawHost}`,
  };
}

function resolveDefaultStorePath(): string {
  const dataDir = path.resolve(process.cwd(), '.data');
  return path.join(dataDir, 'cms-auth.json');
}

function readAuthStore(storePath: string): CmsAuthStoreData {
  try {
    if (!fs.existsSync(storePath)) {
      return { passkeys: [] };
    }
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CmsAuthStoreData>;
    return {
      admin: parsed.admin,
      passkeys: Array.isArray(parsed.passkeys) ? parsed.passkeys : [],
    };
  } catch {
    return { passkeys: [] };
  }
}

function writeAuthStore(storePath: string, data: CmsAuthStoreData): void {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${storePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, storePath);
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const password = (process.env.CMS_ADMIN_PASSWORD ?? '').trim();
  if (!password) return null;
  const username =
    (process.env.CMS_ADMIN_USERNAME ?? '').trim() || DEFAULT_ADMIN_USERNAME_HINT;
  return { username, password };
}

function toWebAuthnCredential(passkey: StoredPasskey): WebAuthnCredential {
  return {
    id: passkey.id,
    publicKey: new Uint8Array(Buffer.from(passkey.publicKeyBase64Url, 'base64url')),
    counter: passkey.counter,
    transports: passkey.transports,
  };
}

export interface CmsAuthRouterOptions {
  readonly storePath?: string;
}

export function createCmsAuthRouter(options?: CmsAuthRouterOptions): Router {
  const router = express.Router();
  const storePath = options?.storePath ?? resolveDefaultStorePath();

  // Ephemeral in-memory fallback when CMS_SESSION_SECRET is not provided via environment
  const sessionSecret = process.env.CMS_SESSION_SECRET
    ? crypto.createHash('sha256').update(process.env.CMS_SESSION_SECRET, 'utf8').digest()
    : crypto.randomBytes(32);

  const revokedJtis = new Set<string>();
  const revokedJtiExpirySec = new Map<string, number>();
  const pendingChallenges = new Map<string, PendingChallenge>();
  const rateLimits = new Map<string, RateLimitBucket>();

  let storeCache: CmsAuthStoreData = readAuthStore(storePath);

  const persistStore = (next: CmsAuthStoreData) => {
    storeCache = next;
    try {
      writeAuthStore(storePath, next);
    } catch {
      // Fall back to in-memory store if filesystem is read-only
    }
  };

  const getActiveAdminUsername = (): string | null => {
    const envCreds = getEnvAdminCredentials();
    if (envCreds) return envCreds.username;
    return storeCache.admin?.username ?? null;
  };

  const isConfigured = (): boolean => {
    return getEnvAdminCredentials() !== null || storeCache.admin !== undefined;
  };

  const pruneExpiredChallenges = () => {
    const now = Date.now();
    for (const [id, entry] of pendingChallenges.entries()) {
      if (entry.expiresAt <= now) {
        pendingChallenges.delete(id);
      }
    }
  };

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
    const originHeader = req.get('origin');
    if (originHeader) {
      const ctx = resolveWebAuthnContextFromHeaders(
        originHeader,
        req.get('x-forwarded-host'),
        req.get('host'),
        req.get('x-forwarded-proto'),
      );
      if (!ctx) {
        res.status(403).json({ error: 'Cross-origin request blocked.' });
        return;
      }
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
      setupRequired: false,
      envManaged: enforceAuth && envConfigured,
      previewMode: !enforceAuth,
      hasPasskey: storeCache.passkeys.length > 0,
      passkeyCount: storeCache.passkeys.length,
      usernameHint: DEFAULT_ADMIN_USERNAME_HINT,
    });
  });

  // One-time first-run admin credential claim (locks permanently once claimed or when env secret is configured)
  router.post('/bootstrap', enforceSameOrigin, (req, res) => {
    if (!checkRateLimit(req, res)) return;

    if (isConfigured()) {
      res.status(409).json({
        error: 'CMS credentials are already configured. Please sign in.',
      });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown };
    const username =
      typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (username.length < 3 || username.length > 40) {
      res.status(400).json({ error: 'Username must be between 3 and 40 characters.' });
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }

    const { salt, hash } = hashPasswordScrypt(password);
    persistStore({
      ...storeCache,
      admin: {
        username,
        passwordSalt: salt,
        passwordHash: hash,
        claimedAt: new Date().toISOString(),
      },
    });

    const { token } = createSignedSessionToken(username, sessionSecret);
    res.status(201).json({
      token,
      user: { username, displayName: 'Karke' },
      hasPasskey: storeCache.passkeys.length > 0,
      passkeyCount: storeCache.passkeys.length,
    });
  });

  // Username + password sign-in: opens directly in preview mode (no auth enforced yet);
  // verifies strictly against CMS_ADMIN_USERNAME/CMS_ADMIN_PASSWORD when CMS_ENFORCE_AUTH=true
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
      hasPasskey: storeCache.passkeys.length > 0,
      passkeyCount: storeCache.passkeys.length,
    });
  });

  // Verify active Bearer session
  router.get('/session', requireSession, (req, res) => {
    const session = (req as Request & { cmsSession: CmsSessionPayload }).cmsSession;
    res.json({
      authenticated: true,
      user: { username: session.sub, displayName: 'Karke' },
      hasPasskey: storeCache.passkeys.length > 0,
      passkeyCount: storeCache.passkeys.length,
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

  // Step 1 of Mac Touch ID Passkey enrollment (requires active signed-in session)
  router.post(
    '/passkey/register/options',
    enforceSameOrigin,
    requireSession,
    async (req, res) => {
      const session = (req as Request & { cmsSession: CmsSessionPayload }).cmsSession;
      const webAuthnCtx = resolveWebAuthnContextFromHeaders(
        req.get('origin'),
        req.get('x-forwarded-host'),
        req.get('host'),
        req.get('x-forwarded-proto'),
      );
      if (!webAuthnCtx) {
        res.status(400).json({ error: 'Unable to verify request origin for Passkey.' });
        return;
      }

      try {
        pruneExpiredChallenges();
        const userIdBytes = crypto
          .createHash('sha256')
          .update(`karke-cms:${session.sub}`, 'utf8')
          .digest();

        const options = await generateRegistrationOptions({
          rpName: 'Karke CMS',
          rpID: webAuthnCtx.rpID,
          userID: new Uint8Array(userIdBytes),
          userName: session.sub,
          userDisplayName: 'Karke',
          attestationType: 'none',
          excludeCredentials: storeCache.passkeys.map((pk) => ({
            id: pk.id,
            transports: pk.transports,
          })),
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            residentKey: 'required',
            requireResidentKey: true,
            userVerification: 'required',
          },
        });

        const challengeId = crypto.randomBytes(16).toString('base64url');
        pendingChallenges.set(challengeId, {
          challenge: options.challenge,
          kind: 'registration',
          rpID: webAuthnCtx.rpID,
          expectedOrigin: webAuthnCtx.expectedOrigin,
          username: session.sub,
          expiresAt: Date.now() + CHALLENGE_TTL_MS,
        });

        res.json({ challengeId, options });
      } catch {
        res.status(500).json({ error: 'Could not start Passkey setup.' });
      }
    },
  );

  // Step 2 of Mac Touch ID Passkey enrollment (verifies attestation & saves public key)
  router.post(
    '/passkey/register/verify',
    enforceSameOrigin,
    requireSession,
    async (req, res) => {
      const session = (req as Request & { cmsSession: CmsSessionPayload }).cmsSession;
      const body = req.body as {
        challengeId?: unknown;
        response?: RegistrationResponseJSON;
      };

      if (typeof body.challengeId !== 'string' || !body.response) {
        res.status(400).json({ error: 'Missing Passkey registration payload.' });
        return;
      }

      const pending = pendingChallenges.get(body.challengeId);
      pendingChallenges.delete(body.challengeId);

      if (
        !pending ||
        pending.kind !== 'registration' ||
        pending.expiresAt <= Date.now() ||
        pending.username !== session.sub
      ) {
        res.status(400).json({ error: 'Passkey challenge expired. Please try again.' });
        return;
      }

      try {
        const verification = await verifyRegistrationResponse({
          response: body.response,
          expectedChallenge: pending.challenge,
          expectedOrigin: pending.expectedOrigin,
          expectedRPID: pending.rpID,
          requireUserVerification: true,
        });

        if (!verification.verified || !verification.registrationInfo) {
          res.status(400).json({ error: 'Passkey verification failed.' });
          return;
        }

        const { credential, credentialDeviceType, credentialBackedUp } =
          verification.registrationInfo;
        const newPasskey: StoredPasskey = {
          id: credential.id,
          publicKeyBase64Url: Buffer.from(credential.publicKey).toString('base64url'),
          counter: credential.counter,
          transports: credential.transports,
          deviceType: credentialDeviceType,
          backedUp: credentialBackedUp,
          createdAt: new Date().toISOString(),
        };

        const deduped = storeCache.passkeys.filter((pk) => pk.id !== newPasskey.id);
        persistStore({
          ...storeCache,
          passkeys: [...deduped, newPasskey],
        });

        res.json({
          verified: true,
          passkeyCount: storeCache.passkeys.length,
        });
      } catch {
        res.status(400).json({ error: 'Unable to verify Touch ID Passkey.' });
      }
    },
  );

  // Step 1 of Mac Touch ID Passkey sign-in
  router.post('/passkey/login/options', enforceSameOrigin, async (req, res) => {
    if (!checkRateLimit(req, res)) return;

    if (storeCache.passkeys.length === 0) {
      res.status(404).json({
        error:
          'No Touch ID passkey paired yet. Sign in once with your password to enable Mac fingerprint login.',
      });
      return;
    }

    const adminUsername =
      getActiveAdminUsername() ?? DEFAULT_ADMIN_USERNAME_HINT;

    const webAuthnCtx = resolveWebAuthnContextFromHeaders(
      req.get('origin'),
      req.get('x-forwarded-host'),
      req.get('host'),
      req.get('x-forwarded-proto'),
    );
    if (!webAuthnCtx) {
      res.status(400).json({ error: 'Unable to verify request origin for Passkey.' });
      return;
    }

    try {
      pruneExpiredChallenges();
      const options = await generateAuthenticationOptions({
        rpID: webAuthnCtx.rpID,
        userVerification: 'required',
        allowCredentials: storeCache.passkeys.map((pk) => ({
          id: pk.id,
          transports: pk.transports,
        })),
      });

      const challengeId = crypto.randomBytes(16).toString('base64url');
      pendingChallenges.set(challengeId, {
        challenge: options.challenge,
        kind: 'authentication',
        rpID: webAuthnCtx.rpID,
        expectedOrigin: webAuthnCtx.expectedOrigin,
        username: adminUsername,
        expiresAt: Date.now() + CHALLENGE_TTL_MS,
      });

      res.json({ challengeId, options });
    } catch {
      res.status(500).json({ error: 'Could not start Passkey sign-in.' });
    }
  });

  // Step 2 of Mac Touch ID Passkey sign-in (verifies cryptographic signature & issues Bearer token)
  router.post('/passkey/login/verify', enforceSameOrigin, async (req, res) => {
    if (!checkRateLimit(req, res)) return;

    const body = req.body as {
      challengeId?: unknown;
      response?: AuthenticationResponseJSON;
    };

    if (typeof body.challengeId !== 'string' || !body.response?.id) {
      res.status(400).json({ error: 'Missing Passkey sign-in payload.' });
      return;
    }

    const pending = pendingChallenges.get(body.challengeId);
    pendingChallenges.delete(body.challengeId);

    if (
      !pending ||
      pending.kind !== 'authentication' ||
      pending.expiresAt <= Date.now()
    ) {
      res.status(400).json({ error: 'Passkey challenge expired. Please try again.' });
      return;
    }

    const stored = storeCache.passkeys.find((pk) => pk.id === body.response?.id);
    if (!stored) {
      res.status(401).json({ error: 'Passkey not recognized for this CMS.' });
      return;
    }

    try {
      const verification = await verifyAuthenticationResponse({
        response: body.response,
        expectedChallenge: pending.challenge,
        expectedOrigin: pending.expectedOrigin,
        expectedRPID: pending.rpID,
        credential: toWebAuthnCredential(stored),
        requireUserVerification: true,
      });

      if (!verification.verified) {
        res.status(401).json({ error: 'Passkey authentication failed.' });
        return;
      }

      const updatedPasskeys = storeCache.passkeys.map((pk) =>
        pk.id === stored.id
          ? { ...pk, counter: verification.authenticationInfo.newCounter }
          : pk,
      );
      persistStore({
        ...storeCache,
        passkeys: updatedPasskeys,
      });

      const { token } = createSignedSessionToken(pending.username, sessionSecret);
      res.json({
        token,
        user: { username: pending.username, displayName: 'Karke' },
        hasPasskey: true,
        passkeyCount: updatedPasskeys.length,
      });
    } catch {
      res.status(401).json({ error: 'Touch ID Passkey verification failed.' });
    }
  });

  return router;
}
