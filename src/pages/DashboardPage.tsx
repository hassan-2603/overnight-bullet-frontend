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
import { api, OvernightSensex0920BrokerState } from '../services/api';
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
import { OvernightSensexAccountBox } from '../components/dashboard/OvernightSensexAccountBox';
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
    <div className="ob-grad-box p-6 flex flex-col gap-5 text-white">
      <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-sm bg-white/10 text-[#6ee7b7] border border-white/15">
            {badgeCode || (engine.index === 'NIFTY' ? 'NF' : 'SX')}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-xl font-extrabold text-white">
                {titleOverride || engine.index}
              </h3>
              {engine.signalDirection && <OptionBadge type={engine.signalDirection} />}
            </div>
            <p className="text-xs text-sky-200/75 mt-0.5">
              Lot Size: <span className="ob-num font-bold text-white">{engine.lotSize}</span> ·
              Allocation:{' '}
              <span className="ob-num font-bold text-white">
                {zebuConnected ? formatInr(engine.allocationAmount) : '—'}
              </span>
            </p>
          </div>
        </div>
        <StateBadge state={engine.state} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="ob-grad-inner p-4">
          <div className="ob-grad-label">09:15 Open</div>
          <div className="ob-num text-xl font-extrabold text-white mt-1.5">
            {engine.dayOpen0915 != null ? engine.dayOpen0915.toLocaleString('en-IN') : '—'}
          </div>
        </div>
        <div className="ob-grad-inner p-4">
          <div className="ob-grad-label">Live LTP / 15:19</div>
          <div className="ob-num text-xl font-extrabold text-white mt-1.5">
            {engine.close1519 != null ? engine.close1519.toLocaleString('en-IN') : '—'}
          </div>
        </div>
        <div className="ob-grad-inner p-4">
          <div className="ob-grad-label">Strike / Expiry</div>
          <div className="ob-num text-xl font-extrabold text-white mt-1.5">
            {engine.selectedStrike ? `${engine.selectedStrike} ${engine.signalDirection}` : '—'}
          </div>
          <div className="text-[11px] text-sky-200/70 mt-0.5">
            {engine.selectedExpiry || 'Pending signal'}
          </div>
        </div>
        <div className="ob-grad-inner p-4">
          <div className="ob-grad-label">Affordable Lots</div>
          <div className="ob-num text-xl font-extrabold text-white mt-1.5">
            {zebuConnected ? `${engine.affordableLots} lots` : '—'}
          </div>
          <div className="text-[11px] text-sky-200/70 mt-0.5">
            {zebuConnected ? `Qty: ${engine.affordableLots * engine.lotSize}` : 'Connect Zebu'}
          </div>
        </div>
      </div>

      {pos ? (
        <div className="ob-grad-inner p-5 text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-white text-base tracking-tight">
              {pos.contractSymbol}
            </span>
            <span
              className={`ob-num font-extrabold text-2xl ${
                pos.unrealizedPnl > 0
                  ? 'text-[#4ade80]'
                  : pos.unrealizedPnl < 0
                  ? 'text-[#f87171]'
                  : 'text-white'
              }`}
            >
              {formatInr(pos.unrealizedPnl, true)} ({formatPct(pos.unrealizedPnlPct)})
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3 text-sky-200/80 pt-1 border-t border-white/10">
            <div>
              Entry:{' '}
              <span className="ob-num font-bold text-white text-sm">
                ₹{pos.entryPremium.toFixed(2)}
              </span>
            </div>
            <div>
              LTP:{' '}
              <span className="ob-num font-bold text-white text-sm">
                ₹{pos.currentPremium.toFixed(2)}
              </span>
            </div>
            <div>
              Qty:{' '}
              <span className="ob-num font-bold text-white text-sm">
                {pos.quantity} ({pos.lots}L)
              </span>
            </div>
          </div>
          <div className="text-[11px] text-[#6ee7b7] font-medium">{pos.nextScheduledAction}</div>
        </div>
      ) : (
        <div className="ob-grad-inner px-4 py-3.5 text-xs text-sky-100/80 flex items-center justify-between">
          <span>
            {zebuConnected
              ? `No open ${titleOverride || engine.index} position. Engine ready for 15:20 IST signal.`
              : `Connect Zebu MYNT to stream live ${engine.index} market data.`}
          </span>
          <Link to="/positions" className="text-[#6ee7b7] font-bold hover:underline inline-flex items-center gap-1">
            Positions <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {engine.lastError && (
        <div className="text-xs text-[#fca5a5] bg-red-950/50 border border-red-400/30 rounded-xl px-3.5 py-2.5 font-medium">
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
  const [allocPcts, setAllocPcts] = useState({ nifty: 20, sensex: 20, sensex0920: 0 });
  const [s0920Broker, setS0920Broker] = useState<OvernightSensex0920BrokerState | null>(null);
  const [sensex0920Position, setSensex0920Position] = useState<LivePositionDTO | null>(null);
  const [selectedStrategy, setSelectedStrategy] = useState<StrategyTabKey | null>(null);
  const [showPlaybook, setShowPlaybook] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.getDashboard(),
      api.getPlaybook(),
      api.getSettings(),
      api.getPositions(),
      api.getOvernightSensex0920State().catch(() => null),
    ])
      .then(([dash, pb, setRes, posRes, s0920State]) => {
        setData(dash);
        setRules(pb.rules);
        setSensex0920Preview(setRes.preview.sensex0920 ?? null);
        setS0920Broker(s0920State);
        setAllocPcts({
          nifty: setRes.settings.niftyAllocationPct,
          sensex: setRes.settings.sensexAllocationPct,
          sensex0920: setRes.settings.sensex0920AllocationPct ?? 0,
        });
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

      {/* 6 Executive KPI Boxes (Screenshot Deep Teal-Navy Gradient · White Funds · Green Profit · Red Loss) */}
      {(() => {
        const s0920Connected = Boolean(s0920Broker?.broker_connected);
        const s0920Avail = s0920Broker?.available_margin ?? 0;
        const s0920Mode = s0920Broker?.sizing_mode ?? 'COMPOUNDING';
        const s0920StartCap = s0920Broker?.starting_capital ?? 0;
        const s0920Pct = s0920Broker?.allocation_pct ?? allocPcts.sensex0920;
        const s0920Basis =
          s0920Mode === 'FIXED_PREMIUM' && s0920StartCap > 0
            ? Math.min(s0920StartCap, s0920Avail > 0 ? s0920Avail : s0920StartCap)
            : s0920Avail;
        const s0920Amount = Number(((s0920Basis * s0920Pct) / 100).toFixed(2));
        const unusedPct = Math.max(0, 100 - (allocPcts.nifty + allocPcts.sensex));
        const unusedAmount = Math.max(
          0,
          data.capital.totalCapital - data.capital.niftyAllocation - data.capital.sensexAllocation
        );
        const todayCount = data.portfolio.todayTradesCount ?? 0;
        const todayPnl = data.portfolio.todayNetPnl ?? 0;
        const activePnl =
          data.portfolio.openPositionsCount > 0
            ? data.portfolio.unrealizedPnl
            : todayCount > 0
            ? todayPnl
            : data.portfolio.totalNetPnl;

        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="ob-grad-box p-6">
              <div className="flex items-center justify-between">
                <span className="ob-grad-label">Live Zebu Margin</span>
                <Wallet className="w-4 h-4 text-[#6ee7b7]" />
              </div>
              <div className="ob-num text-3xl font-extrabold text-white mt-3">
                {zebuConnected ? formatInr(data.capital.totalCapital) : '—'}
              </div>
              <div className="text-xs text-sky-200/70 mt-2 font-medium">
                {zebuConnected ? `Mode: ${data.capital.sizingMode}` : 'Connect Zebu to fetch /Limits'}
              </div>
            </div>

            <div className="ob-grad-box p-6">
              <div className="ob-grad-label">NIFTY Allocation ({allocPcts.nifty}%)</div>
              <div className="ob-num text-3xl font-extrabold text-white mt-3">
                {zebuConnected ? formatInr(data.capital.niftyAllocation) : '—'}
              </div>
              <div className="text-xs text-sky-200/70 mt-2 font-medium">
                Independent NSE bucket · Exit 09:16 IST
              </div>
            </div>

            <div className="ob-grad-box p-6">
              <div className="ob-grad-label">SENSEX Allocation ({allocPcts.sensex}%)</div>
              <div className="ob-num text-3xl font-extrabold text-white mt-3">
                {zebuConnected ? formatInr(data.capital.sensexAllocation) : '—'}
              </div>
              <div className="text-xs text-sky-200/70 mt-2 font-medium">
                Independent BSE bucket · Exit 09:16 IST
              </div>
            </div>

            <div className="ob-grad-box p-6">
              <div className="ob-grad-label">Overnight SENSEX ({s0920Pct}%)</div>
              <div className="ob-num text-3xl font-extrabold text-white mt-3">
                {s0920Connected ? formatInr(s0920Amount) : '—'}
              </div>
              <div className="text-xs text-[#6ee7b7]/85 mt-2 font-medium">
                {s0920Connected
                  ? `${s0920Broker?.broker_user_id_masked} · Margin ${formatInr(s0920Avail)} · ${s0920Mode === 'FIXED_PREMIUM' ? 'Fixed %' : 'Compounding'}`
                  : 'Connect dedicated account · Exit 09:20 IST'}
              </div>
            </div>

            <div className="ob-grad-box p-6">
              <div className="ob-grad-label">Unused Reserve ({unusedPct}%)</div>
              <div className="ob-num text-3xl font-extrabold text-white mt-3">
                {zebuConnected ? formatInr(unusedAmount) : '—'}
              </div>
              <div className="text-xs text-sky-200/70 mt-2 font-medium">
                Main account untouched buffer
              </div>
            </div>

            <div className="ob-grad-box p-6">
              <div className="flex items-center justify-between">
                <span className="ob-grad-label">
                  {data.portfolio.openPositionsCount > 0
                    ? `Live Open MTM (${data.portfolio.openPositionsCount} Open)`
                    : todayCount > 0
                    ? `Today's Net P&L (${todayCount})`
                    : `Live Net P&L (${data.portfolio.completedTrades})`}
                </span>
                <TrendingUp
                  className={`w-4 h-4 ${
                    activePnl > 0
                      ? 'text-[#4ade80]'
                      : activePnl < 0
                      ? 'text-[#f87171]'
                      : 'text-white'
                  }`}
                />
              </div>
              <div
                className={`ob-num text-3xl font-extrabold mt-3 ${
                  activePnl > 0
                    ? 'text-[#4ade80]'
                    : activePnl < 0
                    ? 'text-[#f87171]'
                    : 'text-white'
                }`}
              >
                {data.portfolio.openPositionsCount > 0
                  ? formatInr(data.portfolio.unrealizedPnl, true)
                  : todayCount > 0
                  ? formatInr(todayPnl, true)
                  : formatInrCompact(data.portfolio.totalNetPnl, true)}
              </div>
              <div className="text-xs text-sky-200/75 mt-2 font-medium">
                {data.portfolio.openPositionsCount > 0 && todayCount > 0 ? (
                  <>
                    Today Realized ({todayCount}):{' '}
                    <span
                      className={
                        todayPnl > 0
                          ? 'text-[#4ade80] font-bold'
                          : todayPnl < 0
                          ? 'text-[#f87171] font-bold'
                          : 'text-white font-bold'
                      }
                    >
                      {formatInr(todayPnl, true)}
                    </span>
                  </>
                ) : (
                  <>
                    All-Time ({data.portfolio.completedTrades}):{' '}
                    <span
                      className={
                        data.portfolio.totalNetPnl > 0
                          ? 'text-[#4ade80] font-bold'
                          : data.portfolio.totalNetPnl < 0
                          ? 'text-[#f87171] font-bold'
                          : 'text-white font-bold'
                      }
                    >
                      {formatInrCompact(data.portfolio.totalNetPnl, true)}
                    </span>
                  </>
                )}{' '}
                · Win: <span className="text-white font-bold">{data.portfolio.winRatePct.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3 Strategy Selector Names: NIFTY, SENSEX, Overnight SENSEX */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="ob-label">Active Strategies</div>
            <h2 className="text-lg font-extrabold text-slate-950 mt-0.5">
              Select a strategy to inspect live metrics &amp; 1-minute chart
            </h2>
          </div>
          {activeItem && (
            <button
              type="button"
              onClick={() => setSelectedStrategy(null)}
              className="ob-btn-secondary"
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
                className={`ob-grad-box p-6 text-left cursor-pointer flex items-center justify-between gap-4 ${
                  isSelected ? 'ring-2 ring-[#6ee7b7] border-[#6ee7b7]' : ''
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center font-extrabold text-sm border transition-colors ${
                      isSelected
                        ? 'bg-[#6ee7b7] text-[#06282b] border-[#6ee7b7]'
                        : 'bg-white/10 text-white border-white/15'
                    }`}
                  >
                    {item.badge}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xl font-extrabold text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-[#6ee7b7] font-semibold mt-0.5">
                      {item.subtitle}
                    </div>
                    {pos ? (
                      <div
                        className={`ob-num text-base font-extrabold mt-2 ${
                          pos.unrealizedPnl > 0
                            ? 'text-[#4ade80]'
                            : pos.unrealizedPnl < 0
                            ? 'text-[#f87171]'
                            : 'text-white'
                        }`}
                      >
                        {formatInr(pos.unrealizedPnl, true)} ({formatPct(pos.unrealizedPnlPct)})
                      </div>
                    ) : (
                      <div className="text-[11px] text-sky-200/65 mt-2">
                        Click to view details &amp; chart
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2.5 shrink-0">
                  <StateBadge state={item.engine.state} />
                  <span className="text-sky-200/75">
                    {isSelected ? (
                      <ChevronUp className="w-5 h-5 text-[#6ee7b7]" />
                    ) : (
                      <ChevronDown className="w-5 h-5" />
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Expanded Strategy Box + Live 1-Minute Graph on Click */}
        {activeItem && (
          <div className="space-y-5">
            {activeItem.key === 'OVERNIGHT_SENSEX' && (
              <OvernightSensexAccountBox onStateChange={(st) => setS0920Broker(st)} />
            )}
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
        <div className="xl:col-span-2 ob-grad-box p-6 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <div className="ob-grad-label">Execution Schedule</div>
              <h2 className="text-lg font-extrabold text-white mt-0.5">
                Daily Trading Session Timeline
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs text-white font-bold bg-white/10 border border-white/15 px-3.5 py-1.5 rounded-full">
              <Clock className="w-3.5 h-3.5 text-[#6ee7b7]" />
              Next: {data.nextScheduledEvent.label} (
              {formatCountdown(data.nextScheduledEvent.countdownSeconds)})
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SESSION_TIMELINE.map((step, i) => (
              <div key={step.title} className="ob-grad-inner p-3.5">
                <div className="text-[10.5px] font-bold text-[#6ee7b7]">
                  0{i + 1} · {step.time}
                </div>
                <div className="text-sm font-extrabold text-white mt-1">{step.title}</div>
                <div className="text-[11px] text-sky-200/75 mt-1 leading-relaxed">{step.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="ob-grad-box p-6 flex flex-col justify-between gap-4 text-white">
          <div className="space-y-3.5">
            <div>
              <div className="ob-grad-label">Infrastructure</div>
              <h2 className="text-lg font-extrabold text-white mt-0.5 flex items-center gap-2">
                <Wifi className="w-4 h-4 text-[#6ee7b7]" /> System &amp; Broker Health
              </h2>
            </div>
            <div className="space-y-2 text-xs">
              <div className="ob-grad-inner flex items-center justify-between px-3.5 py-2.5">
                <span className="text-sky-200/75 font-medium">Broker</span>
                <span
                  className={`font-bold ${
                    data.connections.broker.connected ? 'text-[#4ade80]' : 'text-[#f87171]'
                  }`}
                >
                  {data.connections.broker.provider}
                </span>
              </div>
              <div className="ob-grad-inner flex items-center justify-between px-3.5 py-2.5">
                <span className="text-sky-200/75 font-medium">Market Feed</span>
                <span
                  className={`font-bold ${
                    data.connections.marketData.connected ? 'text-[#4ade80]' : 'text-[#f87171]'
                  }`}
                >
                  {data.connections.marketData.status}
                </span>
              </div>
              <div className="ob-grad-inner flex items-center justify-between px-3.5 py-2.5">
                <span className="text-sky-200/75 font-medium">Instruments</span>
                <span className="font-bold text-white">
                  {data.connections.instrumentMaster.synced
                    ? `${data.connections.instrumentMaster.count} synced`
                    : 'Awaiting sync'}
                </span>
              </div>
              <div className="ob-grad-inner flex items-center justify-between px-3.5 py-2.5">
                <span className="text-sky-200/75 font-medium">Exchange Day</span>
                <span className="font-bold text-white">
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
            className="ob-grad-inner w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#6ee7b7]" />
              Strategy Playbook Rules ({rules.length})
            </span>
            {showPlaybook ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {showPlaybook && (
        <div className="ob-grad-box p-6 text-white">
          <h2 className="text-lg font-extrabold text-white mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#6ee7b7]" /> Overnight Bullet — Playbook Rules
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {rules.map((r) => (
              <div key={r.number} className="ob-grad-inner p-4 text-xs">
                <div className="font-extrabold text-[#6ee7b7]">
                  Rule {r.number}: {r.title}
                </div>
                <p className="text-sky-100/80 mt-1.5 leading-relaxed">{r.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
