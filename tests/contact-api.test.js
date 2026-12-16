/** End-to-end public contact form test with a mocked Resend API. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const API_KEY = 're_test_contact_key';
const TMP_DATA = path.join(os.tmpdir(), `expro-contact-resend-test-${process.pid}.json`);
fs.writeFileSync(TMP_DATA, JSON.stringify({ config: {}, messages: [], settings: { contact: { notificationEmails: ['admin@exprogroup.test', 'ops@exprogroup.test'] } } }));
process.env.EXPRO_DATA_FILE = TMP_DATA;
process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'contact-resend-test-secret';

const received = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (url.hostname !== 'api.resend.com') return originalFetch(input, init);
  const payload = init.body ? JSON.parse(init.body) : null;
  if (url.pathname === '/emails') {
    received.push(payload);
    return new Response(JSON.stringify({ id: `re_contact_${received.length}` }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (url.pathname === '/domains') return new Response(JSON.stringify({ data: [], has_more: false }), { status: 200, headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify({ message: 'Unknown endpoint' }), { status: 404, headers: { 'content-type': 'application/json' } });
};

const { default: settingsService } = await import('../server/services/settingsService.js');
const { default: app } = await import('../server/app.js');

let passed = 0;
const check = async (name, fn) => {
  try { await fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (error) { console.error(`  FAIL ${name}\n       ${error.message}`); process.exitCode = 1; }
};

let httpServer;
try {
  await settingsService.updateSettings({
    contact: { notificationEmails: ['admin@exprogroup.test', 'ops@exprogroup.test'] },
    resend: { fromEmail: 'notifications@example.test', fromName: 'Expro Group', enabled: true, enableContactForm: true },
  }, { resendApiKey: API_KEY });

  httpServer = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => httpServer.once('listening', resolve));
  const base = `http://127.0.0.1:${httpServer.address().port}`;
  const post = async (url, body) => {
    const response = await originalFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, json: await response.json() };
  };

  const submission = { name: 'Nadia Karim', email: 'nadia@example.com', subject: 'Distribution partnership', message: 'We would like to distribute your agro products in the north.' };
  const result = await post(`${base}/api/messages`, submission);
  await check('contact endpoint returns success and actual Resend delivery counts', () => {
    assert.equal(result.status, 200);
    assert.equal(result.json.success, true);
    assert.equal(result.json.data.emailNotification.delivered, true);
    assert.equal(result.json.data.emailNotification.failed, 0);
    assert.equal(result.json.data.emailNotification.attempted, 2);
  });
  await check('returns the stored message id', () => assert.equal(typeof result.json.data.id, 'number'));
  await check('sends to every configured notification recipient', () => {
    assert.ok(received.some((mail) => mail.to[0] === 'admin@exprogroup.test'));
    assert.ok(received.some((mail) => mail.to[0] === 'ops@exprogroup.test'));
  });
  await check('notification contains the form submission', () => {
    const admin = received.find((mail) => mail.to[0] === 'admin@exprogroup.test');
    assert.ok(admin);
    assert.match(admin.subject, /Contact Form: Distribution partnership/);
    assert.match(admin.text, /Nadia Karim/);
    assert.match(admin.text, /distribute your agro products/);
  });
  await check('sends the visitor a confirmation email', () => {
    const confirmation = received.find((mail) => mail.to[0] === 'nadia@example.com');
    assert.ok(confirmation);
    assert.match(confirmation.subject, /We received your message/);
  });
  await check('persists the message before the mail provider call', () => {
    const raw = JSON.parse(fs.readFileSync(TMP_DATA, 'utf8'));
    const stored = (raw.messages || []).find((message) => message.email === 'nadia@example.com');
    assert.ok(stored);
    assert.equal(stored.subject, 'Distribution partnership');
  });

  const bad = await post(`${base}/api/messages`, { name: '', email: 'not-an-email', subject: '', message: '' });
  await check('rejects invalid submissions without sending email', () => {
    assert.equal(bad.status, 422);
    assert.equal(bad.json.success, false);
    assert.equal(received.length, 3);
  });

  await settingsService.updateSettings({ resend: { enabled: false } });
  const disabled = await post(`${base}/api/messages`, { ...submission, subject: 'While Resend is off' });
  await check('stores the message and reports disabled delivery honestly', () => {
    assert.equal(disabled.status, 200);
    assert.equal(disabled.json.data.emailNotification.delivered, false);
    assert.equal(disabled.json.data.emailNotification.skipped, true);
    const raw = JSON.parse(fs.readFileSync(TMP_DATA, 'utf8'));
    assert.ok(raw.messages.some((message) => message.subject === 'While Resend is off'));
  });

  console.log(`\n${passed} contact API checks passed; ${received.length} mocked Resend email(s) submitted`);
} finally {
  if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
  globalThis.fetch = originalFetch;
  try { fs.unlinkSync(TMP_DATA); } catch { /* ignore */ }
}
