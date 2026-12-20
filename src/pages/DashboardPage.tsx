import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Link2,
  ShieldAlert,
  TrendingUp,
  Wallet,
  Wifi,
} from 'lucide-react';
import { api } from '../services/api';
import {
  AllocationPreview,
  DashboardSummaryDTO,
  IndexEngineStatus,
  LivePositionDTO,
} from '../shared/types';
import { formatCountdown, formatInr, formatInrCompact, formatPct } from '../utils/format';
import { OptionBadge, StateBadge } from '../components/common/Badge';
import { LiveIndexChart } from '../components/charts/LiveIndexChart';
import { TradeCalendar } from '../components/dashboard/TradeCalendar';
import { useWebSocket } from '../hooks/useWebSocket';

const SESSION_TIMELINE = [
  { time: '09:15 IST', title: 'Reference Open', desc: 'Capture official 09:15 index open for NIFTY & SENSEX' },
  { time: '15:19 IST', title: 'Signal Candle', desc: 'Compare 15:19 close vs 09:15 open (> CE, <= PE)' },
  { time: '15:20 IST', title: 'ATM Entry', desc: 'Buy nearest upcoming weekly ATM CE/PE independently' },
  { time: 'Overnight', title: 'Hold Position', desc: 'No stop-loss, no intraday target, carry overnight' },
  { time: '09:15 Next', title: 'Market Open', desc: 'Sync live morning feed · No stop-loss placed' },
  { time: '09:16 Next', title: 'Mandatory Exit', desc: 'Exit all open overnight positions at 09:16 IST' },
];

const IndexCard: React.FC<{
  engine: IndexEngineStatus;
  zebuConnected: boolean;
  titleOverride?: string;
  badgeCode?: string;
}> = ({ engine, zebuConnected, titleOverride, badgeCode }) => {
  const pos = engine.position;
  return (
    <div className="ob-card p-6 flex flex-col gap-5">
      <div className="flex items-center justify-between pb-3 border-b border-sky-100">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-extrabold text-sm bg-[#eef7fe] text-slate-950 border-[1.5px] border-sky-200">
            {badgeCode || (engine.index === 'NIFTY' ? 'NF' : 'SX')}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-extrabold text-slate-950">
                {titleOverride || engine.index}
              </h3>
              {engine.signalDirection && <OptionBadge type={engine.signalDirection} />}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Lot Size: <span className="font-mono font-bold text-slate-950">{engine.lotSize}</span> ·
              Allocation:{' '}
              <span className="font-mono font-bold text-slate-950">
                {zebuConnected ? formatInr(engine.allocationAmount) : '—'}
              </span>
            </p>
          </div>
        </div>
        <StateBadge state={engine.state} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="ob-subcard p-3.5">
          <div className="ob-label">09:15 Open</div>
          <div className="font-mono text-base font-extrabold text-slate-950 mt-1.5">
            {engine.dayOpen0915 != null ? engine.dayOpen0915.toLocaleString('en-IN') : '—'}
          </div>
        </div>
        <div className="ob-subcard p-3.5">
          <div className="ob-label">Live LTP / 15:19</div>
          <div className="font-mono text-base font-extrabold text-slate-950 mt-1.5">
            {engine.close1519 != null ? engine.close1519.toLocaleString('en-IN') : '—'}
          </div>
        </div>
        <div className="ob-subcard p-3.5">
          <div className="ob-label">Strike / Expiry</div>
          <div className="font-mono text-base font-extrabold text-slate-950 mt-1.5">
            {engine.selectedStrike ? `${engine.selectedStrike} ${engine.signalDirection}` : '—'}
          </div>
          <div className="text-[11px] text-slate-600 font-mono mt-0.5">
            {engine.selectedExpiry || 'Pending signal'}
          </div>
        </div>
        <div className="ob-subcard p-3.5">
          <div className="ob-label">Affordable Lots</div>
          <div className="font-mono text-base font-extrabold text-slate-950 mt-1.5">
            {zebuConnected ? `${engine.affordableLots} lots` : '—'}
          </div>
          <div className="text-[11px] text-slate-600 font-mono mt-0.5">
            {zebuConnected ? `Qty: ${engine.affordableLots * engine.lotSize}` : 'Connect Zebu'}
          </div>
        </div>
      </div>

      {pos ? (
        <div className="rounded-xl bg-[#f0f9ff] border-[1.5px] border-sky-300 p-4 text-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-slate-950 font-mono text-sm">{pos.contractSymbol}</span>
            <span
              className={`font-mono font-extrabold text-base ${
                pos.unrealizedPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {formatInr(pos.unrealizedPnl, true)} ({formatPct(pos.unrealizedPnlPct)})
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-slate-700">
            <div>
              Entry: <span className="font-mono font-bold text-slate-950">₹{pos.entryPremium.toFixed(2)}</span>
            </div>
            <div>
              LTP: <span className="font-mono font-bold text-slate-950">₹{pos.currentPremium.toFixed(2)}</span>
            </div>
            <div>
              Qty: <span className="font-mono font-bold text-slate-950">{pos.quantity} ({pos.lots}L)</span>
            </div>
          </div>
          <div className="text-[11px] text-slate-600">{pos.nextScheduledAction}</div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#f8fcff] border border-sky-200/80 px-4 py-3 text-xs text-slate-600 flex items-center justify-between">
          <span>
            {zebuConnected
              ? `No open ${engine.index} position. Engine ready for 15:20 IST signal.`
              : `Connect Zebu MYNT to stream live ${engine.index} market data.`}
          </span>
          <Link to="/positions" className="text-slate-950 font-bold hover:underline inline-flex items-center gap-1">
            Positions <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {engine.lastError && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 font-medium">
          {engine.lastError}
        </div>
      )}
    </div>
  );
};

type StrategyTabKey = 'NIFTY' | 'SENSEX' | 'OVERNIGHT_SENSEX';

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardSummaryDTO | null>(null);
  const [rules, setRules] = useState<Array<{ number: number; title: string; description: string }>>([]);
  const [sensex0920Preview, setSensex0920Preview] = useState<AllocationPreview['sensex0920'] | null>(
    null
  );
  const [sensex0920Position, setSensex0920Position] = useState<LivePositionDTO | null>(null);
  const [selectedStrategy, setSelectedStrategy] = useState<StrategyTabKey | null>(null);
  const [showPlaybook, setShowPlaybook] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getDashboard(), api.getPlaybook(), api.getSettings(), api.getPositions()])
      .then(([dash, pb, setRes, posRes]) => {
        setData(dash);
        setRules(pb.rules);
        setSensex0920Preview(setRes.preview.sensex0920 ?? null);
        const s0920Pos =
          posRes.openPositions.find(
            (p) => p.index === 'SENSEX' && p.exitTimeIst === '09:20'
          ) ?? null;
        setSensex0920Position(s0920Pos);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));

    // Refresh real-time dashboard LTP & MTM P&L every 1 second
    const timer = setInterval(() => {
      Promise.all([api.getDashboard(), api.getPositions()])
        .then(([dash, posRes]) => {
          setData(dash);
          const s0920Pos =
            posRes.openPositions.find(
              (p) => p.index === 'SENSEX' && p.exitTimeIst === '09:20'
            ) ?? null;
          setSensex0920Position(s0920Pos);
        })
        .catch(() => {});
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Also apply instant WebSocket tick/position:ltp pushes sub-second
  useWebSocket((type, payload) => {
    const p = payload as Record<string, unknown> | undefined;
    if (!p) return;
    if (type === 'position:ltp') {
      const posId = String(p.positionId || '');
      const ltp = Number(p.currentLtp);
      const uPnl = Number(p.unrealizedPnl);
      if (!posId || !Number.isFinite(ltp) || !Number.isFinite(uPnl)) return;
      setData((prev) => {
        if (!prev) return prev;
        const updateIdx = (eng: IndexEngineStatus): IndexEngineStatus => {
          if (!eng.position || eng.position.id !== posId) return eng;
          const pct =
            eng.position.entryPremium > 0
              ? Number((((ltp - eng.position.entryPremium) / eng.position.entryPremium) * 100).toFixed(2))
              : 0;
          return {
            ...eng,
            position: {
              ...eng.position,
              currentPremium: ltp,
              unrealizedPnl: uPnl,
              unrealizedPnlPct: pct,
            },
          };
        };
        const nextNifty = updateIdx(prev.indices.NIFTY);
        const nextSensex = updateIdx(prev.indices.SENSEX);
        const totalUnrealized = Number(
          ((nextNifty.position?.unrealizedPnl || 0) + (nextSensex.position?.unrealizedPnl || 0)).toFixed(2)
        );
        return {
          ...prev,
          indices: { NIFTY: nextNifty, SENSEX: nextSensex },
          portfolio: {
            ...prev.portfolio,
            unrealizedPnl: totalUnrealized,
            currentEquity: Number((prev.capital.totalCapital + totalUnrealized).toFixed(2)),
          },
        };
      });
    }
  });

  if (loading) {
    return <div className="text-sm text-slate-600 py-16 text-center font-medium">Loading Overnight Bullet terminal...</div>;
  }
  if (error || !data) {
    return <div className="text-sm text-red-600 py-16 text-center font-semibold">Failed to load dashboard: {error}</div>;
  }

  const zebuConnected = data.connections.broker.connected;

  const overnightSensexEngine: IndexEngineStatus = {
    ...data.indices.SENSEX,
    enabled: sensex0920Preview?.enabled ?? true,
    allocationAmount: sensex0920Preview?.allocationAmount ?? 0,
    affordableLots: sensex0920Preview?.affordableLots ?? 0,
    position: sensex0920Position,
    state: sensex0920Position ? sensex0920Position.state : data.indices.SENSEX.state,
  };

  const strategyItems: Array<{
    key: StrategyTabKey;
    name: string;
    subtitle: string;
    badge: string;
    engine: IndexEngineStatus;
    chartIndex: 'NIFTY' | 'SENSEX';
    chartLabel: string;
  }> = [
    {
      key: 'NIFTY',
      name: 'NIFTY',
      subtitle: '15:20 Entry · Exit 09:16 IST',
      badge: 'NF',
      engine: data.indices.NIFTY,
      chartIndex: 'NIFTY',
      chartLabel: 'NIFTY 50 (NSE|26000)',
    },
    {
      key: 'SENSEX',
      name: 'SENSEX',
      subtitle: '15:20 Entry · Exit 09:16 IST',
      badge: 'SX',
      engine: data.indices.SENSEX,
      chartIndex: 'SENSEX',
      chartLabel: 'SENSEX (BSE|1)',
    },
    {
      key: 'OVERNIGHT_SENSEX',
      name: 'Overnight SENSEX',
      subtitle: '15:20 Entry · Exit 09:20 IST',
      badge: 'S20',
      engine: overnightSensexEngine,
      chartIndex: 'SENSEX',
      chartLabel: 'Overnight SENSEX 09:20 (BSE|1)',
    },
  ];

  const activeItem = strategyItems.find((item) => item.key === selectedStrategy) ?? null;

  return (
    <div className="space-y-8 pb-6">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-sky-200/70">
        <div>
          <div className="inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-500">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Live Institutional Execution Desk
          </div>
          <h1 className="text-3xl font-extrabold text-slate-950 mt-1">Overnight Bullet</h1>
          <p className="text-sm text-slate-500 mt-1">
            Automated NIFTY &amp; SENSEX overnight ATM option desk · 15:20 IST entry → 09:16 / 09:20 IST exit
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/ledger" className="ob-btn-secondary">
            Trade Ledger
          </Link>
          <Link to="/settings" className="ob-btn-primary">
            <Link2 className="w-3.5 h-3.5" />
            {zebuConnected ? 'Broker & Settings' : 'Connect Zebu MYNT'}
          </Link>
        </div>
      </div>

      {/* Zebu Live Connection Status Banner */}
      {!zebuConnected && (
        <div className="ob-card p-4 border-l-4 border-l-red-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-extrabold text-slate-950">
                Zebu MYNT Account Not Connected
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Dashboard metrics remain strictly blank until you authenticate Zebu MYNT QuickAuth. Connect your account in Settings to load live available margin, `NSE|26000` / `BSE|1` candles, and live order execution.
              </p>
            </div>
          </div>
          <Link to="/settings" className="ob-btn-primary shrink-0">
            Connect Zebu Now →
          </Link>
        </div>
      )}

      {/* Weighted Executive KPI Row (Real Zebu Data Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="ob-kpi p-5">
          <div className="flex items-center justify-between">
            <span className="ob-label">Live Zebu Margin</span>
            <Wallet className="w-4 h-4 text-slate-900" />
          </div>
          <div className="text-2xl font-extrabold font-mono text-slate-950 mt-2.5">
            {zebuConnected ? formatInr(data.capital.totalCapital) : '—'}
          </div>
          <div className="text-[11px] text-slate-600 mt-1.5 font-medium">
            {zebuConnected ? `Mode: ${data.capital.sizingMode}` : 'Connect Zebu to fetch /Limits'}
          </div>
        </div>

        <div className="ob-kpi p-5">
          <div className="ob-label">NIFTY Allocation (20%)</div>
          <div className="text-2xl font-extrabold font-mono text-slate-950 mt-2.5">
            {zebuConnected ? formatInr(data.capital.niftyAllocation) : '—'}
          </div>
          <div className="text-[11px] text-slate-600 mt-1.5 font-medium">Independent NSE bucket</div>
        </div>

        <div className="ob-kpi p-5">
          <div className="ob-label">SENSEX Allocation (20%)</div>
          <div className="text-2xl font-extrabold font-mono text-slate-950 mt-2.5">
            {zebuConnected ? formatInr(data.capital.sensexAllocation) : '—'}
          </div>
          <div className="text-[11px] text-slate-600 mt-1.5 font-medium">Independent BSE bucket</div>
        </div>

        <div className="ob-kpi p-5">
          <div className="ob-label">Unused Reserve (60%)</div>
          <div className="text-2xl font-extrabold font-mono text-slate-950 mt-2.5">
            {zebuConnected ? formatInr(data.capital.unusedCapital) : '—'}
          </div>
          <div className="text-[11px] text-slate-600 mt-1.5 font-medium">Untouched capital buffer</div>
        </div>

        <div
          className={`ob-kpi p-5 ${
            (data.portfolio.openPositionsCount > 0
              ? data.portfolio.unrealizedPnl
              : data.portfolio.totalNetPnl) > 0
              ? 'ob-kpi-green'
              : (data.portfolio.openPositionsCount > 0
                  ? data.portfolio.unrealizedPnl
                  : data.portfolio.totalNetPnl) < 0
              ? 'ob-kpi-red'
              : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="ob-label">
              {data.portfolio.openPositionsCount > 0
                ? `Live Open MTM (${data.portfolio.openPositionsCount} Open)`
                : `Live Net P&L (${data.portfolio.completedTrades})`}
            </span>
            <TrendingUp
              className={`w-4 h-4 ${
                (data.portfolio.openPositionsCount > 0
                  ? data.portfolio.unrealizedPnl
                  : data.portfolio.totalNetPnl) >= 0
                  ? 'text-emerald-700'
                  : 'text-red-600'
              }`}
            />
          </div>
          <div
            className={`text-2xl font-extrabold font-mono mt-2.5 ${
              (data.portfolio.openPositionsCount > 0
                ? data.portfolio.unrealizedPnl
                : data.portfolio.totalNetPnl) > 0
                ? 'text-emerald-700'
                : (data.portfolio.openPositionsCount > 0
                    ? data.portfolio.unrealizedPnl
                    : data.portfolio.totalNetPnl) < 0
                ? 'text-red-600'
                : 'text-slate-950'
            }`}
          >
            {data.portfolio.openPositionsCount > 0
              ? formatInr(data.portfolio.unrealizedPnl, true)
              : formatInrCompact(data.portfolio.totalNetPnl, true)}
          </div>
          <div className="text-[11px] text-slate-600 mt-1.5 font-medium">
            Realized ({data.portfolio.completedTrades}):{' '}
            <span
              className={
                data.portfolio.totalNetPnl >= 0
                  ? 'text-emerald-700 font-bold'
                  : 'text-red-600 font-bold'
              }
            >
              {formatInrCompact(data.portfolio.totalNetPnl, true)}
            </span>{' '}
            · Win: {data.portfolio.winRatePct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* 3 Strategy Selector Names: NIFTY, SENSEX, Overnight SENSEX */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="ob-label">Active Strategies</div>
            <h2 className="text-base font-extrabold text-slate-950 mt-0.5">
              Select a strategy to inspect live metrics &amp; 1-minute chart
            </h2>
          </div>
          {activeItem && (
            <button
              type="button"
              onClick={() => setSelectedStrategy(null)}
              className="text-xs font-bold text-slate-600 hover:text-slate-950 px-3 py-1.5 rounded-lg bg-white border border-sky-200 transition-colors"
            >
              Collapse View
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {strategyItems.map((item) => {
            const isSelected = selectedStrategy === item.key;
            const pos = item.engine.position;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setSelectedStrategy((prev) => (prev === item.key ? null : item.key))
                }
                className={`ob-card p-5 text-left transition-all cursor-pointer flex items-center justify-between gap-4 ${
                  isSelected
                    ? 'ring-2 ring-slate-950 border-slate-950 bg-gradient-to-br from-white to-[#edf7fe]'
                    : 'bg-white hover:bg-[#fafdff]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center font-display font-extrabold text-sm border transition-colors ${
                      isSelected
                        ? 'bg-slate-950 text-white border-slate-950'
                        : 'bg-[#f0f9ff] text-slate-950 border-sky-200'
                    }`}
                  >
                    {item.badge}
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-extrabold text-slate-950 truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-0.5">
                      {item.subtitle}
                    </div>
                    {pos ? (
                      <div
                        className={`text-xs font-mono font-bold mt-1.5 ${
                          pos.unrealizedPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {formatInr(pos.unrealizedPnl, true)} ({formatPct(pos.unrealizedPnlPct)})
                      </div>
                    ) : (
                      <div className="text-[11px] font-mono text-slate-400 mt-1.5">
                        Click to view details &amp; chart
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <StateBadge state={item.engine.state} />
                  <span className="text-slate-400">
                    {isSelected ? (
                      <ChevronUp className="w-4 h-4 text-slate-950" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Expanded Strategy Box + Live 1-Minute Graph on Click */}
        {activeItem && (
          <div className="rounded-2xl bg-[#f4faff] border border-sky-200/90 p-5 space-y-5 shadow-inner">
            <IndexCard
              engine={activeItem.engine}
              zebuConnected={zebuConnected}
              titleOverride={activeItem.name}
              badgeCode={activeItem.badge}
            />
            <LiveIndexChart
              key={activeItem.key}
              fixedIndex={activeItem.chartIndex}
              label={activeItem.chartLabel}
            />
          </div>
        )}
      </section>

      {/* Date-Wise Trade Calendar (Real Executed Trades) */}
      <TradeCalendar />

      {/* Execution Schedule & System Connectivity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 ob-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <div className="ob-label">Execution Schedule</div>
              <h2 className="text-base font-extrabold text-slate-950 mt-0.5">
                Daily Trading Session Timeline
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-950 font-mono font-bold bg-[#f2f9ff] border border-sky-200 px-3.5 py-1.5 rounded-full">
              <Clock className="w-3.5 h-3.5 text-slate-900" />
              Next: {data.nextScheduledEvent.label} (
              {formatCountdown(data.nextScheduledEvent.countdownSeconds)})
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SESSION_TIMELINE.map((step, i) => (
              <div key={step.title} className="ob-subcard p-3.5">
                <div className="text-[10.5px] font-mono text-slate-500 font-bold">
                  0{i + 1} · {step.time}
                </div>
                <div className="text-xs font-extrabold text-slate-950 mt-1">{step.title}</div>
                <div className="text-[11px] text-slate-600 mt-1 leading-relaxed">{step.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="ob-card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div>
              <div className="ob-label">Infrastructure</div>
              <h2 className="text-base font-extrabold text-slate-950 mt-0.5 flex items-center gap-2">
                <Wifi className="w-4 h-4 text-slate-900" /> System &amp; Broker Health
              </h2>
            </div>
            <div className="space-y-2 text-xs">
              <div className="ob-subcard flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-600 font-medium">Broker</span>
                <span
                  className={`font-mono font-bold ${
                    data.connections.broker.connected ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {data.connections.broker.provider}
                </span>
              </div>
              <div className="ob-subcard flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-600 font-medium">Market Feed</span>
                <span
                  className={`font-mono font-bold ${
                    data.connections.marketData.connected ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {data.connections.marketData.status}
                </span>
              </div>
              <div className="ob-subcard flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-600 font-medium">Instruments</span>
                <span className="font-mono font-bold text-slate-950">
                  {data.connections.instrumentMaster.synced
                    ? `${data.connections.instrumentMaster.count} synced`
                    : 'Awaiting sync'}
                </span>
              </div>
              <div className="ob-subcard flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-600 font-medium">Exchange Day</span>
                <span className="font-mono font-bold text-slate-950">
                  {data.connections.exchangeCalendar.isTradingDay
                    ? 'Trading Day'
                    : `Closed (${data.connections.exchangeCalendar.nextTradingDay})`}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPlaybook((v) => !v)}
            className="ob-btn-secondary w-full justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              Strategy Playbook Rules ({rules.length})
            </span>
            {showPlaybook ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {showPlaybook && (
        <div className="ob-card p-6">
          <h2 className="text-base font-extrabold text-slate-950 mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Overnight Bullet — Playbook Rules
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {rules.map((r) => (
              <div key={r.number} className="ob-subcard p-3.5 text-xs">
                <div className="font-extrabold text-slate-950">
                  Rule {r.number}: {r.title}
                </div>
                <p className="text-slate-600 mt-1 leading-relaxed">{r.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
