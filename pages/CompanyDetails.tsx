import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { backend } from '../services/backend';
import { Company } from '../types';
import { BrandLoadingScreen } from '../components/BrandLoadingScreen';

export const CompanyDetails: React.FC = () => {
  const { slug } = useParams();
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    backend.getCompanies().then((items) => {
      if (active) setCompany(items.find((item) => item.slug === slug) || null);
    }).catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!company) return;
    document.title = `${company.name} | Expro Group`;
    const description = company.short_description || company.description || `${company.name} is part of Expro Group.`;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'description'); document.head.appendChild(meta); }
    meta.setAttribute('content', description.slice(0, 160));
  }, [company]);

  if (loading) return <BrandLoadingScreen label="Loading company profile" />;
  if (failed || !company) return (
    <section className="grid min-h-[60vh] place-items-center px-6 py-20 text-center">
      <div><p className="text-sm font-bold uppercase tracking-[.18em] text-brand-600">Company profile</p><h1 className="mt-3 text-3xl font-bold text-ink-900">This profile is unavailable</h1><p className="mt-3 text-ink-500">The company may have been removed or is not currently published.</p><Link className="btn-primary mt-7 inline-flex" to="/companies">Back to companies</Link></div>
    </section>
  );

  const logo = company.logo_url || company.logoUrl || company.image;
  const details = company.description || company.short_description || company.shortDescription || '';
  const website = company.website_url || company.websiteUrl || (company as any).website || (company as any).url;
  return (
    <article className="min-h-[70vh] bg-white">
      <div className="relative isolate overflow-hidden bg-ink-950 py-20 sm:py-28">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(20,108,91,.34),transparent_55%),linear-gradient(135deg,#101d2a,#08111d)]" aria-hidden />
        <div className="container-x">
          <Link to="/companies" className="inline-flex items-center gap-2 text-sm font-semibold text-white/75 transition hover:text-white"><i className="fas fa-arrow-left text-xs" aria-hidden /> All companies</Link>
          <div className="mt-12 flex max-w-4xl flex-col items-start gap-8 sm:flex-row sm:items-center">
            <div className="grid h-28 w-28 shrink-0 place-items-center rounded-3xl border border-white/15 bg-white p-4 shadow-2xl sm:h-36 sm:w-36">
              {logo ? <img src={logo} alt={`${company.name} logo`} className="max-h-full max-w-full object-contain" /> : <span className="text-4xl font-bold text-ink-700">{company.name.slice(0, 1)}</span>}
            </div>
            <div><p className="text-xs font-bold uppercase tracking-[.22em] text-brand-300">Expro Group company</p><h1 className="mt-3 max-w-3xl text-3xl font-bold leading-tight text-white sm:text-5xl">{company.name}</h1>{(company.short_description || company.shortDescription) && <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">{company.short_description || company.shortDescription}</p>}</div>
          </div>
        </div>
      </div>
      <div className="container-x grid gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-brand-600">Company overview</p><h2 className="mt-3 text-2xl font-bold text-ink-900 sm:text-3xl">About {company.name}</h2>
          {details ? <div className="mt-6 space-y-5 text-[16px] leading-8 text-ink-600">{details.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div> : <p className="mt-6 text-base leading-7 text-ink-500">Detailed company information will be published here when available.</p>}
        </section>
        <aside className="h-fit rounded-2xl border border-ink-900/10 bg-ink-50/70 p-6 sm:p-7"><h2 className="text-xs font-bold uppercase tracking-[.18em] text-ink-500">Company information</h2><p className="mt-4 text-lg font-semibold leading-snug text-ink-900">{company.name}</p>{website && /^https?:\/\//i.test(website) && <a href={website} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-ink-900/15 px-5 text-sm font-semibold text-ink-800 transition hover:border-brand-500 hover:text-brand-700">Official website <i className="fas fa-arrow-up-right-from-square text-xs" aria-hidden /></a>}<Link to="/companies" className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink-900 px-5 text-sm font-semibold text-white transition hover:bg-brand-700">Back to companies</Link></aside>
      </div>
    </article>
  );
};
