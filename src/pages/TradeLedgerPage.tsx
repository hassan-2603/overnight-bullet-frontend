import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Search,
} from 'lucide-react';
import { api } from '../services/api';
import {
  ExitReason,
  IndexSymbol,
  OptionType,
  TradeChartData,
  TradeLedgerRow,
} from '../shared/types';
import { formatInr, formatNum, formatPct } from '../utils/format';
import { ExitReasonBadge, OptionBadge } from '../components/common/Badge';
import { OvernightTradeChart } from '../components/charts/OvernightTradeChart';

export const TradeLedgerPage: React.FC = () => {
  const [rows, setRows] = useState<TradeLedgerRow[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({
    totalTrades: 0,
    winningTrades: 0,
    losingTrades: 0,
    totalGrossPnl: 0,
    totalCharges: 0,
    totalNetPnl: 0,
  });

  // Filters & Sorting
  const [indexFilter, setIndexFilter] = useState<'ALL' | IndexSymbol>('ALL');
  const [optFilter, setOptFilter] = useState<'ALL' | OptionType>('ALL');
  const [exitFilter, setExitFilter] = useState<'ALL' | ExitReason>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<string>('tradingDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  // Expanded inline charts keyed by tradeId (opening another never corrupts an existing one)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [chartDataMap, setChartDataMap] = useState<Record<string, TradeChartData>>({});
  const [chartLoadingMap, setChartLoadingMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getTrades({
        page,
        pageSize: 25,
        index: indexFilter,
        optionType: optFilter,
        exitReason: exitFilter,
        outcome: outcomeFilter,
        search,
        sortBy,
        sortDir,
      })
      .then((res) => {
        setRows(res.items);
        setPagination(res.pagination);
        setSummary(res.summary);
      })
      .finally(() => setLoading(false));
  }, [page, indexFilter, optFilter, exitFilter, outcomeFilter, search, sortBy, sortDir]);

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
    setPage(1);
  };

  const toggleChart = async (tradeId: string) => {
    const willOpen = !expandedIds[tradeId];
    setExpandedIds((prev) => ({ ...prev, [tradeId]: willOpen }));
    if (willOpen && !chartDataMap[tradeId]) {
      setChartLoadingMap((prev) => ({ ...prev, [tradeId]: true }));
      try {
        const data = await api.getTradeChart(tradeId);
        setChartDataMap((prev) => ({ ...prev, [tradeId]: data }));
      } finally {
        setChartLoadingMap((prev) => ({ ...prev, [tradeId]: false }));
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Overnight Bullet Trade Ledger</h1>
          <p className="text-sm text-slate-400">
            Every historical & paper/live trade with interactive 1-minute two-session candlestick charts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            Trades: <strong className="text-white">{summary.totalTrades}</strong> ({summary.winningTrades}W /{' '}
            {summary.losingTrades}L)
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            Net P&L:{' '}
            <strong className={summary.totalNetPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {formatInr(summary.totalNetPnl, true)}
            </strong>
          </span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4 flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search date, contract, strike, expiry..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white placeholder-slate-500"
          />
        </div>

        <select
          value={indexFilter}
          onChange={(e) => {
            setIndexFilter(e.target.value as 'ALL' | IndexSymbol);
            setPage(1);
          }}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
        >
          <option value="ALL">All Indices</option>
          <option value="NIFTY">NIFTY</option>
          <option value="SENSEX">SENSEX</option>
        </select>

        <select
          value={optFilter}
          onChange={(e) => {
            setOptFilter(e.target.value as 'ALL' | OptionType);
            setPage(1);
          }}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
        >
          <option value="ALL">CE + PE</option>
          <option value="CE">CE Only</option>
          <option value="PE">PE Only</option>
        </select>

        <select
          value={exitFilter}
          onChange={(e) => {
            setExitFilter(e.target.value as 'ALL' | ExitReason);
            setPage(1);
          }}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
        >
          <option value="ALL">All Exit Reasons</option>
          <option value="PROFIT">PROFIT (09:16)</option>
          <option value="LOSS">LOSS (09:16)</option>
          <option value="STOP_LOSS">STOP-LOSS (30%)</option>
          <option value="GAP_DOWN_STOP_LOSS">GAP-DOWN SL (09:15)</option>
        </select>

        <select
          value={outcomeFilter}
          onChange={(e) => {
            setOutcomeFilter(e.target.value as 'ALL' | 'WIN' | 'LOSS');
            setPage(1);
          }}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
        >
          <option value="ALL">All Outcomes</option>
          <option value="WIN">Winning Only</option>
          <option value="LOSS">Losing Only</option>
        </select>
      </div>

      {/* 22-Column Trade Ledger Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead className="bg-slate-900/90 text-slate-400 text-[11px] uppercase border-b border-slate-800">
              <tr>
                <th className="px-3 py-3 sticky left-0 bg-slate-900 z-10">Chart</th>
                <th className="px-3 py-3 cursor-pointer hover:text-white" onClick={() => toggleSort('tradingDate')}>
                  <span className="inline-flex items-center gap-1">Date <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="px-3 py-3">Index</th>
                <th className="px-3 py-3">Expiry</th>
                <th className="px-3 py-3">Entry Time</th>
                <th className="px-3 py-3 text-right">Index Spot</th>
                <th className="px-3 py-3">Option Contract</th>
                <th className="px-3 py-3 text-right">Buy Prem</th>
                <th className="px-3 py-3 text-right">Sell Prem</th>
                <th className="px-3 py-3">Exit Reason</th>
                <th className="px-3 py-3 text-right cursor-pointer hover:text-white" onClick={() => toggleSort('optionPoints')}>
                  <span className="inline-flex items-center gap-1">Pts <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="px-3 py-3 text-right">Highest Idx</th>
                <th className="px-3 py-3 text-right">Deepest Idx</th>
                <th className="px-3 py-3">Time High</th>
                <th className="px-3 py-3">Time Deep</th>
                <th className="px-3 py-3 text-right">P&L / Lot</th>
                <th className="px-3 py-3 text-right">Lots</th>
                <th className="px-3 py-3 text-right">Qty</th>
                <th className="px-3 py-3 text-right">Invested</th>
                <th className="px-3 py-3 text-right cursor-pointer hover:text-white" onClick={() => toggleSort('netPnl')}>
                  <span className="inline-flex items-center gap-1">Net P&L (₹) <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="px-3 py-3 text-right">Return %</th>
                <th className="px-3 py-3 text-right">Capital After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan={22} className="px-4 py-10 text-center text-slate-400">
                    Loading trade ledger...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={22} className="px-4 py-10 text-center text-slate-400">
                    No trades match the current filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const isExpanded = Boolean(expandedIds[r.id]);
                  const chartData = chartDataMap[r.id];
                  const chartLoading = Boolean(chartLoadingMap[r.id]);
                  return (
                    <React.Fragment key={r.id}>
                      <tr className={`hover:bg-slate-800/40 ${isExpanded ? 'bg-cyan-950/20' : ''}`}>
                        <td className="px-3 py-2.5 sticky left-0 bg-[#0d1424] z-10">
                          <button
                            type="button"
                            onClick={() => toggleChart(r.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                              isExpanded
                                ? 'bg-cyan-600 text-white border-cyan-500'
                                : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border-slate-700'
                            }`}
                          >
                            <BarChart2 className="w-3 h-3" />
                            {isExpanded ? 'Hide' : 'Chart'}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-200">{r.tradingDate}</td>
                        <td className="px-3 py-2.5 font-bold text-white">{r.index}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-300">{r.expiry}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-300">{r.entryTimeIst}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-200">
                          {formatNum(r.indexSpotPrice)}
                        </td>
                        <td className="px-3 py-2.5">
                          <Link
                            to={`/trades/${encodeURIComponent(r.id)}`}
                            className="inline-flex items-center gap-1.5 font-mono text-cyan-300 hover:text-cyan-200"
                          >
                            <span>{r.optionContract}</span>
                            <OptionBadge type={r.optionType} />
                            <ExternalLink className="w-3 h-3 opacity-60" />
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">₹{r.buyingPremium.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">₹{r.sellingPremium.toFixed(2)}</td>
                        <td className="px-3 py-2.5">
                          <ExitReasonBadge reason={r.exitReason} />
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-semibold ${
                            r.optionPoints >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {r.optionPoints > 0 ? '+' : ''}
                          {r.optionPoints.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                          {r.highestIndexPrice != null ? formatNum(r.highestIndexPrice) : 'Unavailable'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                          {r.deepestIndexPrice != null ? formatNum(r.deepestIndexPrice) : 'Unavailable'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-400">
                          {r.timeHighestReached ?? 'Unavailable'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-400">
                          {r.timeDeepestReached ?? 'Unavailable'}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono ${
                            r.pnlPerLot >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {formatInr(r.pnlPerLot, true)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-200">{r.lots}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-200">{r.totalQuantity}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                          {formatInr(r.amountInvested)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold ${
                            r.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatInr(r.netPnl, true)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono ${
                            r.returnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatPct(r.returnPct)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-100 font-semibold">
                          {formatInr(r.capitalAfterTrade)}
                        </td>
                      </tr>

                      {/* Expanded inline individual trade chart */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={22} className="p-3 bg-[#080d18]">
                            {chartLoading ? (
                              <div className="py-8 text-center text-xs text-slate-400">
                                Loading 1-minute {r.index} candles for {r.tradingDate} → {r.exitDate}...
                              </div>
                            ) : chartData ? (
                              <OvernightTradeChart data={chartData} />
                            ) : (
                              <div className="py-6 text-center text-xs text-rose-400">
                                Could not load chart data for this trade.
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing page <strong className="text-white">{pagination.page}</strong> of{' '}
            <strong className="text-white">{pagination.totalPages}</strong> ({pagination.total} trades)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
