/** Resend integration tests using the SDK against a mocked HTTP API. */
import assert from 'node:assert/strict';

const requests = [];
let nextError = null;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (url.hostname !== 'api.resend.com') return originalFetch(input, init);
  requests.push({ url, headers: new Headers(init.headers), body: init.body ? JSON.parse(init.body) : null });
  if (url.pathname === '/domains') {
    return new Response(JSON.stringify({ data: [], has_more: false }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (url.pathname === '/emails') {
    if (nextError) {
      const message = nextError;
      nextError = null;
      return new Response(JSON.stringify({ name: 'validation_error', message }), { status: 422, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ id: `re_test_${requests.length}` }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return new Response(JSON.stringify({ message: 'Unexpected endpoint' }), { status: 404, headers: { 'content-type': 'application/json' } });
};

const { default: mailService } = await import('../server/services/mailService.js');
const config = {
  enabled: true, apiKey: 're_test_expro_key', fromEmail: 'notices@example.test',
  fromName: 'Expro Group', replyTo: 'reply@example.test',
};
let passed = 0;
const check = async (name, fn) => {
  try { await fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (error) { console.error(`  FAIL ${name}\n       ${error.message}`); process.exitCode = 1; }
};

try {
  const result = await mailService.sendWithConfig({ to: 'visitor@example.test', subject: 'Service enquiry', text: 'Text body', html: '<p>HTML body</p>', resendOverride: config });
  await check('sends mail through Resend with the configured sender and reply-to', () => {
    const request = requests.find((entry) => entry.url.pathname === '/emails');
    assert.ok(request);
    assert.equal(request.headers.get('authorization'), `Bearer ${config.apiKey}`);
    assert.equal(request.body.from, 'Expro Group <notices@example.test>');
    assert.deepEqual(request.body.to, ['visitor@example.test']);
    assert.equal(request.body.reply_to, 'reply@example.test');
    assert.equal(request.body.text, 'Text body');
    assert.equal(request.body.html, '<p>HTML body</p>');
    assert.equal(result.delivered, true);
    assert.match(result.messageId, /^re_test_/);
  });

  const testResult = await mailService.testConnection('probe@example.test', config);
  await check('tests the API key and sends a test message without a database', () => {
    assert.equal(testResult.success, true);
    assert.ok(requests.some((entry) => entry.url.pathname === '/domains'));
    assert.ok(requests.some((entry) => entry.body?.to?.[0] === 'probe@example.test'));
  });

  nextError = 'sender domain is not verified';
  const error = await mailService.sendWithConfig({ to: 'visitor@example.test', subject: 'Failure', text: 'Body', resendOverride: config }).then(() => null, (value) => value);
  await check('surfaces provider delivery errors to callers', () => assert.match(error.message, /sender domain is not verified/i));
  await check('rejects an invalid sender before contacting Resend', async () => {
    const before = requests.length;
    await assert.rejects(mailService.sendWithConfig({ to: 'x@example.test', subject: 'Bad sender', text: 'Body', resendOverride: { ...config, fromEmail: 'bad' } }), /valid sender email/i);
    assert.equal(requests.length, before);
  });

  console.log(`\n${passed} Resend checks passed`);
} finally {
  globalThis.fetch = originalFetch;
}
