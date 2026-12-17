import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  Clock,
  FlaskConical,
  LayoutDashboard,
  Radio,
  Settings,
  Zap,
} from 'lucide-react';
import { ModeBadge } from '../common/Badge';
import { useWebSocket } from '../../hooks/useWebSocket';
import { api } from '../../services/api';
import { TradingMode } from '../../shared/types';
import { formatCountdown, formatInr } from '../../utils/format';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/positions', label: 'Live Positions', icon: Activity },
  { to: '/ledger', label: 'Trade Ledger', icon: BookOpen },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/backtest', label: 'Backtesting', icon: FlaskConical },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppLayout: React.FC = () => {
  const ws = useWebSocket();
  const [mode, setMode] = useState<TradingMode>('PAPER');
  const [liveUnrealizedPnl, setLiveUnrealizedPnl] = useState<number | null>(null);
  const [openCount, setOpenCount] = useState<number>(0);
  const [nextEvent, setNextEvent] = useState<{ label: string; countdownSeconds: number } | null>(
    null
  );
  const [istClock, setIstClock] = useState<string>('');

  useEffect(() => {
    const syncHeader = () => {
      api
        .getDashboard()
        .then((d) => {
          setMode(d.tradingMode);
          setNextEvent(d.nextScheduledEvent);
          setOpenCount(d.portfolio.openPositionsCount);
          setLiveUnrealizedPnl(d.portfolio.unrealizedPnl);
        })
        .catch(() => {});
    };
    syncHeader();
    const id = setInterval(syncHeader, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const fmt = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      setIstClock(`${fmt.format(now)} IST`);
      setNextEvent((prev) =>
        prev ? { ...prev, countdownSeconds: Math.max(0, prev.countdownSeconds - 1) } : null
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen flex bg-[#f4faff] text-slate-950">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-sky-200 bg-white hidden lg:flex flex-col">
        <div className="px-5 py-5 border-b border-sky-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#f0f9ff] border border-sky-200 flex items-center justify-center">
              <Zap className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-slate-950">OVERNIGHT BULLET</div>
              <div className="text-[11px] text-slate-600">NIFTY + SENSEX Options</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                  isActive
                    ? 'bg-[#e8f4fd] text-slate-950 border border-sky-300 shadow-sm'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-[#f0f9ff] hover:border-sky-200 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 text-slate-900" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-sky-100 space-y-2 text-xs text-slate-600 bg-[#f9fdff]">
          <div className="flex items-center justify-between">
            <span>Schedule</span>
            <span className="font-mono font-semibold text-slate-950">15:20 → 09:16 IST</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Stop-Loss</span>
            <span className="font-mono font-semibold text-red-600">30% Option Prem</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Stream</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                ws.connected ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              <Radio className="w-3 h-3" />
              {ws.connected ? 'Live' : 'Reconnecting'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-sky-200 bg-white/95 backdrop-blur px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 overflow-x-auto">
            <ModeBadge mode={mode} />
            {nextEvent && (
              <div className="hidden md:flex items-center gap-2 text-xs text-slate-700 bg-[#f0f9ff] border border-sky-200 px-3 py-1 rounded-full">
                <Clock className="w-3.5 h-3.5 text-slate-900" />
                <span>{nextEvent.label}:</span>
                <span className="font-mono font-bold text-slate-950">
                  {formatCountdown(nextEvent.countdownSeconds)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs">
            {openCount > 0 && liveUnrealizedPnl != null && (
              <div
                className={`font-mono font-extrabold px-3 py-1 rounded-lg border whitespace-nowrap ${
                  liveUnrealizedPnl >= 0
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-red-50 text-red-600 border-red-200'
                }`}
              >
                Live MTM ({openCount}): {formatInr(liveUnrealizedPnl, true)}
              </div>
            )}
            <div className="font-mono font-semibold text-slate-950 bg-[#f0f9ff] px-3 py-1 rounded-lg border border-sky-200 whitespace-nowrap">
              {istClock || 'Asia/Kolkata'}
            </div>
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto border-b border-sky-200 bg-white px-3 py-2">
          {NAV_ITEMS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${
                  isActive
                    ? 'bg-[#e8f4fd] text-slate-950 border-sky-300'
                    : 'text-slate-700 border-transparent hover:bg-[#f0f9ff]'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
