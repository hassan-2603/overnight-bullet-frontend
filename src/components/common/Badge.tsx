import React from 'react';
import { ExitReason, OptionType, StrategyState, TradingMode } from '../../shared/types';
import { exitReasonLabel } from '../../utils/format';

export const OptionBadge: React.FC<{ type: OptionType }> = ({ type }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold font-mono ${
      type === 'CE'
        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
    }`}
  >
    {type}
  </span>
);

export const ExitReasonBadge: React.FC<{ reason: ExitReason }> = ({ reason }) => {
  const styles: Record<ExitReason, string> = {
    PROFIT: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    LOSS: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    STOP_LOSS: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    GAP_DOWN_STOP_LOSS: 'bg-red-600/20 text-red-300 border-red-500/40',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border whitespace-nowrap ${styles[reason]}`}
    >
      {exitReasonLabel(reason)}
    </span>
  );
};

export const ModeBadge: React.FC<{ mode: TradingMode }> = ({ mode }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tracking-wide border ${
      mode === 'PAPER'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
    }`}
  >
    <span
      className={`w-2 h-2 rounded-full ${
        mode === 'PAPER' ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400 animate-pulse'
      }`}
    />
    {mode === 'PAPER' ? 'PAPER TRADING' : 'LIVE TRADING'}
  </span>
);

export const StateBadge: React.FC<{ state: StrategyState }> = ({ state }) => {
  const color =
    state === 'ERROR' || state === 'RECONCILIATION_REQUIRED'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : state === 'OVERNIGHT_HOLD' || state === 'POSITION_OPEN' || state === 'EXIT_MONITORING'
      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
      : state === 'CLOSED'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : 'bg-slate-700/50 text-slate-300 border-slate-600/50';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono border ${color}`}>
      {state}
    </span>
  );
};
