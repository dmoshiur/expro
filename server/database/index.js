import { createClient } from '@libsql/client';
import { DEFAULT_DATA } from '../config/defaultData.js';

const TABLE_FOR = {
  users: 'admins', companies: 'companies', products: 'products', news: 'news', messages: 'messages',
  media: 'media', visitors: 'visitors', auditLogs: 'audit_logs', otps: 'otps',
};
const EXTRA_COLLECTIONS = ['slides', 'achievements', 'partners', 'services', 'directors'];
const ALLOWED_TABLES = new Set(Object.values(TABLE_FOR));
const idValue = (value) => String(value?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const parsePayload = (value) => { try { return JSON.parse(value || '{}'); } catch { return {}; } };
const slugify = (value) => String(value || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Production persistence uses Turso only; there is no local-file fallback. */
export class TursoDatabase {
  constructor() {
    this.initialized = false;
    this.initPromise = null;
    this.client = null;
    this.writeQueue = Promise.resolve();
  }

  async initialize() {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.initializeTurso().finally(() => { this.initPromise = null; });
    return this.initPromise;
  }

  async initializeTurso() {
    const url = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;
    if (!url || !authToken) throw new Error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required. Configure them before starting the production server.');
    this.client = createClient({ url, authToken, intMode: 'number' });
    await this.withRetry(async () => {
      await this.client.batch([
        `CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS site_documents (key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY, username TEXT, email TEXT, password_hash TEXT, payload TEXT NOT NULL, created_at TEXT, updated_at TEXT)`,
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_admins_username ON admins(username) WHERE username IS NOT NULL`,
        `CREATE TABLE IF NOT EXISTS companies (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, short_description TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', logo_url TEXT NOT NULL DEFAULT '', cover_image TEXT NOT NULL DEFAULT '', website_url TEXT NOT NULL DEFAULT '', display_order INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS idx_companies_active_order ON companies(is_active, display_order, name)`,
        `CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, created_at TEXT, updated_at TEXT)`,
        `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)`,
        `CREATE TABLE IF NOT EXISTS news (id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', published_at TEXT, image_url TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, created_at TEXT, updated_at TEXT)`,
        `CREATE INDEX IF NOT EXISTS idx_news_published_at ON news(published_at)`,
        `CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL DEFAULT '', created_at TEXT, payload TEXT NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at)`,
        `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', media_type TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', created_at TEXT, payload TEXT NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS idx_media_type ON media(media_type)`,
        `CREATE INDEX IF NOT EXISTS idx_admins_email ON admins(email)`,

        `CREATE TABLE IF NOT EXISTS visitors (id TEXT PRIMARY KEY, page TEXT, country TEXT, device TEXT, visited_at TEXT, payload TEXT NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS idx_visitors_visited_at ON visitors(visited_at)`,
        `CREATE TABLE IF NOT EXISTS audit_logs (id TEXT PRIMARY KEY, action TEXT, created_at TEXT, payload TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS otps (id TEXT PRIMARY KEY, email TEXT, purpose TEXT, expires_at TEXT, payload TEXT NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS idx_otps_lookup ON otps(email, purpose)`,
        `CREATE TABLE IF NOT EXISTS content_items (collection TEXT NOT NULL, id TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, payload TEXT NOT NULL, PRIMARY KEY(collection, id))`,
        `CREATE TABLE IF NOT EXISTS auth_sessions (session_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, revoked_at TEXT)`,
        `CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id, revoked_at)`,
      ], 'write');
    });
    await this.ensureSchemaMarker();
    await this.seedCompanies();
    this.initialized = true;
  }

  async withRetry(operation, attempts = 3) {
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try { return await operation(); }
      catch (error) {
        lastError = error;
        if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 150 * (2 ** attempt)));
      }
    }
    throw lastError;
  }

  async ensureSchemaMarker() {
    await this.client.execute({
      sql: 'INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (?, ?)',
      args: ['002-turso-only', new Date().toISOString()],
    });
  }

  async seedCompanies() {
    // Seed the initial portfolio only once. Re-running this on every boot was
    // resurrecting companies deliberately deleted in Admin after a restart.
    const seeded = await this.client.execute({
      sql: 'SELECT version FROM schema_migrations WHERE version = ?',
      args: ['seed-companies-v1'],
    });
    if (seeded.rows.length) return;

    const names = [
      'Expro Bangladesh PLC.', 'Expro Specialized Hospital Ltd.', 'Expro Cold Store Ltd.',
      'Expro Super Plaza.', 'Expro Filling Station.', 'Expro Agro Ltd.', 'Expro Super Shop.',
      'Expro Builders & Properties Ltd.', 'Expro Sweet Dreams Park & Resort.',
    ];
    const existing = await this.client.execute('SELECT id, name, slug, payload, logo_url, cover_image, website_url, display_order, is_active FROM companies');
    const known = new Map(existing.rows.map((row) => [String(row.name).replace(/[.]$/, '').toLowerCase(), row]));
    const staleSeedNames = new Set(['expro welfare foundation', 'expro global child academy', 'expro energy']);
    const oldSeeds = existing.rows.filter((row) => staleSeedNames.has(String(row.name).toLowerCase()));
    if (oldSeeds.length) console.info(`Removing superseded legacy company seed records: ${oldSeeds.map((row) => row.name).join(', ')}`);
    const numericIds = existing.rows.map((row) => Number(row.id)).filter(Number.isFinite);
    let nextId = Math.max(0, ...numericIds) + 1;
    const commands = oldSeeds.map((row) => ({ sql: 'DELETE FROM companies WHERE id = ?', args: [row.id] }));
    names.forEach((name, index) => {
      const lookup = name.replace(/[.]$/, '').toLowerCase();
      const old = known.get(lookup);
      const oldPayload = old ? parsePayload(old.payload) : {};
      const slug = oldPayload.slug || slugify(name.replace(/[.]$/, ''));
      const item = {
        ...oldPayload,
        id: oldPayload.id ?? (old ? Number(old.id) || old.id : nextId++),
        name,
        slug,
        short_description: oldPayload.short_description ?? oldPayload.shortDescription ?? old?.short_description ?? oldPayload.description ?? '',
        description: oldPayload.details ?? oldPayload.fullDescription ?? old?.description ?? (oldPayload.short_description ? oldPayload.description : ''),
        logo_url: oldPayload.logo_url ?? oldPayload.logoUrl ?? oldPayload.image ?? old?.logo_url ?? '',
        cover_image: oldPayload.cover_image ?? oldPayload.coverImage ?? old?.cover_image ?? '',
        website_url: oldPayload.website_url ?? oldPayload.websiteUrl ?? old?.website_url ?? '',
        display_order: oldPayload.display_order ?? oldPayload.displayOrder ?? old?.display_order ?? (index + 1) * 10,
        is_active: oldPayload.is_active ?? oldPayload.isActive ?? (old?.is_active !== undefined ? Boolean(old.is_active) : true),
        icon: oldPayload.icon || 'fa-building',
      };
      commands.push(this.companyUpsert(item));
    });
    commands.push({
      sql: 'INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (?, ?)',
      args: ['seed-companies-v1', new Date().toISOString()],
    });
    await this.client.batch(commands, 'write');
  }

  companyUpsert(item) {
    const id = idValue(item);
    const slug = item.slug || slugify(item.name);
    const shortDescription = item.short_description ?? item.shortDescription ?? item.description ?? '';
    const description = item.details ?? item.fullDescription ?? (item.short_description ? item.description : '') ?? '';
    const logo = item.logo_url ?? item.logoUrl ?? item.logo ?? item.image ?? '';
    const website = item.website_url ?? item.websiteUrl ?? item.website ?? '';
    const order = Number(item.display_order ?? item.displayOrder ?? 0);
    const active = item.is_active ?? item.isActive ?? true;
    const payload = { ...item, id: item.id ?? id, name: item.name, slug, short_description: shortDescription, description, logo_url: logo, website_url: website, display_order: order, is_active: Boolean(active), image: logo, logo, icon: item.icon || 'fa-building' };
    return { sql: `INSERT INTO companies(id,name,slug,short_description,description,logo_url,cover_image,website_url,display_order,is_active,payload,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,slug=excluded.slug,short_description=excluded.short_description,description=excluded.description,logo_url=excluded.logo_url,cover_image=excluded.cover_image,website_url=excluded.website_url,display_order=excluded.display_order,is_active=excluded.is_active,payload=excluded.payload,updated_at=excluded.updated_at`, args: [id, item.name, slug, shortDescription, description, logo, item.cover_image || item.coverImage || '', website, order, active ? 1 : 0, JSON.stringify(payload), item.created_at || item.createdAt || new Date().toISOString(), new Date().toISOString()] };
  }

  async persist(data, executor = this.client) {
    const statements = [];
    for (const [key, table] of Object.entries(TABLE_FOR)) {
      if (!ALLOWED_TABLES.has(table)) continue;
      statements.push({ sql: `DELETE FROM ${table}` });
      for (const item of (data[key] || [])) {
        if (key === 'companies') { statements.push(this.companyUpsert(item)); continue; }
        const payload = JSON.stringify(item);
        const id = idValue(item);
        if (table === 'admins') statements.push({ sql: 'INSERT INTO admins(id,username,email,password_hash,payload,created_at,updated_at) VALUES(?,?,?,?,?,?,?)', args: [id, item.username || null, item.email || null, item.password || item.passwordHash || null, payload, item.createdAt || null, new Date().toISOString()] });
        else if (table === 'visitors') statements.push({ sql: 'INSERT INTO visitors(id,page,country,device,visited_at,payload) VALUES(?,?,?,?,?,?)', args: [id, item.page || null, item.country || null, item.device || null, item.date || item.visitedAt || null, payload] });
        else if (table === 'otps') statements.push({ sql: 'INSERT INTO otps(id,email,purpose,expires_at,payload) VALUES(?,?,?,?,?)', args: [id, item.email || null, item.purpose || null, item.expiresAt || null, payload] });
        else if (table === 'audit_logs') statements.push({ sql: 'INSERT INTO audit_logs(id,action,created_at,payload) VALUES(?,?,?,?)', args: [id, item.action || null, item.createdAt || item.timestamp || item.date || null, payload] });
        else if (table === 'products') statements.push({ sql: 'INSERT INTO products(id,name,category,image_url,payload,created_at,updated_at) VALUES(?,?,?,?,?,?,?)', args: [id, item.name || '', item.category || '', item.image || item.imageUrl || '', payload, item.createdAt || null, item.updatedAt || null] });
        else if (table === 'news') statements.push({ sql: 'INSERT INTO news(id,title,published_at,image_url,payload,created_at,updated_at) VALUES(?,?,?,?,?,?,?)', args: [id, item.title || '', item.date || item.publishedAt || null, item.image || item.imageUrl || '', payload, item.createdAt || null, item.updatedAt || null] });
        else if (table === 'messages') statements.push({ sql: 'INSERT INTO messages(id,name,email,subject,created_at,payload) VALUES(?,?,?,?,?,?)', args: [id, item.name || '', item.email || '', item.subject || '', item.createdAt || item.date || null, payload] });
        else if (table === 'media') statements.push({ sql: 'INSERT INTO media(id,title,media_type,url,created_at,payload) VALUES(?,?,?,?,?,?)', args: [id, item.title || item.name || '', item.type || item.mediaType || '', item.url || item.image || '', item.createdAt || item.date || null, payload] });
      }
    }
    for (const key of EXTRA_COLLECTIONS) {
      statements.push({ sql: 'DELETE FROM content_items WHERE collection = ?', args: [key] });
      for (const item of (data[key] || [])) statements.push({ sql: 'INSERT INTO content_items(collection,id,sort_order,payload) VALUES(?,?,?,?)', args: [key, idValue(item), Number(item.display_order || item.order || 0), JSON.stringify(item)] });
    }
    statements.push({ sql: 'DELETE FROM site_documents' });
    for (const key of ['config', 'about']) statements.push({ sql: 'INSERT INTO site_documents(key,payload,updated_at) VALUES(?,?,?)', args: [key, JSON.stringify(data[key] || {}), new Date().toISOString()] });
    statements.push({ sql: 'DELETE FROM settings' });
    if (data.settings !== undefined) statements.push({ sql: 'INSERT INTO settings(key,payload,updated_at) VALUES(?,?,?)', args: ['main', JSON.stringify(data.settings), new Date().toISOString()] });
    if (executor === this.client) await this.withRetry(() => executor.batch(statements, 'write'));
    else await executor.batch(statements);
    return data;
  }

  async getTursoData() {
    const output = { ...DEFAULT_DATA };
    for (const [key, table] of Object.entries(TABLE_FOR)) {
      const rows = key === 'companies'
        ? await this.client.execute('SELECT payload, logo_url, cover_image, website_url, display_order, is_active FROM companies ORDER BY display_order, name')
        : await this.client.execute(`SELECT payload FROM ${table}`);
      output[key] = rows.rows.map((row) => {
        const payload = parsePayload(row.payload);
        if (key !== 'companies') return payload;
        return {
          ...payload,
          logo_url: payload.logo_url || row.logo_url || '',
          cover_image: payload.cover_image || row.cover_image || '',
          website_url: payload.website_url || row.website_url || '',
          display_order: payload.display_order ?? row.display_order ?? 0,
          is_active: payload.is_active ?? Boolean(row.is_active),
        };
      });
    }
    for (const key of EXTRA_COLLECTIONS) {
      const result = await this.client.execute({ sql: 'SELECT payload FROM content_items WHERE collection = ? ORDER BY sort_order, id', args: [key] });
      output[key] = result.rows.map((row) => parsePayload(row.payload));
    }
    const documents = await this.client.execute('SELECT key,payload FROM site_documents');
    for (const row of documents.rows) output[row.key] = parsePayload(row.payload);
    const settings = await this.client.execute({ sql: 'SELECT payload FROM settings WHERE key = ?', args: ['main'] });
    output.settings = settings.rows.length ? parsePayload(settings.rows[0].payload) : null;
    return output;
  }

  async getAll() {
    await this.initialize();
    return this.withRetry(() => this.getTursoData());
  }

  async createAuthSession(sessionId, userId) {
    await this.initialize();
    await this.withRetry(() => this.client.execute({
      sql: 'INSERT INTO auth_sessions(session_id, user_id, created_at, revoked_at) VALUES(?,?,?,NULL)',
      args: [sessionId, String(userId), new Date().toISOString()],
    }));
  }

  async isAuthSessionActive(sessionId, userId) {
    await this.initialize();
    const result = await this.withRetry(() => this.client.execute({
      sql: 'SELECT session_id FROM auth_sessions WHERE session_id = ? AND user_id = ? AND revoked_at IS NULL',
      args: [sessionId, String(userId)],
    }));
    return result.rows.length > 0;
  }

  async revokeAuthSession(sessionId) {
    if (!sessionId) return;
    await this.initialize();
    await this.withRetry(() => this.client.execute({
      sql: 'UPDATE auth_sessions SET revoked_at = ? WHERE session_id = ? AND revoked_at IS NULL',
      args: [new Date().toISOString(), sessionId],
    }));
  }

  async revokeUserSessions(userId) {
    await this.initialize();
    await this.withRetry(() => this.client.execute({
      sql: 'UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL',
      args: [new Date().toISOString(), String(userId)],
    }));
  }

  async save(data) {
    await this.initialize();
    this.writeQueue = this.writeQueue.then(() => this.persist(data));
    return this.writeQueue;
  }

  async getCollection(key) { const data = await this.getAll(); return data[key] || []; }
  async setCollection(key, value) { return this.update((data) => { data[key] = value; return data; }); }
  async update(fn) {
    await this.initialize();
    const run = async () => { const data = await this.getTursoData(); const updated = await fn(data); return this.persist(updated); };
    this.writeQueue = this.writeQueue.then(run);
    return this.writeQueue;
  }
}

export const db = new TursoDatabase();
export default db;
