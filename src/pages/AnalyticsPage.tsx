import React, { useEffect, useState } from 'react';
import { api, AnalyticsResponse } from '../services/api';
import { formatInr, formatInrCompact, formatPct } from '../utils/format';
import { EquityCurveChart } from '../components/charts/EquityCurveChart';
import { ExitReasonBadge } from '../components/common/Badge';
import { ExitReason } from '../shared/types';

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [indexFilter, setIndexFilter] = useState<'BOTH' | 'NIFTY' | 'SENSEX'>('BOTH');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getAnalytics({ indexFilter })
      .then(setData)
      .finally(() => setLoading(false));
  }, [indexFilter]);

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-slate-400">Calculating Overnight Bullet analytics...</div>;
  }

  const o = data.overall;
  const c = data.consistency;
  const maxLossBucket = Math.max(1, ...c.lossDistribution.map((b) => b.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics & Performance Report</h1>
          <p className="text-sm text-slate-400">
            Computed directly from historical & executed Overnight Bullet trades (charges included, slippage excluded)
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {(['BOTH', 'NIFTY', 'SENSEX'] as const).map((ix) => (
            <button
              key={ix}
              onClick={() => setIndexFilter(ix)}
              className={`px-3 py-1.5 rounded-lg font-semibold border ${
                indexFilter === ix
                  ? 'bg-cyan-600 text-white border-cyan-500'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {ix === 'BOTH' ? 'NIFTY + SENSEX' : ix}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Overall Performance KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {[
          { label: 'Starting Capital', val: formatInr(o.startingCapital), sub: 'Base account capital', tone: 'text-white' },
          { label: 'Final Capital', val: formatInr(o.finalCapital), sub: `Lowest: ${formatInrCompact(o.lowestCapital)}`, tone: 'text-cyan-300' },
          { label: 'Total Return', val: formatPct(o.totalReturnPct), sub: `Net P&L: ${formatInrCompact(o.totalNetPnl, true)}`, tone: o.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Trades · Win Rate', val: `${o.totalTrades} · ${o.winRatePct.toFixed(1)}%`, sub: `${o.winningTrades}W / ${o.losingTrades}L`, tone: 'text-white' },
          { label: 'Winning / Losing Days', val: `${o.winningDays} / ${o.losingDays}`, sub: `Out of ${o.tradingDays} trading days`, tone: 'text-emerald-300' },
          { label: 'Max Drawdown', val: formatPct(o.maxDrawdownPct, false), sub: `Peak fall: ${formatInrCompact(o.maxDrawdownRs)}`, tone: 'text-rose-400' },
          { label: 'Longest Win Streak', val: `${o.longestWinningStreak} days`, sub: 'Consecutive profitable days', tone: 'text-emerald-400' },
          { label: 'Longest Loss Streak', val: `${o.longestLosingStreak} days`, sub: 'Consecutive losing days', tone: 'text-rose-400' },
          { label: 'NIFTY Net P&L', val: formatInrCompact(o.niftyNetPnl, true), sub: 'Independent NSE leg', tone: o.niftyNetPnl >= 0 ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'SENSEX Net P&L', val: formatInrCompact(o.sensexNetPnl, true), sub: 'Independent BSE leg', tone: o.sensexNetPnl >= 0 ? 'text-emerald-400' : 'text-rose-400' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
            <div className="text-xs text-slate-400">{k.label}</div>
            <div className={`text-lg font-bold font-mono mt-1.5 ${k.tone}`}>{k.val}</div>
            <div className="text-[11px] text-slate-400 mt-1">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* 5. Interactive Equity Curve */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-white">Equity Curve</h2>
          <p className="text-xs text-slate-400">
            Account value after each completed trading day with starting capital reference line
          </p>
        </div>
        <EquityCurveChart points={data.equityCurve} startingCapital={o.startingCapital} />
      </div>

      {/* 2. Profit by Index (Month Sold) & 3. Different Position Sizes */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
          <h2 className="text-base font-bold text-white mb-1">Profit by Index, Month Sold</h2>
          <p className="text-xs text-slate-400 mb-4">Grouped by the calendar month in which each trade closed</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 text-left">Month Sold</th>
                  <th className="py-2 text-right">NIFTY P&L</th>
                  <th className="py-2 text-right">SENSEX P&L</th>
                  <th className="py-2 text-right">Total P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {data.profitByIndexMonthSold.map((m) => (
                  <tr key={m.monthSold} className="hover:bg-slate-800/30">
                    <td className="py-2 text-slate-200">{m.monthSold}</td>
                    <td className={`py-2 text-right ${m.niftyPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatInr(m.niftyPnl, true)}
                    </td>
                    <td className={`py-2 text-right ${m.sensexPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatInr(m.sensexPnl, true)}
                    </td>
                    <td className={`py-2 text-right font-bold ${m.totalPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {formatInr(m.totalPnl, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
          <h2 className="text-base font-bold text-white mb-1">Different Position Sizes Comparison</h2>
          <p className="text-xs text-slate-400 mb-4">
            Same historical trades compounded at different combined daily capital allocations
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 text-left">Capital Used / Day</th>
                  <th className="py-2 text-right">Per Index</th>
                  <th className="py-2 text-right">Final Capital</th>
                  <th className="py-2 text-right">Total Return</th>
                  <th className="py-2 text-right">Max Drawdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {data.positionSizeComparison.map((row) => (
                  <tr
                    key={row.combinedPct}
                    className={`hover:bg-slate-800/30 ${row.combinedPct === 40 ? 'bg-cyan-950/30' : ''}`}
                  >
                    <td className="py-2.5 text-white font-semibold">
                      {row.combinedPct}% {row.combinedPct === 40 ? '(Default 20+20)' : ''}
                    </td>
                    <td className="py-2.5 text-right text-slate-300">{row.perIndexPct}%</td>
                    <td className="py-2.5 text-right text-cyan-300">{formatInr(row.finalCapital)}</td>
                    <td className={`py-2.5 text-right font-semibold ${row.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatPct(row.totalReturnPct)}
                    </td>
                    <td className="py-2.5 text-right text-rose-400">{formatPct(row.maxDrawdownPct, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Profit & Loss Consistency */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
          <h2 className="text-base font-bold text-white">Profit & Loss Consistency</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">Profitable Months</div>
              <div className="font-mono text-base font-bold text-emerald-400 mt-1">
                {c.profitableMonths} / {c.totalMonths}
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">Average Loss Day</div>
              <div className="font-mono text-base font-bold text-rose-400 mt-1">
                {formatInrCompact(c.averageLoss)}
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">Biggest Loss Day</div>
              <div className="font-mono text-base font-bold text-rose-400 mt-1">
                {formatInrCompact(c.biggestLoss)}
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">Win / Loss Days</div>
              <div className="font-mono text-base font-bold text-white mt-1">
                {c.profitDays}W / {c.lossDays}L
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="text-slate-400 font-semibold">Exit Reasons for Losing Trades</div>
            {(['LOSS', 'STOP_LOSS', 'GAP_DOWN_STOP_LOSS'] as ExitReason[]).map((reason) => {
              const item = c.lossByExitReason[reason];
              return (
                <div
                  key={reason}
                  className="flex items-center justify-between p-2.5 rounded bg-slate-900/70 border border-slate-800"
                >
                  <ExitReasonBadge reason={reason} />
                  <span className="font-mono text-slate-300">{item.count} trades</span>
                  <span className="font-mono text-rose-400 font-semibold">
                    {formatInr(item.totalPnl, true)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
          <h2 className="text-base font-bold text-white">Loss Day Distribution (% of Capital)</h2>
          <div className="space-y-3 pt-2">
            {c.lossDistribution.map((b) => (
              <div key={b.bucket} className="space-y-1 text-xs">
                <div className="flex justify-between font-mono">
                  <span className="text-slate-300">{b.bucket}</span>
                  <span className="text-rose-300">{b.count} days</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-rose-500/80 rounded-full"
                    style={{ width: `${(b.count / maxLossBucket) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div className="font-semibold text-slate-300">Skipped Days (Missing Option Data — Never Fabricated):</div>
            <div>NIFTY: {data.skippedDays.NIFTY.map((s) => s.d).join(', ') || 'None'}</div>
            <div>SENSEX: {data.skippedDays.SENSEX.map((s) => s.d).join(', ') || 'None'}</div>
          </div>
        </div>
      </div>

      {/* 6. Monthly Report */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
        <h2 className="text-base font-bold text-white mb-4">Monthly Performance Report</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 text-left">Month</th>
                <th className="py-2 text-right">Trades</th>
                <th className="py-2 text-right">Winning Trades</th>
                <th className="py-2 text-right">Starting Capital</th>
                <th className="py-2 text-right">Monthly P&L</th>
                <th className="py-2 text-right">Ending Capital</th>
                <th className="py-2 text-right">Monthly Return</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {data.monthlyReport.map((m) => (
                <tr key={m.monthSold} className="hover:bg-slate-800/30">
                  <td className="py-2.5 text-white font-semibold">{m.monthSold}</td>
                  <td className="py-2.5 text-right text-slate-300">{m.trades}</td>
                  <td className="py-2.5 text-right text-emerald-300">{m.winningTrades}</td>
                  <td className="py-2.5 text-right text-slate-300">{formatInr(m.startingCapital)}</td>
                  <td className={`py-2.5 text-right font-semibold ${m.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatInr(m.totalPnl, true)}
                  </td>
                  <td className="py-2.5 text-right text-cyan-300">{formatInr(m.endingCapital)}</td>
                  <td className={`py-2.5 text-right font-bold ${m.monthlyReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatPct(m.monthlyReturnPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
