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
  ['Stop-loss', 'Disabled (None)'],
  ['Morning prep', '09:15 IST (sync live feed only)'],
  ['Mandatory exit', '09:16 IST (NIFTY & SENSEX)'],
  ['SENSEX 09:20 exit', '09:20 IST (independent SENSEX leg)'],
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
  const [instruments, setInstruments] = useState<
    Awaited<ReturnType<typeof api.getSettings>>['instruments'] | null
  >(null);

  const [totalCapital, setTotalCapital] = useState(1_000_000);
  const [startingCapital, setStartingCapital] = useState(1_000_000);
  const [niftyPct, setNiftyPct] = useState(20);
  const [sensexPct, setSensexPct] = useState(20);
  const [sensex0920Pct, setSensex0920Pct] = useState(0);
  const [sizingMode, setSizingMode] = useState<SizingMode>('COMPOUNDING');
  const [tradingMode, setTradingMode] = useState<TradingMode>('PAPER');
  const [liveConfirmed, setLiveConfirmed] = useState(false);
  const [niftyEnabled, setNiftyEnabled] = useState(true);
  const [sensexEnabled, setSensexEnabled] = useState(true);
  const [sensex0920Enabled, setSensex0920Enabled] = useState(true);
  const [brokerage, setBrokerage] = useState(20);

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [zebuStatus, setZebuStatus] = useState<
    Awaited<ReturnType<typeof api.getZebuStatus>> | null
  >(null);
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
    setSensex0920Pct(res.settings.sensex0920AllocationPct ?? 0);
    setSizingMode(res.settings.sizingMode);
    setTradingMode(res.settings.tradingMode);
    setLiveConfirmed(res.settings.liveTradingConfirmed);
    setNiftyEnabled(res.settings.niftyEnabled);
    setSensexEnabled(res.settings.sensexEnabled);
    setSensex0920Enabled(res.settings.sensex0920Enabled ?? true);
    setBrokerage(res.settings.brokeragePerLotPerOrder);
  };

  useEffect(() => {
    loadSettings().catch((e) => setFeedback({ type: 'err', text: e.message }));
    api.getZebuStatus().then(setZebuStatus).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (totalCapital >= 10_000 && niftyPct + sensexPct <= 100 && sensex0920Pct <= 100) {
        api
          .previewSettings({
            totalCapital,
            startingCapital,
            niftyAllocationPct: niftyPct,
            sensexAllocationPct: sensexPct,
            sensex0920AllocationPct: sensex0920Pct,
            sizingMode,
            niftyEnabled,
            sensexEnabled,
            sensex0920Enabled,
          })
          .then((r) => setPreview(r.preview))
          .catch(() => {});
      }
    }, 200);
    return () => clearTimeout(t);
  }, [
    totalCapital,
    startingCapital,
    niftyPct,
    sensexPct,
    sensex0920Pct,
    sizingMode,
    niftyEnabled,
    sensexEnabled,
    sensex0920Enabled,
  ]);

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
      setZPassword('');
      setZApiSecret('');
      setZTotp('');
      const st = await api.getZebuStatus();
      setZebuStatus(st);
      await loadSettings();
      setFeedback({
        type: 'ok',
        text: `Connected Zebu MYNT (${st.clientId}). Session encrypted in PostgreSQL until 06:00 AM IST.`,
      });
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
      await loadSettings();
      setFeedback({ type: 'ok', text: 'Disconnected Zebu MYNT session and NorenWSTP WebSocket.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setZBusy(false);
    }
  };

  const handleSyncMarginToCapital = async () => {
    try {
      const lim = await api.getZebuLimits();
      const avail = Math.floor(lim.availableMargin);
      setTotalCapital(avail);
      setStartingCapital(avail);
      setFeedback({
        type: 'ok',
        text: `Loaded live Zebu available margin (${formatInr(avail)}) into Capital. Click "Save Settings Snapshot" to apply.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (niftyPct + sensexPct > 100) {
      setFeedback({
        type: 'err',
        text: 'Combined NIFTY + SENSEX allocation on main account cannot exceed 100%.',
      });
      return;
    }
    if (sensex0920Pct < 0 || sensex0920Pct > 100) {
      setFeedback({
        type: 'err',
        text: 'Overnight SENSEX 09:20 allocation must be between 0% and 100% of its dedicated account margin.',
      });
      return;
    }
    setSaving(true);
    try {
      const res = await api.saveSettings({
        totalCapital,
        startingCapital,
        niftyAllocationPct: niftyPct,
        sensexAllocationPct: sensexPct,
        sensex0920AllocationPct: sensex0920Pct,
        sizingMode,
        tradingMode,
        liveTradingConfirmed: liveConfirmed,
        niftyEnabled,
        sensexEnabled,
        sensex0920Enabled,
        brokeragePerLotPerOrder: brokerage,
      });
      setFeedback({
        type: 'ok',
        text: `Settings v${res.version} saved at ${new Date(res.settings.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.`,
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
          <h1 className="text-2xl font-bold text-slate-950">Strategy, Broker & Execution Settings</h1>
          <p className="text-sm text-slate-600">
            Connect Zebu MYNT QuickAuth, configure capital allocation, and manage execution controls
          </p>
        </div>
        {settings && (
          <div className="text-xs font-mono text-slate-700 bg-white border border-sky-200 px-3 py-1.5 rounded-lg">
            Active Snapshot: <strong className="text-slate-950">v{settings.version}</strong> · Saved{' '}
            {new Date(settings.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Zebu MYNT QuickAuth Connection Panel */}
      <div className="ob-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-950">
              Zebu MYNT Live Broker Connection (QuickAuth + NorenWSTP)
            </h2>
            <p className="text-xs text-slate-600">
              Credentials & sessions are Fernet-encrypted in PostgreSQL (auto-expires 06:00 AM IST). Zero secrets stored in browser.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono font-semibold">
            <span
              className={`px-2.5 py-1 rounded-full border ${
                zebuStatus?.connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              REST: {zebuStatus?.connected ? `Connected (${zebuStatus.clientId})` : 'Disconnected'}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full border ${
                zebuStatus?.wsConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              NorenWSTP: {zebuStatus?.wsConnected ? 'Live' : 'Offline'}
            </span>
          </div>
        </div>

        {zebuStatus?.connected ? (
          <div className="ob-subcard flex flex-wrap items-center justify-between gap-4 p-4 text-xs">
            <div className="space-y-1 font-mono">
              <div className="text-slate-950">
                Available Margin:{' '}
                <strong className="text-emerald-700">
                  {zebuStatus.availableMargin != null
                    ? formatInr(zebuStatus.availableMargin)
                    : 'Click Sync Margin'}
                </strong>
              </div>
              <div className="text-slate-600">
                Auto-Expires:{' '}
                {zebuStatus.expiresAtUtc
                  ? `${new Date(zebuStatus.expiresAtUtc).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`
                  : '06:00 AM IST'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSyncMarginToCapital}
                className="ob-btn-secondary"
              >
                Sync Live Margin to Capital
              </button>
              <button
                type="button"
                onClick={handleZebuDisconnect}
                disabled={zBusy}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Disconnect Zebu MYNT
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <input
              type="text"
              placeholder="Client ID (uid)"
              value={zClientId}
              onChange={(e) => setZClientId(e.target.value)}
              className="ob-input font-mono"
            />
            <input
              type="password"
              placeholder="Password"
              value={zPassword}
              onChange={(e) => setZPassword(e.target.value)}
              className="ob-input"
            />
            <input
              type="text"
              placeholder="Vendor Code (vc)"
              value={zVendorCode}
              onChange={(e) => setZVendorCode(e.target.value)}
              className="ob-input font-mono"
            />
            <input
              type="password"
              placeholder="API Secret"
              value={zApiSecret}
              onChange={(e) => setZApiSecret(e.target.value)}
              className="ob-input"
            />
            <input
              type="password"
              placeholder="6-digit OTP or Base32 TOTP"
              value={zTotp}
              onChange={(e) => setZTotp(e.target.value)}
              className="ob-input font-mono"
            />
            <button
              type="button"
              onClick={handleZebuConnect}
              disabled={zBusy || !zClientId || !zPassword || !zVendorCode || !zApiSecret || !zTotp}
              className="ob-btn-primary"
            >
              {zBusy ? 'Connecting...' : 'Connect QuickAuth'}
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Capital Configuration + Live Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 ob-card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-950">1. Capital & Position Sizing Configuration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1.5">
                <span className="text-slate-700 font-semibold">Total Account Capital (₹)</span>
                <input
                  type="number"
                  min={10000}
                  step={10000}
                  value={totalCapital}
                  onChange={(e) => setTotalCapital(Number(e.target.value))}
                  className="ob-input font-mono text-sm font-semibold"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-slate-700 font-semibold">Starting Capital (Fixed Premium Mode)</span>
                <input
                  type="number"
                  min={10000}
                  step={10000}
                  value={startingCapital}
                  onChange={(e) => setStartingCapital(Number(e.target.value))}
                  className="ob-input font-mono text-sm font-semibold"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-slate-700 font-semibold">NIFTY Allocation (%) — Default 20%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={niftyPct}
                  onChange={(e) => setNiftyPct(Number(e.target.value))}
                  className="ob-input font-mono text-sm font-semibold"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-slate-700 font-semibold">SENSEX Allocation (%) — Exit 09:16 IST</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={sensexPct}
                  onChange={(e) => setSensexPct(Number(e.target.value))}
                  className="ob-input font-mono text-sm font-semibold"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-slate-700 font-semibold">
                  Overnight SENSEX 09:20 (% of dedicated account margin)
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={sensex0920Pct}
                  onChange={(e) => setSensex0920Pct(Number(e.target.value))}
                  className="ob-input font-mono text-sm font-semibold"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-slate-700 font-semibold">Position Sizing Mode</span>
                <select
                  value={sizingMode}
                  onChange={(e) => setSizingMode(e.target.value as SizingMode)}
                  className="ob-input text-sm"
                >
                  <option value="COMPOUNDING">COMPOUNDING (% of current available capital)</option>
                  <option value="FIXED_PREMIUM">FIXED PREMIUM (% of starting capital)</option>
                </select>
              </label>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-900 font-medium">
                  <input
                    type="checkbox"
                    checked={niftyEnabled}
                    onChange={(e) => setNiftyEnabled(e.target.checked)}
                  />
                  Enable NIFTY (09:16)
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-900 font-medium">
                  <input
                    type="checkbox"
                    checked={sensexEnabled}
                    onChange={(e) => setSensexEnabled(e.target.checked)}
                  />
                  Enable SENSEX (09:16)
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-900 font-medium">
                  <input
                    type="checkbox"
                    checked={sensex0920Enabled}
                    onChange={(e) => setSensex0920Enabled(e.target.checked)}
                  />
                  Enable SENSEX 09:20 (09:20 Exit)
                </label>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
              <div className="ob-subcard p-3">
                <div className="text-slate-600">Combined Allocation</div>
                <div className={`font-mono text-base font-bold mt-1 ${combinedPct > 100 ? 'text-red-600' : 'text-slate-950'}`}>
                  {combinedPct}% ({formatInr(preview?.combinedAllocationAmount)})
                </div>
              </div>
              <div className="ob-subcard p-3">
                <div className="text-slate-600">Unused Capital Reserve</div>
                <div className="font-mono text-base font-bold text-emerald-700 mt-1">
                  {unusedPct}% ({formatInr(preview?.unusedCapitalAmount)})
                </div>
              </div>
              <div className="ob-subcard p-3">
                <div className="text-slate-600">Cross-Index Transfer</div>
                <div className="font-mono text-base font-bold text-slate-950 mt-1">Disabled</div>
              </div>
            </div>
          </div>

          {/* Live Pre-Save Allocation Preview */}
          <div className="ob-card p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-950">Pre-Save Allocation Preview</h3>
            {preview ? (
              <div className="space-y-3 text-xs">
                {(
                  [
                    { key: 'nifty', label: 'NIFTY (Exit 09:16)' },
                    { key: 'sensex', label: 'SENSEX (Exit 09:16)' },
                    { key: 'sensex0920', label: 'SENSEX 09:20 (Exit 09:20)' },
                  ] as const
                ).map(({ key, label }) => {
                  const row = preview[key];
                  if (!row) return null;
                  return (
                    <div key={key} className="ob-subcard p-3 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-slate-950">
                        <span>{label}</span>
                        <span className="font-mono text-emerald-700">{row.affordableLots} lots</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Allocation:</span>
                        <span className="font-mono font-semibold text-slate-950">{formatInr(row.allocationAmount)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Ref Premium × Lot ({row.lotSize}):</span>
                        <span className="font-mono font-semibold text-slate-950">
                          ₹{row.samplePremium.toFixed(2)} = {formatInr(row.costPerLot)}/lot
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Total Qty / Est. Invested:</span>
                        <span className="font-mono font-semibold text-slate-950">
                          {row.totalQuantity} / {formatInr(row.estimatedInvested)}
                        </span>
                      </div>
                      {row.skipReason && (
                        <div className="text-red-600 text-[11px] font-medium pt-1">{row.skipReason}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-600">Calculating preview...</div>
            )}
          </div>
        </div>

        {/* 2. Strategy Rules & 3. Instruments */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="ob-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-950">2. Strategy Configuration</h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 bg-[#f0f9ff] border border-sky-200 px-2.5 py-0.5 rounded-full">
                <Lock className="w-3 h-3" /> Protected Rules
              </span>
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-sky-100">
                {STRATEGY_PARAMS_TABLE.map(([param, val]) => (
                  <tr key={param}>
                    <td className="py-2 text-slate-600">{param}</td>
                    <td className="py-2 text-right font-mono font-semibold text-slate-950">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ob-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-950">3. Instrument Configuration</h2>
              <button
                type="button"
                onClick={handleSyncInstruments}
                disabled={syncing}
                className="ob-btn-secondary"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> Sync Master
              </button>
            </div>
            {instruments && (
              <div className="space-y-3 text-xs">
                {(['NIFTY', 'SENSEX'] as const).map((ix) => {
                  const info = instruments[ix];
                  return (
                    <div key={ix} className="ob-subcard p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-950">
                          {ix} ({info.exchange})
                        </span>
                        <span className="font-mono font-bold text-slate-950">Official Lot: {info.lotSize}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Next Eligible Weekly Expiry:</span>
                        <span className="font-mono font-semibold text-slate-950">{info.selectedExpiry || '—'}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Upcoming Expiries:</span>
                        <span className="font-mono text-slate-800">
                          {info.availableExpiries.slice(0, 3).join(', ')}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Active Contract:</span>
                        <span className="font-mono text-slate-950">{info.contractSymbol || 'Pending 15:20 signal'}</span>
                      </div>
                    </div>
                  );
                })}
                <div className="text-[11px] text-slate-600">
                  Master Sync: {instruments.synced ? 'Synced' : 'Not Synced'} · {instruments.totalContracts} active contracts
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4. Execution & 5. Charges */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="ob-card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-950">4. Execution & Mode Configuration</h2>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setTradingMode('PAPER')}
                className={`flex-1 py-2.5 rounded-lg font-bold border transition-all ${
                  tradingMode === 'PAPER'
                    ? 'bg-slate-950 border-slate-950 text-white'
                    : 'bg-white border-sky-200 text-slate-700 hover:bg-[#f0f9ff]'
                }`}
              >
                PAPER TRADING (Default)
              </button>
              <button
                type="button"
                onClick={() => setTradingMode('LIVE')}
                className={`flex-1 py-2.5 rounded-lg font-bold border transition-all ${
                  tradingMode === 'LIVE'
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'bg-white border-sky-200 text-slate-700 hover:bg-[#f0f9ff]'
                }`}
              >
                LIVE TRADING
              </button>
            </div>

            {tradingMode === 'LIVE' && (
              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveConfirmed}
                  onChange={(e) => setLiveConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I explicitly confirm enabling Live Trading with real capital and acknowledge all broker/reconciliation checks must pass.
                </span>
              </label>
            )}

            {liveEligibility && (
              <div className="space-y-1.5 text-xs">
                <div className="text-slate-700 font-semibold">Live Trading Safety Gate:</div>
                {liveEligibility.checks.map((c) => (
                  <div key={c.key} className="flex items-center justify-between py-1">
                    <span className="inline-flex items-center gap-1.5 text-slate-900">
                      {c.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-red-600" />
                      )}
                      {c.label}
                    </span>
                    <span className="text-[11px] text-slate-600">{c.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ob-card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-950">5. Brokerage & Statutory Charges</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">Brokerage / Lot / Order (₹)</span>
                <input
                  type="number"
                  value={brokerage}
                  onChange={(e) => setBrokerage(Number(e.target.value))}
                  className="ob-input font-mono font-semibold"
                />
              </label>
              <div className="space-y-1">
                <span className="text-slate-600 font-medium">Timezone</span>
                <div className="ob-subcard px-3 py-2 font-mono font-semibold text-slate-950">
                  Asia/Kolkata (IST)
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
              <div>STT (Sell): <span className="font-mono font-semibold text-slate-950">0.10%</span></div>
              <div>NSE Exchange: <span className="font-mono font-semibold text-slate-950">0.03503%</span></div>
              <div>BSE Exchange: <span className="font-mono font-semibold text-slate-950">0.03250%</span></div>
              <div>SEBI Turnover: <span className="font-mono font-semibold text-slate-950">0.0001%</span></div>
              <div>Stamp Duty (Buy): <span className="font-mono font-semibold text-slate-950">0.003%</span></div>
              <div>GST: <span className="font-mono font-semibold text-slate-950">18% on Brok+Exch+SEBI</span></div>
            </div>
            <div className="text-[11px] text-slate-600 flex items-start gap-2 pt-2">
              <ShieldAlert className="w-4 h-4 text-slate-900 shrink-0" />
              Entry and exit charges are computed separately.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button type="submit" disabled={saving} className="ob-btn-primary px-6 py-2.5 text-sm">
            <Save className="w-4 h-4" /> {saving ? 'Validating & Saving...' : 'Save Settings Snapshot'}
          </button>
        </div>
      </form>

      {/* Versioned Snapshots History */}
      <div className="ob-card p-5">
        <h3 className="text-sm font-bold text-slate-950 mb-3 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-900" /> Saved Settings Version History
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-700 border-b border-sky-200 bg-[#f0f9ff]">
              <tr>
                <th className="py-2 px-3">Version</th>
                <th className="py-2 px-3">Saved Timestamp (IST)</th>
                <th className="py-2 px-3 text-right">Capital</th>
                <th className="py-2 px-3 text-right">NIFTY %</th>
                <th className="py-2 px-3 text-right">SENSEX %</th>
                <th className="py-2 px-3">Sizing</th>
                <th className="py-2 px-3">Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100 font-mono text-slate-950">
              {versions.map((v) => (
                <tr key={v.id} className="hover:bg-[#f0f9ff]/50">
                  <td className="py-2 px-3 font-bold">v{v.version}</td>
                  <td className="py-2 px-3 text-slate-700">
                    {new Date(v.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </td>
                  <td className="py-2 px-3 text-right font-semibold">{formatInr(v.snapshot.totalCapital)}</td>
                  <td className="py-2 px-3 text-right">{v.snapshot.niftyAllocationPct}%</td>
                  <td className="py-2 px-3 text-right">{v.snapshot.sensexAllocationPct}%</td>
                  <td className="py-2 px-3">{v.snapshot.sizingMode}</td>
                  <td className="py-2 px-3 font-semibold">{v.snapshot.tradingMode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
