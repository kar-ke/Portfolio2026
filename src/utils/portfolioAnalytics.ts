/**
 * Lightweight first-party portfolio analytics tracker.
 *
 * - Sends anonymous pageview & active-session heartbeat beacons to POST /api/analytics/collect.
 * - Never tracks /cms admin pages and never stores PII.
 * - Mirrors anonymous events into localStorage strictly as a static-hosting fallback when no Node backend is running.
 */

const VISITOR_STORAGE_KEY = 'karke_vid_v1';
const SESSION_STORAGE_KEY = 'karke_sid_v1';
const SESSION_START_KEY = 'karke_sstart_v1';
const LOCAL_EVENTS_KEY = 'karke_local_analytics_v1';
const MAX_LOCAL_EVENTS = 600;

export interface LocalAnalyticsEvent {
  readonly type: 'pageview' | 'heartbeat';
  readonly ts: number;
  readonly visitorId: string;
  readonly sessionId: string;
  readonly path: string;
  readonly source: string;
  readonly country: string;
  readonly countryCode: string;
  readonly device: 'Desktop' | 'Mobile' | 'Tablet';
  readonly durationSec?: number;
}

function generateAnonId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${hex}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{6,64}$/.test(existing)) return existing;
    const created = generateAnonId('v');
    window.localStorage.setItem(VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    return generateAnonId('v');
  }
}

function getOrCreateSession(): { readonly sessionId: string; readonly startedAt: number } {
  try {
    const existingId = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    const existingStart = Number(window.sessionStorage.getItem(SESSION_START_KEY));
    if (existingId && Number.isFinite(existingStart) && existingStart > 0) {
      return { sessionId: existingId, startedAt: existingStart };
    }
    const createdId = generateAnonId('s');
    const startedAt = Date.now();
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, createdId);
    window.sessionStorage.setItem(SESSION_START_KEY, String(startedAt));
    return { sessionId: createdId, startedAt };
  } catch {
    return { sessionId: generateAnonId('s'), startedAt: Date.now() };
  }
}

function inferLocalSource(referrer: string, utmSource: string | null): string {
  if (utmSource?.trim()) {
    const clean = utmSource.trim().toLowerCase();
    const map: Record<string, string> = {
      linkedin: 'LinkedIn',
      behance: 'Behance',
      github: 'GitHub',
      x: 'X / Twitter',
      twitter: 'X / Twitter',
      google: 'Google',
      whatsapp: 'WhatsApp',
    };
    return map[clean] ?? clean.charAt(0).toUpperCase() + clean.slice(1);
  }
  if (!referrer) return 'Direct';
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '');
    const current = window.location.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host === current) return 'Direct';
    if (host.includes('linkedin.com') || host === 'lnkd.in') return 'LinkedIn';
    if (host.includes('behance.net')) return 'Behance';
    if (host.includes('github.com')) return 'GitHub';
    if (host === 't.co' || host.includes('twitter.com') || host === 'x.com') return 'X / Twitter';
    if (host.includes('google.')) return 'Google';
    if (host.includes('whatsapp.com') || host === 'wa.me') return 'WhatsApp';
    return host;
  } catch {
    return 'Direct';
  }
}

function inferLocalCountry(timezone: string): { country: string; countryCode: string } {
  const map: Record<string, { country: string; countryCode: string }> = {
    'Asia/Kolkata': { country: 'India', countryCode: 'IN' },
    'Asia/Calcutta': { country: 'India', countryCode: 'IN' },
    'America/New_York': { country: 'United States', countryCode: 'US' },
    'America/Los_Angeles': { country: 'United States', countryCode: 'US' },
    'America/Chicago': { country: 'United States', countryCode: 'US' },
    'Europe/London': { country: 'United Kingdom', countryCode: 'GB' },
    'Europe/Berlin': { country: 'Germany', countryCode: 'DE' },
    'Europe/Paris': { country: 'France', countryCode: 'FR' },
    'Asia/Singapore': { country: 'Singapore', countryCode: 'SG' },
    'Asia/Tokyo': { country: 'Japan', countryCode: 'JP' },
    'Australia/Sydney': { country: 'Australia', countryCode: 'AU' },
  };
  if (map[timezone]) return map[timezone];
  if (timezone.startsWith('Asia/')) return { country: 'India', countryCode: 'IN' };
  if (timezone.startsWith('America/')) return { country: 'United States', countryCode: 'US' };
  if (timezone.startsWith('Europe/')) return { country: 'Europe', countryCode: 'EU' };
  return { country: 'Unknown', countryCode: 'UN' };
}

function inferLocalDevice(): 'Desktop' | 'Mobile' | 'Tablet' {
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return 'Tablet';
  if (/mobi|iphone|ipod|android.*mobile/i.test(ua)) return 'Mobile';
  if (window.innerWidth < 768) return 'Mobile';
  if (window.innerWidth <= 1024) return 'Tablet';
  return 'Desktop';
}

function appendLocalFallbackEvent(event: LocalAnalyticsEvent) {
  try {
    const raw = window.localStorage.getItem(LOCAL_EVENTS_KEY);
    const list: LocalAnalyticsEvent[] = raw ? (JSON.parse(raw) as LocalAnalyticsEvent[]) : [];
    list.push(event);
    if (list.length > MAX_LOCAL_EVENTS) {
      list.splice(0, list.length - MAX_LOCAL_EVENTS);
    }
    window.localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

export function readLocalFallbackAnalyticsEvents(): LocalAnalyticsEvent[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LocalAnalyticsEvent[]) : [];
  } catch {
    return [];
  }
}

export function sendPortfolioAnalyticsEvent(
  type: 'pageview' | 'heartbeat',
  pagePath: string,
): void {
  if (typeof window === 'undefined') return;
  if (!pagePath || pagePath === '/cms' || pagePath.startsWith('/cms/')) return;

  const visitorId = getOrCreateVisitorId();
  const { sessionId, startedAt } = getOrCreateSession();
  const durationSec = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
  const timezone =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || ''
      : '';
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get('utm_source') || params.get('ref');
  const referrer = document.referrer || '';

  const payload = {
    type,
    visitorId,
    sessionId,
    path: pagePath,
    referrer,
    utmSource,
    timezone,
    viewportWidth: window.innerWidth,
    durationSec,
  };

  const localCountry = inferLocalCountry(timezone);
  appendLocalFallbackEvent({
    type,
    ts: Date.now(),
    visitorId,
    sessionId,
    path: pagePath,
    source: inferLocalSource(referrer, utmSource),
    country: localCountry.country,
    countryCode: localCountry.countryCode,
    device: inferLocalDevice(),
    durationSec,
  });

  try {
    void fetch('/api/analytics/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Static-only deployments ignore backend collector errors cleanly
    });
  } catch {
    // Ignore transport issues
  }
}
