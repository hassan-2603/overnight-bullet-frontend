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
import { formatCountdown } from '../../utils/format';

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
  const [nextEvent, setNextEvent] = useState<{ label: string; countdownSeconds: number } | null>(
    null
  );
  const [istClock, setIstClock] = useState<string>('');

  useEffect(() => {
    api
      .getDashboard()
      .then((d) => {
        setMode(d.tradingMode);
        setNextEvent(d.nextScheduledEvent);
      })
      .catch(() => {});
  }, [ws.lastEventType]);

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
    <div className="min-h-screen flex bg-[#070b14] text-slate-100">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-slate-800/80 bg-[#0b1120] hidden lg:flex flex-col">
        <div className="px-5 py-5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-white">OVERNIGHT BULLET</div>
              <div className="text-[11px] text-slate-400">NIFTY + SENSEX Options</div>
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
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2 text-xs text-slate-400">
          <div className="flex items-center justify-between">
            <span>Schedule</span>
            <span className="font-mono text-slate-300">15:20 → 09:16 IST</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Stop-Loss</span>
            <span className="font-mono text-rose-400">30% Option Prem</span>
          </div>
          <div className="flex items-center justify-between">
            <span>WebSocket</span>
            <span className={`inline-flex items-center gap-1 ${ws.connected ? 'text-emerald-400' : 'text-amber-400'}`}>
              <Radio className="w-3 h-3" />
              {ws.connected ? 'Live' : 'Polling'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-slate-800/80 bg-[#0b1120]/95 backdrop-blur px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 overflow-x-auto">
            <ModeBadge mode={mode} />
            {nextEvent && (
              <div className="hidden md:flex items-center gap-2 text-xs text-slate-300 bg-slate-900/90 border border-slate-800 px-3 py-1 rounded-full">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-slate-400">{nextEvent.label}:</span>
                <span className="font-mono font-semibold text-cyan-300">
                  {formatCountdown(nextEvent.countdownSeconds)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="font-mono text-slate-300 bg-slate-900 px-3 py-1 rounded border border-slate-800 whitespace-nowrap">
              {istClock || 'Asia/Kolkata'}
            </div>
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto border-b border-slate-800 bg-[#0b1120] px-3 py-2">
          {NAV_ITEMS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap ${
                  isActive ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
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
