import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Globe,
  Link2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  FileText,
} from 'lucide-react';
import type {
  AnalyticsBreakdownItem,
  CmsAnalyticsReport,
  StoredAnalyticsEvent,
} from '../../server/cmsAnalytics';
import { readLocalFallbackAnalyticsEvents } from '../../utils/portfolioAnalytics';
import { AnalyticsLineChart } from './AnalyticsLineChart';

type DatePresetId = 'today' | '7d' | '30d' | '90d' | 'custom';

interface CmsAnalyticsSectionProps {
  readonly sessionToken: string;
  readonly staticPreviewMode: boolean;
}

function formatIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPresetBounds(preset: Exclude<DatePresetId, 'custom'>): {
  readonly from: string;
  readonly to: string;
} {
  const now = new Date();
  const to = formatIsoDateLocal(now);
  const offsetDays =
    preset === 'today' ? 0 : preset === '7d' ? 6 : preset === '30d' ? 29 : 89;
  const fromDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - offsetDays,
  );
  return { from: formatIsoDateLocal(fromDate), to };
}

function formatReadableRange(from: string, to: string): string {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  };
  const fmt: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  };
  const fromStr = parse(from).toLocaleDateString('en-US', fmt);
  const toDate = parse(to);
  const toStr = toDate.toLocaleDateString('en-US', {
    ...fmt,
    year: 'numeric',
  });
  return from === to ? toStr : `${fromStr} – ${toStr}`;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

/**
 * Lightweight browser-side aggregator strictly for static-only hosting fallback
 * when no Express backend is running.
 */
function buildLocalFallbackReport(
  from: string,
  to: string,
): CmsAnalyticsReport {
  const localEvents = readLocalFallbackAnalyticsEvents();
  const events: StoredAnalyticsEvent[] = localEvents.map((ev, idx) => ({
    id: `local-${idx}`,
    ...ev,
  }));

  const nowMs = Date.now();
  const startMs = Date.parse(`${from}T00:00:00.000Z`);
  const endMs = Date.parse(`${to}T23:59:59.999Z`);
  const granularity: 'hour' | 'day' = from === to ? 'hour' : 'day';

  const liveCutoff = nowMs - 5 * 60 * 1000;
  const liveSet = new Set<string>();
  for (const ev of events) {
    if (ev.ts >= liveCutoff) liveSet.add(ev.visitorId);
  }

  const rangeEvents = events.filter((ev) => ev.ts >= startMs && ev.ts <= endMs);
  const pvEvents = rangeEvents.filter((ev) => ev.type === 'pageview');
  const uniqueSet = new Set<string>(rangeEvents.map((ev) => ev.visitorId));

  const sessions = new Map<
    string,
    {
      pv: number;
      first: number;
      last: number;
      dur: number;
      source: string;
      country: string;
      countryCode: string;
      device: 'Desktop' | 'Mobile' | 'Tablet';
    }
  >();

  for (const ev of rangeEvents) {
    const cur = sessions.get(ev.sessionId);
    if (!cur) {
      sessions.set(ev.sessionId, {
        pv: ev.type === 'pageview' ? 1 : 0,
        first: ev.ts,
        last: ev.ts,
        dur: ev.durationSec ?? 0,
        source: ev.source,
        country: ev.country,
        countryCode: ev.countryCode,
        device: ev.device,
      });
    } else {
      if (ev.type === 'pageview') cur.pv += 1;
      cur.first = Math.min(cur.first, ev.ts);
      cur.last = Math.max(cur.last, ev.ts);
      if ((ev.durationSec ?? 0) > cur.dur) cur.dur = ev.durationSec ?? 0;
    }
  }

  let bounced = 0;
  let totalDur = 0;
  const srcCounts = new Map<string, number>();
  const geoCounts = new Map<string, { count: number; code: string }>();
  const devCounts = new Map<string, number>();

  for (const s of sessions.values()) {
    const dur = Math.max(Math.round((s.last - s.first) / 1000), s.dur);
    totalDur += dur;
    if (s.pv <= 1 && dur < 10) bounced += 1;
    srcCounts.set(s.source, (srcCounts.get(s.source) ?? 0) + 1);
    const g = geoCounts.get(s.country);
    geoCounts.set(s.country, { count: (g?.count ?? 0) + 1, code: s.countryCode });
    devCounts.set(s.device, (devCounts.get(s.device) ?? 0) + 1);
  }

  const pageCounts = new Map<string, number>();
  for (const ev of pvEvents) {
    pageCounts.set(ev.path, (pageCounts.get(ev.path) ?? 0) + 1);
  }

  const totalSessions = sessions.size;
  const toList = (
    entries: Array<[string, number, string?]>,
    denom: number,
  ): AnalyticsBreakdownItem[] =>
    entries
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([label, count, sublabel]) => ({
        label,
        ...(sublabel ? { sublabel } : {}),
        count,
        percentage: denom > 0 ? Math.round((count / denom) * 1000) / 10 : 0,
      }));

  // Build timeseries buckets
  const buckets = new Map<string, { label: string; pv: number; visitors: Set<string> }>();
  if (granularity === 'hour') {
    for (let h = 0; h < 24; h += 1) {
      const lbl = h === 0 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`;
      buckets.set(`${from}T${String(h).padStart(2, '0')}`, {
        label: lbl,
        pv: 0,
        visitors: new Set(),
      });
    }
  } else {
    const cur = new Date(startMs);
    for (let step = 0; step < 180 && cur.getTime() <= endMs; step += 1) {
      const k = cur.toISOString().slice(0, 10);
      const lbl = cur.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      buckets.set(k, { label: lbl, pv: 0, visitors: new Set() });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  for (const ev of rangeEvents) {
    const dt = new Date(ev.ts);
    const dk = dt.toISOString().slice(0, 10);
    const bk =
      granularity === 'hour' ? `${dk}T${String(dt.getUTCHours()).padStart(2, '0')}` : dk;
    const b = buckets.get(bk);
    if (!b) continue;
    b.visitors.add(ev.visitorId);
    if (ev.type === 'pageview') b.pv += 1;
  }

  return {
    from,
    to,
    granularity,
    liveVisitors: liveSet.size,
    uniqueVisitors: uniqueSet.size,
    totalPageViews: pvEvents.length,
    bounceRate: totalSessions > 0 ? Math.round((bounced / totalSessions) * 1000) / 10 : 0,
    avgSessionDurationSec: totalSessions > 0 ? Math.round(totalDur / totalSessions) : 0,
    timeseries: Array.from(buckets.entries()).map(([key, b]) => ({
      key,
      label: b.label,
      pageViews: b.pv,
      visitors: b.visitors.size,
    })),
    sources: toList(Array.from(srcCounts.entries()).map(([k, v]) => [k, v]), totalSessions),
    pages: toList(Array.from(pageCounts.entries()).map(([k, v]) => [k, v]), pvEvents.length),
    geography: toList(
      Array.from(geoCounts.entries()).map(([k, v]) => [k, v.count, v.code]),
      totalSessions,
    ),
    devices: toList(Array.from(devCounts.entries()).map(([k, v]) => [k, v]), totalSessions),
    updatedAt: nowMs,
  };
}

interface BreakdownCardProps {
  readonly title: string;
  readonly metricHeading: string;
  readonly items: readonly AnalyticsBreakdownItem[];
  readonly emptyMessage: string;
  readonly icon: 'sources' | 'pages' | 'geography' | 'devices';
  readonly loading: boolean;
  readonly testId: string;
}

const BreakdownCard = memo(function BreakdownCard({
  title,
  metricHeading,
  items,
  emptyMessage,
  icon,
  loading,
  testId,
}: BreakdownCardProps) {
  const maxCount = useMemo(
    () => items.reduce((max, item) => Math.max(max, item.count), 0),
    [items],
  );

  const HeaderIcon =
    icon === 'sources'
      ? Link2
      : icon === 'pages'
        ? FileText
        : icon === 'geography'
          ? Globe
          : Monitor;

  const renderDeviceIcon = (label: string) => {
    if (label === 'Mobile') {
      return <Smartphone className="w-3.5 h-3.5 text-[#6E6E73] shrink-0" aria-hidden="true" />;
    }
    if (label === 'Tablet') {
      return <Tablet className="w-3.5 h-3.5 text-[#6E6E73] shrink-0" aria-hidden="true" />;
    }
    return <Monitor className="w-3.5 h-3.5 text-[#6E6E73] shrink-0" aria-hidden="true" />;
  };

  return (
    <section
      data-testid={testId}
      className="rounded-[20px] bg-white border border-black/[0.07] p-5 sm:p-6 flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-black/[0.06]">
        <div className="flex items-center gap-2 min-w-0">
          <HeaderIcon
            className="w-4 h-4 text-[#8E8E93] shrink-0"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <h3 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[#111111] truncate">
            {title}
          </h3>
        </div>
        <span className="text-[11.5px] font-medium text-[#8E8E93]">
          {metricHeading}
        </span>
      </div>

      {loading ? (
        <div className="py-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-9 rounded-lg bg-[#F5F5F7] animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-center">
          <p className="text-[13px] text-[#8E8E93] max-w-[240px]">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {items.map((item) => {
            const barWidth =
              maxCount > 0 ? Math.max(6, Math.round((item.count / maxCount) * 100)) : 0;

            return (
              <li
                key={`${title}-${item.label}`}
                className="relative rounded-xl overflow-hidden px-3 py-2.5 flex items-center justify-between gap-3"
              >
                {/* Apple-style subtle proportion fill */}
                <div
                  aria-hidden="true"
                  style={{ width: `${barWidth}%` }}
                  className="absolute inset-y-0 left-0 bg-[#F5F5F7] rounded-xl transition-all duration-300"
                />

                <div className="relative z-10 flex items-center gap-2 min-w-0">
                  {icon === 'devices' && renderDeviceIcon(item.label)}
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-[#111111] truncate">
                      {item.label}
                    </p>
                    {item.sublabel &&
                      item.sublabel !== item.label &&
                      icon === 'pages' && (
                        <p className="text-[11.5px] text-[#8E8E93] truncate">
                          {item.sublabel}
                        </p>
                      )}
                  </div>
                </div>

                <div className="relative z-10 flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="text-[13px] font-semibold text-[#111111]">
                    {item.count.toLocaleString()}
                  </span>
                  <span className="text-[11.5px] text-[#8E8E93] w-11 text-right">
                    {item.percentage.toFixed(0)}%
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
});

export const CmsAnalyticsSection = memo(function CmsAnalyticsSection({
  sessionToken,
  staticPreviewMode,
}: CmsAnalyticsSectionProps) {
  const initialRange = useMemo(() => getPresetBounds('7d'), []);
  const [preset, setPreset] = useState<DatePresetId>('7d');
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);

  const [customPopoverOpen, setCustomPopoverOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);

  const [report, setReport] = useState<CmsAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const popoverRef = useRef<HTMLDivElement | null>(null);

  const fetchAnalytics = useCallback(
    async (from: string, to: string, silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      if (staticPreviewMode || sessionToken === 'static-preview-session') {
        setReport(buildLocalFallbackReport(from, to));
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        const params = new URLSearchParams({ from, to });
        const response = await fetch(`/api/cms/analytics?${params.toString()}`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
          cache: 'no-store',
        });
        const contentType = response.headers.get('content-type') || '';
        if (!response.ok || !contentType.includes('application/json')) {
          setReport(buildLocalFallbackReport(from, to));
          return;
        }
        const data = (await response.json()) as CmsAnalyticsReport;
        setReport(data);
      } catch {
        setReport(buildLocalFallbackReport(from, to));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [sessionToken, staticPreviewMode],
  );

  useEffect(() => {
    void fetchAnalytics(fromDate, toDate, false);
  }, [fetchAnalytics, fromDate, toDate]);

  // Quiet 30s live refresh so Live Visitors stays current
  useEffect(() => {
    const timer = window.setInterval(() => {
      void fetchAnalytics(fromDate, toDate, true);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [fetchAnalytics, fromDate, toDate]);

  // Close custom date popover on outside click
  useEffect(() => {
    if (!customPopoverOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (popoverRef.current?.contains(event.target as Node)) return;
      setCustomPopoverOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [customPopoverOpen]);

  const handleSelectPreset = (nextPreset: Exclude<DatePresetId, 'custom'>) => {
    const bounds = getPresetBounds(nextPreset);
    setPreset(nextPreset);
    setFromDate(bounds.from);
    setToDate(bounds.to);
    setDraftFrom(bounds.from);
    setDraftTo(bounds.to);
    setCustomPopoverOpen(false);
  };

  const handleApplyCustomRange = () => {
    if (!draftFrom || !draftTo) return;
    const orderedFrom = draftFrom <= draftTo ? draftFrom : draftTo;
    const orderedTo = draftFrom <= draftTo ? draftTo : draftFrom;
    setPreset('custom');
    setFromDate(orderedFrom);
    setToDate(orderedTo);
    setCustomPopoverOpen(false);
  };

  const presets: readonly { readonly id: Exclude<DatePresetId, 'custom'>; readonly label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: '7d', label: '7D' },
    { id: '30d', label: '30D' },
    { id: '90d', label: '90D' },
  ];

  return (
    <div data-testid="cms-section-dashboard" className="space-y-6">
      {/* Top Bar: Title + Sleek Apple Date Range Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.032em] text-[#111111]">
            Analytics
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6E73]">
            {formatReadableRange(fromDate, toDate)}
          </p>
        </div>

        {/* Date Filter Controls */}
        <div
          data-testid="cms-analytics-date-filter"
          className="flex flex-wrap items-center gap-2"
        >
          {/* Apple Segmented Control */}
          <div
            role="group"
            aria-label="Analytics date range presets"
            className="inline-flex items-center p-1 rounded-xl bg-[#EFEFF2] border border-black/[0.04]"
          >
            {presets.map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`cms-date-preset-${item.id}`}
                  onClick={() => handleSelectPreset(item.id)}
                  className={[
                    'h-8 px-3 rounded-[9px] text-[12.5px] font-medium transition-all cursor-pointer whitespace-nowrap',
                    active
                      ? 'bg-white text-[#111111] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      : 'text-[#6E6E73] hover:text-[#111111]',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Custom Date Range Popover Trigger */}
          <div ref={popoverRef} className="relative">
            <button
              type="button"
              data-testid="cms-date-custom-btn"
              onClick={() => {
                setDraftFrom(fromDate);
                setDraftTo(toDate);
                setCustomPopoverOpen((prev) => !prev);
              }}
              className={[
                'inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                preset === 'custom'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-black/[0.08] hover:bg-[#F5F5F7]',
              ].join(' ')}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono text-[12px] tabular-nums">
                {formatReadableRange(fromDate, toDate)}
              </span>
            </button>

            {customPopoverOpen && (
              <div
                data-testid="cms-date-custom-popover"
                className="absolute right-0 mt-2 z-30 w-[290px] rounded-2xl bg-white border border-black/[0.09] shadow-[0_20px_50px_-14px_rgba(0,0,0,0.18)] p-4 space-y-3.5"
              >
                <p className="text-[13px] font-semibold text-[#111111]">
                  Custom date range
                </p>

                <div className="space-y-2.5">
                  <label className="block">
                    <span className="block text-[11.5px] font-medium text-[#6E6E73] mb-1">
                      Start date
                    </span>
                    <input
                      type="date"
                      value={draftFrom}
                      max={formatIsoDateLocal(new Date())}
                      onChange={(e) => setDraftFrom(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-[#F5F5F7] border border-black/[0.07] font-mono text-[12.5px] text-[#111111] focus:outline-none focus:bg-white focus:border-[#111111]/35"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11.5px] font-medium text-[#6E6E73] mb-1">
                      End date
                    </span>
                    <input
                      type="date"
                      value={draftTo}
                      max={formatIsoDateLocal(new Date())}
                      onChange={(e) => setDraftTo(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-[#F5F5F7] border border-black/[0.07] font-mono text-[12.5px] text-[#111111] focus:outline-none focus:bg-white focus:border-[#111111]/35"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCustomPopoverOpen(false)}
                    className="h-8 px-3 rounded-lg text-[12.5px] font-medium text-[#6E6E73] hover:text-[#111111] hover:bg-[#F5F5F7] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="cms-date-custom-apply"
                    onClick={handleApplyCustomRange}
                    className="h-8 px-3.5 rounded-lg bg-[#111111] hover:bg-black text-white text-[12.5px] font-medium cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Refresh analytics"
            onClick={() => void fetchAnalytics(fromDate, toDate, true)}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-black/[0.08] text-[#6E6E73] hover:text-[#111111] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
          >
            <RefreshCw
              className={['w-3.5 h-3.5', refreshing ? 'animate-spin' : ''].join(' ')}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* 5 Core Website Analytics KPI Cards (Apple Minimal Hairline Strip) */}
      <div
        data-testid="cms-analytics-kpis"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5"
      >
        {/* Live Visitors */}
        <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
          <div className="flex items-center gap-2">
            <span
              className={[
                'w-2 h-2 rounded-full shrink-0',
                (report?.liveVisitors ?? 0) > 0
                  ? 'bg-[#34C759]'
                  : 'bg-[#D1D1D6]',
              ].join(' ')}
              aria-hidden="true"
            />
            <p className="text-[12.5px] font-medium text-[#6E6E73] truncate">
              Live visitors
            </p>
          </div>
          <p
            data-testid="kpi-live-visitors"
            className="mt-2.5 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums"
          >
            {loading ? '—' : (report?.liveVisitors ?? 0).toLocaleString()}
          </p>
        </div>

        {/* Unique Visitors */}
        <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
          <p className="text-[12.5px] font-medium text-[#6E6E73] truncate">
            Unique visitors
          </p>
          <p
            data-testid="kpi-unique-visitors"
            className="mt-2.5 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums"
          >
            {loading ? '—' : (report?.uniqueVisitors ?? 0).toLocaleString()}
          </p>
        </div>

        {/* Total Page Views */}
        <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
          <p className="text-[12.5px] font-medium text-[#6E6E73] truncate">
            Total page views
          </p>
          <p
            data-testid="kpi-total-page-views"
            className="mt-2.5 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums"
          >
            {loading ? '—' : (report?.totalPageViews ?? 0).toLocaleString()}
          </p>
        </div>

        {/* Bounce Rate */}
        <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
          <p className="text-[12.5px] font-medium text-[#6E6E73] truncate">
            Bounce rate
          </p>
          <p
            data-testid="kpi-bounce-rate"
            className="mt-2.5 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums"
          >
            {loading ? '—' : `${(report?.bounceRate ?? 0).toFixed(1)}%`}
          </p>
        </div>

        {/* Avg. Session Time */}
        <div className="rounded-[20px] bg-white border border-black/[0.07] p-5 col-span-2 sm:col-span-1">
          <p className="text-[12.5px] font-medium text-[#6E6E73] truncate">
            Avg. session time
          </p>
          <p
            data-testid="kpi-avg-session"
            className="mt-2.5 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums"
          >
            {loading ? '—' : formatDuration(report?.avgSessionDurationSec ?? 0)}
          </p>
        </div>
      </div>

      {/* Dual-Line Comparison Chart (Page Views vs Visitors) */}
      <AnalyticsLineChart data={report?.timeseries ?? []} loading={loading} />

      {/* 2x2 Minimal Breakdown Grid: Sources, Pages, Geography, Devices */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <BreakdownCard
          title="Sources"
          metricHeading="Visits"
          items={report?.sources ?? []}
          emptyMessage="Referrer links (LinkedIn, Behance, GitHub, Direct) will appear here."
          icon="sources"
          loading={loading}
          testId="cms-analytics-sources"
        />

        <BreakdownCard
          title="Pages"
          metricHeading="Views"
          items={report?.pages ?? []}
          emptyMessage="Page-wise visit counts across your portfolio will appear here."
          icon="pages"
          loading={loading}
          testId="cms-analytics-pages"
        />

        <BreakdownCard
          title="Geography"
          metricHeading="Visits"
          items={report?.geography ?? []}
          emptyMessage="Country-wise visitor breakdown will appear here."
          icon="geography"
          loading={loading}
          testId="cms-analytics-geography"
        />

        <BreakdownCard
          title="Devices"
          metricHeading="Visits"
          items={report?.devices ?? []}
          emptyMessage="Desktop, mobile, and tablet visit counts will appear here."
          icon="devices"
          loading={loading}
          testId="cms-analytics-devices"
        />
      </div>
    </div>
  );
});
