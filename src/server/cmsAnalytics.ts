import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';

export type AnalyticsDeviceType = 'Desktop' | 'Mobile' | 'Tablet';

export interface StoredAnalyticsEvent {
  readonly id: string;
  readonly type: 'pageview' | 'heartbeat';
  readonly ts: number;
  readonly visitorId: string;
  readonly sessionId: string;
  readonly path: string;
  readonly source: string;
  readonly country: string;
  readonly countryCode: string;
  readonly device: AnalyticsDeviceType;
  readonly durationSec?: number;
}

export interface AnalyticsTimeseriesPoint {
  readonly key: string;
  readonly label: string;
  readonly pageViews: number;
  readonly visitors: number;
}

export interface AnalyticsBreakdownItem {
  readonly label: string;
  readonly sublabel?: string;
  readonly count: number;
  readonly percentage: number;
}

export interface CmsAnalyticsReport {
  readonly from: string;
  readonly to: string;
  readonly granularity: 'hour' | 'day';
  readonly liveVisitors: number;
  readonly uniqueVisitors: number;
  readonly totalPageViews: number;
  readonly bounceRate: number;
  readonly avgSessionDurationSec: number;
  readonly timeseries: readonly AnalyticsTimeseriesPoint[];
  readonly sources: readonly AnalyticsBreakdownItem[];
  readonly pages: readonly AnalyticsBreakdownItem[];
  readonly geography: readonly AnalyticsBreakdownItem[];
  readonly devices: readonly AnalyticsBreakdownItem[];
  readonly updatedAt: number;
}

const MAX_STORED_EVENTS = 25_000;
const LIVE_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_EVENTS = 120;

const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;

const PAGE_LABELS: Record<string, string> = {
  '/': 'Home',
  '/playground': 'Playground',
  '/workflow': 'Playground',
  '/work/getset11': 'Aislemate Case Study',
  '/work/sciflare': 'Sciflare Case Study',
  '/work/invictus11': 'Invictus11 Case Study',
  '/work/deductiveclouds': 'Deductiveclouds Case Study',
};

const COUNTRY_NAME_BY_CODE: Record<string, string> = {
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  DE: 'Germany',
  FR: 'France',
  AU: 'Australia',
  SG: 'Singapore',
  JP: 'Japan',
  NL: 'Netherlands',
  AE: 'United Arab Emirates',
  BR: 'Brazil',
  SE: 'Sweden',
  CH: 'Switzerland',
  IE: 'Ireland',
  KR: 'South Korea',
  ES: 'Spain',
  IT: 'Italy',
  ID: 'Indonesia',
  MY: 'Malaysia',
  NZ: 'New Zealand',
};

const TIMEZONE_TO_COUNTRY: Record<string, { readonly code: string; readonly name: string }> = {
  'Asia/Kolkata': { code: 'IN', name: 'India' },
  'Asia/Calcutta': { code: 'IN', name: 'India' },
  'America/New_York': { code: 'US', name: 'United States' },
  'America/Los_Angeles': { code: 'US', name: 'United States' },
  'America/Chicago': { code: 'US', name: 'United States' },
  'America/Denver': { code: 'US', name: 'United States' },
  'America/Phoenix': { code: 'US', name: 'United States' },
  'America/Toronto': { code: 'CA', name: 'Canada' },
  'America/Vancouver': { code: 'CA', name: 'Canada' },
  'Europe/London': { code: 'GB', name: 'United Kingdom' },
  'Europe/Berlin': { code: 'DE', name: 'Germany' },
  'Europe/Paris': { code: 'FR', name: 'France' },
  'Europe/Amsterdam': { code: 'NL', name: 'Netherlands' },
  'Europe/Stockholm': { code: 'SE', name: 'Sweden' },
  'Europe/Zurich': { code: 'CH', name: 'Switzerland' },
  'Europe/Dublin': { code: 'IE', name: 'Ireland' },
  'Europe/Madrid': { code: 'ES', name: 'Spain' },
  'Europe/Rome': { code: 'IT', name: 'Italy' },
  'Asia/Singapore': { code: 'SG', name: 'Singapore' },
  'Asia/Tokyo': { code: 'JP', name: 'Japan' },
  'Asia/Seoul': { code: 'KR', name: 'South Korea' },
  'Asia/Dubai': { code: 'AE', name: 'United Arab Emirates' },
  'Asia/Jakarta': { code: 'ID', name: 'Indonesia' },
  'Asia/Kuala_Lumpur': { code: 'MY', name: 'Malaysia' },
  'Australia/Sydney': { code: 'AU', name: 'Australia' },
  'Australia/Melbourne': { code: 'AU', name: 'Australia' },
  'Pacific/Auckland': { code: 'NZ', name: 'New Zealand' },
  'America/Sao_Paulo': { code: 'BR', name: 'Brazil' },
};

const SOURCE_ALIAS_MAP: Record<string, string> = {
  linkedin: 'LinkedIn',
  behance: 'Behance',
  github: 'GitHub',
  twitter: 'X / Twitter',
  x: 'X / Twitter',
  google: 'Google',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  dribbble: 'Dribbble',
  figma: 'Figma',
  resume: 'Resume PDF',
  cv: 'Resume PDF',
  email: 'Email',
  direct: 'Direct',
};

export function sanitizePagePath(rawPath: string): string | null {
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.length > 160) return null;
  const withoutQuery = trimmed.split('?')[0]?.split('#')[0] ?? '/';
  const normalized =
    withoutQuery.length > 1 && withoutQuery.endsWith('/')
      ? withoutQuery.slice(0, -1)
      : withoutQuery || '/';
  // Never track internal CMS or API paths as portfolio visitor pages
  if (normalized === '/cms' || normalized.startsWith('/cms/') || normalized.startsWith('/api/')) {
    return null;
  }
  return normalized;
}

export function classifyReferrerSource(
  referrer?: string | null,
  utmSource?: string | null,
  currentHost?: string | null,
): string {
  const cleanUtm = (utmSource ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 48);
  if (cleanUtm) {
    if (SOURCE_ALIAS_MAP[cleanUtm]) {
      return SOURCE_ALIAS_MAP[cleanUtm];
    }
    return cleanUtm.charAt(0).toUpperCase() + cleanUtm.slice(1);
  }

  const rawRef = (referrer ?? '').trim();
  if (!rawRef) return 'Direct';

  try {
    const parsed = new URL(rawRef);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const normalizedCurrent = (currentHost ?? '')
      .toLowerCase()
      .split(':')[0]
      .replace(/^www\./, '');

    if (!host || (normalizedCurrent && host === normalizedCurrent)) {
      return 'Direct';
    }
    if (host.includes('linkedin.com') || host === 'lnkd.in') return 'LinkedIn';
    if (host.includes('behance.net')) return 'Behance';
    if (host.includes('github.com') || host.includes('github.io')) return 'GitHub';
    if (host === 't.co' || host.includes('twitter.com') || host === 'x.com') {
      return 'X / Twitter';
    }
    if (host.includes('google.')) return 'Google';
    if (host.includes('whatsapp.com') || host === 'wa.me') return 'WhatsApp';
    if (host.includes('instagram.com') || host === 'l.instagram.com') return 'Instagram';
    if (host.includes('dribbble.com')) return 'Dribbble';
    if (host.includes('figma.com')) return 'Figma';
    if (host.includes('bing.com')) return 'Bing';
    if (host.includes('duckduckgo.com')) return 'DuckDuckGo';
    if (host.includes('reddit.com')) return 'Reddit';
    if (host.includes('youtube.com') || host === 'youtu.be') return 'YouTube';
    return host.slice(0, 48);
  } catch {
    return 'Direct';
  }
}

export function resolveCountryFromHeadersOrTimezone(
  headers: Record<string, string | string[] | undefined>,
  timezone?: string | null,
): { readonly country: string; readonly countryCode: string } {
  const headerKeys = [
    'cf-ipcountry',
    'x-vercel-ip-country',
    'x-country-code',
    'x-appengine-country',
  ];

  for (const key of headerKeys) {
    const raw = headers[key];
    const value = Array.isArray(raw) ? raw[0] : raw;
    const code = (value ?? '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'ZZ') {
      return {
        countryCode: code,
        country: COUNTRY_NAME_BY_CODE[code] ?? code,
      };
    }
  }

  const tz = (timezone ?? '').trim();
  if (tz && TIMEZONE_TO_COUNTRY[tz]) {
    return {
      countryCode: TIMEZONE_TO_COUNTRY[tz].code,
      country: TIMEZONE_TO_COUNTRY[tz].name,
    };
  }

  if (tz.startsWith('Asia/')) return { countryCode: 'IN', country: 'India' };
  if (tz.startsWith('America/')) return { countryCode: 'US', country: 'United States' };
  if (tz.startsWith('Europe/')) return { countryCode: 'EU', country: 'Europe' };
  if (tz.startsWith('Australia/')) return { countryCode: 'AU', country: 'Australia' };

  return { countryCode: 'UN', country: 'Unknown' };
}

export function detectDeviceCategory(
  userAgent?: string | null,
  viewportWidth?: number | null,
): AnalyticsDeviceType {
  const ua = (userAgent ?? '').toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    return 'Tablet';
  }
  if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    return 'Mobile';
  }
  if (typeof viewportWidth === 'number' && Number.isFinite(viewportWidth) && viewportWidth > 0) {
    if (viewportWidth < 768) return 'Mobile';
    if (viewportWidth <= 1024) return 'Tablet';
  }
  return 'Desktop';
}

function formatDateKeyUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateBounds(
  fromParam: string | undefined,
  toParam: string | undefined,
  nowMs: number,
): { readonly from: string; readonly to: string; readonly startMs: number; readonly endMs: number } {
  const today = new Date(nowMs);
  const defaultTo = formatDateKeyUTC(today);
  const defaultFromDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 6));
  const defaultFrom = formatDateKeyUTC(defaultFromDate);

  let from = fromParam && DATE_PARAM_RE.test(fromParam) ? fromParam : defaultFrom;
  let to = toParam && DATE_PARAM_RE.test(toParam) ? toParam : defaultTo;

  if (from > to) {
    const tmp = from;
    from = to;
    to = tmp;
  }

  const startMs = Date.parse(`${from}T00:00:00.000Z`);
  const endMs = Date.parse(`${to}T23:59:59.999Z`);
  return {
    from,
    to,
    startMs: Number.isFinite(startMs) ? startMs : nowMs - 7 * 86_400_000,
    endMs: Number.isFinite(endMs) ? endMs : nowMs,
  };
}

function formatDayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

function toBreakdownList(
  counts: Map<string, { count: number; sublabel?: string }>,
  total: number,
  limit = 8,
): AnalyticsBreakdownItem[] {
  return Array.from(counts.entries())
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, meta]) => ({
      label,
      ...(meta.sublabel ? { sublabel: meta.sublabel } : {}),
      count: meta.count,
      percentage: total > 0 ? Math.round((meta.count / total) * 1000) / 10 : 0,
    }));
}

export function aggregateAnalyticsReport(
  events: readonly StoredAnalyticsEvent[],
  fromParam?: string,
  toParam?: string,
  nowMs: number = Date.now(),
): CmsAnalyticsReport {
  const { from, to, startMs, endMs } = parseDateBounds(fromParam, toParam, nowMs);
  const granularity: 'hour' | 'day' = from === to ? 'hour' : 'day';

  // Live visitors: distinct visitors seen in the last 5 minutes (independent of historical range)
  const liveVisitorsSet = new Set<string>();
  const liveCutoff = nowMs - LIVE_WINDOW_MS;
  for (const ev of events) {
    if (ev.ts >= liveCutoff && ev.ts <= nowMs + 60_000) {
      liveVisitorsSet.add(ev.visitorId);
    }
  }

  // Filter range events
  const rangeEvents = events.filter((ev) => ev.ts >= startMs && ev.ts <= endMs);
  const pageViewEvents = rangeEvents.filter((ev) => ev.type === 'pageview');

  const uniqueVisitorsSet = new Set<string>();
  for (const ev of rangeEvents) {
    uniqueVisitorsSet.add(ev.visitorId);
  }

  // Build session stats for Bounce Rate & Avg Session Time
  interface SessionStats {
    pageViews: number;
    firstTs: number;
    lastTs: number;
    reportedDurationSec: number;
    source: string;
    country: string;
    countryCode: string;
    device: AnalyticsDeviceType;
  }

  const sessions = new Map<string, SessionStats>();
  for (const ev of rangeEvents) {
    const existing = sessions.get(ev.sessionId);
    if (!existing) {
      sessions.set(ev.sessionId, {
        pageViews: ev.type === 'pageview' ? 1 : 0,
        firstTs: ev.ts,
        lastTs: ev.ts,
        reportedDurationSec: ev.durationSec ?? 0,
        source: ev.source,
        country: ev.country,
        countryCode: ev.countryCode,
        device: ev.device,
      });
    } else {
      if (ev.type === 'pageview') existing.pageViews += 1;
      if (ev.ts < existing.firstTs) existing.firstTs = ev.ts;
      if (ev.ts > existing.lastTs) existing.lastTs = ev.ts;
      if (typeof ev.durationSec === 'number' && ev.durationSec > existing.reportedDurationSec) {
        existing.reportedDurationSec = ev.durationSec;
      }
      if (existing.source === 'Direct' && ev.source !== 'Direct') {
        existing.source = ev.source;
      }
    }
  }

  let bouncedSessions = 0;
  let totalSessionDurationSec = 0;
  const sourceCounts = new Map<string, { count: number; sublabel?: string }>();
  const countryCounts = new Map<string, { count: number; sublabel?: string }>();
  const deviceCounts = new Map<string, { count: number; sublabel?: string }>();

  for (const session of sessions.values()) {
    const spanSec = Math.max(0, Math.round((session.lastTs - session.firstTs) / 1000));
    const durationSec = Math.min(3600, Math.max(spanSec, session.reportedDurationSec));
    totalSessionDurationSec += durationSec;
    if (session.pageViews <= 1 && durationSec < 10) {
      bouncedSessions += 1;
    }

    const srcEntry = sourceCounts.get(session.source);
    sourceCounts.set(session.source, { count: (srcEntry?.count ?? 0) + 1 });

    const countryEntry = countryCounts.get(session.country);
    countryCounts.set(session.country, {
      count: (countryEntry?.count ?? 0) + 1,
      sublabel: session.countryCode,
    });

    const deviceEntry = deviceCounts.get(session.device);
    deviceCounts.set(session.device, { count: (deviceEntry?.count ?? 0) + 1 });
  }

  const sessionCount = sessions.size;
  const bounceRate =
    sessionCount > 0 ? Math.round((bouncedSessions / sessionCount) * 1000) / 10 : 0;
  const avgSessionDurationSec =
    sessionCount > 0 ? Math.round(totalSessionDurationSec / sessionCount) : 0;

  // Page-wise visit count
  const pageCounts = new Map<string, { count: number; sublabel?: string }>();
  for (const ev of pageViewEvents) {
    const prev = pageCounts.get(ev.path);
    pageCounts.set(ev.path, {
      count: (prev?.count ?? 0) + 1,
      sublabel: PAGE_LABELS[ev.path] ?? ev.path,
    });
  }

  // Timeseries buckets (hourly for 1 day, daily for multi-day)
  const bucketMap = new Map<string, { label: string; pageViews: number; visitors: Set<string> }>();

  if (granularity === 'hour') {
    for (let h = 0; h < 24; h += 1) {
      const key = `${from}T${String(h).padStart(2, '0')}`;
      bucketMap.set(key, {
        label: formatHourLabel(h),
        pageViews: 0,
        visitors: new Set(),
      });
    }
  } else {
    const cursor = new Date(startMs);
    const maxDays = 180;
    let steps = 0;
    while (cursor.getTime() <= endMs && steps < maxDays) {
      const key = formatDateKeyUTC(cursor);
      bucketMap.set(key, {
        label: formatDayLabel(key),
        pageViews: 0,
        visitors: new Set(),
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      steps += 1;
    }
  }

  for (const ev of rangeEvents) {
    const dt = new Date(ev.ts);
    const dayKey = formatDateKeyUTC(dt);
    const bucketKey =
      granularity === 'hour'
        ? `${dayKey}T${String(dt.getUTCHours()).padStart(2, '0')}`
        : dayKey;
    const bucket = bucketMap.get(bucketKey);
    if (!bucket) continue;
    bucket.visitors.add(ev.visitorId);
    if (ev.type === 'pageview') {
      bucket.pageViews += 1;
    }
  }

  const timeseries: AnalyticsTimeseriesPoint[] = Array.from(bucketMap.entries()).map(
    ([key, bucket]) => ({
      key,
      label: bucket.label,
      pageViews: bucket.pageViews,
      visitors: bucket.visitors.size,
    }),
  );

  return {
    from,
    to,
    granularity,
    liveVisitors: liveVisitorsSet.size,
    uniqueVisitors: uniqueVisitorsSet.size,
    totalPageViews: pageViewEvents.length,
    bounceRate,
    avgSessionDurationSec,
    timeseries,
    sources: toBreakdownList(sourceCounts, sessionCount),
    pages: toBreakdownList(pageCounts, pageViewEvents.length),
    geography: toBreakdownList(countryCounts, sessionCount),
    devices: toBreakdownList(deviceCounts, sessionCount),
    updatedAt: nowMs,
  };
}

export interface AnalyticsSystem {
  readonly publicRouter: Router;
  readonly cmsRouter: Router;
}

export function createAnalyticsSystem(options: {
  readonly requireSession: (req: Request, res: Response, next: NextFunction) => void;
  readonly projectRoot?: string;
}): AnalyticsSystem {
  const projectRoot = options.projectRoot ?? process.cwd();
  const storeDir = path.join(projectRoot, '.data');
  const storePath = path.join(storeDir, 'cms-analytics.json');

  let eventsCache: StoredAnalyticsEvent[] | null = null;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();

  async function ensureLoaded(): Promise<StoredAnalyticsEvent[]> {
    if (eventsCache !== null) return eventsCache;
    try {
      const raw = await fs.readFile(storePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        eventsCache = parsed.filter(
          (item): item is StoredAnalyticsEvent =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as StoredAnalyticsEvent).ts === 'number' &&
            typeof (item as StoredAnalyticsEvent).visitorId === 'string' &&
            typeof (item as StoredAnalyticsEvent).sessionId === 'string',
        );
      } else {
        eventsCache = [];
      }
    } catch {
      eventsCache = [];
    }
    return eventsCache;
  }

  function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(async () => {
      flushTimer = null;
      if (!eventsCache) return;
      try {
        await fs.mkdir(storeDir, { recursive: true });
        const tmpPath = `${storePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
        await fs.writeFile(tmpPath, JSON.stringify(eventsCache), 'utf8');
        await fs.rename(tmpPath, storePath);
      } catch {
        // Ignore write failures on read-only serverless filesystems
      }
    }, 600);
  }

  function checkRateLimit(ip: string): boolean {
    const now = Date.now();
    if (rateBuckets.size > 1000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    const existing = rateBuckets.get(ip);
    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
      return true;
    }
    if (existing.count >= RATE_LIMIT_MAX_EVENTS) {
      return false;
    }
    existing.count += 1;
    return true;
  }

  // Public first-party analytics collection router (/api/analytics)
  const publicRouter = express.Router();
  publicRouter.use(express.json({ limit: '16kb' }));

  publicRouter.post('/collect', async (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ ok: false });
      return;
    }

    const body = req.body as {
      type?: unknown;
      visitorId?: unknown;
      sessionId?: unknown;
      path?: unknown;
      referrer?: unknown;
      utmSource?: unknown;
      timezone?: unknown;
      viewportWidth?: unknown;
      durationSec?: unknown;
    };

    const eventType = body.type === 'heartbeat' ? 'heartbeat' : 'pageview';
    const visitorId = typeof body.visitorId === 'string' ? body.visitorId.trim() : '';
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const pagePath = typeof body.path === 'string' ? sanitizePagePath(body.path) : null;

    if (!SAFE_ID_RE.test(visitorId) || !SAFE_ID_RE.test(sessionId) || !pagePath) {
      res.status(204).end();
      return;
    }

    const currentHost =
      (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host ?? '';
    const source = classifyReferrerSource(
      typeof body.referrer === 'string' ? body.referrer : null,
      typeof body.utmSource === 'string' ? body.utmSource : null,
      currentHost,
    );
    const geo = resolveCountryFromHeadersOrTimezone(
      req.headers,
      typeof body.timezone === 'string' ? body.timezone : null,
    );
    const device = detectDeviceCategory(
      req.headers['user-agent'],
      typeof body.viewportWidth === 'number' ? body.viewportWidth : null,
    );
    const rawDuration =
      typeof body.durationSec === 'number' && Number.isFinite(body.durationSec)
        ? Math.max(0, Math.min(3600, Math.round(body.durationSec)))
        : undefined;

    const list = await ensureLoaded();
    list.push({
      id: crypto.randomBytes(6).toString('hex'),
      type: eventType,
      ts: Date.now(),
      visitorId,
      sessionId,
      path: pagePath,
      source,
      country: geo.country,
      countryCode: geo.countryCode,
      device,
      ...(rawDuration !== undefined ? { durationSec: rawDuration } : {}),
    });

    if (list.length > MAX_STORED_EVENTS) {
      list.splice(0, list.length - MAX_STORED_EVENTS);
    }

    scheduleFlush();
    res.status(204).end();
  });

  // Protected CMS analytics query router (/api/cms/analytics)
  const cmsRouter = express.Router();
  cmsRouter.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  cmsRouter.use(options.requireSession);

  cmsRouter.get('/', async (req, res) => {
    try {
      const fromParam = typeof req.query.from === 'string' ? req.query.from : undefined;
      const toParam = typeof req.query.to === 'string' ? req.query.to : undefined;
      const list = await ensureLoaded();
      const report = aggregateAnalyticsReport(list, fromParam, toParam, Date.now());
      res.json(report);
    } catch {
      res.status(500).json({ error: 'Unable to aggregate website analytics.' });
    }
  });

  return { publicRouter, cmsRouter };
}
