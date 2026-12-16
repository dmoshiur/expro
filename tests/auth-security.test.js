/** Authentication invariants: no expiry, explicit revocation, and link-based recovery. */
import assert from 'node:assert/strict';
import { authService } from '../server/services/authService.js';
import { TursoDatabase } from '../server/database/index.js';
import templates from '../server/services/mailTemplates.js';

const token = authService.signToken({ id: 42, username: 'admin', role: 'super_admin' }, 'session-test-id');
const claims = authService.verifyToken(token);
assert.equal(claims.userId, 42);
assert.equal(claims.sessionId, 'session-test-id');
assert.equal(claims.exp, undefined, 'persistent sessions must not expire by JWT time');

const rows = new Map();
const sessionsDb = new TursoDatabase();
sessionsDb.initialized = true;
sessionsDb.client = {
  async execute(statement) {
    const sql = typeof statement === 'string' ? statement : statement.sql;
    const args = typeof statement === 'string' ? [] : statement.args;
    if (sql.startsWith('INSERT INTO auth_sessions')) {
      rows.set(args[0], { userId: args[1], revokedAt: null });
      return { rows: [], rowsAffected: 1 };
    }
    if (sql.startsWith('SELECT session_id FROM auth_sessions')) {
      const row = rows.get(args[0]);
      return { rows: row && row.userId === args[1] && !row.revokedAt ? [{ session_id: args[0] }] : [] };
    }
    if (sql.startsWith('UPDATE auth_sessions SET revoked_at') && sql.includes('session_id = ?')) {
      const row = rows.get(args[1]);
      if (row) row.revokedAt = args[0];
      return { rows: [], rowsAffected: row ? 1 : 0 };
    }
    if (sql.startsWith('UPDATE auth_sessions SET revoked_at')) {
      for (const row of rows.values()) if (row.userId === args[1]) row.revokedAt = args[0];
      return { rows: [], rowsAffected: 1 };
    }
    throw new Error(`Unexpected session SQL: ${sql}`);
  },
};
await sessionsDb.createAuthSession('session-test-id', 42);
assert.equal(await sessionsDb.isAuthSessionActive('session-test-id', 42), true);
await sessionsDb.revokeAuthSession('session-test-id');
assert.equal(await sessionsDb.isAuthSessionActive('session-test-id', 42), false);

const resetMail = templates.passwordResetLink({ fullName: '<Admin>', resetUrl: 'https://exprogroupbd.com/admin/reset-password?token=one-time' });
assert.match(resetMail, /Create a new password/);
assert.match(resetMail, /30 minutes/);
assert.match(resetMail, /&lt;Admin&gt;/);
assert.doesNotMatch(resetMail, /one-time code|verification code/i);

console.log('  ok   non-expiring sessions are revocable; password recovery uses a one-time reset link, not OTP');
