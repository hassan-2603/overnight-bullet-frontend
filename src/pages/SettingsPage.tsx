import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  History,
  Lock,
  RefreshCw,
  Save,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import {
  AllocationPreview,
  SizingMode,
  StrategySettingsDTO,
  TradingMode,
} from '../shared/types';
import { formatInr } from '../utils/format';

const STRATEGY_PARAMS_TABLE = [
  ['Evaluation time', '15:20 IST'],
  ['Reference opening', '09:15 IST'],
  ['Reference closing', '15:19 IST'],
  ['NIFTY ATM interval', '50'],
  ['SENSEX ATM interval', '100'],
  ['Stop-loss', '30% of original entry premium'],
  ['SL activation', 'Next trading day 09:15 IST'],
  ['Gap-down exit', '09:15 IST (at market if open ≤ SL)'],
  ['Mandatory exit', '09:16 IST (at market)'],
  ['Holding', 'Overnight'],
  ['Target / Trailing SL / BE', 'None'],
];

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<StrategySettingsDTO | null>(null);
  const [preview, setPreview] = useState<AllocationPreview | null>(null);
  const [liveEligibility, setLiveEligibility] = useState<{
    eligible: boolean;
    checks: Array<{ key: string; label: string; passed: boolean; message: string }>;
  } | null>(null);
  const [versions, setVersions] = useState<
    Array<{ id: string; version: number; snapshot: StrategySettingsDTO; savedAt: string }>
  >([]);
  const [instruments, setInstruments] = useState<Awaited<ReturnType<typeof api.getSettings>>['instruments'] | null>(null);

  // Editable form state
  const [totalCapital, setTotalCapital] = useState(1_000_000);
  const [startingCapital, setStartingCapital] = useState(1_000_000);
  const [niftyPct, setNiftyPct] = useState(20);
  const [sensexPct, setSensexPct] = useState(20);
  const [sizingMode, setSizingMode] = useState<SizingMode>('COMPOUNDING');
  const [tradingMode, setTradingMode] = useState<TradingMode>('PAPER');
  const [liveConfirmed, setLiveConfirmed] = useState(false);
  const [niftyEnabled, setNiftyEnabled] = useState(true);
  const [sensexEnabled, setSensexEnabled] = useState(true);
  const [brokerage, setBrokerage] = useState(20);

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Zebu MYNT QuickAuth state (zero secrets persisted in browser/localStorage)
  const [zebuStatus, setZebuStatus] = useState<Awaited<ReturnType<typeof api.getZebuStatus>> | null>(null);
  const [zClientId, setZClientId] = useState('');
  const [zPassword, setZPassword] = useState('');
  const [zVendorCode, setZVendorCode] = useState('');
  const [zApiSecret, setZApiSecret] = useState('');
  const [zTotp, setZTotp] = useState('');
  const [zBusy, setZBusy] = useState(false);

  const loadSettings = async () => {
    const res = await api.getSettings();
    setSettings(res.settings);
    setPreview(res.preview);
    setLiveEligibility(res.liveEligibility);
    setVersions(res.versions);
    setInstruments(res.instruments);

    setTotalCapital(res.settings.totalCapital);
    setStartingCapital(res.settings.startingCapital);
    setNiftyPct(res.settings.niftyAllocationPct);
    setSensexPct(res.settings.sensexAllocationPct);
    setSizingMode(res.settings.sizingMode);
    setTradingMode(res.settings.tradingMode);
    setLiveConfirmed(res.settings.liveTradingConfirmed);
    setNiftyEnabled(res.settings.niftyEnabled);
    setSensexEnabled(res.settings.sensexEnabled);
    setBrokerage(res.settings.brokeragePerLotPerOrder);
  };

  useEffect(() => {
    loadSettings().catch((e) => setFeedback({ type: 'err', text: e.message }));
    api.getZebuStatus().then(setZebuStatus).catch(() => {});
  }, []);

  const handleZebuConnect = async () => {
    setFeedback(null);
    setZBusy(true);
    try {
      await api.connectZebu({
        clientId: zClientId,
        password: zPassword,
        vendorCode: zVendorCode,
        apiSecret: zApiSecret,
        totpOrSecret: zTotp,
      });
      // Immediately clear sensitive inputs from memory
      setZPassword('');
      setZApiSecret('');
      setZTotp('');
      const st = await api.getZebuStatus();
      setZebuStatus(st);
      setFeedback({ type: 'ok', text: `Connected Zebu MYNT (${st.clientId}). Session encrypted in PostgreSQL until 06:00 AM IST.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setZBusy(false);
    }
  };

  const handleZebuDisconnect = async () => {
    setZBusy(true);
    try {
      await api.disconnectZebu();
      const st = await api.getZebuStatus();
      setZebuStatus(st);
      setFeedback({ type: 'ok', text: 'Disconnected Zebu MYNT session and NorenWSTP WebSocket.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setZBusy(false);
    }
  };

  // Recompute live allocation & affordable lots preview whenever capital/allocation inputs change
  useEffect(() => {
    const t = setTimeout(() => {
      if (totalCapital >= 10_000 && niftyPct + sensexPct <= 100) {
        api
          .previewSettings({
            totalCapital,
            startingCapital,
            niftyAllocationPct: niftyPct,
            sensexAllocationPct: sensexPct,
            sizingMode,
            niftyEnabled,
            sensexEnabled,
          })
          .then((r) => setPreview(r.preview))
          .catch(() => {});
      }
    }, 200);
    return () => clearTimeout(t);
  }, [totalCapital, startingCapital, niftyPct, sensexPct, sizingMode, niftyEnabled, sensexEnabled]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (niftyPct + sensexPct > 100) {
      setFeedback({ type: 'err', text: 'Combined NIFTY + SENSEX allocation cannot exceed 100%.' });
      return;
    }
    setSaving(true);
    try {
      const res = await api.saveSettings({
        totalCapital,
        startingCapital,
        niftyAllocationPct: niftyPct,
        sensexAllocationPct: sensexPct,
        sizingMode,
        tradingMode,
        liveTradingConfirmed: liveConfirmed,
        niftyEnabled,
        sensexEnabled,
        brokeragePerLotPerOrder: brokerage,
      });
      setFeedback({
        type: 'ok',
        text: `Settings v${res.version} saved at ${new Date(res.settings.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST. Applied to next eligible strategy session.`,
      });
      await loadSettings();
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncInstruments = async () => {
    setSyncing(true);
    try {
      await api.syncInstruments();
      await loadSettings();
      setFeedback({ type: 'ok', text: 'Instrument master and weekly expiry calendar synchronized.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSyncing(false);
    }
  };

  const combinedPct = niftyPct + sensexPct;
  const unusedPct = Math.max(0, 100 - combinedPct);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Strategy & Execution Settings</h1>
          <p className="text-sm text-slate-400">
            Configure capital allocation, position sizing, instrument synchronization, and execution controls
          </p>
        </div>
        {settings && (
          <div className="text-xs font-mono text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg">
            Active Snapshot: <span className="text-cyan-300">v{settings.version}</span> · Saved{' '}
            {new Date(settings.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-xs border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Capital Configuration + Live Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
            <h2 className="text-base font-bold text-white">1. Capital & Position Sizing Configuration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1.5">
                <span className="text-slate-300 font-medium">Total Account Capital (₹)</span>
                <input
                  type="number"
                  min={10000}
                  step={10000}
                  value={totalCapital}
                  onChange={(e) => setTotalCapital(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white font-mono text-sm"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-slate-300 font-medium">Starting Capital (for Fixed Premium Mode)</span>
                <input
                  type="number"
                  min={10000}
                  step={10000}
                  value={startingCapital}
                  onChange={(e) => setStartingCapital(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white font-mono text-sm"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-slate-300 font-medium">NIFTY Allocation (%) — Default 20%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={niftyPct}
                  onChange={(e) => setNiftyPct(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white font-mono text-sm"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-slate-300 font-medium">SENSEX Allocation (%) — Default 20%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={sensexPct}
                  onChange={(e) => setSensexPct(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white font-mono text-sm"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-slate-300 font-medium">Position Sizing Mode</span>
                <select
                  value={sizingMode}
                  onChange={(e) => setSizingMode(e.target.value as SizingMode)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white text-sm"
                >
                  <option value="COMPOUNDING">COMPOUNDING (% of current available capital)</option>
                  <option value="FIXED_PREMIUM">FIXED PREMIUM (% of starting capital)</option>
                </select>
              </label>

              <div className="flex items-end gap-4 pb-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={niftyEnabled}
                    onChange={(e) => setNiftyEnabled(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900"
                  />
                  Enable NIFTY
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={sensexEnabled}
                    onChange={(e) => setSensexEnabled(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900"
                  />
                  Enable SENSEX
                </label>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
              <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
                <div className="text-slate-400">Combined Allocation</div>
                <div className={`font-mono text-base font-bold mt-1 ${combinedPct > 100 ? 'text-rose-400' : 'text-cyan-300'}`}>
                  {combinedPct}% ({formatInr(preview?.combinedAllocationAmount)})
                </div>
              </div>
              <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
                <div className="text-slate-400">Unused Capital Reserve</div>
                <div className="font-mono text-base font-bold text-slate-200 mt-1">
                  {unusedPct}% ({formatInr(preview?.unusedCapitalAmount)})
                </div>
              </div>
              <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
                <div className="text-slate-400">Cross-Index Transfer</div>
                <div className="font-mono text-base font-bold text-amber-300 mt-1">Disabled</div>
              </div>
            </div>
          </div>

          {/* Live Affordable Lots Preview */}
          <div className="rounded-xl border border-cyan-500/30 bg-[#0d1424] p-5 space-y-4">
            <h3 className="text-sm font-bold text-cyan-300">Live Pre-Save Allocation Preview</h3>
            {preview ? (
              <div className="space-y-3 text-xs">
                {(['nifty', 'sensex'] as const).map((k) => {
                  const row = preview[k];
                  return (
                    <div key={k} className="rounded-lg bg-slate-900/80 border border-slate-800 p-3 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-white">
                        <span>{k.toUpperCase()}</span>
                        <span className="font-mono text-cyan-300">{row.affordableLots} lots</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Allocation:</span>
                        <span className="font-mono text-slate-200">{formatInr(row.allocationAmount)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Ref Premium × Lot ({row.lotSize}):</span>
                        <span className="font-mono text-slate-200">
                          ₹{row.samplePremium.toFixed(2)} = {formatInr(row.costPerLot)}/lot
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Total Qty / Est. Invested:</span>
                        <span className="font-mono text-slate-200">
                          {row.totalQuantity} / {formatInr(row.estimatedInvested)}
                        </span>
                      </div>
                      {row.skipReason && (
                        <div className="text-amber-300 text-[11px] pt-1">{row.skipReason}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-400">Calculating preview...</div>
            )}
          </div>
        </div>

        {/* 2. Strategy Rules (Locked) & 3. Instruments */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-white">2. Strategy Configuration</h2>
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                <Lock className="w-3 h-3" /> Protected Rules
              </span>
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-800/80">
                {STRATEGY_PARAMS_TABLE.map(([param, val]) => (
                  <tr key={param}>
                    <td className="py-2 text-slate-400">{param}</td>
                    <td className="py-2 text-right font-mono text-slate-100">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">3. Instrument Configuration</h2>
              <button
                type="button"
                onClick={handleSyncInstruments}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> Sync Master
              </button>
            </div>
            {instruments && (
              <div className="space-y-3 text-xs">
                {(['NIFTY', 'SENSEX'] as const).map((ix) => {
                  const info = instruments[ix];
                  return (
                    <div key={ix} className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">
                          {ix} ({info.exchange})
                        </span>
                        <span className="font-mono text-cyan-300">Official Lot: {info.lotSize}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Next Eligible Weekly Expiry:</span>
                        <span className="font-mono text-slate-100">{info.selectedExpiry || '—'}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Upcoming Expiries:</span>
                        <span className="font-mono text-slate-300">
                          {info.availableExpiries.slice(0, 3).join(', ')}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Active Contract:</span>
                        <span className="font-mono text-slate-200">{info.contractSymbol || 'Pending 15:20 signal'}</span>
                      </div>
                    </div>
                  );
                })}
                <div className="text-[11px] text-slate-400">
                  Master Sync: {instruments.synced ? 'Synced' : 'Not Synced'} · {instruments.totalContracts} active contracts
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4. Execution Configuration & 5. Charges Configuration */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
            <h2 className="text-base font-bold text-white">4. Execution & Mode Configuration</h2>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setTradingMode('PAPER')}
                className={`flex-1 py-2.5 rounded-lg font-semibold border ${
                  tradingMode === 'PAPER'
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                PAPER TRADING (Default)
              </button>
              <button
                type="button"
                onClick={() => setTradingMode('LIVE')}
                className={`flex-1 py-2.5 rounded-lg font-semibold border ${
                  tradingMode === 'LIVE'
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                LIVE TRADING
              </button>
            </div>

            {tradingMode === 'LIVE' && (
              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveConfirmed}
                  onChange={(e) => setLiveConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I explicitly confirm enabling Live Trading with real capital and acknowledge all
                  broker/reconciliation checks must pass.
                </span>
              </label>
            )}

            {liveEligibility && (
              <div className="space-y-1.5 text-xs">
                <div className="text-slate-400 font-medium">Live Trading Safety Gate:</div>
                {liveEligibility.checks.map((c) => (
                  <div key={c.key} className="flex items-center justify-between py-1">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      {c.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      {c.label}
                    </span>
                    <span className="text-[11px] text-slate-400">{c.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
            <h2 className="text-base font-bold text-white">5. Brokerage & Statutory Charges</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Brokerage / Lot / Order (₹)</span>
                <input
                  type="number"
                  value={brokerage}
                  onChange={(e) => setBrokerage(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                />
              </label>
              <div className="space-y-1">
                <span className="text-slate-400">Timezone</span>
                <div className="bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-2 font-mono text-slate-200">
                  Asia/Kolkata (IST)
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 pt-1">
              <div>STT (Sell): <span className="font-mono text-slate-200">0.10%</span></div>
              <div>NSE Exchange: <span className="font-mono text-slate-200">0.03503%</span></div>
              <div>BSE Exchange: <span className="font-mono text-slate-200">0.03250%</span></div>
              <div>SEBI Turnover: <span className="font-mono text-slate-200">0.0001%</span></div>
              <div>Stamp Duty (Buy): <span className="font-mono text-slate-200">0.003%</span></div>
              <div>GST: <span className="font-mono text-slate-200">18% on Brok+Exch+SEBI</span></div>
            </div>
            <div className="text-[11px] text-slate-400 flex items-start gap-2 pt-2">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              Entry and exit charges are computed separately. Historical report analytics exclude slippage.
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-sm font-semibold shadow-lg shadow-cyan-500/20"
          >
            <Save className="w-4 h-4" /> {saving ? 'Validating & Saving...' : 'Save Settings Snapshot'}
          </button>
        </div>
      </form>

      {/* Zebu MYNT (QuickAuth + NorenWSTP) Broker Connection */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Zebu MYNT Live Broker Connection (QuickAuth + NorenWSTP)</h2>
            <p className="text-xs text-slate-400">
              Credentials & session tokens are Fernet-encrypted in PostgreSQL (expires 06:00 AM IST). Zero secrets stored in browser.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span
              className={`px-2.5 py-1 rounded-full border ${
                zebuStatus?.connected
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              REST: {zebuStatus?.connected ? `Connected (${zebuStatus.clientId})` : 'Disconnected'}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full border ${
                zebuStatus?.wsConnected
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              NorenWSTP: {zebuStatus?.wsConnected ? 'Live' : 'Offline'}
            </span>
          </div>
        </div>

        {zebuStatus?.connected ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-slate-900/70 border border-slate-800 p-4 text-xs">
            <div className="space-y-1 font-mono">
              <div>
                Available Margin:{' '}
                <strong className="text-emerald-400">
                  {zebuStatus.availableMargin != null ? formatInr(zebuStatus.availableMargin) : 'Loading...'}
                </strong>
              </div>
              <div className="text-slate-400">
                Auto-Expires:{' '}
                {zebuStatus.expiresAtUtc
                  ? `${new Date(zebuStatus.expiresAtUtc).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`
                  : '06:00 AM IST'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleZebuDisconnect}
              disabled={zBusy}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold"
            >
              Disconnect Zebu MYNT
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <input
              type="text"
              placeholder="Client ID (uid)"
              value={zClientId}
              onChange={(e) => setZClientId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
            <input
              type="password"
              placeholder="Password"
              value={zPassword}
              onChange={(e) => setZPassword(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
            <input
              type="text"
              placeholder="Vendor Code (vc)"
              value={zVendorCode}
              onChange={(e) => setZVendorCode(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
            <input
              type="password"
              placeholder="API Secret"
              value={zApiSecret}
              onChange={(e) => setZApiSecret(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
            <input
              type="password"
              placeholder="6-digit OTP or Base32 TOTP"
              value={zTotp}
              onChange={(e) => setZTotp(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
            />
            <button
              type="button"
              onClick={handleZebuConnect}
              disabled={zBusy || !zClientId || !zPassword || !zVendorCode || !zApiSecret || !zTotp}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold"
            >
              {zBusy ? 'Connecting...' : 'Connect QuickAuth'}
            </button>
          </div>
        )}
      </div>

      {/* Versioned Snapshots History */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <History className="w-4 h-4 text-cyan-400" /> Saved Settings Version History
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Version</th>
                <th className="py-2 pr-4">Saved Timestamp (IST)</th>
                <th className="py-2 pr-4 text-right">Capital</th>
                <th className="py-2 pr-4 text-right">NIFTY %</th>
                <th className="py-2 pr-4 text-right">SENSEX %</th>
                <th className="py-2 pr-4">Sizing</th>
                <th className="py-2">Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {versions.map((v) => (
                <tr key={v.id}>
                  <td className="py-2 pr-4 text-cyan-300">v{v.version}</td>
                  <td className="py-2 pr-4 text-slate-300">
                    {new Date(v.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </td>
                  <td className="py-2 pr-4 text-right">{formatInr(v.snapshot.totalCapital)}</td>
                  <td className="py-2 pr-4 text-right">{v.snapshot.niftyAllocationPct}%</td>
                  <td className="py-2 pr-4 text-right">{v.snapshot.sensexAllocationPct}%</td>
                  <td className="py-2 pr-4">{v.snapshot.sizingMode}</td>
                  <td className="py-2">{v.snapshot.tradingMode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
