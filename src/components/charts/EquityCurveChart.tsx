import React, { useEffect, useRef, useState } from 'react';
import { formatInr, formatInrCompact, formatPct } from '../../utils/format';

export interface EquityPoint {
  date: string;
  dayPnl: number;
  closingCapital: number;
  startingCapital: number;
  drawdownPct: number;
}

export const EquityCurveChart: React.FC<{ points: EquityPoint[]; startingCapital: number }> = ({
  points,
  startingCapital,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [width, setWidth] = useState(900);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 200) setWidth(Math.max(320, el.clientWidth));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, []);

  if (!points.length) {
    return <div className="text-xs text-slate-600 py-8 text-center">No equity curve points available.</div>;
  }

  const height = 300;
  const m = { l: 78, r: 18, t: 18, b: 30 };
  const plotW = Math.max(200, width - m.l - m.r);
  const plotH = height - m.t - m.b;

  const vals = points.map((p) => p.closingCapital).concat(startingCapital);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const pad = Math.max(1000, (maxV - minV) * 0.08);
  const lo = minV - pad;
  const hi = maxV + pad;

  const x = (i: number) =>
    m.l + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => m.t + plotH * (1 - (v - lo) / Math.max(1, hi - lo));

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.closingCapital).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${x(points.length - 1).toFixed(1)},${(m.t + plotH).toFixed(1)} L${x(0).toFixed(1)},${(m.t + plotH).toFixed(1)} Z`;

  const handleMove = (e: React.PointerEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const rel = (e.clientX - rect.left - m.l) / plotW;
    const idx = Math.max(0, Math.min(points.length - 1, Math.round(rel * (points.length - 1))));
    setHoverIdx(idx);
  };

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const hoveredX = hoverIdx !== null ? x(hoverIdx) : 0;

  return (
    <div ref={wrapRef} className="relative select-none w-full">
      <svg ref={svgRef} width={width} height={height} className="block w-full">
        <defs>
          <linearGradient id="obEqGradLight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((k) => {
          const v = lo + ((hi - lo) * k) / 4;
          const yy = y(v);
          return (
            <g key={k}>
              <line x1={m.l} x2={width - m.r} y1={yy} y2={yy} stroke="#e2e8f0" />
              <text x={m.l - 8} y={yy + 4} textAnchor="end" fontSize={11} fill="#0f172a" className="font-mono">
                {formatInrCompact(v)}
              </text>
            </g>
          );
        })}

        <line
          x1={m.l}
          x2={width - m.r}
          y1={y(startingCapital)}
          y2={y(startingCapital)}
          stroke="#475569"
          strokeDasharray="5 4"
          strokeWidth={1.2}
        />
        <text x={m.l + 6} y={y(startingCapital) - 5} fontSize={10.5} fill="#0f172a" className="font-mono font-semibold">
          Starting Capital {formatInrCompact(startingCapital)}
        </text>

        <path d={areaPath} fill="url(#obEqGradLight)" />
        <path d={linePath} fill="none" stroke="#15803d" strokeWidth={2} />

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const idx = Math.min(points.length - 1, Math.round(f * (points.length - 1)));
          return (
            <text key={f} x={x(idx)} y={height - 8} textAnchor="middle" fontSize={11} fill="#334155" className="font-mono">
              {points[idx].date}
            </text>
          );
        })}

        {hoverIdx !== null && hovered && (
          <>
            <line x1={hoveredX} x2={hoveredX} y1={m.t} y2={height - m.b} stroke="#475569" strokeDasharray="2 2" />
            <circle cx={hoveredX} cy={y(hovered.closingCapital)} r={4.5} fill="#0f172a" stroke="#ffffff" strokeWidth={1.5} />
          </>
        )}

        <rect x={m.l} y={m.t} width={plotW} height={plotH} fill="transparent" onPointerMove={handleMove} onPointerLeave={() => setHoverIdx(null)} />
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-4 z-20 rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs font-mono shadow-lg min-w-[200px]"
          style={{
            left: hoveredX > width - 230 ? Math.max(8, hoveredX - 215) : hoveredX + 14,
          }}
        >
          <div className="text-slate-950 font-bold border-b border-sky-100 pb-1 mb-1">{hovered.date}</div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Day P&L</span>
            <span className={hovered.dayPnl >= 0 ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
              {formatInr(hovered.dayPnl, true)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Closing Equity</span>
            <span className="text-slate-950 font-bold">{formatInr(hovered.closingCapital)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Drawdown</span>
            <span className="text-red-600 font-semibold">{formatPct(hovered.drawdownPct, false)}</span>
          </div>
        </div>
      )}
    </div>
  );
};
