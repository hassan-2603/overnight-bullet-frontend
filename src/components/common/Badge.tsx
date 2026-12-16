import React from 'react';
import { ExitReason, OptionType, StrategyState, TradingMode } from '../../shared/types';
import { exitReasonLabel } from '../../utils/format';

export const OptionBadge: React.FC<{ type: OptionType }> = ({ type }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold font-mono border ${
      type === 'CE'
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-red-50 text-red-700 border-red-200'
    }`}
  >
    {type}
  </span>
);

export const ExitReasonBadge: React.FC<{ reason: ExitReason }> = ({ reason }) => {
  const styles: Record<ExitReason, string> = {
    PROFIT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    LOSS: 'bg-red-50 text-red-700 border-red-200',
    STOP_LOSS: 'bg-red-50 text-red-700 border-red-300',
    GAP_DOWN_STOP_LOSS: 'bg-red-100 text-red-800 border-red-300',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border whitespace-nowrap ${styles[reason]}`}
    >
      {exitReasonLabel(reason)}
    </span>
  );
};

export const ModeBadge: React.FC<{ mode: TradingMode }> = ({ mode }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tracking-wide border ${
      mode === 'PAPER'
        ? 'bg-[#f0f9ff] text-slate-950 border-sky-300'
        : 'bg-emerald-50 text-emerald-700 border-emerald-300'
    }`}
  >
    <span
      className={`w-2 h-2 rounded-full ${
        mode === 'PAPER' ? 'bg-slate-950' : 'bg-emerald-600 animate-pulse'
      }`}
    />
    {mode === 'PAPER' ? 'PAPER TRADING' : 'LIVE TRADING'}
  </span>
);

export const StateBadge: React.FC<{ state: StrategyState }> = ({ state }) => {
  const color =
    state === 'ERROR' || state === 'RECONCILIATION_REQUIRED'
      ? 'bg-red-50 text-red-700 border-red-200'
      : state === 'OVERNIGHT_HOLD' || state === 'POSITION_OPEN' || state === 'EXIT_MONITORING' || state === 'CLOSED'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-[#f0f9ff] text-slate-900 border-sky-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ${color}`}>
      {state}
    </span>
  );
};
