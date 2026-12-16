import React from 'react';
import { Link } from 'react-router-dom';

const footerLinks = [
  { label: 'About Expro', to: '/about/strategies' },
  { label: 'Our companies', to: '/companies' },
  { label: 'Products & services', to: '/products' },
  { label: 'Leadership', to: '/about/chairman' },
  { label: 'Contact', to: '/contact' },
];

export const Footer: React.FC = () => <footer className="bg-ink-950 text-white">
  <div className="container-x grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_.8fr_.8fr] lg:py-16">
    <div><Link to="/" className="inline-flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-white/5 text-sm font-black">EX</span><span><span className="block text-sm font-extrabold tracking-[.16em]">EXPRO</span><span className="text-[9px] font-bold uppercase tracking-[.25em] text-slate-400">Group · Bangladesh</span></span></Link><p className="mt-5 max-w-sm text-sm leading-7 text-slate-400">Building progress through responsible, long-term growth and trusted partnerships.</p></div>
    <div><h2 className="text-xs font-bold uppercase tracking-[.18em] text-slate-300">Explore</h2><ul className="mt-4 space-y-3">{footerLinks.map((link) => <li key={link.to}><Link className="text-sm text-slate-400 transition hover:text-white" to={link.to}>{link.label}</Link></li>)}</ul></div>
    <div><h2 className="text-xs font-bold uppercase tracking-[.18em] text-slate-300">Connect</h2><p className="mt-4 text-sm leading-6 text-slate-400">Dhaka, Bangladesh</p><a href="mailto:info@exprogroup.com" className="mt-2 inline-block text-sm font-semibold text-white hover:text-emerald-300">info@exprogroup.com</a><Link to="/contact" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-emerald-300 hover:text-white">Start a conversation <i className="fas fa-arrow-right text-[10px]" aria-hidden /></Link></div>
  </div>
  <div className="border-t border-white/10"><div className="container-x flex flex-col gap-2 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} Expro Group. All rights reserved.</span><span>Built on integrity. Focused on what’s next.</span></div></div>
</footer>;
