import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { backend } from '../services/backend';
import { Company } from '../types';
import { PageHero, CtaBand } from '../components/ui';
import { BrandLoadingScreen } from '../components/BrandLoadingScreen';

const CARD_BACKGROUNDS = [
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1513828583688-c52646db42da?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1519567241046-7f570eee3ce6?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1604719312566-8912e9c8a213?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&q=85&w=1100',
  'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&q=85&w=1100',
];

export const Companies: React.FC = () => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    backend.getCompanies().then((data) => { if (alive) setCompanies(data); })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    document.title = 'Our Companies | Expro Group';
  }, []);

  if (loading) return <BrandLoadingScreen label="Loading company portfolio" />;

  return (
    <div>
      <PageHero eyebrow="Our Portfolio" title="Companies & subsidiaries" subtitle="A synergy of diverse entities, each specialised — all moving toward the same sustainable future." image="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&q=80&w=1600" breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Our Companies' }]} />
      <section className="py-16 sm:py-20 lg:py-24">
        <div className="container-x">
          {loading ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading companies">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-[390px] animate-pulse rounded-3xl bg-ink-100" />)}</div> : error ? (
            <div className="rounded-3xl border border-rose-200 bg-rose-50 px-6 py-16 text-center text-rose-800" role="alert"><p className="font-semibold">We couldn’t load the company portfolio.</p><p className="mt-2 text-sm">Please refresh the page or try again later.</p></div>
          ) : companies.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {companies.map((company, index) => {
                const logo = company.logo_url || company.logoUrl || company.image;
                const rawWebsite = company.website_url || company.websiteUrl || (company as any).website || (company as any).url;
                const website = typeof rawWebsite === 'string' && /^https?:\/\//i.test(rawWebsite) ? rawWebsite : '';
                const cover = company.cover_image || company.coverImage || CARD_BACKGROUNDS[index % CARD_BACKGROUNDS.length];
                return <article key={company.id} className="group relative isolate flex h-[370px] min-w-0 flex-col justify-end overflow-hidden rounded-3xl bg-ink-900 shadow-[0_18px_45px_-26px_rgba(11,27,43,.65)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_28px_60px_-24px_rgba(11,27,43,.55)] focus-within:ring-2 focus-within:ring-brand-400 sm:h-[400px]">
                  <img src={cover} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045]" onError={(event) => { (event.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }} />
                  <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#07111d]/95 via-[#07111d]/48 to-[#07111d]/12 transition-colors duration-500 group-hover:from-[#07111d]/90" aria-hidden />
                  <div className="flex h-full flex-col justify-end p-6 sm:p-7">
                    <div className="mb-5 flex h-[76px] items-center">
                      {logo ? <img src={logo} alt={`${company.name} logo`} loading="lazy" className="max-h-[76px] max-w-[190px] object-contain drop-shadow-[0_2px_10px_rgba(255,255,255,.5)]" /> : <span className="text-4xl font-bold text-white" aria-label={`${company.name} logo unavailable`}>{company.name.slice(0, 1)}</span>}
                    </div>
                    <h2 className="line-clamp-2 min-h-[3.5rem] text-[1.45rem] font-bold leading-tight tracking-[-.02em] text-white sm:text-[1.6rem]">{company.name}</h2>
                    {(company.short_description || company.shortDescription) && <p className="mt-2 line-clamp-2 text-sm leading-5 text-white/75">{company.short_description || company.shortDescription}</p>}
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <Link to={`/companies/${encodeURIComponent(company.slug || '')}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/40 bg-white/10 px-4 text-[13px] font-semibold text-white backdrop-blur transition hover:border-white hover:bg-white hover:text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Company Details <i className="fas fa-arrow-right text-[10px]" aria-hidden /></Link>
                      {website
                        ? <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/40 bg-white/10 px-4 text-[13px] font-semibold text-white backdrop-blur transition hover:border-white hover:bg-white hover:text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Visit Website <i className="fas fa-arrow-up-right-from-square text-[10px]" aria-hidden /></a>
                        : <button type="button" disabled title="Add this company’s official URL in Admin → Companies" className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 text-[13px] font-semibold text-white/55">Visit Website <i className="fas fa-arrow-up-right-from-square text-[10px]" aria-hidden /></button>}
                    </div>
                  </div>
                </article>;
              })}
            </div>
          ) : <div className="rounded-3xl border border-dashed border-ink-900/15 bg-ink-50/60 py-24 text-center"><i className="fas fa-building text-3xl text-ink-300" aria-hidden /><p className="mt-4 text-[15px] text-ink-500">Our portfolio is being updated. Please check back soon.</p></div>}
        </div>
      </section>
      <CtaBand title="Interested in doing business with us?" text="We are open to partnerships that align with our vision of development and quality service." />
    </div>
  );
};
