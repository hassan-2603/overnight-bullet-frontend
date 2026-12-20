import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Unplug } from 'lucide-react';
import { api, OvernightSensex0920BrokerState } from '../../services/api';
import { formatInr } from '../../utils/format';

export const OvernightSensexAccountBox: React.FC = () => {
  const [state, setState] = useState<OvernightSensex0920BrokerState | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [factor2, setFactor2] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [vendorCode, setVendorCode] = useState('');
  const [apiSecret, setApiSecret] = useState('');

  const loadState = async () => {
    try {
      const s = await api.getOvernightSensex0920State();
      setState(s);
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
      setState(res);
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
      setState(res);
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

  const connected = Boolean(state?.broker_connected);

  return (
    <div className="ob-grad-box p-6 text-white space-y-4">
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
              Isolated Zebu MYNT QuickAuth Login
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {connected ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-[#4ade80] border border-emerald-400/35">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
                Connected · {state?.broker_user_id_masked}
              </span>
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

      {connected && (
        <div className="ob-grad-inner p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <span className="text-sky-200/75">Dedicated Available Margin: </span>
            <span className="ob-num text-base font-extrabold text-white ml-1">
              {state?.available_margin != null ? formatInr(state.available_margin) : '—'}
            </span>
          </div>
          <div className="text-sky-200/75">
            Auto-Expires:{' '}
            <span className="text-white font-semibold">
              {state?.expires_at
                ? `${new Date(state.expires_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`
                : '06:00 AM IST'}
            </span>
          </div>
        </div>
      )}

      {!connected && showForm && (
        <form onSubmit={handleConnect} className="ob-grad-inner p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-sky-200/80 font-semibold">User ID (Client ID)</span>
              <input
                type="text"
                required
                placeholder="e.g. 47000S24"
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
                placeholder="e.g. 47000S24_U"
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
