import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { backend } from '../../services/backend';

export const ResetPassword: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!token) { setError('This reset link is missing or incomplete. Request a new one.'); return; }
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    setBusy(true);
    try {
      await backend.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This reset link is invalid, expired, or already used.');
    } finally { setBusy(false); }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top,#eaf5f1_0%,#f3f6f8_42%,#e8edf1_100%)] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/80 bg-white p-8 shadow-[0_28px_90px_-38px_rgba(9,27,43,.35)]">
        <img src="/logo.png" alt="Expro Group" className="mx-auto mb-6 h-14 max-w-48 object-contain" />
        {done ? <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-xl text-emerald-700"><i className="fas fa-check" aria-hidden /></span>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">Password updated</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Your password has been changed and existing sessions have been signed out.</p>
          <Link to="/admin/login" className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800">Return to sign in</Link>
        </div> : <>
          <p className="text-center text-[10px] font-bold uppercase tracking-[.24em] text-emerald-700">Secure account recovery</p>
          <h1 className="mt-2 text-center text-2xl font-extrabold text-slate-900">Choose a new password</h1>
          <p className="mt-2 text-center text-sm text-slate-500">Reset links expire after 30 minutes and can only be used once.</p>
          {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-slate-700">New password
              <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Confirm new password
              <input type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>
            <button disabled={busy || !token} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0c1b2b] px-4 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60">{busy && <i className="fas fa-spinner animate-spin" aria-hidden />}{busy ? 'Updating password…' : 'Set new password'}</button>
          </form>
          <p className="mt-5 text-center text-xs text-slate-500"><Link to="/admin/login" className="font-semibold text-emerald-700 hover:underline">Back to sign in</Link></p>
        </>}
      </section>
    </main>
  );
};
