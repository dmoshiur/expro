/** Resend mail-service integration tests against a mocked Resend HTTP API. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP_DATA = path.join(os.tmpdir(), `expro-resend-test-${process.pid}.json`);
fs.writeFileSync(TMP_DATA, JSON.stringify({ settings: { contact: { notificationEmails: ['admin@exprogroup.test'] } } }));
process.env.EXPRO_DATA_FILE = TMP_DATA;
process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'resend-test-secret';

const requests = [];
let nextEmailError = null;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (url.hostname !== 'api.resend.com') return originalFetch(input, init);
  const body = init.body ? JSON.parse(init.body) : null;
  requests.push({ url: url.toString(), method: init.method || 'GET', headers: new Headers(init.headers), body });
  if (url.pathname === '/domains' && init.method === 'GET') {
    return new Response(JSON.stringify({ data: [], has_more: false }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (url.pathname === '/emails' && init.method === 'POST') {
    if (nextEmailError) {
      const error = nextEmailError;
      nextEmailError = null;
      return new Response(JSON.stringify({ name: 'validation_error', message: error }), { status: 422, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ id: `re_test_${requests.length}` }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return new Response(JSON.stringify({ message: 'Unexpected mocked Resend endpoint' }), { status: 404, headers: { 'content-type': 'application/json' } });
};

const { default: settingsService } = await import('../server/services/settingsService.js');
const { default: mailService } = await import('../server/services/mailService.js');
const { default: db } = await import('../server/database/index.js');
const { decryptSecret } = await import('../server/services/cryptoService.js');

let passed = 0;
const check = async (name, callback) => {
  try { await callback(); passed += 1; console.log(`  ok   ${name}`); }
  catch (error) { console.error(`  FAIL ${name}\n       ${error.message}`); process.exitCode = 1; }
};

try {
  console.log('Resend settings and API');
  const apiKey = 're_test_expro_secret_key';
  await settingsService.updateSettings({
    contact: { notificationEmails: ['admin@exprogroup.test', 'ops@exprogroup.test'] },
    resend: {
      fromEmail: 'notifications@example.test', fromName: 'Expro Group', replyTo: 'reply@example.test',
      enabled: true, enableContactForm: true, enableOtp: true, enableForgotPassword: true, enableWelcome: true,
    },
    smtp: { host: 'legacy.mail.invalid', username: 'legacy@example.test', passwordEncrypted: 'legacy-secret' },
  }, { resendApiKey: apiKey });

  const storedSettings = await settingsService.getSettings(true);
  const publicSettings = await settingsService.getSettings(false);
  await check('encrypts the Resend API key at rest and decrypts for server use', async () => {
    assert.notEqual(storedSettings.resend.apiKeyEncrypted, apiKey);
    assert.equal(decryptSecret(storedSettings.resend.apiKeyEncrypted), apiKey);
    assert.equal((await settingsService.getEffectiveResendConfig()).apiKey, apiKey);
  });
  await check('never returns the stored API key in settings responses', async () => {
    assert.equal(publicSettings.resend.hasApiKey, true);
    assert.equal(publicSettings.resend.apiKeyEncrypted, '••••••••');
  });
  await check('ignores legacy SMTP settings when saving settings', async () => {
    assert.equal('smtp' in storedSettings, false);
    assert.equal('smtp' in publicSettings, false);
    assert.equal('smtp' in JSON.parse(fs.readFileSync(TMP_DATA, 'utf8')).settings, false);
  });

  const sent = await mailService.sendWithConfig({ to: 'visitor@example.test', subject: 'Resend integration', text: 'Plain text body', html: '<p>HTML body</p>' });
  await check('sends through Resend and reports delivery', async () => {
    assert.equal(sent.delivered, true);
    assert.match(sent.messageId, /^re_test_/);
    const request = requests.find((item) => item.url.endsWith('/emails'));
    assert.ok(request);
    assert.equal(request.headers.get('authorization'), `Bearer ${apiKey}`);
    assert.equal(request.body.from, 'Expro Group <notifications@example.test>');
    assert.deepEqual(request.body.to, ['visitor@example.test']);
    assert.equal(request.body.reply_to, 'reply@example.test');
    assert.equal(request.body.text, 'Plain text body');
    assert.equal(request.body.html, '<p>HTML body</p>');
  });

  const test = await mailService.testConnection('probe@example.test');
  await check('checks Resend API credentials and sends a test email', async () => {
    assert.equal(test.success, true);
    assert.match(test.message, /test email sent/i);
    assert.ok(requests.some((item) => new URL(item.url).pathname === '/domains'));
    assert.ok(requests.some((item) => item.body?.to?.[0] === 'probe@example.test'));
  });

  nextEmailError = 'sender domain is not verified';
  const failed = await mailService.sendWithConfig({ to: 'visitor@example.test', subject: 'Failure', text: 'This should fail' }).then(() => null).catch((error) => error);
  await check('surfaces Resend API delivery errors to callers', async () => {
    assert.ok(failed);
    assert.match(failed.message, /sender domain is not verified/i);
  });

  const disabled = await mailService.sendWithConfig({ to: 'visitor@example.test', subject: 'No API key', text: 'Not sent', resendOverride: { apiKey: '', fromEmail: '', enabled: true } });
  await check('handles missing configuration safely in development', async () => {
    assert.equal(disabled.delivered, false);
    assert.equal(disabled.devMode, true);
  });

  await mailService.sendContactFormNotification({ name: 'Ayesha Rahman', email: 'ayesha@example.test', subject: 'Partnership', message: 'We would like to discuss a partnership.' });
  await check('sends contact notifications to every configured recipient', async () => {
    assert.ok(requests.some((item) => item.body?.to?.[0] === 'admin@exprogroup.test'));
    assert.ok(requests.some((item) => item.body?.to?.[0] === 'ops@exprogroup.test'));
  });

  const confirmation = await mailService.sendContactConfirmation({ name: 'Ayesha Rahman', email: 'ayesha@example.test', subject: 'Partnership' });
  await check('sends visitor confirmation through Resend', async () => {
    assert.equal(confirmation.delivered, true);
    assert.ok(requests.some((item) => item.body?.to?.[0] === 'ayesha@example.test'));
  });

  await settingsService.updateSettings({ resend: { enabled: false } });
  const skipped = await mailService.sendContactFormNotification({ name: 'A', email: 'a@example.test', subject: 'Off', message: 'No send' });
  await check('honors disabled Resend delivery for contact notifications', async () => {
    assert.equal(skipped.skipped, true);
    assert.equal(skipped.attempted, 0);
  });

  console.log(`\n${passed} Resend checks passed`);
} finally {
  globalThis.fetch = originalFetch;
  try { fs.unlinkSync(TMP_DATA); } catch { /* ignore */ }
}
