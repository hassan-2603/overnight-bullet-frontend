import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  TrendingUp,
  Wallet,
  Wifi,
} from 'lucide-react';
import { api } from '../services/api';
import { DashboardSummaryDTO, IndexEngineStatus } from '../shared/types';
import { formatCountdown, formatInr, formatInrCompact, formatPct } from '../utils/format';
import { OptionBadge, StateBadge } from '../components/common/Badge';
import { LiveIndexChart } from '../components/charts/LiveIndexChart';

const SESSION_TIMELINE = [
  { time: '09:15 IST', title: 'Reference Open', desc: 'Record today’s 09:15 index open for NIFTY & SENSEX' },
  { time: '15:19 IST', title: 'Signal Candle', desc: 'Compare 15:19 close vs 09:15 open (> CE, <= PE)' },
  { time: '15:20 IST', title: 'ATM Entry', desc: 'Buy nearest upcoming weekly ATM CE/PE independently' },
  { time: 'Overnight', title: 'Hold Position', desc: 'No intraday target, no trailing SL, SL inactive overnight' },
  { time: '09:15 Next', title: '30% SL Active', desc: 'Open <= SL exits immediately at market (Gap-Down SL)' },
  { time: '09:16 Next', title: 'Mandatory Exit', desc: 'Market exit all remaining open positions' },
];

const IndexCard: React.FC<{ engine: IndexEngineStatus }> = ({ engine }) => {
  const pos = engine.position;
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm ${
              engine.index === 'NIFTY'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
            }`}
          >
            {engine.index === 'NIFTY' ? 'NF' : 'SX'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white">{engine.index}</h3>
              {engine.signalDirection && <OptionBadge type={engine.signalDirection} />}
            </div>
            <p className="text-xs text-slate-400">
              Lot Size: <span className="font-mono text-slate-200">{engine.lotSize}</span> · Allocation:{' '}
              <span className="font-mono text-slate-200">{formatInr(engine.allocationAmount)}</span>
            </p>
          </div>
        </div>
        <StateBadge state={engine.state} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800/80">
          <div className="text-slate-400">09:15 Open</div>
          <div className="font-mono text-sm font-semibold text-slate-100 mt-1">
            {engine.dayOpen0915 != null ? engine.dayOpen0915.toLocaleString('en-IN') : 'Waiting'}
          </div>
        </div>
        <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800/80">
          <div className="text-slate-400">15:19 Close</div>
          <div className="font-mono text-sm font-semibold text-slate-100 mt-1">
            {engine.close1519 != null ? engine.close1519.toLocaleString('en-IN') : 'Waiting'}
          </div>
        </div>
        <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800/80">
          <div className="text-slate-400">Strike / Expiry</div>
          <div className="font-mono text-sm font-semibold text-slate-100 mt-1">
            {engine.selectedStrike ? `${engine.selectedStrike} ${engine.signalDirection}` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {engine.selectedExpiry || 'No expiry'}
          </div>
        </div>
        <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800/80">
          <div className="text-slate-400">Affordable Lots</div>
          <div className="font-mono text-sm font-semibold text-cyan-300 mt-1">
            {engine.affordableLots} lots
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Qty: {engine.affordableLots * engine.lotSize}
          </div>
        </div>
      </div>

      {pos ? (
        <div className="rounded-lg bg-cyan-950/30 border border-cyan-500/30 p-3.5 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-cyan-200 font-mono">{pos.contractSymbol}</span>
            <span
              className={`font-mono font-bold text-sm ${
                pos.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatInr(pos.unrealizedPnl, true)} ({formatPct(pos.unrealizedPnlPct)})
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-slate-300">
            <div>
              Entry: <span className="font-mono text-white">₹{pos.entryPremium.toFixed(2)}</span>
            </div>
            <div>
              SL (−30%):{' '}
              <span className="font-mono text-rose-300">₹{pos.originalStopLoss.toFixed(2)}</span>
            </div>
            <div>
              Qty: <span className="font-mono text-white">{pos.quantity} ({pos.lots}L)</span>
            </div>
          </div>
          <div className="text-[11px] text-slate-400">{pos.nextScheduledAction}</div>
        </div>
      ) : (
        <div className="rounded-lg bg-slate-900/50 border border-slate-800/70 p-3 text-xs text-slate-400 flex items-center justify-between">
          <span>No active open position for {engine.index}.</span>
          <Link to="/positions" className="text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1">
            Open Positions <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {engine.lastError && (
        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded px-3 py-2">
          {engine.lastError}
        </div>
      )}
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardSummaryDTO | null>(null);
  const [rules, setRules] = useState<Array<{ number: number; title: string; description: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getDashboard(), api.getPlaybook()])
      .then(([dash, pb]) => {
        setData(dash);
        setRules(pb.rules);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-sm text-slate-400 py-12 text-center">Loading Overnight Bullet terminal...</div>;
  }
  if (error || !data) {
    return <div className="text-sm text-rose-400 py-12 text-center">Failed to load dashboard: {error}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Overnight Bullet Dashboard</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Independent NIFTY + SENSEX overnight ATM option buying · 15:20 IST entry → 09:16 IST next-day exit
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/ledger"
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
          >
            Trade Ledger
          </Link>
          <Link
            to="/settings"
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            Configure Capital
          </Link>
        </div>
      </div>

      {/* Capital & Portfolio KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Account Capital</span>
            <Wallet className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xl font-bold font-mono text-white mt-2">
            {formatInr(data.capital.totalCapital)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Mode: {data.capital.sizingMode}</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">NIFTY Allocation</div>
          <div className="text-xl font-bold font-mono text-cyan-300 mt-2">
            {formatInr(data.capital.niftyAllocation)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Independent NSE bucket</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">SENSEX Allocation</div>
          <div className="text-xl font-bold font-mono text-indigo-300 mt-2">
            {formatInr(data.capital.sensexAllocation)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Independent BSE bucket</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Unused Reserve Capital</div>
          <div className="text-xl font-bold font-mono text-slate-200 mt-2">
            {formatInr(data.capital.unusedCapital)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Untouched safety buffer</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Net P&L ({data.portfolio.completedTrades} trades)</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div
            className={`text-xl font-bold font-mono mt-2 ${
              data.portfolio.totalNetPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatInrCompact(data.portfolio.totalNetPnl, true)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Win Rate: {data.portfolio.winRatePct.toFixed(1)}% · Unrealized:{' '}
            {formatInr(data.portfolio.unrealizedPnl, true)}
          </div>
        </div>
      </div>

      {/* Separate NIFTY & SENSEX Engine Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <IndexCard engine={data.indices.NIFTY} />
        <IndexCard engine={data.indices.SENSEX} />
      </div>

      {/* Live NIFTY & SENSEX 1-Minute Candlestick Chart (TradingView lightweight-charts) */}
      <LiveIndexChart />

      {/* Trading Session Timeline */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-white">Daily Trading Session Timeline</h2>
            <p className="text-xs text-slate-400">Exact Asia/Kolkata execution sequence</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-cyan-300 font-mono bg-cyan-500/10 border border-cyan-500/30 px-3 py-1 rounded-full">
            <Clock className="w-3.5 h-3.5" />
            Next: {data.nextScheduledEvent.label} ({formatCountdown(data.nextScheduledEvent.countdownSeconds)})
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {SESSION_TIMELINE.map((step, i) => (
            <div
              key={step.title}
              className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 relative"
            >
              <div className="text-[11px] font-mono text-cyan-400 font-semibold">
                {i + 1}. {step.time}
              </div>
              <div className="text-sm font-semibold text-white mt-1">{step.title}</div>
              <div className="text-xs text-slate-400 mt-1 leading-relaxed">{step.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* System Connectivity + Playbook */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Wifi className="w-4 h-4 text-cyan-400" /> System & Broker Health
          </h2>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400">Broker Adapter</span>
              <span className="font-mono text-emerald-300">{data.connections.broker.provider}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400">Market Data Feed</span>
              <span className="font-mono text-emerald-300">{data.connections.marketData.status}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400">Instrument Master</span>
              <span className="font-mono text-slate-200">
                {data.connections.instrumentMaster.count} contracts synced
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400">Exchange Calendar</span>
              <span className="font-mono text-slate-200">
                {data.connections.exchangeCalendar.isTradingDay
                  ? 'Trading Day'
                  : `Closed (Next: ${data.connections.exchangeCalendar.nextTradingDay})`}
              </span>
            </div>
          </div>
          <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-lg p-3 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Paper Trading is active by default. Live order routing requires a configured broker API,
              reconciliation checks, and explicit confirmation in Settings.
            </span>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#0d1424] p-5">
          <h2 className="text-base font-bold text-white mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Overnight Bullet — 8 Exact Playbook Rules
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rules.map((r) => (
              <div
                key={r.number}
                className="rounded-lg bg-slate-900/60 border border-slate-800/90 p-3 text-xs"
              >
                <div className="font-semibold text-cyan-300">
                  Rule {r.number}: {r.title}
                </div>
                <p className="text-slate-400 mt-1 leading-relaxed">{r.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
