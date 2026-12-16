import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { IndexCandlePoint, TradeChartData } from '../../shared/types';
import { exitReasonLabel, formatNum } from '../../utils/format';
import { ExitReasonBadge, OptionBadge } from '../common/Badge';

interface Props {
  data: TradeChartData;
}

const ENTRY_COUNT = 375;
const EXIT_COUNT = 46;
const SESSION_GAP = 14;
const TOTAL_SLOTS = ENTRY_COUNT + EXIT_COUNT + SESSION_GAP;

export const OvernightTradeChart: React.FC<Props> = ({ data }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [width, setWidth] = useState(960);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 200) setWidth(Math.max(320, Math.min(1260, w)));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const allCandles = useMemo(() => {
    const a: (IndexCandlePoint | null)[] = Array.from(
      { length: ENTRY_COUNT },
      (_, i) => data.entrySession.candles[i] ?? null
    );
    const b: (IndexCandlePoint | null)[] = Array.from(
      { length: EXIT_COUNT },
      (_, i) => data.exitSession.candles[i] ?? null
    );
    return [...a, ...b];
  }, [data]);

  const validCandles = useMemo(
    () => allCandles.filter((c): c is IndexCandlePoint => c !== null),
    [allCandles]
  );

  const height = 360;
  const margin = { l: 74, r: 18, t: 28, b: 32 };
  const plotW = Math.max(200, width - margin.l - margin.r);
  const plotH = height - margin.t - margin.b;

  const { lo, hi } = useMemo(() => {
    if (!validCandles.length) return { lo: 0, hi: 100 };
    let minL = Infinity;
    let maxH = -Infinity;
    for (const c of validCandles) {
      if (c.low < minL) minL = c.low;
      if (c.high > maxH) maxH = c.high;
    }
    if (data.dayOpenIndex > 0) {
      minL = Math.min(minL, data.dayOpenIndex);
      maxH = Math.max(maxH, data.dayOpenIndex);
    }
    const pad = Math.max(1, (maxH - minL) * 0.1);
    return { lo: minL - pad, hi: maxH + pad };
  }, [validCandles, data.dayOpenIndex]);

  const xPos = (i: number) =>
    margin.l + (plotW * (i + (i >= ENTRY_COUNT ? SESSION_GAP : 0) + 0.5)) / TOTAL_SLOTS;

  const yPos = (val: number) =>
    margin.t + plotH * (1 - (val - lo) / Math.max(0.01, hi - lo));

  const sigIdx = 364;
  const entryIdx = 365;
  const exitIdx = ENTRY_COUNT + (data.exitTimeIst === '09:15' ? 0 : 1);

  const entryVal = allCandles[entryIdx]?.open ?? data.signalSpotIndex;
  const sigVal = allCandles[sigIdx]?.close ?? data.signalSpotIndex;
  const exitVal = allCandles[exitIdx]?.open ?? data.signalSpotIndex;

  const separatorX = (xPos(ENTRY_COUNT - 1) + xPos(ENTRY_COUNT)) / 2;
  const candleWidth = Math.max(1, (plotW / TOTAL_SLOTS) * 0.72);

  const isWin = data.points > 0;
  const exitColor = isWin ? '#15803d' : '#dc2626';
  const entryColor = '#0f172a';

  const handlePointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg || !Number.isFinite(e.clientX)) return;
    const rect = svg.getBoundingClientRect();
    const relX = e.clientX - rect.left - margin.l;
    const rawSlot = Math.floor((relX / plotW) * TOTAL_SLOTS);
    let idx: number;
    if (rawSlot < ENTRY_COUNT) {
      idx = Math.max(0, rawSlot);
    } else if (rawSlot < ENTRY_COUNT + SESSION_GAP) {
      idx = rawSlot < ENTRY_COUNT + SESSION_GAP / 2 ? ENTRY_COUNT - 1 : ENTRY_COUNT;
    } else {
      idx = Math.max(ENTRY_COUNT, Math.min(allCandles.length - 1, rawSlot - SESSION_GAP));
    }
    setHoverIdx(idx);
  };

  const hoveredCandle = hoverIdx !== null ? allCandles[hoverIdx] : null;
  const hoveredDate =
    hoverIdx !== null ? (hoverIdx < ENTRY_COUNT ? data.entryDate : data.exitDate) : '';
  const hoveredX = hoverIdx !== null ? xPos(hoverIdx) : 0;

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-sky-200 bg-white p-4 space-y-3 shadow-sm"
      data-testid={`overnight-chart-${data.tradeId}`}
    >
      {/* Chart Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky-100 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-950 text-sm">
            {data.index} | {data.entryDate} → {data.exitDate}
          </span>
          <span className="font-mono font-bold text-slate-950">{data.optionContract}</span>
          <OptionBadge type={data.optionType} />
          <span className="text-slate-600">
            Expiry: <span className="font-mono font-semibold text-slate-950">{data.expiry}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-slate-950">
          <span>
            Buy: <strong>₹{data.entryPremium.toFixed(2)}</strong> at {data.entryTimeIst}
          </span>
          <span className="text-red-600">
            SL: <strong>₹{data.stopLossPremium.toFixed(2)}</strong> (−{data.stopLossPct}%)
          </span>
          <span>
            Sell: <strong>₹{data.exitPremium.toFixed(2)}</strong> at {data.exitTimeIst} next day
          </span>
          <ExitReasonBadge reason={data.exitReason} />
          <span className={`font-bold ${data.points >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
            {data.points > 0 ? '+' : ''}
            {data.points.toFixed(2)} option pts
          </span>
        </div>
      </div>

      {!validCandles.length ? (
        <div className="py-10 px-4 rounded-lg bg-[#f0f9ff] border border-sky-200 text-center space-y-2">
          <AlertCircle className="w-6 h-6 text-red-600 mx-auto" />
          <div className="text-sm font-semibold text-slate-950">
            Historical 1-Minute Index Candles Unavailable
          </div>
          <p className="text-xs text-slate-600 max-w-lg mx-auto">
            {data.dataWarning ||
              `No actual 1-minute ${data.index} candles exist for ${data.entryDate} → ${data.exitDate}. Missing data is never fabricated.`}
          </p>
        </div>
      ) : (
        <div className="relative select-none">
          <svg
            ref={svgRef}
            width={width}
            height={height}
            className="block w-full overflow-visible"
            role="img"
            aria-label={`${data.index} 1-minute candlestick chart for ${data.entryDate} to ${data.exitDate}`}
          >
            {/* Horizontal gridlines & left price axis */}
            {[0, 1, 2, 3, 4].map((k) => {
              const v = lo + ((hi - lo) * k) / 4;
              const y = yPos(v);
              return (
                <g key={k}>
                  <line x1={margin.l} x2={width - margin.r} y1={y} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                  <text x={margin.l - 8} y={y + 4} textAnchor="end" fontSize={11} fill="#0f172a" className="font-mono">
                    {Math.round(v).toLocaleString('en-IN')}
                  </text>
                </g>
              );
            })}

            {/* Bottom time labels */}
            {(
              [
                [0, '09:15'],
                [75, '10:30'],
                [165, '12:00'],
                [255, '13:30'],
                [345, '15:00'],
                [375, '09:15'],
                [405, '09:45'],
              ] as const
            ).map(([idx, label]) => (
              <text key={`${idx}-${label}`} x={xPos(idx)} y={height - 10} textAnchor="middle" fontSize={11} fill="#334155" className="font-mono">
                {label}
              </text>
            ))}

            {/* Session separator & dates */}
            <line
              x1={separatorX}
              x2={separatorX}
              y1={margin.t}
              y2={height - margin.b}
              stroke="#64748b"
              strokeDasharray="4 4"
              strokeWidth={1.2}
            />
            <text x={margin.l} y={margin.t - 10} fontSize={11} fill="#0f172a" className="font-mono font-semibold">
              Session 1: {data.entryDate} ({data.index})
            </text>
            <text x={width - margin.r} y={margin.t - 10} textAnchor="end" fontSize={11} fill="#0f172a" className="font-mono font-semibold">
              Session 2: {data.exitDate} (to 10:00)
            </text>

            {/* Shaded holding period (very light sky blue) */}
            <rect
              x={xPos(entryIdx)}
              y={margin.t}
              width={Math.max(2, xPos(exitIdx) - xPos(entryIdx))}
              height={plotH}
              fill="#bae6fd"
              opacity={0.45}
            />

            {/* 09:15 Open reference line */}
            <line
              x1={xPos(0)}
              x2={xPos(ENTRY_COUNT - 1)}
              y1={yPos(data.dayOpenIndex)}
              y2={yPos(data.dayOpenIndex)}
              stroke="#0f172a"
              strokeDasharray="5 4"
              strokeWidth={1.1}
            />
            <text x={xPos(4)} y={yPos(data.dayOpenIndex) - 6} fontSize={11} fill="#0f172a" className="font-mono font-semibold">
              09:15 Open {formatNum(data.dayOpenIndex)}
            </text>

            {/* 1-Minute Candlesticks */}
            {allCandles.map((c, i) => {
              if (!c) return null;
              const up = c.close >= c.open;
              const color = up ? '#16a34a' : '#dc2626';
              const cx = xPos(i);
              const yOpen = yPos(c.open);
              const yClose = yPos(c.close);
              return (
                <g key={i}>
                  <line x1={cx} x2={cx} y1={yPos(c.high)} y2={yPos(c.low)} stroke={color} strokeWidth={0.9} />
                  <rect
                    x={cx - candleWidth / 2}
                    y={Math.min(yOpen, yClose)}
                    width={candleWidth}
                    height={Math.max(1, Math.abs(yClose - yOpen))}
                    fill={color}
                  />
                </g>
              );
            })}

            {/* 15:19 Signal Evaluation */}
            <circle cx={xPos(sigIdx)} cy={yPos(sigVal)} r={3.5} fill="#0f172a" />

            {/* 15:20 BUY Marker */}
            <circle cx={xPos(entryIdx)} cy={yPos(entryVal)} r={5.5} fill={entryColor} stroke="#ffffff" strokeWidth={1.5} />
            <text
              x={xPos(entryIdx) - 6}
              y={yPos(entryVal) + (data.optionType === 'CE' ? 20 : -12)}
              textAnchor="end"
              fontSize={11.5}
              fontWeight={700}
              fill={entryColor}
              paintOrder="stroke"
              stroke="#ffffff"
              strokeWidth={3}
              className="font-mono"
            >
              BUY {data.optionType} {data.entryTimeIst} · {formatNum(entryVal)}
            </text>

            {/* Next-day Exit Marker */}
            <rect
              x={xPos(exitIdx) - 5}
              y={yPos(exitVal) - 5}
              width={10}
              height={10}
              fill={exitColor}
              stroke="#ffffff"
              strokeWidth={1.5}
            />
            <text
              x={xPos(exitIdx) + (xPos(exitIdx) > width - 150 ? -8 : 8)}
              y={yPos(exitVal) + (data.optionType === 'CE' ? -12 : 22)}
              textAnchor={xPos(exitIdx) > width - 150 ? 'end' : 'start'}
              fontSize={11.5}
              fontWeight={700}
              fill={exitColor}
              paintOrder="stroke"
              stroke="#ffffff"
              strokeWidth={3}
              className="font-mono"
            >
              SELL {data.exitTimeIst} ({exitReasonLabel(data.exitReason)})
            </text>

            {/* Crosshair */}
            {hoverIdx !== null && (
              <line x1={hoveredX} x2={hoveredX} y1={margin.t} y2={height - margin.b} stroke="#475569" strokeWidth={1} strokeDasharray="2 2" />
            )}

            <rect
              data-testid="chart-hover-layer"
              x={margin.l}
              y={margin.t}
              width={plotW}
              height={plotH}
              fill="transparent"
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setHoverIdx(null)}
            />
          </svg>

          {hoverIdx !== null && (
            <div
              data-testid="chart-tooltip"
              className="pointer-events-none absolute top-7 z-20 rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs shadow-lg font-mono min-w-[175px]"
              style={{
                left: hoveredX > width - 210 ? Math.max(8, hoveredX - 190) : hoveredX + 12,
              }}
            >
              <div className="text-slate-950 font-bold border-b border-sky-100 pb-1 mb-1">
                {hoveredDate} · {hoveredCandle ? hoveredCandle.timeIst : '—'} IST
              </div>
              {hoveredCandle ? (
                <div className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-600">Open</span>
                    <span className="text-slate-950 font-semibold">{formatNum(hoveredCandle.open)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-600">High</span>
                    <span className="text-emerald-700 font-semibold">{formatNum(hoveredCandle.high)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-600">Low</span>
                    <span className="text-red-600 font-semibold">{formatNum(hoveredCandle.low)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-600">Close</span>
                    <span className="text-slate-950 font-semibold">{formatNum(hoveredCandle.close)}</span>
                  </div>
                </div>
              ) : (
                <div className="text-red-600 text-[11px]">No candle at this minute</div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span>
          {data.index} 1-minute index candles ({data.entrySession.source || 'source unavailable'}):
          full entry day + next morning to 10:00. Shaded region = overnight holding period. The 30%
          stop-loss (₹{data.stopLossPremium.toFixed(2)}) applies to the option premium, not an index level.
        </span>
        {data.dataWarning && <span className="text-red-600 font-medium">{data.dataWarning}</span>}
      </div>
    </div>
  );
};
