/** Static API and direct Resend delivery tests; no database or disk writes. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.RESEND_API_KEY = 're_test_static_site';
process.env.RESEND_FROM_EMAIL = 'notifications@example.test';
process.env.RESEND_FROM_NAME = 'Expro Group';
process.env.CONTACT_TO_EMAIL = 'hello@example.test';
process.env.SUPPORT_EMAIL = 'hello@example.test';
process.env.SITE_MAINTENANCE_MODE = 'true';
process.env.SITE_MAINTENANCE_MESSAGE = 'Back soon for testing.';

const requests = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (url.hostname !== 'api.resend.com') return originalFetch(input, init);
  requests.push({ url, init, body: init.body ? JSON.parse(init.body) : null });
  return new Response(JSON.stringify({ id: `email-${requests.length}` }), { status: 200, headers: { 'content-type': 'application/json' } });
};

const { default: app } = await import('../server/app.js');
let server;
let passed = 0;
const check = (label, fn) => { try { fn(); passed += 1; console.log(`  ok   ${label}`); } catch (error) { console.error(`  FAIL ${label}\n       ${error.message}`); process.exitCode = 1; } };

try {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const configResponse = await originalFetch(`${base}/api/config`);
  const config = await configResponse.json();
  check('serves runtime maintenance mode and support details', () => {
    assert.equal(config.maintenanceMode, true);
    assert.equal(config.maintenanceMessage, 'Back soon for testing.');
    assert.equal(config.supportEmail, 'hello@example.test');
  });
  const runtimeScript = await (await originalFetch(`${base}/runtime-config.js`)).text();
  check('provides runtime config before the app renders (no maintenance flash)', () => {
    assert.match(runtimeScript, /"maintenanceMode":true/);
    assert.match(runtimeScript, /Back soon for testing/);
  });

  const validMessage = { name: 'Nadia Karim', email: 'nadia@example.test', subject: 'Partnership', message: 'We would like to discuss a partnership.' };
  const send = (body) => originalFetch(`${base}/api/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const invalid = await send({ ...validMessage, email: 'bad' });
  check('rejects invalid contact submissions', () => assert.equal(invalid.status, 422));
  check('does not call Resend for invalid submissions', () => assert.equal(requests.length, 0));

  const response = await send(validMessage);
  const result = await response.json();
  check('sends valid contact messages directly through Resend', () => {
    assert.equal(response.status, 200);
    assert.equal(result.delivered, true);
    assert.equal(result.id, 'email-1');
    assert.equal(requests[0].url.pathname, '/emails');
    assert.equal(requests[0].body.from, 'Expro Group <notifications@example.test>');
    assert.deepEqual(requests[0].body.to, ['hello@example.test']);
    assert.equal(requests[0].body.reply_to, 'nadia@example.test');
    assert.match(requests[0].body.text, /Nadia Karim/);
    assert.match(requests[0].body.text, /discuss a partnership/);
  });

  const projectRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  check('contains no local database or JSON data store', () => {
    assert.equal(fs.existsSync(path.join(projectRoot, 'data.json')), false);
    assert.equal(fs.existsSync(path.join(projectRoot, 'server', 'database')), false);
    assert.equal(fs.existsSync(path.join(projectRoot, 'uploads')), false);
  });
  console.log(`\n${passed} static-site API checks passed`);
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  globalThis.fetch = originalFetch;
}
