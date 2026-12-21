import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Play, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import { IndexSymbol, LivePositionDTO } from '../shared/types';
import { formatInr, formatPct } from '../utils/format';
import { OptionBadge, StateBadge } from '../components/common/Badge';
import { useWebSocket } from '../hooks/useWebSocket';

function todayIstIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export const LivePositionsPage: React.FC = () => {
  const [positions, setPositions] = useState<LivePositionDTO[]>([]);
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [mainClientId, setMainClientId] = useState<string | null>(null);
  const [s0920ClientId, setS0920ClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Paper execution test form — no hardcoded fake prices
  const [simIndex, setSimIndex] = useState<IndexSymbol>('NIFTY');
  const [simDate, setSimDate] = useState(todayIstIso());
  const [simOpen, setSimOpen] = useState('');
  const [simClose, setSimClose] = useState('');
  const [simPrem, setSimPrem] = useState('');

  // Next-day exit tick simulator
  const [exitPremium, setExitPremium] = useState('');
  const [exitDate, setExitDate] = useState(todayIstIso());
  const [exitTime, setExitTime] = useState('09:16');
  const [isOpening0915, setIsOpening0915] = useState(false);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getPositions();
      setPositions(res.openPositions);
      setOrders(res.recentOrders);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void load(false);
    Promise.all([
      api.getZebuStatus().catch(() => null),
      api.getOvernightSensex0920State().catch(() => null),
    ]).then(([mainSt, s0920St]) => {
      if (mainSt?.clientId) setMainClientId(mainSt.clientId);
      if (s0920St?.broker_user_id_masked) setS0920ClientId(s0920St.broker_user_id_masked);
    });
    const id = setInterval(() => {
      void load(true);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useWebSocket((type, payload) => {
    const p = payload as Record<string, unknown> | undefined;
    if (!p || type !== 'position:ltp') return;
    const posId = String(p.positionId || '');
    const ltp = Number(p.currentLtp);
    const uPnl = Number(p.unrealizedPnl);
    if (!posId || !Number.isFinite(ltp) || !Number.isFinite(uPnl)) return;
    setPositions((prev) =>
      prev.map((pos) =>
        pos.id === posId
          ? {
              ...pos,
              currentPremium: ltp,
              unrealizedPnl: uPnl,
              unrealizedPnlPct:
                pos.entryPremium > 0
                  ? Number((((ltp - pos.entryPremium) / pos.entryPremium) * 100).toFixed(2))
                  : 0,
            }
          : pos
      )
    );
  });

  const handlePaperEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simOpen || !simClose || !simPrem) {
      setStatusMsg('Enter 09:15 Open, 15:19 Close, and Option Premium before submitting.');
      return;
    }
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
    if (!exitPremium) {
      setStatusMsg('Enter the Market Premium (₹) before sending an exit tick.');
      return;
    }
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
          <h1 className="text-2xl font-bold text-slate-950">Live & Paper Positions</h1>
          <p className="text-sm text-slate-600">
            Independent NIFTY and SENSEX overnight positions · No stop-loss · Mandatory exit at 09:16 IST next trading day
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleReconcile} className="ob-btn-secondary">
            <ShieldCheck className="w-4 h-4 text-emerald-700" /> Reconcile Broker
          </button>
          <button onClick={() => void load(false)} className="ob-btn-secondary">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-300 bg-[#f0f9ff] px-4 py-2.5 text-xs text-slate-950 font-medium">
          {statusMsg}
        </div>
      )}

      {/* Open Positions Table */}
      <div className="ob-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-sky-100 bg-[#f8fcff] flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-950">
            Open Overnight Positions ({positions.length})
          </h2>
          <span className="text-xs text-slate-600">
            No stop-loss on overnight trades · All positions exit at 09:16 IST next trading day
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f0f9ff] text-slate-700 uppercase text-[11px] border-b border-sky-200">
              <tr>
                <th className="px-4 py-3">Index</th>
                <th className="px-4 py-3">Contract / Account</th>
                <th className="px-4 py-3">CE/PE</th>
                <th className="px-4 py-3 text-right">Strike</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3 text-right">Entry Price</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Lots</th>
                <th className="px-4 py-3 text-right">Money Invested</th>
                <th className="px-4 py-3 text-right">Current Prem</th>
                <th className="px-4 py-3 text-right">Current P&L</th>
                <th className="px-4 py-3">Next Scheduled Action</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {loading ? (
                <tr>
                  <td colSpan={14} className="px-4 py-8 text-center text-slate-600">
                    Loading positions...
                  </td>
                </tr>
              ) : positions.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-10 text-center text-slate-600">
                    No open positions right now.
                  </td>
                </tr>
              ) : (
                positions.map((p) => {
                  const isS0920 =
                    p.exitTimeIst === '09:20' ||
                    (p.entryOrderId || '').startsWith('LIVE_ENTRY:SENSEX_0920');
                  const accountLabel =
                    p.mode === 'PAPER'
                      ? 'PAPER'
                      : isS0920
                      ? s0920ClientId || 'SENSEX 09:20'
                      : mainClientId || 'MAIN';
                  const moneyInvested = p.quantity * p.entryPremium;

                  return (
                    <tr key={p.id} className="hover:bg-[#f0f9ff]/60 transition-colors">
                      <td className="px-4 py-3 font-bold text-slate-950">
                        <div>{p.index}</div>
                        <div className="text-[10px] font-mono font-semibold text-slate-600">
                          Exit {p.exitTimeIst || '09:16'} IST
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-950">{p.contractSymbol}</div>
                        <div className="text-[10px] font-mono font-semibold text-slate-600 mt-0.5">
                          Client ID: <span className="text-slate-900">{accountLabel}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <OptionBadge type={p.optionType} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-950">{p.strike}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">{p.expiry}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-950">₹{p.entryPremium.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-950">{p.quantity}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-950">{p.lots}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-950">
                        {formatInr(moneyInvested)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-950">₹{p.currentPremium.toFixed(2)}</td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold ${
                          p.unrealizedPnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {formatInr(p.unrealizedPnl, true)} ({formatPct(p.unrealizedPnlPct)})
                      </td>
                      <td className="px-4 py-3 text-slate-700 max-w-[240px]">{p.nextScheduledAction}</td>
                      <td className="px-4 py-3">
                        <StateBadge state={p.state} />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleExitTick(p.id)}
                          className="ob-btn-primary py-1 px-2.5 text-[11px]"
                        >
                          Send Exit Tick
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Paper Trading Execution Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handlePaperEntry} className="ob-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-950">Paper 15:20 Entry Tester</h3>
            <span className="text-[11px] font-mono font-semibold text-slate-700 bg-[#f0f9ff] border border-sky-200 px-2 py-0.5 rounded">
              PAPER MODE
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Index</span>
              <select
                value={simIndex}
                onChange={(e) => setSimIndex(e.target.value as IndexSymbol)}
                className="ob-input"
              >
                <option value="NIFTY">NIFTY</option>
                <option value="SENSEX">SENSEX</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Trading Date</span>
              <input
                type="date"
                value={simDate}
                onChange={(e) => setSimDate(e.target.value)}
                className="ob-input font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Option Premium (₹)</span>
              <input
                type="number"
                step="0.05"
                placeholder="e.g. 150.00"
                value={simPrem}
                onChange={(e) => setSimPrem(e.target.value)}
                className="ob-input font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">09:15 Open</span>
              <input
                type="number"
                step="0.05"
                placeholder="Enter 09:15 open"
                value={simOpen}
                onChange={(e) => setSimOpen(e.target.value)}
                className="ob-input font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">15:19 Close</span>
              <input
                type="number"
                step="0.05"
                placeholder="Enter 15:19 close"
                value={simClose}
                onChange={(e) => setSimClose(e.target.value)}
                className="ob-input font-mono"
              />
            </label>
            <div className="flex items-end">
              <button type="submit" className="ob-btn-primary w-full">
                <Play className="w-3.5 h-3.5" /> Execute Entry
              </button>
            </div>
          </div>
        </form>

        <div className="ob-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-950">Next-Day Exit Tick Tester</h3>
            <span className="text-[11px] text-slate-600">Click "Send Exit Tick" on an open position</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Next Date</span>
              <input
                type="date"
                value={exitDate}
                onChange={(e) => setExitDate(e.target.value)}
                className="ob-input font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Time (IST)</span>
              <input
                type="text"
                value={exitTime}
                onChange={(e) => setExitTime(e.target.value)}
                className="ob-input font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Market Premium (₹)</span>
              <input
                type="number"
                step="0.05"
                placeholder="Enter LTP"
                value={exitPremium}
                onChange={(e) => setExitPremium(e.target.value)}
                className="ob-input font-mono"
              />
            </label>
            <label className="flex items-center gap-2 pt-5 cursor-pointer text-slate-800">
              <input
                type="checkbox"
                checked={isOpening0915}
                onChange={(e) => setIsOpening0915(e.target.checked)}
              />
              <span>09:15 Open Tick</span>
            </label>
          </div>
          <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-slate-700" />
            Stop-loss is disabled. All open overnight positions exit at 09:16 IST.
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="ob-card p-4">
        <h3 className="text-sm font-bold text-slate-950 mb-3">Recent Orders ({orders.length})</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
          {orders.length === 0 ? (
            <div className="text-slate-600">No orders submitted yet.</div>
          ) : (
            orders.slice(0, 15).map((o) => (
              <div key={String(o.id)} className="ob-subcard flex items-center justify-between p-2.5">
                <div>
                  <span className="font-bold text-slate-950">{String(o.side)}</span>{' '}
                  <span className="font-mono font-semibold text-slate-950">{String(o.contractSymbol)}</span>
                  <div className="text-[11px] text-slate-600">{String(o.reason || '')}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-slate-950 font-semibold">
                    {String(o.filledQuantity)}/{String(o.quantity)} @ ₹
                    {o.averagePrice != null ? Number(o.averagePrice).toFixed(2) : '—'}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold">{String(o.status)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
