import React, { useEffect, useState } from 'react';
import { HashRouter as Router, Routes, Route, Outlet, useLocation, Link } from 'react-router-dom';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BackToTop } from './components/ui';
import { Home } from './pages/Home';
import { Products } from './pages/Products';
import { Contact } from './pages/Contact';
import { Companies } from './pages/Companies';
import { CompanyDetails } from './pages/CompanyDetails';
import { Media } from './pages/Media';
import { backend } from './services/backend';
import { Maintenance } from './pages/Maintenance';
import { SiteConfig } from './types';
import { SITE_CONFIG } from './services/siteContent';
import { Strategies } from './pages/about/Strategies';
import { Vision } from './pages/about/Vision';
import { Chairman } from './pages/about/Chairman';
import { MD } from './pages/about/MD';
import { Coordinator } from './pages/about/Coordinator';

const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); }, [pathname, hash]);
  return null;
};

const PublicLayout = () => {
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(SITE_CONFIG);
  useEffect(() => { let alive = true; backend.getConfig().then((config) => { if (alive) setSiteConfig(config); }); return () => { alive = false; }; }, []);
  if (siteConfig.maintenanceMode) return <Maintenance config={siteConfig} />;
  return <div className="flex min-h-screen flex-col"><Header /><main className="flex-grow"><Outlet /></main><Footer /><BackToTop /></div>;
};

const NotFound = () => <section className="container-x grid min-h-[60vh] place-items-center py-24 text-center"><div><span className="text-xs font-bold uppercase tracking-[.22em] text-brand-700">Page not found</span><h1 className="mt-4 text-5xl font-extrabold text-ink-950">We can’t find that page.</h1><p className="mx-auto mt-4 max-w-lg text-ink-500">The address may have changed. Return to the home page to continue exploring Expro Group.</p><Link to="/" className="btn-primary mt-8">Back to home</Link></div></section>;

export default function App() {
  return <Router><ScrollToTop /><Routes><Route element={<PublicLayout />}>
    <Route path="/" element={<Home />} /><Route path="/about" element={<Strategies />} /><Route path="/about/strategies" element={<Strategies />} />
    <Route path="/about/vision" element={<Vision />} /><Route path="/about/chairman" element={<Chairman />} /><Route path="/about/md" element={<MD />} />
    <Route path="/about/coordinator" element={<Coordinator />} /><Route path="/products" element={<Products />} /><Route path="/contact" element={<Contact />} />
    <Route path="/companies" element={<Companies />} /><Route path="/companies/:slug" element={<CompanyDetails />} /><Route path="/media" element={<Media />} /><Route path="*" element={<NotFound />} />
  </Route></Routes></Router>;
}
