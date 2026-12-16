import React, { useEffect, useMemo, useState } from 'react';
import { backend } from '../../services/backend';
import { Company } from '../../types';

type CompanyForm = {
  name: string; slug: string; short_description: string; description: string;
  website_url: string; cover_image: string; display_order: string; is_active: boolean; imageFile: File | null; currentLogo: string;
};
const EMPTY_FORM: CompanyForm = { name: '', slug: '', short_description: '', description: '', website_url: '', cover_image: '', display_order: '0', is_active: true, imageFile: null, currentLogo: '' };
const fieldClass = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10';
const makeSlug = (value: string) => value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const ManageCompanies: React.FC = () => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [form, setForm] = useState<CompanyForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imagePreview, setImagePreview] = useState('');

  const load = async () => {
    setLoading(true);
    try { setCompanies(await backend.getManagedCompanies()); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load company records.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!form.imageFile) { setImagePreview(form.currentLogo); return; }
    const objectUrl = URL.createObjectURL(form.imageFile);
    setImagePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [form.imageFile, form.currentLogo]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const visibleCompanies = useMemo(() => companies.filter((company) => company.name.toLowerCase().includes(query.toLowerCase()) || company.slug?.toLowerCase().includes(query.toLowerCase())).sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0) || a.name.localeCompare(b.name)), [companies, query]);
  const update = <K extends keyof CompanyForm>(key: K, value: CompanyForm[K]) => setForm((previous) => ({ ...previous, [key]: value }));
  const reset = () => { setForm(EMPTY_FORM); setEditingId(null); setImagePreview(''); };
  const startEdit = (company: Company) => {
    setEditingId(company.id);
    setForm({ name: company.name, slug: company.slug || makeSlug(company.name), short_description: company.short_description || company.shortDescription || '', description: company.description || '', website_url: company.website_url || company.websiteUrl || (company as any).website || (company as any).url || '', cover_image: company.cover_image || company.coverImage || '', display_order: String(company.display_order ?? 0), is_active: company.is_active !== false, imageFile: null, currentLogo: company.logo_url || company.logo || company.image || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(''); setNotice('');
    const slug = form.slug.trim() || makeSlug(form.name);
    if (!form.name.trim() || !slug) { setError('Company name and slug are required.'); return; }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { setError('Use lowercase letters, numbers, and hyphens for the slug.'); return; }
    if (form.website_url.trim()) {
      try { const url = new URL(form.website_url.trim()); if (!['http:', 'https:'].includes(url.protocol)) throw new Error(); }
      catch { setError('Enter a valid website address starting with https:// or http://.'); return; }
    }
    if (companies.some((company) => company.slug === slug && company.id !== editingId)) { setError('That slug is already in use.'); return; }
    setSaving(true);
    try {
      const payload = new FormData();
      payload.set('name', form.name.trim()); payload.set('slug', slug);
      payload.set('short_description', form.short_description.trim()); payload.set('description', form.description.trim());
      payload.set('website_url', form.website_url.trim()); payload.set('cover_image', form.cover_image.trim()); payload.set('display_order', form.display_order || '0');
      payload.set('is_active', String(form.is_active));
      if (form.imageFile) payload.set('image', form.imageFile);
      if (editingId) await backend.updateCompany(editingId, payload); else await backend.addCompany(payload);
      setNotice(editingId ? 'Company profile updated.' : 'Company profile added.');
      reset(); await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the company.'); }
    finally { setSaving(false); }
  };

  const remove = async (company: Company) => {
    if (!window.confirm(`Delete “${company.name}”? This action cannot be undone.`)) return;
    try { await backend.deleteCompany(company.id); setNotice('Company deleted.'); if (editingId === company.id) reset(); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not delete the company.'); }
  };

  return <section className="space-y-6">
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">Portfolio</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Company management</h2><p className="mt-1 text-sm text-slate-500">Manage company profiles, logos and official links.</p></div><span className="w-fit rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600">{companies.length} companies</span></div>
    {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"><i className="fas fa-circle-check mr-2" aria-hidden />{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><i className="fas fa-circle-exclamation mr-2" aria-hidden />{error}</div>}
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(340px,.82fr)_minmax(0,1.5fr)]">
      <form onSubmit={submit} className="h-fit min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><h3 className="font-bold text-slate-900">{editingId ? 'Edit company profile' : 'Add a company'}</h3><p className="mt-1 text-xs text-slate-500">Required fields are marked with an asterisk.</p></div>
        <div className="space-y-4 p-5 sm:p-6">
          <label className="block text-sm font-semibold text-slate-700">Company name *<input required maxLength={120} value={form.name} onChange={(event) => { const name = event.target.value; setForm((current) => ({ ...current, name, ...(editingId ? {} : { slug: makeSlug(name) }) })); }} placeholder="Company legal name" className={fieldClass} /></label>
          <label className="block text-sm font-semibold text-slate-700">Slug *<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={form.slug} onChange={(event) => update('slug', event.target.value.toLowerCase())} placeholder="company-name" className={fieldClass} /><span className="mt-1 block text-xs font-normal text-slate-400">Company profile path: /companies/{form.slug || 'company-name'}</span></label>
          <label className="block text-sm font-semibold text-slate-700">Short description<textarea rows={2} maxLength={300} value={form.short_description} onChange={(event) => update('short_description', event.target.value)} placeholder="A concise introduction" className={`${fieldClass} resize-y`} /></label>
          <label className="block text-sm font-semibold text-slate-700">Full company details<textarea rows={5} value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Company profile and relevant information" className={`${fieldClass} resize-y`} /></label>
          <label className="block text-sm font-semibold text-slate-700">Official website URL<input type="url" value={form.website_url} onChange={(event) => update('website_url', event.target.value)} placeholder="https://example.com" className={fieldClass} /><span className="mt-1 block text-xs font-normal text-slate-400">This adds a Visit Website button to the public company card.</span></label>
          <label className="block text-sm font-semibold text-slate-700">Company card cover image URL<input type="url" value={form.cover_image} onChange={(event) => update('cover_image', event.target.value)} placeholder="https://example.com/company-cover.jpg" className={fieldClass} /></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-slate-700">Display order<input type="number" min="0" step="1" value={form.display_order} onChange={(event) => update('display_order', event.target.value)} className={fieldClass} /></label><label className="flex min-h-[74px] items-center justify-between gap-4 rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-semibold text-slate-700">Published<span className="flex items-center gap-2"><span className="text-xs font-normal text-slate-500">{form.is_active ? 'Active' : 'Hidden'}</span><input type="checkbox" checked={form.is_active} onChange={(event) => update('is_active', event.target.checked)} className="h-5 w-5 accent-emerald-600" aria-label="Company is active" /></span></label></div>
          <div><label htmlFor="company-logo" className="block text-sm font-semibold text-slate-700">Company logo</label><div className="mt-1.5 flex flex-col gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 sm:flex-row sm:items-center"><div className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-white">{imagePreview ? <img src={imagePreview} alt="Company logo preview" className="max-h-full max-w-full object-contain" /> : <i className="fas fa-image text-xl text-slate-300" aria-hidden />}</div><div className="min-w-0"><input id="company-logo" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" onChange={(event) => update('imageFile', event.target.files?.[0] || null)} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-300" /><p className="mt-1 text-[11px] leading-relaxed text-slate-400">PNG, JPG, WebP or SVG; maximum 10 MB. Uploading replaces the current logo.</p></div></div></div>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row"><button type="submit" disabled={saving} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0c192a] px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60">{saving && <i className="fas fa-spinner animate-spin" aria-hidden />}{saving ? 'Saving…' : editingId ? 'Save company' : 'Add company'}</button>{editingId && <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>}</div>
        </div>
      </form>

      <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div><h3 className="font-bold text-slate-900">Company portfolio</h3><p className="mt-1 text-xs text-slate-500">Sorted by display order</p></div><label className="relative block w-full sm:max-w-xs"><span className="sr-only">Search companies</span><i className="fas fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search companies…" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label></div>
        {loading ? <div className="space-y-3 p-5" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100" />)}</div> : visibleCompanies.length ? <div className="divide-y divide-slate-100">{visibleCompanies.map((company) => { const logo = company.logo_url || company.logo || company.image; return <article key={company.id} className="flex min-w-0 flex-col gap-3 p-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:px-5"><div className="flex min-w-0 flex-1 items-center gap-3"><div className="grid h-14 w-16 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white p-2">{logo ? <img src={logo} alt={`${company.name} logo`} className="max-h-full max-w-full object-contain" /> : <i className="fas fa-building text-slate-300" aria-hidden />}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="break-words text-sm font-bold text-slate-800">{company.name}</h4><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${company.is_active === false ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}>{company.is_active === false ? 'Hidden' : 'Active'}</span></div><p className="mt-1 truncate text-xs text-slate-400">/{company.slug} · Order {company.display_order ?? 0}</p><p className="mt-1 truncate text-xs text-slate-500">{company.website_url || company.websiteUrl ? `Website: ${company.website_url || company.websiteUrl}` : 'Website link not set yet'}</p></div></div><div className="flex shrink-0 gap-2 pl-[76px] sm:pl-0"><button type="button" onClick={() => startEdit(company)} aria-label={`Edit ${company.name}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700"><i className="fas fa-pen" aria-hidden />Edit</button><button type="button" onClick={() => void remove(company)} aria-label={`Delete ${company.name}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-rose-100 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50"><i className="fas fa-trash" aria-hidden />Delete</button></div></article>; })}</div> : <div className="px-6 py-16 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400"><i className="fas fa-building" aria-hidden /></span><h4 className="mt-4 text-sm font-bold text-slate-800">{query ? 'No matching companies' : 'No companies yet'}</h4><p className="mt-1 text-xs text-slate-500">{query ? 'Try another name or slug.' : 'Use the form to add the first company.'}</p></div>}
      </div>
    </div>
  </section>;
};
