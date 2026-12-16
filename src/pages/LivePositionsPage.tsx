import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Play, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import { IndexSymbol, LivePositionDTO } from '../shared/types';
import { formatInr, formatPct } from '../utils/format';
import { OptionBadge, StateBadge } from '../components/common/Badge';

export const LivePositionsPage: React.FC = () => {
  const [positions, setPositions] = useState<LivePositionDTO[]>([]);
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [slEvents, setSlEvents] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Paper execution test form state
  const [simIndex, setSimIndex] = useState<IndexSymbol>('NIFTY');
  const [simDate, setSimDate] = useState('2026-12-16');
  const [simOpen, setSimOpen] = useState('25950');
  const [simClose, setSimClose] = useState('26040');
  const [simPrem, setSimPrem] = useState('200');

  // Next-day exit tick simulator
  const [exitPremium, setExitPremium] = useState('170');
  const [exitDate, setExitDate] = useState('2026-12-17');
  const [exitTime, setExitTime] = useState('09:16');
  const [isOpening0915, setIsOpening0915] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getPositions();
      setPositions(res.openPositions);
      setOrders(res.recentOrders);
      setSlEvents(res.stopLossEvents);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handlePaperEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await api.triggerPaperEntry({
        index: simIndex,
        tradingDate: simDate,
        open0915: Number(simOpen),
        close1519: Number(simClose),
        optionPremium: Number(simPrem),
      });
      setStatusMsg(`${res.executed ? 'Executed' : 'Skipped'}: ${res.reason}`);
      await load();
    } catch (err) {
      setStatusMsg(`Error: ${(err as Error).message}`);
    }
  };

  const handleExitTick = async (positionId: string) => {
    setStatusMsg(null);
    try {
      const res = await api.triggerPaperExitTick({
        positionId,
        currentDate: exitDate,
        currentTimeIst: exitTime,
        currentPremium: Number(exitPremium),
        isOpeningTickAt0915: isOpening0915,
      });
      setStatusMsg(
        `Tick processed (${res.eventType})${res.exitReason ? ` → Closed with ${res.exitReason}` : ''}`
      );
      await load();
    } catch (err) {
      setStatusMsg(`Error: ${(err as Error).message}`);
    }
  };

  const handleReconcile = async () => {
    const res = await api.reconcileBroker();
    setStatusMsg(
      res.reconciled
        ? 'Broker reconciliation passed: 0 mismatches.'
        : `Reconciliation flagged ${res.mismatches.length} mismatch(es)!`
    );
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Live & Paper Positions</h1>
          <p className="text-sm text-slate-400">
            Independent NIFTY and SENSEX overnight positions with original 30% option premium stop-loss tracking
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleReconcile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Reconcile Broker
          </button>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      {/* Open Positions Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">
            Open Overnight Positions ({positions.length})
          </h2>
          <span className="text-xs text-slate-400">
            SL is inactive overnight · Activates at 09:15 IST next trading day
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/80 text-slate-400 uppercase text-[11px] border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Index</th>
                <th className="px-4 py-3">Contract</th>
                <th className="px-4 py-3">CE/PE</th>
                <th className="px-4 py-3 text-right">Strike</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3 text-right">Entry Price</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Lots</th>
                <th className="px-4 py-3 text-right">Original SL</th>
                <th className="px-4 py-3 text-right">Current Prem</th>
                <th className="px-4 py-3 text-right">Current P&L</th>
                <th className="px-4 py-3">Next Scheduled Action</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Paper Tick</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan={14} className="px-4 py-8 text-center text-slate-400">
                    Loading positions...
                  </td>
                </tr>
              ) : positions.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-10 text-center text-slate-400">
                    No open positions. Use the Paper Execution Simulator below to test a 15:20 entry.
                  </td>
                </tr>
              ) : (
                positions.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-bold text-white">{p.index}</td>
                    <td className="px-4 py-3 font-mono text-cyan-300">{p.contractSymbol}</td>
                    <td className="px-4 py-3">
                      <OptionBadge type={p.optionType} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{p.strike}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{p.expiry}</td>
                    <td className="px-4 py-3 text-right font-mono">₹{p.entryPremium.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono">{p.quantity}</td>
                    <td className="px-4 py-3 text-right font-mono">{p.lots}</td>
                    <td className="px-4 py-3 text-right font-mono text-rose-300">
                      ₹{p.originalStopLoss.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">₹{p.currentPremium.toFixed(2)}</td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold ${
                        p.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatInr(p.unrealizedPnl, true)} ({formatPct(p.unrealizedPnlPct)})
                    </td>
                    <td className="px-4 py-3 text-slate-300 max-w-[240px]">{p.nextScheduledAction}</td>
                    <td className="px-4 py-3">
                      <StateBadge state={p.state} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleExitTick(p.id)}
                        className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold whitespace-nowrap"
                      >
                        Send Exit Tick
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Paper Trading Execution Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handlePaperEntry}
          className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Paper 15:20 Entry Simulator</h3>
            <span className="text-[11px] text-amber-300 font-mono">PAPER MODE</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Index</span>
              <select
                value={simIndex}
                onChange={(e) => setSimIndex(e.target.value as IndexSymbol)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
              >
                <option value="NIFTY">NIFTY</option>
                <option value="SENSEX">SENSEX</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Trading Date</span>
              <input
                type="date"
                value={simDate}
                onChange={(e) => setSimDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Option Premium (₹)</span>
              <input
                type="number"
                step="0.05"
                value={simPrem}
                onChange={(e) => setSimPrem(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">09:15 Open</span>
              <input
                type="number"
                step="0.05"
                value={simOpen}
                onChange={(e) => setSimOpen(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">15:19 Close</span>
              <input
                type="number"
                step="0.05"
                value={simClose}
                onChange={(e) => setSimClose(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
              >
                <Play className="w-3.5 h-3.5" /> Execute 15:20 Entry
              </button>
            </div>
          </div>
        </form>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Next-Day Exit / SL Tick Parameters</h3>
            <span className="text-[11px] text-slate-400">Click "Send Exit Tick" on any open position</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Next Date</span>
              <input
                type="date"
                value={exitDate}
                onChange={(e) => setExitDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Time (IST)</span>
              <input
                type="text"
                value={exitTime}
                onChange={(e) => setExitTime(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Market Premium (₹)</span>
              <input
                type="number"
                step="0.05"
                value={exitPremium}
                onChange={(e) => setExitPremium(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </label>
            <label className="flex items-center gap-2 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={isOpening0915}
                onChange={(e) => setIsOpening0915(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900"
              />
              <span className="text-slate-300">09:15 Open Tick</span>
            </label>
          </div>
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            Opening ≤ Original SL at 09:15 triggers GAP_DOWN_STOP_LOSS at actual market price.
          </div>
        </div>
      </div>

      {/* Recent Orders & Stop-Loss Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <h3 className="text-sm font-bold text-white mb-3">Recent Orders ({orders.length})</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {orders.length === 0 ? (
              <div className="text-slate-500">No orders submitted yet.</div>
            ) : (
              orders.slice(0, 15).map((o) => (
                <div
                  key={String(o.id)}
                  className="flex items-center justify-between p-2.5 rounded bg-slate-900/70 border border-slate-800"
                >
                  <div>
                    <span className="font-bold text-white">{String(o.side)}</span>{' '}
                    <span className="font-mono text-cyan-300">{String(o.contractSymbol)}</span>
                    <div className="text-[11px] text-slate-400">{String(o.reason || '')}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-slate-200">
                      {String(o.filledQuantity)}/{String(o.quantity)} @ ₹
                      {o.averagePrice != null ? Number(o.averagePrice).toFixed(2) : '—'}
                    </div>
                    <div className="text-[11px] text-emerald-400">{String(o.status)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <h3 className="text-sm font-bold text-white mb-3">Stop-Loss Events ({slEvents.length})</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {slEvents.length === 0 ? (
              <div className="text-slate-500">No stop-loss events recorded yet.</div>
            ) : (
              slEvents.slice(0, 15).map((ev) => (
                <div
                  key={String(ev.id)}
                  className="flex items-center justify-between p-2.5 rounded bg-slate-900/70 border border-slate-800"
                >
                  <div>
                    <span className="font-semibold text-rose-300">{String(ev.eventType)}</span>
                    <div className="text-[11px] text-slate-400">{String(ev.notes || '')}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-slate-200">
                      SL ₹{Number(ev.triggerPremium).toFixed(2)} · Obs ₹
                      {Number(ev.observedPremium).toFixed(2)}
                    </div>
                    <div className="text-[11px] text-slate-400">{String(ev.eventTimeIst)} IST</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
