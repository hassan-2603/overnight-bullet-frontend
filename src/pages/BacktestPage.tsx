import React, { useEffect, useState } from 'react';
import { Play, History, Info } from 'lucide-react';
import { api, AnalyticsResponse, BacktestSessionItem } from '../services/api';
import { SizingMode, TradeLedgerRow } from '../shared/types';
import { formatInr, formatPct } from '../utils/format';
import { EquityCurveChart } from '../components/charts/EquityCurveChart';
import { ExitReasonBadge, OptionBadge } from '../components/common/Badge';

export const BacktestPage: React.FC = () => {
  const [startingCapital, setStartingCapital] = useState(1_000_000);
  const [sizingMode, setSizingMode] = useState<SizingMode>('COMPOUNDING');
  const [niftyPct, setNiftyPct] = useState(20);
  const [sensexPct, setSensexPct] = useState(20);
  const [indexFilter, setIndexFilter] = useState<'BOTH' | 'NIFTY' | 'SENSEX'>('BOTH');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [name, setName] = useState('');

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    executionAssumption: string;
    analytics: AnalyticsResponse;
    trades: TradeLedgerRow[];
  } | null>(null);
  const [sessions, setSessions] = useState<BacktestSessionItem[]>([]);

  const loadSessions = () => {
    api.getBacktestSessions().then((r) => setSessions(r.sessions)).catch(() => {});
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRunning(true);
    try {
      const res = await api.runBacktest({
        name: name.trim() || undefined,
        startingCapital,
        sizingMode,
        niftyAllocationPct: niftyPct,
        sensexAllocationPct: sensexPct,
        indexFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        saveSession: true,
      });
      setResult({
        executionAssumption: res.executionAssumption,
        analytics: res.analytics,
        trades: res.trades,
      });
      loadSessions();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Historical Strategy Backtester</h1>
        <p className="text-sm text-slate-400">
          Test Overnight Bullet with custom starting capital, compounding vs fixed-premium sizing, and allocations
        </p>
      </div>

      {/* Backtest Configuration Form */}
      <form
        onSubmit={handleRun}
        className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Session Name (optional)</span>
            <input
              type="text"
              placeholder="e.g. ₹10L 20+20 Compounding"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Starting Capital (₹)</span>
            <input
              type="number"
              min={10000}
              step={10000}
              value={startingCapital}
              onChange={(e) => setStartingCapital(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Position Sizing Mode</span>
            <select
              value={sizingMode}
              onChange={(e) => setSizingMode(e.target.value as SizingMode)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
            >
              <option value="COMPOUNDING">COMPOUNDING</option>
              <option value="FIXED_PREMIUM">FIXED PREMIUM</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Index Filter</span>
            <select
              value={indexFilter}
              onChange={(e) => setIndexFilter(e.target.value as 'BOTH' | 'NIFTY' | 'SENSEX')}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
            >
              <option value="BOTH">NIFTY + SENSEX</option>
              <option value="NIFTY">NIFTY Only</option>
              <option value="SENSEX">SENSEX Only</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">NIFTY Allocation (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={niftyPct}
              onChange={(e) => setNiftyPct(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">SENSEX Allocation (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={sensexPct}
              onChange={(e) => setSensexPct(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Start Date (optional)</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">End Date (optional)</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
          </label>
        </div>

        {error && <div className="text-xs text-rose-400">{error}</div>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Play className="w-4 h-4" /> {running ? 'Running Backtest...' : 'Run Historical Backtest'}
          </button>
        </div>
      </form>

      {/* Backtest Results */}
      {result && (
        <div className="space-y-5">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{result.executionAssumption}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
              <div className="text-xs text-slate-400">Final Capital</div>
              <div className="text-lg font-bold font-mono text-cyan-300 mt-1">
                {formatInr(result.analytics.overall.finalCapital)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
              <div className="text-xs text-slate-400">Total Return</div>
              <div
                className={`text-lg font-bold font-mono mt-1 ${
                  result.analytics.overall.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatPct(result.analytics.overall.totalReturnPct)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
              <div className="text-xs text-slate-400">Max Drawdown</div>
              <div className="text-lg font-bold font-mono text-rose-400 mt-1">
                {formatPct(result.analytics.overall.maxDrawdownPct, false)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
              <div className="text-xs text-slate-400">Win Rate</div>
              <div className="text-lg font-bold font-mono text-white mt-1">
                {result.analytics.overall.winRatePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
              <div className="text-xs text-slate-400">Simulated Trades</div>
              <div className="text-lg font-bold font-mono text-white mt-1">
                {result.trades.length}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
            <h3 className="text-sm font-bold text-white mb-3">Backtest Equity Curve</h3>
            <EquityCurveChart
              points={result.analytics.equityCurve}
              startingCapital={result.analytics.overall.startingCapital}
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
            <h3 className="text-sm font-bold text-white mb-3">
              Simulated Trades (First 50 of {result.trades.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs whitespace-nowrap">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 text-left">Date</th>
                    <th className="py-2 text-left">Index</th>
                    <th className="py-2 text-left">Contract</th>
                    <th className="py-2 text-right">Buy</th>
                    <th className="py-2 text-right">Sell</th>
                    <th className="py-2 text-left">Exit Reason</th>
                    <th className="py-2 text-right">Lots</th>
                    <th className="py-2 text-right">Net P&L</th>
                    <th className="py-2 text-right">Capital After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {result.trades.slice(0, 50).map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 text-slate-300">{t.tradingDate}</td>
                      <td className="py-2 text-white font-bold">{t.index}</td>
                      <td className="py-2 flex items-center gap-1.5">
                        <span className="text-cyan-300">{t.optionContract}</span>
                        <OptionBadge type={t.optionType} />
                      </td>
                      <td className="py-2 text-right">₹{t.buyingPremium.toFixed(2)}</td>
                      <td className="py-2 text-right">₹{t.sellingPremium.toFixed(2)}</td>
                      <td className="py-2">
                        <ExitReasonBadge reason={t.exitReason} />
                      </td>
                      <td className="py-2 text-right">{t.lots}</td>
                      <td className={`py-2 text-right font-semibold ${t.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatInr(t.netPnl, true)}
                      </td>
                      <td className="py-2 text-right text-slate-200">{formatInr(t.capitalAfterTrade)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Saved Sessions */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <History className="w-4 h-4 text-cyan-400" /> Saved Backtest Sessions ({sessions.length})
        </h3>
        {sessions.length === 0 ? (
          <div className="text-xs text-slate-500">No backtest sessions saved yet. Run a backtest above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 text-left">Name</th>
                  <th className="py-2 text-left">Sizing</th>
                  <th className="py-2 text-right">Start Cap</th>
                  <th className="py-2 text-right">Final Cap</th>
                  <th className="py-2 text-right">Return</th>
                  <th className="py-2 text-right">Max DD</th>
                  <th className="py-2 text-right">Win Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 text-white font-sans font-medium">{s.name}</td>
                    <td className="py-2 text-slate-300">
                      {s.sizingMode} ({s.niftyAllocationPct}%/{s.sensexAllocationPct}%)
                    </td>
                    <td className="py-2 text-right">{formatInr(s.startingCapital)}</td>
                    <td className="py-2 text-right text-cyan-300">{formatInr(s.finalCapital)}</td>
                    <td className={`py-2 text-right ${s.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatPct(s.totalReturnPct)}
                    </td>
                    <td className="py-2 text-right text-rose-400">{formatPct(s.maxDrawdownPct, false)}</td>
                    <td className="py-2 text-right">{s.winRatePct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
