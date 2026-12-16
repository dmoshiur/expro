import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHero } from '../components/ui';
import { SITE_CONFIG } from '../services/siteContent';
import { backend } from '../services/backend';

type FormState = { name: string; email: string; phone: string; subject: string; message: string };
const EMPTY: FormState = { name: '', email: '', phone: '', subject: '', message: '' };

export const Contact: React.FC = () => {
  const [form, setForm] = useState(EMPTY);
  const [config, setConfig] = useState(SITE_CONFIG);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  useEffect(() => { let alive = true; backend.getConfig().then((value) => { if (alive) setConfig(value); }); return () => { alive = false; }; }, []);
  const update = (key: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setStatus('sending'); setErrorMessage('');
    try {
      const result = await backend.sendMessage({ name: form.name, email: form.email, subject: form.subject, message: `${form.message}${form.phone ? `\n\nPhone: ${form.phone}` : ''}` });
      if (!result.emailDelivered) throw new Error('Email delivery is not configured. Please contact us directly by email.');
      setStatus('sent'); setForm(EMPTY);
    } catch (error) { setStatus('error'); setErrorMessage(error instanceof Error ? error.message : 'Please email us directly.'); }
  };
  const fields = [
    { label: 'Office', value: config.address, icon: 'fa-location-dot' },
    { label: 'Email', value: config.supportEmail || config.email, icon: 'fa-envelope', href: `mailto:${config.supportEmail || config.email}` },
  ];
  return <div><PageHero eyebrow="Contact" title="Let’s start a conversation." subtitle="For business enquiries, partnerships or general information, our team is ready to hear from you." breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Contact' }]} />
    <section className="section-pad"><div className="container-x grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
      <aside className="rounded-3xl bg-ink-950 p-7 text-white sm:p-9"><span className="text-[10px] font-bold uppercase tracking-[.2em] text-emerald-300">Expro Group</span><h2 className="mt-4 text-2xl font-bold">We’d be glad to hear from you.</h2><p className="mt-3 text-sm leading-7 text-slate-300">Reach out with a question or tell us about an opportunity to work together.</p><div className="mt-8 space-y-5">{fields.map((field) => <div key={field.label} className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-emerald-300"><i className={`fas ${field.icon}`} aria-hidden /></span><div><p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{field.label}</p>{field.href ? <a href={field.href} className="mt-1 block text-sm font-semibold text-white hover:text-emerald-300">{field.value}</a> : <p className="mt-1 text-sm text-white">{field.value}</p>}</div></div>)}</div><div className="mt-9 border-t border-white/10 pt-6"><p className="text-xs leading-6 text-slate-400">Messages are delivered directly to our team and are not stored on this website.</p></div></aside>
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"><div className="mb-7"><span className="text-[10px] font-bold uppercase tracking-[.2em] text-emerald-800">Send a message</span><h2 className="mt-2 text-2xl font-bold text-ink-950">How can we help?</h2></div>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">{(['name','email'] as const).map((key) => <label key={key} className="block text-xs font-semibold text-slate-700">{key === 'name' ? 'Full name' : 'Email address'}<input required type={key === 'email' ? 'email' : 'text'} autoComplete={key === 'name' ? 'name' : 'email'} value={form[key]} onChange={update(key)} className="mt-2 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label>)}</div>
          <div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-semibold text-slate-700">Phone (optional)<input type="tel" autoComplete="tel" value={form.phone} onChange={update('phone')} className="mt-2 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label><label className="block text-xs font-semibold text-slate-700">Subject<input required value={form.subject} onChange={update('subject')} className="mt-2 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label></div>
          <label className="block text-xs font-semibold text-slate-700">Message<textarea required rows={6} value={form.message} onChange={update('message')} className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label>
          {status === 'sent' && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Thank you. Your message has been sent to the Expro Group team.</p>}
          {status === 'error' && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{errorMessage}</p>}
          <div className="flex flex-wrap items-center gap-4"><button type="submit" disabled={status === 'sending'} className="btn-primary disabled:cursor-wait disabled:opacity-60">{status === 'sending' ? 'Sending…' : 'Send message'} <i className="fas fa-arrow-right text-xs" aria-hidden /></button><span className="text-xs text-slate-500">No account or registration required.</span></div>
        </form>
      </div>
    </div></section>
    <section className="pb-20"><div className="container-x"><div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-[#f5f8f7] p-6 sm:flex-row sm:items-center sm:p-8"><div><h2 className="font-bold text-ink-950">Looking for a specific company?</h2><p className="mt-1 text-sm text-slate-600">Our public company profiles are currently being prepared.</p></div><Link to="/companies" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800">Explore the portfolio <i className="fas fa-arrow-right text-[10px]" aria-hidden /></Link></div></div></section>
  </div>;
};
