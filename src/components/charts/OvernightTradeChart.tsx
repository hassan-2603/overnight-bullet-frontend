import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { IndexCandlePoint, TradeChartData } from '../../shared/types';
import { exitReasonLabel, formatNum } from '../../utils/format';
import { ExitReasonBadge, OptionBadge } from '../common/Badge';

interface Props {
  data: TradeChartData;
}

const ENTRY_COUNT = 375; // 09:15 .. 15:29
const EXIT_COUNT = 46;   // 09:15 .. 10:00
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

  const sigIdx = 364; // 15:19
  const entryIdx = 365; // 15:20
  const exitIdx = ENTRY_COUNT + (data.exitTimeIst === '09:15' ? 0 : 1);

  const entryVal = allCandles[entryIdx]?.open ?? data.signalSpotIndex;
  const sigVal = allCandles[sigIdx]?.close ?? data.signalSpotIndex;
  const exitVal = allCandles[exitIdx]?.open ?? data.signalSpotIndex;

  const separatorX = (xPos(ENTRY_COUNT - 1) + xPos(ENTRY_COUNT)) / 2;
  const candleWidth = Math.max(1, (plotW / TOTAL_SLOTS) * 0.72);

  const isWin = data.points > 0;
  const exitColor = isWin ? '#10b981' : '#f43f5e';
  const entryColor = '#38bdf8';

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
      className="rounded-xl border border-slate-700/80 bg-[#0b1220] p-4 space-y-3"
      data-testid={`overnight-chart-${data.tradeId}`}
    >
      {/* Chart Header — Option Premium & Stop-Loss Info kept strictly off index price axis */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-white text-sm">
            {data.index} | {data.entryDate} → {data.exitDate}
          </span>
          <span className="font-mono font-semibold text-cyan-300">{data.optionContract}</span>
          <OptionBadge type={data.optionType} />
          <span className="text-slate-400">
            Expiry: <span className="font-mono text-slate-200">{data.expiry}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span>
            Buy: <strong className="text-white">₹{data.entryPremium.toFixed(2)}</strong> at{' '}
            {data.entryTimeIst}
          </span>
          <span className="text-rose-300">
            SL: <strong>₹{data.stopLossPremium.toFixed(2)}</strong> (−{data.stopLossPct}%)
          </span>
          <span>
            Sell: <strong className="text-white">₹{data.exitPremium.toFixed(2)}</strong> at{' '}
            {data.exitTimeIst} next day
          </span>
          <ExitReasonBadge reason={data.exitReason} />
          <span className={`font-bold ${data.points >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {data.points > 0 ? '+' : ''}
            {data.points.toFixed(2)} option pts
          </span>
        </div>
      </div>

      {/* Missing data notice (never fabricated) */}
      {!validCandles.length ? (
        <div className="py-10 px-4 rounded-lg bg-slate-900/70 border border-amber-500/30 text-center space-y-2">
          <AlertCircle className="w-6 h-6 text-amber-400 mx-auto" />
          <div className="text-sm font-semibold text-amber-200">
            Historical 1-Minute Index Candles Unavailable
          </div>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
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
            {/* Horizontal gridlines & left index price axis */}
            {[0, 1, 2, 3, 4].map((k) => {
              const v = lo + ((hi - lo) * k) / 4;
              const y = yPos(v);
              return (
                <g key={k}>
                  <line
                    x1={margin.l}
                    x2={width - margin.r}
                    y1={y}
                    y2={y}
                    stroke="#1e293b"
                    strokeWidth={1}
                  />
                  <text
                    x={margin.l - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={11}
                    fill="#94a3b8"
                    className="font-mono"
                  >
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
              <text
                key={`${idx}-${label}`}
                x={xPos(idx)}
                y={height - 10}
                textAnchor="middle"
                fontSize={11}
                fill="#94a3b8"
                className="font-mono"
              >
                {label}
              </text>
            ))}

            {/* Session separator & both trading dates */}
            <line
              x1={separatorX}
              x2={separatorX}
              y1={margin.t}
              y2={height - margin.b}
              stroke="#64748b"
              strokeDasharray="4 4"
              strokeWidth={1.2}
            />
            <text x={margin.l} y={margin.t - 10} fontSize={11} fill="#cbd5e1" className="font-mono font-semibold">
              Session 1: {data.entryDate} ({data.index})
            </text>
            <text
              x={width - margin.r}
              y={margin.t - 10}
              textAnchor="end"
              fontSize={11}
              fill="#cbd5e1"
              className="font-mono font-semibold"
            >
              Session 2: {data.exitDate} (to 10:00)
            </text>

            {/* Holding period shaded region from 15:20 entry to next-day exit */}
            <rect
              x={xPos(entryIdx)}
              y={margin.t}
              width={Math.max(2, xPos(exitIdx) - xPos(entryIdx))}
              height={plotH}
              fill="#38bdf8"
              opacity={0.11}
            />

            {/* Today's 09:15 opening reference line */}
            <line
              x1={xPos(0)}
              x2={xPos(ENTRY_COUNT - 1)}
              y1={yPos(data.dayOpenIndex)}
              y2={yPos(data.dayOpenIndex)}
              stroke="#f59e0b"
              strokeDasharray="5 4"
              strokeWidth={1.2}
            />
            <text
              x={xPos(4)}
              y={yPos(data.dayOpenIndex) - 6}
              fontSize={11}
              fill="#fbbf24"
              className="font-mono"
            >
              09:15 Open {formatNum(data.dayOpenIndex)}
            </text>

            {/* 1-Minute Index OHLC Candlesticks */}
            {allCandles.map((c, i) => {
              if (!c) return null;
              const up = c.close >= c.open;
              const color = up ? '#10b981' : '#f43f5e';
              const cx = xPos(i);
              const yOpen = yPos(c.open);
              const yClose = yPos(c.close);
              const bodyTop = Math.min(yOpen, yClose);
              const bodyH = Math.max(1, Math.abs(yClose - yOpen));
              return (
                <g key={i}>
                  <line
                    x1={cx}
                    x2={cx}
                    y1={yPos(c.high)}
                    y2={yPos(c.low)}
                    stroke={color}
                    strokeWidth={0.9}
                  />
                  <rect
                    x={cx - candleWidth / 2}
                    y={bodyTop}
                    width={candleWidth}
                    height={bodyH}
                    fill={color}
                  />
                </g>
              );
            })}

            {/* 15:19 Signal Evaluation Marker */}
            <circle cx={xPos(sigIdx)} cy={yPos(sigVal)} r={3.5} fill="#f59e0b" />

            {/* 15:20 BUY Marker + Label */}
            <circle cx={xPos(entryIdx)} cy={yPos(entryVal)} r={5.5} fill={entryColor} stroke="#0b1220" strokeWidth={1.5} />
            <text
              x={xPos(entryIdx) - 6}
              y={yPos(entryVal) + (data.optionType === 'CE' ? 20 : -12)}
              textAnchor="end"
              fontSize={11.5}
              fontWeight={700}
              fill={entryColor}
              paintOrder="stroke"
              stroke="#0b1220"
              strokeWidth={3}
              className="font-mono"
            >
              BUY {data.optionType} {data.entryTimeIst} · {formatNum(entryVal)}
            </text>

            {/* Next-day Exit Marker + Label */}
            <rect
              x={xPos(exitIdx) - 5}
              y={yPos(exitVal) - 5}
              width={10}
              height={10}
              fill={exitColor}
              stroke="#0b1220"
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
              stroke="#0b1220"
              strokeWidth={3}
              className="font-mono"
            >
              SELL {data.exitTimeIst} ({exitReasonLabel(data.exitReason)})
            </text>

            {/* Vertical Crosshair */}
            {hoverIdx !== null && (
              <line
                x1={hoveredX}
                x2={hoveredX}
                y1={margin.t}
                y2={height - margin.b}
                stroke="#94a3b8"
                strokeWidth={1}
                strokeDasharray="2 2"
              />
            )}

            {/* Transparent pointer capture layer */}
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

          {/* Interactive Hover Tooltip */}
          {hoverIdx !== null && (
            <div
              data-testid="chart-tooltip"
              className="pointer-events-none absolute top-7 z-20 rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl font-mono min-w-[170px]"
              style={{
                left: hoveredX > width - 210 ? Math.max(8, hoveredX - 185) : hoveredX + 12,
              }}
            >
              <div className="text-cyan-300 font-semibold border-b border-slate-800 pb-1 mb-1">
                {hoveredDate} · {hoveredCandle ? hoveredCandle.timeIst : '—'} IST
              </div>
              {hoveredCandle ? (
                <div className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Open</span>
                    <span className="text-white">{formatNum(hoveredCandle.open)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">High</span>
                    <span className="text-emerald-300">{formatNum(hoveredCandle.high)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Low</span>
                    <span className="text-rose-300">{formatNum(hoveredCandle.low)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Close</span>
                    <span className="text-white">{formatNum(hoveredCandle.close)}</span>
                  </div>
                </div>
              ) : (
                <div className="text-amber-300 text-[11px]">No candle at this minute</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer note */}
      <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>
          {data.index} 1-minute index candles ({data.entrySession.source || 'source unavailable'}):
          full entry day + next morning to 10:00. Shaded region = overnight holding period. The 30%
          stop-loss (₹{data.stopLossPremium.toFixed(2)}) applies to the option premium, not an index level.
        </span>
        {data.dataWarning && <span className="text-amber-300">{data.dataWarning}</span>}
      </div>
    </div>
  );
};
