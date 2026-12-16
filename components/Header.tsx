import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

const links = [
  { label: 'About', to: '/about/strategies' },
  { label: 'Our companies', to: '/companies' },
  { label: 'Products', to: '/products' },
  { label: 'Leadership', to: '/about/chairman' },
  { label: 'Contact', to: '/contact' },
];

export const Header: React.FC = () => {
  const [open, setOpen] = useState(false);
  return <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
    <div className="container-x flex h-[76px] items-center justify-between gap-6">
      <Link to="/" className="group flex shrink-0 items-center gap-3" aria-label="Expro Group home">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink-950 text-sm font-black tracking-tight text-white shadow-sm">EX</span>
        <span><span className="block text-[15px] font-extrabold tracking-[.12em] text-ink-950">EXPRO</span><span className="block text-[9px] font-bold uppercase tracking-[.27em] text-slate-500">Group · Bangladesh</span></span>
      </Link>
      <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
        {links.map((link) => <NavLink key={link.to} to={link.to} className={({ isActive }) => `rounded-lg px-3.5 py-2.5 text-[13px] font-semibold transition ${isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50 hover:text-ink-950'}`}>{link.label}</NavLink>)}
      </nav>
      <Link to="/contact" className="hidden min-h-11 items-center gap-2 rounded-xl bg-ink-950 px-4 text-sm font-bold text-white transition hover:bg-emerald-800 sm:inline-flex">Get in touch <i className="fas fa-arrow-right text-[11px]" aria-hidden /></Link>
      <button type="button" className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 text-ink-900 lg:hidden" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen((value) => !value)}><i className={`fas ${open ? 'fa-xmark' : 'fa-bars'}`} aria-hidden /></button>
    </div>
    {open && <nav className="border-t border-slate-100 bg-white px-5 py-3 lg:hidden" aria-label="Mobile navigation">{links.map((link) => <NavLink key={link.to} to={link.to} onClick={() => setOpen(false)} className={({ isActive }) => `block rounded-lg px-3 py-3 text-sm font-semibold ${isActive ? 'text-emerald-800' : 'text-slate-700'}`}>{link.label}</NavLink>)}</nav>}
  </header>;
};
