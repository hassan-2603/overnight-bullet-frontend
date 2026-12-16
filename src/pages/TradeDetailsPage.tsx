import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../services/api';
import { TradeChartData, TradeLedgerRow } from '../shared/types';
import { formatInr, formatNum, formatPct } from '../utils/format';
import { ExitReasonBadge, OptionBadge } from '../components/common/Badge';
import { OvernightTradeChart } from '../components/charts/OvernightTradeChart';

export const TradeDetailsPage: React.FC = () => {
  const { tradeId } = useParams<{ tradeId: string }>();
  const [trade, setTrade] = useState<TradeLedgerRow | null>(null);
  const [chart, setChart] = useState<TradeChartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tradeId) return;
    setLoading(true);
    api
      .getTradeDetails(tradeId)
      .then((res) => {
        setTrade(res.trade);
        setChart(res.chart);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [tradeId]);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-400">Loading trade details...</div>;
  }
  if (error || !trade) {
    return (
      <div className="py-12 text-center space-y-3">
        <div className="text-sm text-rose-400">Failed to load trade: {error || 'Not found'}</div>
        <Link to="/ledger" className="text-xs text-cyan-400 hover:underline">
          ← Back to Trade Ledger
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/ledger"
            className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Trade Ledger
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white font-mono">{trade.optionContract}</h1>
            <OptionBadge type={trade.optionType} />
            <ExitReasonBadge reason={trade.exitReason} />
          </div>
          <p className="text-xs text-slate-400">
            {trade.index} · Entry {trade.tradingDate} {trade.entryTimeIst} IST → Exit {trade.exitDate}{' '}
            {trade.exitTimeIst} IST · Expiry {trade.expiry} · Source: {trade.executionSource}
          </p>
        </div>

        <div className="text-right">
          <div className="text-xs text-slate-400">Net P&L</div>
          <div
            className={`text-2xl font-bold font-mono ${
              trade.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatInr(trade.netPnl, true)} ({formatPct(trade.returnPct)})
          </div>
        </div>
      </div>

      {/* Full-width 1-minute Two-Session Candlestick Chart */}
      {chart && <OvernightTradeChart data={chart} />}

      {/* Execution & Accounting Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-white pb-2 border-b border-slate-800">
            Signal & Contract Details
          </h2>
          <div className="flex justify-between">
            <span className="text-slate-400">09:15 Index Open</span>
            <span className="font-mono text-white">{formatNum(trade.dayOpenPrice)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">15:19 Index Close (Spot)</span>
            <span className="font-mono text-white">{formatNum(trade.indexSpotPrice)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">ATM Strike / Option</span>
            <span className="font-mono text-cyan-300">
              {trade.strike} {trade.optionType}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Highest Index (Hold)</span>
            <span className="font-mono text-emerald-300">
              {trade.highestIndexPrice != null
                ? `${formatNum(trade.highestIndexPrice)} (${trade.timeHighestReached})`
                : 'Unavailable'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Deepest Index (Hold)</span>
            <span className="font-mono text-rose-300">
              {trade.deepestIndexPrice != null
                ? `${formatNum(trade.deepestIndexPrice)} (${trade.timeDeepestReached})`
                : 'Unavailable'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-white pb-2 border-b border-slate-800">
            Option Pricing & Sizing
          </h2>
          <div className="flex justify-between">
            <span className="text-slate-400">Buying Premium (15:20)</span>
            <span className="font-mono text-white">₹{trade.buyingPremium.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Original 30% Stop-Loss</span>
            <span className="font-mono text-rose-300">₹{trade.stopLossPremium.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Selling Premium ({trade.exitTimeIst})</span>
            <span className="font-mono text-white">₹{trade.sellingPremium.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Option Points</span>
            <span className={`font-mono font-semibold ${trade.optionPoints >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {trade.optionPoints > 0 ? '+' : ''}
              {trade.optionPoints.toFixed(2)} pts
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Lots × Official Lot Size</span>
            <span className="font-mono text-white">
              {trade.lots} × {trade.lotSize} = {trade.totalQuantity} qty
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Amount Invested</span>
            <span className="font-mono text-white">{formatInr(trade.amountInvested)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-white pb-2 border-b border-slate-800">
            P&L & Charges Accounting
          </h2>
          <div className="flex justify-between">
            <span className="text-slate-400">Gross P&L</span>
            <span className={`font-mono ${trade.grossPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {formatInr(trade.grossPnl, true)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Total Brokerage</span>
            <span className="font-mono text-amber-300">−{formatInr(trade.totalBrokerage)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Statutory Charges + GST</span>
            <span className="font-mono text-amber-300">−{formatInr(trade.totalStatutoryCharges)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-800 pt-2">
            <span className="text-slate-300 font-semibold">Net P&L</span>
            <span className={`font-mono font-bold ${trade.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatInr(trade.netPnl, true)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">P&L per Lot</span>
            <span className="font-mono text-white">{formatInr(trade.pnlPerLot, true)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Capital After Trade</span>
            <span className="font-mono text-cyan-300 font-semibold">
              {formatInr(trade.capitalAfterTrade)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
