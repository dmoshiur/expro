/** Guard against silently falling back to a local database or data file. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const oldUrl = process.env.TURSO_DATABASE_URL;
const oldToken = process.env.TURSO_AUTH_TOKEN;
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;

try {
  const { DEFAULT_DATA } = await import('../server/config/defaultData.js');
  assert.equal(DEFAULT_DATA.config.logoUrl, '/logo.png');
  assert.equal(DEFAULT_DATA.about.chairmanImage, '/founder.png');
  const { TursoDatabase } = await import('../server/database/index.js');
  const db = new TursoDatabase();
  assert.equal(typeof db.read, 'undefined');
  assert.equal(typeof db.write, 'undefined');
  await assert.rejects(db.initialize(), /TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required/);
  assert.equal(fs.existsSync(path.join(root, 'data.json')), false);
  assert.equal(fs.existsSync(path.join(root, 'public/logo.png')), true);
  assert.equal(fs.existsSync(path.join(root, 'public/founder.png')), true);
  console.log('  ok   requires Turso, ships the restored logo and founder portrait, and never creates a local database file');
} finally {
  if (oldUrl === undefined) delete process.env.TURSO_DATABASE_URL; else process.env.TURSO_DATABASE_URL = oldUrl;
  if (oldToken === undefined) delete process.env.TURSO_AUTH_TOKEN; else process.env.TURSO_AUTH_TOKEN = oldToken;
}
