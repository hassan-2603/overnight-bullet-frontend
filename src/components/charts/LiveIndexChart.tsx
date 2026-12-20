import React, { useEffect, useRef, useState } from 'react';
import { CandlestickSeries, createChart, IChartApi, ISeriesApi, UTCTimestamp } from 'lightweight-charts';
import { Radio } from 'lucide-react';
import { IndexSymbol } from '../../shared/types';
import { api } from '../../services/api';
import { useWebSocket } from '../../hooks/useWebSocket';
import { formatNum } from '../../utils/format';

interface LiveIndexChartProps {
  fixedIndex?: IndexSymbol;
  label?: string;
}

export const LiveIndexChart: React.FC<LiveIndexChartProps> = ({ fixedIndex, label }) => {
  const [selectedIndex, setSelectedIndex] = useState<IndexSymbol>(fixedIndex ?? 'NIFTY');
  const activeIndex: IndexSymbol = fixedIndex ?? selectedIndex;
  const [ltp, setLtp] = useState<number | null>(null);
  const [open0915, setOpen0915] = useState<number | null>(null);
  const [isLiveFeed, setIsLiveFeed] = useState(false);
  const [hasCandles, setHasCandles] = useState(false);

  const chartHostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  const loadCandles = async (idx: IndexSymbol) => {
    try {
      const res = await api.getLiveCandles(idx);
      setLtp(res.ltp);
      setOpen0915(res.official0915Open);
      setIsLiveFeed(res.isLiveFeed);
      setHasCandles(res.candles.length > 0);

      if (seriesRef.current) {
        seriesRef.current.setData(
          res.candles.map((c) => ({
            time: c.time as UTCTimestamp,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          }))
        );
        if (res.candles.length > 0) {
          chartRef.current?.timeScale().fitContent();
        }
      }
    } catch {
      // Ignore transient errors
    }
  };

  useEffect(() => {
    const host = chartHostRef.current;
    if (!host) return;

    const chart = createChart(host, {
      layout: {
        background: { color: '#ffffff' },
        textColor: '#0f172a',
      },
      grid: {
        vertLines: { color: '#e2e8f0' },
        horzLines: { color: '#e2e8f0' },
      },
      crosshair: { mode: 1 },
      rightPriceScale: { borderColor: '#bae6fd' },
      timeScale: {
        borderColor: '#bae6fd',
        timeVisible: true,
        secondsVisible: false,
      },
      height: 300,
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#16a34a',
      downColor: '#dc2626',
      borderVisible: false,
      wickUpColor: '#16a34a',
      wickDownColor: '#dc2626',
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const handleResize = () => {
      if (host.clientWidth > 0) {
        chart.applyOptions({ width: host.clientWidth });
      }
    };
    handleResize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(host);

    return () => {
      ro?.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    void loadCandles(activeIndex);
  }, [activeIndex]);

  useWebSocket(
    (type, payload) => {
      const p = payload as Record<string, unknown> | undefined;
      if (!p || p.index !== activeIndex) return;

      if (type === 'TICK' && typeof p.ltp === 'number') {
        setLtp(p.ltp);
        setIsLiveFeed(true);
      } else if (
        (type === 'CANDLE_UPDATE' || type === 'CANDLE_CLOSE') &&
        seriesRef.current &&
        typeof p.time === 'number'
      ) {
        seriesRef.current.update({
          time: p.time as UTCTimestamp,
          open: Number(p.open),
          high: Number(p.high),
          low: Number(p.low),
          close: Number(p.close),
        });
        setLtp(Number(p.close));
        setIsLiveFeed(true);
        setHasCandles(true);
      }
    },
    () => {
      void loadCandles(activeIndex);
    }
  );

  const delta = ltp != null && open0915 != null ? ltp - open0915 : null;
  const signalPreview = delta != null ? (delta > 0 ? 'CE' : 'PE') : null;

  return (
    <div className="ob-card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {fixedIndex ? (
            <div className="px-3.5 py-1.5 rounded-lg border border-sky-200 bg-[#f0f9ff] text-xs font-extrabold text-slate-950">
              {label || (activeIndex === 'NIFTY' ? 'NIFTY 50 (NSE|26000)' : 'SENSEX (BSE|1)')}
            </div>
          ) : (
            <div className="flex rounded-lg border border-sky-200 bg-[#f0f9ff] p-0.5 text-xs">
              {(['NIFTY', 'SENSEX'] as IndexSymbol[]).map((ix) => (
                <button
                  key={ix}
                  type="button"
                  onClick={() => setSelectedIndex(ix)}
                  className={`px-3 py-1 rounded-md font-semibold transition-all ${
                    activeIndex === ix
                      ? 'bg-slate-950 text-white shadow-sm'
                      : 'text-slate-800 hover:bg-white'
                  }`}
                >
                  {ix === 'NIFTY' ? 'NIFTY 50 (NSE|26000)' : 'SENSEX (BSE|1)'}
                </button>
              ))}
            </div>
          )}

          <span
            className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full border ${
              isLiveFeed
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            <Radio className="w-3 h-3" />
            {isLiveFeed ? 'LIVE NorenWSTP' : 'Feed Offline'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div>
            <span className="text-slate-600">LTP: </span>
            <span className="text-slate-950 font-bold text-sm">
              {ltp != null ? formatNum(ltp) : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-600">09:15 Open: </span>
            <span className="text-slate-950 font-semibold">
              {open0915 != null ? formatNum(open0915) : '—'}
            </span>
          </div>
          {delta != null && signalPreview && (
            <div className={`font-bold ${delta > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
              {delta > 0 ? '+' : ''}
              {delta.toFixed(2)} → {signalPreview}
            </div>
          )}
        </div>
      </div>

      <div className="relative w-full rounded-lg overflow-hidden border border-sky-200 bg-white">
        <div ref={chartHostRef} className="w-full" />
        {!hasCandles && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/90 text-xs text-slate-700 text-center px-4">
            Connect Zebu MYNT QuickAuth in Settings during market hours (09:15–15:30 IST) to stream live 1-minute {activeIndex} candlesticks.
          </div>
        )}
      </div>
    </div>
  );
};
