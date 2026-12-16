import React, { useEffect, useRef, useState } from 'react';
import { CandlestickSeries, createChart, IChartApi, ISeriesApi, UTCTimestamp } from 'lightweight-charts';
import { Radio } from 'lucide-react';
import { IndexSymbol } from '../../shared/types';
import { api } from '../../services/api';
import { useWebSocket } from '../../hooks/useWebSocket';
import { formatNum } from '../../utils/format';

export const LiveIndexChart: React.FC = () => {
  const [selectedIndex, setSelectedIndex] = useState<IndexSymbol>('NIFTY');
  const [ltp, setLtp] = useState<number | null>(null);
  const [open0915, setOpen0915] = useState<number | null>(null);
  const [sessionDate, setSessionDate] = useState<string>('');
  const [isLiveFeed, setIsLiveFeed] = useState(false);

  const chartHostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  const loadCandles = async (idx: IndexSymbol) => {
    try {
      const res = await api.getLiveCandles(idx);
      setLtp(res.ltp);
      setOpen0915(res.official0915Open);
      setSessionDate(res.sessionDate);
      setIsLiveFeed(res.isLiveFeed);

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
        chartRef.current?.timeScale().fitContent();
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
        background: { color: '#0b1220' },
        textColor: '#94a3b8',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      crosshair: { mode: 1 },
      rightPriceScale: { borderColor: '#1e293b' },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
        secondsVisible: false,
      },
      height: 300,
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#f43f5e',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#f43f5e',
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
    void loadCandles(selectedIndex);
  }, [selectedIndex]);

  useWebSocket(
    (type, payload) => {
      const p = payload as Record<string, unknown> | undefined;
      if (!p || p.index !== selectedIndex) return;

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
      }
    },
    () => {
      void loadCandles(selectedIndex);
    }
  );

  const delta = ltp != null && open0915 != null ? ltp - open0915 : null;
  const signalPreview = delta != null ? (delta > 0 ? 'CE' : 'PE') : null;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-xs">
            {(['NIFTY', 'SENSEX'] as IndexSymbol[]).map((ix) => (
              <button
                key={ix}
                type="button"
                onClick={() => setSelectedIndex(ix)}
                className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                  selectedIndex === ix
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {ix === 'NIFTY' ? 'NIFTY 50 (NSE|26000)' : 'SENSEX (BSE|1)'}
              </button>
            ))}
          </div>

          <span
            className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full border ${
              isLiveFeed
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <Radio className="w-3 h-3" />
            {isLiveFeed ? 'LIVE NorenWSTP' : `Last Session (${sessionDate || '—'})`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div>
            <span className="text-slate-400">LTP: </span>
            <span className="text-white font-bold text-sm">{formatNum(ltp)}</span>
          </div>
          <div>
            <span className="text-slate-400">09:15 Open: </span>
            <span className="text-amber-300 font-semibold">{formatNum(open0915)}</span>
          </div>
          {delta != null && signalPreview && (
            <div className={delta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {delta > 0 ? '+' : ''}
              {delta.toFixed(2)} → <strong>{signalPreview}</strong>
            </div>
          )}
        </div>
      </div>

      <div ref={chartHostRef} className="w-full rounded-lg overflow-hidden border border-slate-800/80" />
    </div>
  );
};
