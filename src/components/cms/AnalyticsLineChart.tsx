import { memo, useCallback, useId, useMemo, useRef, useState } from 'react';
import type { AnalyticsTimeseriesPoint } from '../../server/cmsAnalytics';

interface AnalyticsLineChartProps {
  readonly data: readonly AnalyticsTimeseriesPoint[];
  readonly loading?: boolean;
}

interface ChartPoint {
  readonly x: number;
  readonly y: number;
  readonly value: number;
}

function buildSmoothPath(points: readonly ChartPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    // Clamp control point Y so curves never overshoot below baseline or above ceiling
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    const clampedCp1y = Math.max(minY, Math.min(maxY, cp1y));
    const clampedCp2y = Math.max(minY, Math.min(maxY, cp2y));

    d += ` C ${cp1x.toFixed(1)} ${clampedCp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${clampedCp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function computeNiceMax(rawMax: number): number {
  if (rawMax <= 4) return 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  if (normalized <= 1.2) return Math.ceil(1.2 * magnitude);
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 4) return 4 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  if (normalized <= 8) return 8 * magnitude;
  return 10 * magnitude;
}

export const AnalyticsLineChart = memo(function AnalyticsLineChart({
  data,
  loading = false,
}: AnalyticsLineChartProps) {
  const gradientPrefix = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [showViews, setShowViews] = useState(true);
  const [showVisitors, setShowVisitors] = useState(true);

  const width = 880;
  const height = 272;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const {
    maxY,
    yTicks,
    viewPoints,
    visitorPoints,
    viewPath,
    visitorPath,
    viewArea,
    visitorArea,
    xTickIndices,
    hasAnyTraffic,
  } = useMemo(() => {
    let rawMax = 0;
    for (const pt of data) {
      if (showViews && pt.pageViews > rawMax) rawMax = pt.pageViews;
      if (showVisitors && pt.visitors > rawMax) rawMax = pt.visitors;
    }

    const niceMax = computeNiceMax(rawMax);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(niceMax * ratio),
      y: padTop + plotH * (1 - ratio),
    }));

    const count = data.length;
    const xFor = (idx: number) =>
      count <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (count - 1)) * plotW;
    const yFor = (val: number) =>
      padTop + plotH - (Math.max(0, val) / niceMax) * plotH;

    const vPts: ChartPoint[] = data.map((pt, idx) => ({
      x: xFor(idx),
      y: yFor(pt.pageViews),
      value: pt.pageViews,
    }));
    const uPts: ChartPoint[] = data.map((pt, idx) => ({
      x: xFor(idx),
      y: yFor(pt.visitors),
      value: pt.visitors,
    }));

    const vLine = buildSmoothPath(vPts);
    const uLine = buildSmoothPath(uPts);
    const baseY = padTop + plotH;

    const vFill =
      vPts.length > 1
        ? `${vLine} L ${vPts[vPts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${vPts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';
    const uFill =
      uPts.length > 1
        ? `${uLine} L ${uPts[uPts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${uPts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';

    // Pick up to 7 evenly spaced x-axis labels
    const indices: number[] = [];
    if (count > 0) {
      const targetLabels = Math.min(count, 7);
      if (targetLabels === 1) {
        indices.push(0);
      } else {
        for (let i = 0; i < targetLabels; i += 1) {
          const idx = Math.round((i * (count - 1)) / (targetLabels - 1));
          if (!indices.includes(idx)) indices.push(idx);
        }
      }
    }

    const totalTraffic = data.reduce((sum, pt) => sum + pt.pageViews + pt.visitors, 0);

    return {
      maxY: niceMax,
      yTicks: ticks,
      viewPoints: vPts,
      visitorPoints: uPts,
      viewPath: vLine,
      visitorPath: uLine,
      viewArea: vFill,
      visitorArea: uFill,
      xTickIndices: indices,
      hasAnyTraffic: totalTraffic > 0,
    };
  }, [data, padBottom, padLeft, padRight, padTop, plotH, plotW, showViews, showVisitors]);

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (!svgRef.current || data.length === 0) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((event.clientX - rect.left) / rect.width) * width;
      const clamped = Math.max(padLeft, Math.min(padLeft + plotW, svgX));
      const ratio = (clamped - padLeft) / plotW;
      const idx =
        data.length <= 1 ? 0 : Math.round(ratio * (data.length - 1));
      setHoveredIndex(Math.max(0, Math.min(data.length - 1, idx)));
    },
    [data.length, padLeft, plotW],
  );

  const activeDatum =
    hoveredIndex !== null && hoveredIndex < data.length
      ? data[hoveredIndex]
      : null;
  const activeX =
    hoveredIndex !== null && viewPoints[hoveredIndex]
      ? viewPoints[hoveredIndex].x
      : null;
  const activeViewY =
    hoveredIndex !== null && viewPoints[hoveredIndex]
      ? viewPoints[hoveredIndex].y
      : null;
  const activeVisitorY =
    hoveredIndex !== null && visitorPoints[hoveredIndex]
      ? visitorPoints[hoveredIndex].y
      : null;

  const tooltipPercentX =
    activeX !== null ? Math.max(12, Math.min(88, (activeX / width) * 100)) : 50;

  return (
    <section
      data-testid="cms-analytics-line-chart"
      className="rounded-[20px] bg-white border border-black/[0.07] p-5 sm:p-6"
    >
      {/* Header & Interactive Series Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#111111]">
            Page views vs visitors
          </h2>
          <p className="text-[12.5px] text-[#8E8E93] mt-0.5">
            {data.length === 24
              ? 'Hourly traffic comparison'
              : 'Daily traffic comparison'}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setShowViews((prev) => (prev && !showVisitors ? true : !prev))}
            className={[
              'inline-flex items-center gap-2 text-[12.5px] font-medium transition-opacity cursor-pointer',
              showViews ? 'text-[#111111] opacity-100' : 'text-[#8E8E93] opacity-45',
            ].join(' ')}
          >
            <span
              className="w-2.5 h-[2.5px] rounded-full bg-[#111111]"
              aria-hidden="true"
            />
            <span>Page views</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVisitors((prev) => (prev && !showViews ? true : !prev))}
            className={[
              'inline-flex items-center gap-2 text-[12.5px] font-medium transition-opacity cursor-pointer',
              showVisitors ? 'text-[#111111] opacity-100' : 'text-[#8E8E93] opacity-45',
            ].join(' ')}
          >
            <span
              className="w-2.5 h-[2.5px] rounded-full bg-[#0071E3]"
              aria-hidden="true"
            />
            <span>Visitors</span>
          </button>
        </div>
      </div>

      {/* Chart Viewport */}
      <div className="relative w-full">
        {loading ? (
          <div className="h-[248px] w-full rounded-xl bg-[#F5F5F7]/70 animate-pulse" />
        ) : (
          <>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`Line chart comparing page views and unique visitors (max ${maxY})`}
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setHoveredIndex(null)}
              className="w-full h-[230px] sm:h-[268px] select-none overflow-visible touch-none"
            >
              <defs>
                <linearGradient
                  id={`${gradientPrefix}-views`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#111111" stopOpacity="0.09" />
                  <stop offset="100%" stopColor="#111111" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient
                  id={`${gradientPrefix}-visitors`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#0071E3" stopOpacity="0.11" />
                  <stop offset="100%" stopColor="#0071E3" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {yTicks.map((tick, idx) => (
                <g key={`${tick.value}-${idx}`}>
                  <line
                    x1={padLeft}
                    y1={tick.y}
                    x2={width - padRight}
                    y2={tick.y}
                    stroke={idx === 0 ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.055)'}
                    strokeWidth="1"
                    strokeDasharray={idx === 0 ? undefined : '3 4'}
                  />
                  <text
                    x={padLeft - 10}
                    y={tick.y + 4}
                    textAnchor="end"
                    fill="#8E8E93"
                    fontSize="11"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {tick.value}
                  </text>
                </g>
              ))}

              {/* Area Fills */}
              {showViews && viewArea && (
                <path d={viewArea} fill={`url(#${gradientPrefix}-views)`} />
              )}
              {showVisitors && visitorArea && (
                <path d={visitorArea} fill={`url(#${gradientPrefix}-visitors)`} />
              )}

              {/* Crisp Series Lines */}
              {showViews && viewPath && (
                <path
                  d={viewPath}
                  fill="none"
                  stroke="#111111"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {showVisitors && visitorPath && (
                <path
                  d={visitorPath}
                  fill="none"
                  stroke="#0071E3"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Single-point markers when range has 1 bucket */}
              {data.length === 1 && showViews && viewPoints[0] && (
                <circle cx={viewPoints[0].x} cy={viewPoints[0].y} r="4" fill="#111111" />
              )}
              {data.length === 1 && showVisitors && visitorPoints[0] && (
                <circle
                  cx={visitorPoints[0].x}
                  cy={visitorPoints[0].y}
                  r="4"
                  fill="#0071E3"
                />
              )}

              {/* Hover Vertical Crosshair + Active Nodes */}
              {activeX !== null && (
                <g>
                  <line
                    x1={activeX}
                    y1={padTop}
                    x2={activeX}
                    y2={padTop + plotH}
                    stroke="rgba(17,17,17,0.18)"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                  {showViews && activeViewY !== null && (
                    <circle
                      cx={activeX}
                      cy={activeViewY}
                      r="4.5"
                      fill="#111111"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  )}
                  {showVisitors && activeVisitorY !== null && (
                    <circle
                      cx={activeX}
                      cy={activeVisitorY}
                      r="4.5"
                      fill="#0071E3"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  )}
                </g>
              )}

              {/* X-Axis Labels */}
              {xTickIndices.map((idx) => {
                const pt = data[idx];
                const coord = viewPoints[idx];
                if (!pt || !coord) return null;
                return (
                  <text
                    key={`${pt.key}-${idx}`}
                    x={coord.x}
                    y={height - 8}
                    textAnchor={
                      idx === 0
                        ? 'start'
                        : idx === data.length - 1
                          ? 'end'
                          : 'middle'
                    }
                    fill="#8E8E93"
                    fontSize="11"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {pt.label}
                  </text>
                );
              })}
            </svg>

            {/* Floating Apple Glass Tooltip */}
            {activeDatum && (
              <div
                style={{ left: `${tooltipPercentX}%` }}
                className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-xl bg-white/95 backdrop-blur-md border border-black/[0.08] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.14)] px-3.5 py-2.5 min-w-[152px] z-10"
              >
                <p className="font-mono text-[11px] font-medium text-[#6E6E73] mb-1.5">
                  {activeDatum.label}
                </p>
                <div className="space-y-1">
                  {showViews && (
                    <div className="flex items-center justify-between gap-4 text-[12.5px]">
                      <span className="inline-flex items-center gap-1.5 text-[#52525B]">
                        <span className="w-2 h-2 rounded-full bg-[#111111]" />
                        Page views
                      </span>
                      <span className="font-mono font-semibold text-[#111111] tabular-nums">
                        {activeDatum.pageViews.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {showVisitors && (
                    <div className="flex items-center justify-between gap-4 text-[12.5px]">
                      <span className="inline-flex items-center gap-1.5 text-[#52525B]">
                        <span className="w-2 h-2 rounded-full bg-[#0071E3]" />
                        Visitors
                      </span>
                      <span className="font-mono font-semibold text-[#111111] tabular-nums">
                        {activeDatum.visitors.toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {!hasAnyTraffic && (
              <p className="mt-2 text-center text-[12.5px] text-[#8E8E93]">
                No visits recorded in this date range yet. Visits to your portfolio appear here automatically.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
});
