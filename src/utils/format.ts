import { ExitReason } from '../shared/types';

export function formatInr(value: number | null | undefined, showSign = false): string {
  if (value == null || Number.isNaN(value)) return 'Unavailable';
  const sign = showSign ? (value > 0 ? '+' : value < 0 ? '−' : '') : value < 0 ? '−' : '';
  const abs = Math.abs(value);
  return `${sign}₹${abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInrCompact(value: number | null | undefined, showSign = false): string {
  if (value == null || Number.isNaN(value)) return 'Unavailable';
  const sign = showSign ? (value > 0 ? '+' : value < 0 ? '−' : '') : value < 0 ? '−' : '';
  const abs = Math.abs(value);
  if (abs >= 1e7) {
    return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  }
  return `${sign}₹${abs.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatNum(value: number | null | undefined, decimals = 2): string {
  if (value == null || Number.isNaN(value)) return 'Unavailable';
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPct(value: number | null | undefined, showSign = true): string {
  if (value == null || Number.isNaN(value)) return 'Unavailable';
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function exitReasonLabel(reason: ExitReason): string {
  switch (reason) {
    case 'PROFIT':
      return 'PROFIT (09:16)';
    case 'LOSS':
      return 'LOSS (09:16)';
    case 'STOP_LOSS':
      return 'STOP-LOSS (30%)';
    case 'GAP_DOWN_STOP_LOSS':
      return 'GAP-DOWN SL (09:15)';
  }
}
