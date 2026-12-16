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
    return <div className="py-12 text-center text-sm text-slate-600">Loading trade details...</div>;
  }
  if (error || !trade) {
    return (
      <div className="py-12 text-center space-y-3">
        <div className="text-sm text-red-600">Failed to load trade: {error || 'Not found'}</div>
        <Link to="/ledger" className="text-xs text-slate-950 font-semibold hover:underline">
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Trade Ledger
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-950 font-mono">{trade.optionContract}</h1>
            <OptionBadge type={trade.optionType} />
            <ExitReasonBadge reason={trade.exitReason} />
          </div>
          <p className="text-xs text-slate-600">
            {trade.index} · Entry {trade.tradingDate} {trade.entryTimeIst} IST → Exit {trade.exitDate}{' '}
            {trade.exitTimeIst} IST · Expiry {trade.expiry} · Source: {trade.executionSource}
          </p>
        </div>

        <div className="text-right">
          <div className="text-xs text-slate-600">Net P&L</div>
          <div
            className={`text-2xl font-bold font-mono ${
              trade.netPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatInr(trade.netPnl, true)} ({formatPct(trade.returnPct)})
          </div>
        </div>
      </div>

      {chart && <OvernightTradeChart data={chart} />}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div className="ob-card p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-slate-950 pb-2 border-b border-sky-100">
            Signal & Contract Details
          </h2>
          <div className="flex justify-between">
            <span className="text-slate-600">09:15 Index Open</span>
            <span className="font-mono font-semibold text-slate-950">{formatNum(trade.dayOpenPrice)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">15:19 Index Close (Spot)</span>
            <span className="font-mono font-semibold text-slate-950">{formatNum(trade.indexSpotPrice)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">ATM Strike / Option</span>
            <span className="font-mono font-bold text-slate-950">
              {trade.strike} {trade.optionType}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Highest Index (Hold)</span>
            <span className="font-mono font-semibold text-emerald-700">
              {trade.highestIndexPrice != null
                ? `${formatNum(trade.highestIndexPrice)} (${trade.timeHighestReached})`
                : 'Unavailable'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Deepest Index (Hold)</span>
            <span className="font-mono font-semibold text-red-600">
              {trade.deepestIndexPrice != null
                ? `${formatNum(trade.deepestIndexPrice)} (${trade.timeDeepestReached})`
                : 'Unavailable'}
            </span>
          </div>
        </div>

        <div className="ob-card p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-slate-950 pb-2 border-b border-sky-100">
            Option Pricing & Sizing
          </h2>
          <div className="flex justify-between">
            <span className="text-slate-600">Buying Premium (15:20)</span>
            <span className="font-mono font-semibold text-slate-950">₹{trade.buyingPremium.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Original 30% Stop-Loss</span>
            <span className="font-mono font-semibold text-red-600">₹{trade.stopLossPremium.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Selling Premium ({trade.exitTimeIst})</span>
            <span className="font-mono font-semibold text-slate-950">₹{trade.sellingPremium.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Option Points</span>
            <span className={`font-mono font-bold ${trade.optionPoints >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
              {trade.optionPoints > 0 ? '+' : ''}
              {trade.optionPoints.toFixed(2)} pts
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Lots × Official Lot Size</span>
            <span className="font-mono font-semibold text-slate-950">
              {trade.lots} × {trade.lotSize} = {trade.totalQuantity} qty
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Amount Invested</span>
            <span className="font-mono font-semibold text-slate-950">{formatInr(trade.amountInvested)}</span>
          </div>
        </div>

        <div className="ob-card p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-slate-950 pb-2 border-b border-sky-100">
            P&L & Charges Accounting
          </h2>
          <div className="flex justify-between">
            <span className="text-slate-600">Gross P&L</span>
            <span className={`font-mono font-semibold ${trade.grossPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
              {formatInr(trade.grossPnl, true)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Total Brokerage</span>
            <span className="font-mono text-red-600">−{formatInr(trade.totalBrokerage)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Statutory Charges + GST</span>
            <span className="font-mono text-red-600">−{formatInr(trade.totalStatutoryCharges)}</span>
          </div>
          <div className="flex justify-between border-t border-sky-100 pt-2">
            <span className="text-slate-950 font-bold">Net P&L</span>
            <span className={`font-mono font-bold ${trade.netPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
              {formatInr(trade.netPnl, true)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">P&L per Lot</span>
            <span className="font-mono font-semibold text-slate-950">{formatInr(trade.pnlPerLot, true)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Capital After Trade</span>
            <span className="font-mono font-bold text-slate-950">{formatInr(trade.capitalAfterTrade)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
