import React from 'react';
import { Link } from 'react-router-dom';
import { useParams } from 'react-router-dom';
import { COMPANIES } from '../services/siteContent';
import { PageHero } from '../components/ui';

export const CompanyDetails: React.FC = () => {
  const { slug } = useParams();
  const company = COMPANIES.find((item) => item.slug === slug);
  if (!company) return <section className="container-x grid min-h-[55vh] place-items-center py-20 text-center"><div><span className="text-xs font-bold uppercase tracking-[.2em] text-emerald-800">Company profile</span><h1 className="mt-4 text-3xl font-bold text-ink-950">This profile is not available yet.</h1><p className="mt-3 text-sm text-slate-600">Our company information is being prepared.</p><Link to="/companies" className="btn-primary mt-7">View our portfolio</Link></div></section>;
  return <div><PageHero eyebrow="Expro Group" title={company.name} subtitle={company.short_description} breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Our companies', to: '/companies' }, { label: company.name }]} /><section className="section-pad"><div className="container-x max-w-4xl"><p className="whitespace-pre-line text-lg leading-8 text-slate-700">{company.description}</p><Link to="/companies" className="mt-8 inline-flex items-center gap-2 font-bold text-emerald-800"><i className="fas fa-arrow-left text-xs"/> All companies</Link></div></section></div>;
};
