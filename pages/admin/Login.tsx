import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { backend } from '../../services/backend';

type LoginStep = 'credentials' | 'otp' | 'forgot' | 'sent';

export const Login: React.FC = () => {
  const [step, setStep] = useState<LoginStep>('credentials');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [emailHint, setEmailHint] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    backend.checkSetup().then((needsSetup) => {
      if (needsSetup) navigate('/admin/setup', { replace: true });
    });
  }, [navigate]);

  const submitCredentials = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    try {
      const result = await backend.login(identifier.trim(), password);
      if (result.user) {
        navigate(result.forcePasswordChange ? '/admin/profile' : '/admin/dashboard', { replace: true });
      } else if (result.otpRequired) {
        setEmailHint(result.emailHint || 'your recovery email');
        setOtp('');
        setNotice(`A six-digit sign-in code was sent to ${result.emailHint || 'your recovery email'}.`);
        setStep('otp');
      } else {
        setError('Sign-in could not be completed. Check your details and try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally { setBusy(false); }
  };

  const submitOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    try {
      const result = await backend.login(identifier.trim(), password, otp);
      if (!result.user) throw new Error('That code did not complete sign-in. Request a fresh code and try again.');
      navigate(result.forcePasswordChange ? '/admin/profile' : '/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The code is invalid or expired.');
    } finally { setBusy(false); }
  };

  const resendCode = async () => {
    setError(''); setNotice(''); setBusy(true);
    try {
      const result = await backend.login(identifier.trim(), password);
      if (result.otpRequired) setNotice(`A new sign-in code was sent to ${result.emailHint || emailHint}.`);
      else setError('Could not send a new code. Please return to sign-in and try again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please wait a minute before requesting another code.');
    } finally { setBusy(false); }
  };

  const submitForgot = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    try {
      await backend.forgotPassword(email.trim());
      setStep('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The reset email could not be sent. Try again shortly.');
    } finally { setBusy(false); }
  };

  const startForgot = () => { setError(''); setNotice(''); setStep('forgot'); };
  const backToLogin = () => { setError(''); setNotice(''); setStep('credentials'); };

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top,#eaf5f1_0%,#f3f6f8_42%,#e8edf1_100%)] px-4 py-10">
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-white/80 bg-white shadow-[0_28px_90px_-38px_rgba(9,27,43,.35)]">
        <div className="border-b border-slate-100 px-8 pb-6 pt-8 text-center">
          <img src="/logo.png" alt="Expro Group" className="mx-auto mb-6 h-14 max-w-48 object-contain" />
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-emerald-700">Secure administration</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            {step === 'forgot' ? 'Reset your password' : step === 'sent' ? 'Check your inbox' : step === 'otp' ? 'Verify it’s you' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {step === 'otp' ? `Enter the sign-in code sent to ${emailHint}.` : step === 'forgot' || step === 'sent' ? 'We’ll email a secure link to set a new password.' : 'Sign in to Expro Group Management.'}
          </p>
        </div>

        <div className="space-y-4 px-8 py-7">
          {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
          {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

          {step === 'credentials' && <form onSubmit={submitCredentials} className="space-y-4">
            <label className="block text-sm font-semibold text-slate-700">Email or username
              <input autoComplete="username" required value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="name@company.com or username" className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Password
              <input autoComplete="current-password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>
            <button disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0c1b2b] px-4 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60">
              {busy && <i className="fas fa-spinner animate-spin" aria-hidden />}{busy ? 'Checking credentials…' : 'Continue securely'}
            </button>
            <p className="text-center text-xs leading-relaxed text-slate-500">A one-time sign-in code will be sent to your account email. Your session stays active until you sign out or your access is revoked.</p>
            <button type="button" onClick={startForgot} className="block w-full pt-1 text-center text-sm font-semibold text-emerald-700 hover:underline">Forgot password?</button>
          </form>}

          {step === 'otp' && <form onSubmit={submitOtp} className="space-y-4">
            <label className="block text-sm font-semibold text-slate-700">Six-digit email code
              <input autoComplete="one-time-code" inputMode="numeric" pattern="\d{6}" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" className="mt-1.5 min-h-14 w-full rounded-xl border border-slate-200 px-4 text-center font-mono text-2xl tracking-[.45em] outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>
            <button disabled={busy || otp.length !== 6} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">
              {busy && <i className="fas fa-spinner animate-spin" aria-hidden />}{busy ? 'Verifying…' : 'Verify and sign in'}
            </button>
            <div className="flex justify-between gap-3 text-sm"><button type="button" disabled={busy} onClick={() => { setStep('credentials'); setOtp(''); setError(''); setNotice(''); }} className="font-semibold text-slate-500 hover:text-slate-800">Back</button><button type="button" disabled={busy} onClick={resendCode} className="font-semibold text-emerald-700 hover:underline">Resend code</button></div>
          </form>}

          {step === 'forgot' && <form onSubmit={submitForgot} className="space-y-4">
            <label className="block text-sm font-semibold text-slate-700">Account email
              <input autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>
            <button disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60">{busy ? 'Sending secure link…' : 'Email password reset link'}</button>
            <button type="button" onClick={backToLogin} className="block w-full text-center text-sm font-semibold text-slate-500 hover:text-slate-800">Back to sign in</button>
          </form>}

          {step === 'sent' && <div className="space-y-5 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-xl text-emerald-700"><i className="fas fa-envelope-circle-check" aria-hidden /></span>
            <p className="text-sm leading-relaxed text-slate-600">If that email matches an admin account, a one-time reset link is on its way. The link expires in 30 minutes. Password recovery does not use an OTP.</p>
            <button type="button" onClick={backToLogin} className="min-h-11 w-full rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50">Back to sign in</button>
          </div>}
        </div>
        <div className="border-t border-slate-100 bg-slate-50/80 px-8 py-4 text-center text-[11px] text-slate-400">Protected by email verification and persistent, revocable sessions.</div>
      </section>
    </main>
  );
};
