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
    return <div className="py-12 text-center text-sm text-slate-600">Calculating Overnight Bullet analytics...</div>;
  }

  const o = data.overall;
  const c = data.consistency;
  const maxLossBucket = Math.max(1, ...c.lossDistribution.map((b) => b.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Analytics & Performance Report</h1>
          <p className="text-sm text-slate-600">
            Computed from historical & executed Overnight Bullet trades (charges included, slippage excluded)
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {(['BOTH', 'NIFTY', 'SENSEX'] as const).map((ix) => (
            <button
              key={ix}
              onClick={() => setIndexFilter(ix)}
              className={`px-3.5 py-1.5 rounded-lg font-semibold border transition-all ${
                indexFilter === ix
                  ? 'bg-slate-950 text-white border-slate-950'
                  : 'bg-white text-slate-800 border-sky-200 hover:bg-[#f0f9ff]'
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
          { label: 'Starting Capital', val: formatInr(o.startingCapital), sub: 'Base account capital', tone: 'text-slate-950' },
          { label: 'Final Capital', val: formatInr(o.finalCapital), sub: `Lowest: ${formatInrCompact(o.lowestCapital)}`, tone: 'text-slate-950' },
          { label: 'Total Return', val: formatPct(o.totalReturnPct), sub: `Net P&L: ${formatInrCompact(o.totalNetPnl, true)}`, tone: o.totalReturnPct >= 0 ? 'text-emerald-700' : 'text-red-600' },
          { label: 'Trades · Win Rate', val: `${o.totalTrades} · ${o.winRatePct.toFixed(1)}%`, sub: `${o.winningTrades}W / ${o.losingTrades}L`, tone: 'text-slate-950' },
          { label: 'Winning / Losing Days', val: `${o.winningDays} / ${o.losingDays}`, sub: `Out of ${o.tradingDays} trading days`, tone: 'text-emerald-700' },
          { label: 'Max Drawdown', val: formatPct(o.maxDrawdownPct, false), sub: `Peak fall: ${formatInrCompact(o.maxDrawdownRs)}`, tone: 'text-red-600' },
          { label: 'Longest Win Streak', val: `${o.longestWinningStreak} days`, sub: 'Consecutive profitable days', tone: 'text-emerald-700' },
          { label: 'Longest Loss Streak', val: `${o.longestLosingStreak} days`, sub: 'Consecutive losing days', tone: 'text-red-600' },
          { label: 'NIFTY Net P&L', val: formatInrCompact(o.niftyNetPnl, true), sub: 'Independent NSE leg', tone: o.niftyNetPnl >= 0 ? 'text-emerald-700' : 'text-red-600' },
          { label: 'SENSEX Net P&L', val: formatInrCompact(o.sensexNetPnl, true), sub: 'Independent BSE leg', tone: o.sensexNetPnl >= 0 ? 'text-emerald-700' : 'text-red-600' },
        ].map((k) => (
          <div key={k.label} className="ob-card p-4">
            <div className="text-xs text-slate-600">{k.label}</div>
            <div className={`text-lg font-bold font-mono mt-1.5 ${k.tone}`}>{k.val}</div>
            <div className="text-[11px] text-slate-600 mt-1">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* 5. Equity Curve */}
      <div className="ob-card p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-950">Equity Curve</h2>
          <p className="text-xs text-slate-600">
            Account value after each completed trading day with starting capital reference line
          </p>
        </div>
        <EquityCurveChart points={data.equityCurve} startingCapital={o.startingCapital} />
      </div>

      {/* 2. Profit by Index (Month Sold) & 3. Different Position Sizes */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="ob-card p-5">
          <h2 className="text-base font-bold text-slate-950 mb-1">Profit by Index, Month Sold</h2>
          <p className="text-xs text-slate-600 mb-4">Grouped by the calendar month in which each trade closed</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-700 border-b border-sky-200 bg-[#f0f9ff]">
                <tr>
                  <th className="py-2 px-3 text-left">Month Sold</th>
                  <th className="py-2 px-3 text-right">NIFTY P&L</th>
                  <th className="py-2 px-3 text-right">SENSEX P&L</th>
                  <th className="py-2 px-3 text-right">Total P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 font-mono text-slate-950">
                {data.profitByIndexMonthSold.map((m) => (
                  <tr key={m.monthSold} className="hover:bg-[#f0f9ff]/50">
                    <td className="py-2 px-3 font-semibold">{m.monthSold}</td>
                    <td className={`py-2 px-3 text-right font-semibold ${m.niftyPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {formatInr(m.niftyPnl, true)}
                    </td>
                    <td className={`py-2 px-3 text-right font-semibold ${m.sensexPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {formatInr(m.sensexPnl, true)}
                    </td>
                    <td className={`py-2 px-3 text-right font-bold ${m.totalPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {formatInr(m.totalPnl, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ob-card p-5">
          <h2 className="text-base font-bold text-slate-950 mb-1">Different Position Sizes Comparison</h2>
          <p className="text-xs text-slate-600 mb-4">
            Same historical trades compounded at different combined daily capital allocations
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-700 border-b border-sky-200 bg-[#f0f9ff]">
                <tr>
                  <th className="py-2 px-3 text-left">Capital Used / Day</th>
                  <th className="py-2 px-3 text-right">Per Index</th>
                  <th className="py-2 px-3 text-right">Final Capital</th>
                  <th className="py-2 px-3 text-right">Total Return</th>
                  <th className="py-2 px-3 text-right">Max Drawdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 font-mono text-slate-950">
                {data.positionSizeComparison.map((row) => (
                  <tr
                    key={row.combinedPct}
                    className={`hover:bg-[#f0f9ff]/60 ${row.combinedPct === 40 ? 'bg-[#e8f4fd]/70' : ''}`}
                  >
                    <td className="py-2.5 px-3 font-bold">
                      {row.combinedPct}% {row.combinedPct === 40 ? '(Default 20+20)' : ''}
                    </td>
                    <td className="py-2.5 px-3 text-right">{row.perIndexPct}%</td>
                    <td className="py-2.5 px-3 text-right font-semibold">{formatInr(row.finalCapital)}</td>
                    <td className={`py-2.5 px-3 text-right font-bold ${row.totalReturnPct >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {formatPct(row.totalReturnPct)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-red-600">{formatPct(row.maxDrawdownPct, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Profit & Loss Consistency */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="ob-card p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-950">Profit & Loss Consistency</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="ob-subcard p-3">
              <div className="text-slate-600">Profitable Months</div>
              <div className="font-mono text-base font-bold text-emerald-700 mt-1">
                {c.profitableMonths} / {c.totalMonths}
              </div>
            </div>
            <div className="ob-subcard p-3">
              <div className="text-slate-600">Average Loss Day</div>
              <div className="font-mono text-base font-bold text-red-600 mt-1">
                {formatInrCompact(c.averageLoss)}
              </div>
            </div>
            <div className="ob-subcard p-3">
              <div className="text-slate-600">Biggest Loss Day</div>
              <div className="font-mono text-base font-bold text-red-600 mt-1">
                {formatInrCompact(c.biggestLoss)}
              </div>
            </div>
            <div className="ob-subcard p-3">
              <div className="text-slate-600">Win / Loss Days</div>
              <div className="font-mono text-base font-bold text-slate-950 mt-1">
                {c.profitDays}W / {c.lossDays}L
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="text-slate-700 font-semibold">Exit Reasons for Losing Trades</div>
            {(['LOSS', 'STOP_LOSS', 'GAP_DOWN_STOP_LOSS'] as ExitReason[]).map((reason) => {
              const item = c.lossByExitReason[reason];
              return (
                <div key={reason} className="ob-subcard flex items-center justify-between p-2.5">
                  <ExitReasonBadge reason={reason} />
                  <span className="font-mono text-slate-800 font-semibold">{item.count} trades</span>
                  <span className="font-mono text-red-600 font-bold">
                    {formatInr(item.totalPnl, true)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ob-card p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-950">Loss Day Distribution (% of Capital)</h2>
          <div className="space-y-3 pt-2">
            {c.lossDistribution.map((b) => (
              <div key={b.bucket} className="space-y-1 text-xs">
                <div className="flex justify-between font-mono">
                  <span className="text-slate-800 font-semibold">{b.bucket}</span>
                  <span className="text-red-600 font-bold">{b.count} days</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#e8f4fd] overflow-hidden border border-sky-200">
                  <div
                    className="h-full bg-red-600 rounded-full"
                    style={{ width: `${(b.count / maxLossBucket) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-sky-100 text-[11px] text-slate-600 space-y-1">
            <div className="font-semibold text-slate-900">Skipped Days (Missing Option Data — Never Fabricated):</div>
            <div>NIFTY: {data.skippedDays.NIFTY.map((s) => s.d).join(', ') || 'None'}</div>
            <div>SENSEX: {data.skippedDays.SENSEX.map((s) => s.d).join(', ') || 'None'}</div>
          </div>
        </div>
      </div>

      {/* 6. Monthly Report */}
      <div className="ob-card p-5">
        <h2 className="text-base font-bold text-slate-950 mb-4">Monthly Performance Report</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-slate-700 border-b border-sky-200 bg-[#f0f9ff]">
              <tr>
                <th className="py-2 px-3 text-left">Month</th>
                <th className="py-2 px-3 text-right">Trades</th>
                <th className="py-2 px-3 text-right">Winning Trades</th>
                <th className="py-2 px-3 text-right">Starting Capital</th>
                <th className="py-2 px-3 text-right">Monthly P&L</th>
                <th className="py-2 px-3 text-right">Ending Capital</th>
                <th className="py-2 px-3 text-right">Monthly Return</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100 font-mono text-slate-950">
              {data.monthlyReport.map((m) => (
                <tr key={m.monthSold} className="hover:bg-[#f0f9ff]/50">
                  <td className="py-2.5 px-3 font-bold">{m.monthSold}</td>
                  <td className="py-2.5 px-3 text-right">{m.trades}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">{m.winningTrades}</td>
                  <td className="py-2.5 px-3 text-right">{formatInr(m.startingCapital)}</td>
                  <td className={`py-2.5 px-3 text-right font-bold ${m.totalPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {formatInr(m.totalPnl, true)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold">{formatInr(m.endingCapital)}</td>
                  <td className={`py-2.5 px-3 text-right font-bold ${m.monthlyReturnPct >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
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
