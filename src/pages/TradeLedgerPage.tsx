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

  const [indexFilter, setIndexFilter] = useState<'ALL' | IndexSymbol>('ALL');
  const [optFilter, setOptFilter] = useState<'ALL' | OptionType>('ALL');
  const [exitFilter, setExitFilter] = useState<'ALL' | ExitReason>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'HISTORICAL_REPORT' | 'PAPER' | 'LIVE'>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<string>('tradingDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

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
        source: sourceFilter,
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
  }, [page, indexFilter, optFilter, exitFilter, outcomeFilter, sourceFilter, search, sortBy, sortDir]);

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
          <h1 className="text-2xl font-bold text-slate-950">Overnight Bullet Trade Ledger</h1>
          <p className="text-sm text-slate-600">
            Historical & executed trades with interactive 1-minute two-session candlestick charts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <span className="px-3 py-1.5 rounded-lg bg-white border border-sky-200 text-slate-950">
            Trades: <strong>{summary.totalTrades}</strong> (
            <span className="text-emerald-700 font-bold">{summary.winningTrades}W</span> /{' '}
            <span className="text-red-600 font-bold">{summary.losingTrades}L</span>)
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-white border border-sky-200 text-slate-950">
            Net P&L:{' '}
            <strong className={summary.totalNetPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}>
              {formatInr(summary.totalNetPnl, true)}
            </strong>
          </span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="ob-card p-4 flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search date, contract, strike, expiry..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="ob-input pl-9"
          />
        </div>

        <select
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value as 'ALL' | 'HISTORICAL_REPORT' | 'PAPER' | 'LIVE');
            setPage(1);
          }}
          className="ob-input w-auto"
        >
          <option value="ALL">All Sources</option>
          <option value="LIVE">Live Executed</option>
          <option value="PAPER">Paper Executed</option>
          <option value="HISTORICAL_REPORT">Historical Report</option>
        </select>

        <select
          value={indexFilter}
          onChange={(e) => {
            setIndexFilter(e.target.value as 'ALL' | IndexSymbol);
            setPage(1);
          }}
          className="ob-input w-auto"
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
          className="ob-input w-auto"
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
          className="ob-input w-auto"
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
          className="ob-input w-auto"
        >
          <option value="ALL">All Outcomes</option>
          <option value="WIN">Winning Only</option>
          <option value="LOSS">Losing Only</option>
        </select>
      </div>

      {/* 22-Column Trade Ledger Table */}
      <div className="ob-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead className="bg-[#f0f9ff] text-slate-700 text-[11px] uppercase border-b border-sky-200">
              <tr>
                <th className="px-3 py-3 sticky left-0 bg-[#f0f9ff] z-10">Chart</th>
                <th className="px-3 py-3 cursor-pointer hover:text-slate-950" onClick={() => toggleSort('tradingDate')}>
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
                <th className="px-3 py-3 text-right cursor-pointer hover:text-slate-950" onClick={() => toggleSort('optionPoints')}>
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
                <th className="px-3 py-3 text-right cursor-pointer hover:text-slate-950" onClick={() => toggleSort('netPnl')}>
                  <span className="inline-flex items-center gap-1">Net P&L (₹) <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="px-3 py-3 text-right">Return %</th>
                <th className="px-3 py-3 text-right">Capital After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100 text-slate-950">
              {loading ? (
                <tr>
                  <td colSpan={22} className="px-4 py-10 text-center text-slate-600">
                    Loading trade ledger...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={22} className="px-4 py-10 text-center text-slate-600">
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
                      <tr className={`hover:bg-[#f0f9ff]/70 transition-colors ${isExpanded ? 'bg-[#e8f4fd]/60' : 'bg-white'}`}>
                        <td className="px-3 py-2.5 sticky left-0 bg-white z-10">
                          <button
                            type="button"
                            onClick={() => toggleChart(r.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                              isExpanded
                                ? 'bg-slate-950 text-white border-slate-950'
                                : 'bg-[#f0f9ff] hover:bg-[#e0f2fe] text-slate-950 border-sky-200'
                            }`}
                          >
                            <BarChart2 className="w-3 h-3" />
                            {isExpanded ? 'Hide' : 'Chart'}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono">{r.tradingDate}</td>
                        <td className="px-3 py-2.5 font-bold">{r.index}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">{r.expiry}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">{r.entryTimeIst}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatNum(r.indexSpotPrice)}</td>
                        <td className="px-3 py-2.5">
                          <Link
                            to={`/trades/${encodeURIComponent(r.id)}`}
                            className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-950 hover:underline"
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
                          className={`px-3 py-2.5 text-right font-mono font-bold ${
                            r.optionPoints >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {r.optionPoints > 0 ? '+' : ''}
                          {r.optionPoints.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          {r.highestIndexPrice != null ? formatNum(r.highestIndexPrice) : 'Unavailable'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          {r.deepestIndexPrice != null ? formatNum(r.deepestIndexPrice) : 'Unavailable'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">
                          {r.timeHighestReached ?? 'Unavailable'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">
                          {r.timeDeepestReached ?? 'Unavailable'}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-semibold ${
                            r.pnlPerLot >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {formatInr(r.pnlPerLot, true)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{r.lots}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{r.totalQuantity}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          {formatInr(r.amountInvested)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold ${
                            r.netPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {formatInr(r.netPnl, true)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-semibold ${
                            r.returnPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {formatPct(r.returnPct)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">
                          {formatInr(r.capitalAfterTrade)}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr>
                          <td colSpan={22} className="p-3 bg-[#f4faff]">
                            {chartLoading ? (
                              <div className="py-8 text-center text-xs text-slate-600">
                                Loading 1-minute {r.index} candles for {r.tradingDate} → {r.exitDate}...
                              </div>
                            ) : chartData ? (
                              <OvernightTradeChart data={chartData} />
                            ) : (
                              <div className="py-6 text-center text-xs text-red-600">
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
        <div className="px-4 py-3 border-t border-sky-100 bg-[#f8fcff] flex items-center justify-between text-xs text-slate-700">
          <span>
            Showing page <strong className="text-slate-950">{pagination.page}</strong> of{' '}
            <strong className="text-slate-950">{pagination.totalPages}</strong> ({pagination.total} trades)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="ob-btn-secondary py-1.5 px-3"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="ob-btn-secondary py-1.5 px-3"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
