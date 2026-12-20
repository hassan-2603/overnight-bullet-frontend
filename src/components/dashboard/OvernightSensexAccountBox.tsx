import React, { useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Save, ShieldCheck, Unplug } from 'lucide-react';
import { api, OvernightSensex0920BrokerState } from '../../services/api';
import { SizingMode } from '../../shared/types';
import { formatInr } from '../../utils/format';

interface OvernightSensexAccountBoxProps {
  onStateChange?: (state: OvernightSensex0920BrokerState) => void;
}

export const OvernightSensexAccountBox: React.FC<OvernightSensexAccountBoxProps> = ({
  onStateChange,
}) => {
  const [state, setState] = useState<OvernightSensex0920BrokerState | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshingMargin, setRefreshingMargin] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Login form state (zero localStorage)
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [factor2, setFactor2] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [vendorCode, setVendorCode] = useState('');
  const [apiSecret, setApiSecret] = useState('');

  // Dedicated Overnight SENSEX 09:20 capital & % sizing state
  const [allocPct, setAllocPct] = useState(0);
  const [sizingMode, setSizingMode] = useState<SizingMode>('COMPOUNDING');
  const [startingCapital, setStartingCapital] = useState(0);
  const [enabled, setEnabled] = useState(true);

  const applyState = (s: OvernightSensex0920BrokerState) => {
    setState(s);
    setAllocPct(s.allocation_pct ?? 0);
    setSizingMode(s.sizing_mode ?? 'COMPOUNDING');
    setStartingCapital(s.starting_capital ?? 0);
    setEnabled(s.enabled ?? true);
    onStateChange?.(s);
  };

  const loadState = async () => {
    try {
      const s = await api.getOvernightSensex0920State();
      applyState(s);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void loadState();
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.connectOvernightSensex0920Account({
        user_id: userId.trim(),
        password,
        factor2: factor2.trim() || undefined,
        totp_secret: totpSecret.trim() || undefined,
        vendor_code: vendorCode.trim(),
        api_secret: apiSecret,
      });
      applyState(res);
      setPassword('');
      setFactor2('');
      setTotpSecret('');
      setApiSecret('');
      setShowForm(false);
      setFeedback({
        type: 'ok',
        text: `Connected dedicated Zebu MYNT account (${res.broker_user_id_masked}) for Overnight SENSEX 09:20.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.disconnectOvernightSensex0920Account();
      applyState(res);
      setFeedback({
        type: 'ok',
        text: 'Disconnected Overnight SENSEX 09:20 account. Automation paused without closing open Zebu positions.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshMargin = async () => {
    setFeedback(null);
    setRefreshingMargin(true);
    try {
      const lim = await api.getOvernightSensex0920Limits();
      const s = await api.getOvernightSensex0920State();
      applyState(s);
      if (startingCapital <= 0 && lim.availableMargin > 0) {
        setStartingCapital(Math.floor(lim.availableMargin));
      }
      setFeedback({
        type: 'ok',
        text: `Refreshed live margin for ${s.broker_user_id_masked}: ${formatInr(lim.availableMargin)}.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setRefreshingMargin(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingConfig(true);
    try {
      const res = await api.saveOvernightSensex0920Config({
        allocation_pct: allocPct,
        sizing_mode: sizingMode,
        starting_capital: startingCapital,
        enabled,
      });
      applyState(res);
      setFeedback({
        type: 'ok',
        text: `Saved Overnight SENSEX 09:20 sizing: ${res.allocation_pct}% (${res.sizing_mode}) strictly in ${res.broker_user_id_masked || 'dedicated account'}.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingConfig(false);
    }
  };

  const connected = Boolean(state?.broker_connected);
  const availMargin = state?.available_margin ?? 0;
  const effectiveBasis =
    sizingMode === 'FIXED_PREMIUM' && startingCapital > 0
      ? Math.min(startingCapital, availMargin > 0 ? availMargin : startingCapital)
      : availMargin;
  const computedAllocation = Number(((effectiveBasis * allocPct) / 100).toFixed(2));

  return (
    <div className="ob-grad-box p-6 text-white space-y-5">
      {/* Header & Connection Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/10 border border-white/15">
            {connected ? (
              <ShieldCheck className="w-5 h-5 text-[#4ade80]" />
            ) : (
              <KeyRound className="w-5 h-5 text-[#6ee7b7]" />
            )}
          </div>
          <div>
            <div className="ob-grad-label">Dedicated Execution Account · Overnight SENSEX 09:20</div>
            <h3 className="text-base font-extrabold text-white mt-0.5">
              Isolated Zebu MYNT QuickAuth &amp; Margin Sizing
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {connected ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-[#4ade80] border border-emerald-400/35">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
                Connected · {state?.broker_user_id_masked}
              </span>
              <button
                type="button"
                onClick={handleRefreshMargin}
                disabled={refreshingMargin}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingMargin ? 'animate-spin' : ''}`} />
                Refresh Margin
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-40"
              >
                <Unplug className="w-3.5 h-3.5" />
                {busy ? 'Disconnecting...' : 'Disconnect'}
              </button>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-500/20 text-[#f87171] border border-red-400/35">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f87171]" />
                Disconnected
              </span>
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#6ee7b7] hover:bg-[#34d399] text-[#06282b] transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {showForm ? 'Close Form' : 'Connect Account'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Dedicated Account Live Margin Summary */}
      {connected && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="ob-grad-inner p-4">
            <div className="ob-grad-label">Dedicated Live Margin ({state?.broker_user_id_masked})</div>
            <div className="ob-num text-2xl font-extrabold text-white mt-1.5">
              {formatInr(availMargin)}
            </div>
            <div className="text-[11px] text-sky-200/70 mt-1">Strictly isolated from main account</div>
          </div>
          <div className="ob-grad-inner p-4">
            <div className="ob-grad-label">Trade Allocation ({allocPct}%)</div>
            <div className="ob-num text-2xl font-extrabold text-white mt-1.5">
              {formatInr(computedAllocation)}
            </div>
            <div className="text-[11px] text-[#6ee7b7] mt-1">
              Mode: {sizingMode === 'FIXED_PREMIUM' ? 'FIXED PREMIUM (%)' : 'COMPOUNDING (%)'}
            </div>
          </div>
          <div className="ob-grad-inner p-4">
            <div className="ob-grad-label">Auto-Login &amp; Expiry</div>
            <div className="text-sm font-extrabold text-white mt-2">
              {state?.expires_at
                ? `${new Date(state.expires_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`
                : '06:00 AM IST'}
            </div>
            <div className="text-[11px] text-sky-200/70 mt-1">Auto-reconnects 08:45 AM IST (Mon–Fri)</div>
          </div>
        </div>
      )}

      {/* Dedicated Sizing & Fixed-Premium % Controls */}
      <form onSubmit={handleSaveConfig} className="ob-grad-inner p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-white text-sm">
            Overnight SENSEX 09:20 — Capital &amp; Percentage Sizing
          </span>
          <label className="flex items-center gap-2 cursor-pointer text-sky-100 font-semibold">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            Enable Strategy
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-sky-200/80 font-semibold">Allocation (%) — 0 to 100%</span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={allocPct}
              onChange={(e) => setAllocPct(Number(e.target.value))}
              className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white font-bold ob-num focus:outline-none focus:border-[#6ee7b7]"
            />
          </label>

          <label className="space-y-1">
            <span className="text-sky-200/80 font-semibold">Sizing Mode</span>
            <select
              value={sizingMode}
              onChange={(e) => setSizingMode(e.target.value as SizingMode)}
              className="w-full bg-[#091b33] border border-white/20 rounded-xl px-3 py-2 text-white font-semibold focus:outline-none focus:border-[#6ee7b7]"
            >
              <option value="COMPOUNDING">COMPOUNDING (% of live margin)</option>
              <option value="FIXED_PREMIUM">FIXED PREMIUM (% of fixed capital)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-sky-200/80 font-semibold">
              Fixed Starting Capital (₹) {sizingMode === 'COMPOUNDING' ? '(Optional)' : ''}
            </span>
            <input
              type="number"
              min={0}
              step={10000}
              value={startingCapital}
              onChange={(e) => setStartingCapital(Number(e.target.value))}
              placeholder="e.g. 5000000"
              className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white font-bold ob-num focus:outline-none focus:border-[#6ee7b7]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-sky-200/70">
            Trades strictly inside {state?.broker_user_id_masked || 'its own dedicated account'} and never exceeds its own live available margin.
          </span>
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#6ee7b7] hover:bg-[#34d399] text-[#06282b] transition-colors disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {savingConfig ? 'Saving...' : 'Save Overnight SENSEX Sizing'}
          </button>
        </div>
      </form>

      {/* Dedicated QuickAuth Login Form */}
      {!connected && showForm && (
        <form onSubmit={handleConnect} className="ob-grad-inner p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-sky-200/80 font-semibold">User ID (Client ID)</span>
              <input
                type="text"
                required
                placeholder="e.g. 47000S35"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white placeholder-sky-200/40 focus:outline-none focus:border-[#6ee7b7]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-sky-200/80 font-semibold">Password</span>
              <input
                type="password"
                required
                placeholder="Zebu password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white placeholder-sky-200/40 focus:outline-none focus:border-[#6ee7b7]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-sky-200/80 font-semibold">2FA / TOTP (6-digit)</span>
              <input
                type="password"
                placeholder="6-digit OTP (or use TOTP Secret)"
                value={factor2}
                onChange={(e) => setFactor2(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white placeholder-sky-200/40 focus:outline-none focus:border-[#6ee7b7]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-sky-200/80 font-semibold">TOTP Secret (Optional)</span>
              <input
                type="password"
                placeholder="Base32 TOTP secret (optional)"
                value={totpSecret}
                onChange={(e) => setTotpSecret(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white placeholder-sky-200/40 focus:outline-none focus:border-[#6ee7b7]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-sky-200/80 font-semibold">Vendor Code</span>
              <input
                type="text"
                required
                placeholder="e.g. 47000S35"
                value={vendorCode}
                onChange={(e) => setVendorCode(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white placeholder-sky-200/40 focus:outline-none focus:border-[#6ee7b7]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-sky-200/80 font-semibold">API Secret</span>
              <input
                type="password"
                required
                placeholder="Zebu API Secret"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white placeholder-sky-200/40 focus:outline-none focus:border-[#6ee7b7]"
              />
            </label>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-sky-200/65">
              Encrypted with Fernet AES in PostgreSQL · Strictly isolated from main website Zebu account · Expires 06:00 AM IST.
            </span>
            <button
              type="submit"
              disabled={busy || !userId || !password || !vendorCode || !apiSecret || (!factor2 && !totpSecret)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#6ee7b7] hover:bg-[#34d399] text-[#06282b] transition-colors disabled:opacity-40 shrink-0"
            >
              {busy ? 'Connecting...' : 'Connect Zebu Account'}
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/50 border-emerald-400/35 text-[#4ade80]'
              : 'bg-red-950/50 border-red-400/35 text-[#fca5a5]'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
};
