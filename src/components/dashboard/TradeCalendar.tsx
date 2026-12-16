import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../services/api';
import { TradeLedgerRow } from '../../shared/types';
import { formatInr, formatInrCompact } from '../../utils/format';
import { ExitReasonBadge, OptionBadge } from '../common/Badge';

interface CalendarDaySummary {
  date: string;
  tradesCount: number;
  wins: number;
  losses: number;
  netPnl: number;
  grossPnl: number;
  totalCharges: number;
  trades: TradeLedgerRow[];
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function currentIstMonth(): { year: number; month: number; todayIso: string } {
  const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
    new Date()
  );
  const [y, m] = todayIso.split('-').map(Number);
  return { year: y, month: m, todayIso };
}

export const TradeCalendar: React.FC = () => {
  const init = useMemo(() => currentIstMonth(), []);
  const [year, setYear] = useState(init.year);
  const [month, setMonth] = useState(init.month); // 1..12
  const [daysData, setDaysData] = useState<CalendarDaySummary[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(init.todayIso);
  const [loading, setLoading] = useState(true);

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  useEffect(() => {
    setLoading(true);
    api
      .getTradeCalendar(monthKey)
      .then((res) => setDaysData(res.days))
      .catch(() => setDaysData([]))
      .finally(() => setLoading(false));
  }, [monthKey]);

  const dayMap = useMemo(() => {
    const m = new Map<string, CalendarDaySummary>();
    for (const d of daysData) m.set(d.date, d);
    return m;
  }, [daysData]);

  const monthStats = useMemo(() => {
    let totalTrades = 0;
    let profitDays = 0;
    let lossDays = 0;
    let netPnl = 0;
    for (const d of daysData) {
      totalTrades += d.tradesCount;
      netPnl += d.netPnl;
      if (d.netPnl > 0) profitDays++;
      else if (d.netPnl < 0) lossDays++;
    }
    return { totalTrades, profitDays, lossDays, netPnl: Number(netPnl.toFixed(2)) };
  }, [daysData]);

  // Build calendar grid (Monday-first)
  const cells = useMemo(() => {
    const firstUtc = new Date(Date.UTC(year, month - 1, 1));
    const firstDow = (firstUtc.getUTCDay() + 6) % 7; // 0=Mon..6=Sun
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const list: Array<{ dateIso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDow; i++) list.push({ dateIso: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({
        dateIso: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        dayNum: d,
      });
    }
    while (list.length % 7 !== 0) list.push({ dateIso: null, dayNum: null });
    return list;
  }, [year, month]);

  const shiftMonth = (delta: number) => {
    let nextM = month + delta;
    let nextY = year;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setYear(nextY);
    setMonth(nextM);
  };

  const selectedDay = dayMap.get(selectedDate) || null;

  return (
    <div className="ob-card p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-sky-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#f0f9ff] border border-sky-200 flex items-center justify-center">
            <CalendarDays className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-950">Live Trade Calendar</h2>
            <p className="text-xs text-slate-600">
              Date-wise real executed trades & daily net P&L · Click any date to inspect full trade details
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Monthly Real Stats */}
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-xl bg-[#f2f9ff] border border-sky-200 text-slate-950 font-semibold">
              {monthStats.totalTrades} Trades
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
              {monthStats.profitDays}W
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-600 font-bold">
              {monthStats.lossDays}L
            </span>
            <span
              className={`px-3 py-1.5 rounded-xl border font-bold ${
                monthStats.netPnl > 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : monthStats.netPnl < 0
                  ? 'bg-red-50 border-red-200 text-red-600'
                  : 'bg-[#f2f9ff] border-sky-200 text-slate-950'
              }`}
            >
              {formatInrCompact(monthStats.netPnl, true)}
            </span>
          </div>

          {/* Month Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="ob-btn-secondary px-2.5 py-2"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="min-w-[140px] text-center font-display font-bold text-sm text-slate-950">
              {monthLabel}
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="ob-btn-secondary px-2.5 py-2"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid + Selected Day Trade Details */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* 7-Column Calendar */}
        <div className="xl:col-span-7 space-y-2">
          <div className="grid grid-cols-7 gap-2 text-center">
            {WEEKDAYS.map((w) => (
              <div key={w} className="ob-label py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {cells.map((cell, idx) => {
              if (!cell.dateIso) {
                return <div key={`empty-${idx}`} className="h-[74px] rounded-xl bg-[#f8fcff]/50 border border-sky-100/60" />;
              }
              const summary = dayMap.get(cell.dateIso);
              const isSelected = selectedDate === cell.dateIso;
              const isToday = init.todayIso === cell.dateIso;

              const bgTone = summary
                ? summary.netPnl >= 0
                  ? 'bg-emerald-50/90 border-emerald-200 hover:border-emerald-400'
                  : 'bg-red-50/90 border-red-200 hover:border-red-400'
                : 'bg-white border-sky-200/80 hover:bg-[#f2f9ff] hover:border-sky-300';

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateIso!)}
                  className={`h-[74px] rounded-xl border-[1.5px] p-2 text-left flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${bgTone} ${
                    isSelected ? 'ring-2 ring-slate-950 ring-offset-1' : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-mono font-bold ${
                        isToday
                          ? 'px-1.5 py-0.5 rounded-md bg-slate-950 text-white'
                          : 'text-slate-900'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {summary && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/90 border border-sky-200 text-slate-900">
                        {summary.tradesCount}T
                      </span>
                    )}
                  </div>

                  {summary ? (
                    <div
                      className={`text-[11px] font-mono font-bold truncate ${
                        summary.netPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {formatInrCompact(summary.netPnl, true)}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 font-mono">—</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Details Inspector */}
        <div className="xl:col-span-5 rounded-2xl bg-[#f4faff] border-[1.5px] border-sky-200 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-sky-200/80">
              <div>
                <div className="ob-label">Selected Trading Date</div>
                <div className="text-base font-extrabold font-mono text-slate-950 mt-0.5">
                  {selectedDate}
                </div>
              </div>
              {selectedDay && (
                <div className="text-right">
                  <div className="ob-label">Day Net P&L</div>
                  <div
                    className={`text-lg font-extrabold font-mono ${
                      selectedDay.netPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatInr(selectedDay.netPnl, true)}
                  </div>
                </div>
              )}
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-slate-600">Loading calendar...</div>
            ) : !selectedDay || selectedDay.trades.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-xl bg-white border border-sky-200/80 space-y-1.5">
                <div className="text-sm font-bold text-slate-950">No Real Trades on {selectedDate}</div>
                <p className="text-xs text-slate-600">
                  Real trades executed via Zebu MYNT or Paper Trading on this date will automatically appear here with full entry/exit details.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                {selectedDay.trades.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl bg-white border border-sky-200 p-3.5 shadow-sm space-y-2 text-xs transition-all hover:border-sky-300 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-950">{t.index}</span>
                        <span className="font-mono font-bold text-slate-900">{t.optionContract}</span>
                        <OptionBadge type={t.optionType} />
                      </div>
                      <span
                        className={`font-mono font-extrabold text-sm ${
                          t.netPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {formatInr(t.netPnl, true)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono text-[11px] bg-[#f4faff] rounded-lg p-2 border border-sky-100">
                      <div>
                        <span className="text-slate-500 block">Buy ({t.entryTimeIst})</span>
                        <strong className="text-slate-950">₹{t.buyingPremium.toFixed(2)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Sell ({t.exitTimeIst})</span>
                        <strong className="text-slate-950">₹{t.sellingPremium.toFixed(2)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Lots / Qty</span>
                        <strong className="text-slate-950">
                          {t.lots}L ({t.totalQuantity})
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <ExitReasonBadge reason={t.exitReason} />
                      <span className="font-mono text-[11px] text-slate-600">
                        Gross:{' '}
                        <strong className={t.grossPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                          {formatInr(t.grossPnl, true)}
                        </strong>{' '}
                        · Chg: <strong className="text-red-600">−{formatInr(t.totalCharges)}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selectedDay && (
            <div className="pt-3 border-t border-sky-200/80 flex items-center justify-between text-xs font-mono text-slate-700">
              <span>
                Gross:{' '}
                <strong className={selectedDay.grossPnl >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                  {formatInr(selectedDay.grossPnl, true)}
                </strong>
              </span>
              <span>
                Charges: <strong className="text-red-600">−{formatInr(selectedDay.totalCharges)}</strong>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
