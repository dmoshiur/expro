import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import env from '../config/env.js';
import db from '../database/index.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../config/permissions.js';
import { stripPassword } from '../utils/response.js';

const SALT_ROUNDS = 10;
const RESET_LINK_TTL_MS = 30 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

const isBcryptHash = (value) =>
  typeof value === 'string' && value.startsWith('$2');

export const authService = {
  async hashPassword(password) {
    return bcrypt.hash(password, SALT_ROUNDS);
  },

  async verifyPassword(plainPassword, storedPassword) {
    if (!storedPassword) return false;
    if (isBcryptHash(storedPassword)) {
      return bcrypt.compare(plainPassword, storedPassword);
    }
    return plainPassword === storedPassword;
  },

  signToken(user, sessionId) {
    // No exp claim: the persistent Turso session record controls revocation,
    // so a successful admin login stays valid until explicit logout or revocation.
    return jwt.sign(
      {
        userId: user.id,
        username: user.username,
        role: user.role,
        forcePasswordChange: Boolean(user.forcePasswordChange),
        sessionId,
      },
      env.jwtSecret,
      { jwtid: sessionId }
    );
  },

  verifyToken(token) {
    return jwt.verify(token, env.jwtSecret);
  },

  async findUserByIdentifier(identifier) {
    const normalized = String(identifier || '').trim().toLowerCase();
    if (!normalized) return null;
    const data = await db.getAll();
    return (data.users || []).find((user) =>
      String(user.email || '').toLowerCase() === normalized ||
      String(user.username || '').toLowerCase() === normalized
    ) || null;
  },

  async findUserByUsername(username) {
    return this.findUserByIdentifier(username);
  },

  async findUserByEmail(email) {
    return this.findUserByIdentifier(email);
  },

  async findUserById(id) {
    const data = await db.getAll();
    const user = (data.users || []).find((u) => u.id === Number(id));
    if (!user) return null;
    return {
      ...stripPassword(user),
      permissions: user.permissions || DEFAULT_ROLE_PERMISSIONS[user.role] || {},
      status: user.status || 'active',
      forcePasswordChange: Boolean(user.forcePasswordChange),
      loginHistory: user.loginHistory || [],
      failedLoginAttempts: user.failedLoginAttempts || 0,
    };
  },

  async verifyCredentials(identifier, password) {
    const user = await this.findUserByIdentifier(identifier);
    if (!user) return { error: 'Invalid credentials' };
    if (user.status === 'suspended') return { error: 'Account suspended. Contact super admin.' };
    if ((user.failedLoginAttempts || 0) >= MAX_FAILED_ATTEMPTS) {
      return { error: 'Account locked due to too many failed attempts. Contact super admin.' };
    }

    const valid = await this.verifyPassword(password, user.password);
    if (!valid) return { error: 'Invalid credentials' };

    if (!isBcryptHash(user.password)) {
      await db.update(async (data) => {
        const idx = data.users.findIndex((entry) => entry.id === user.id);
        if (idx > -1) data.users[idx].password = await this.hashPassword(password);
        return data;
      });
    }
    return { user };
  },

  async createLoginSession(user) {
    const sessionId = crypto.randomUUID();
    const token = this.signToken(user, sessionId);
    await db.createAuthSession(sessionId, user.id);
    const safeUser = stripPassword({
      ...user,
      permissions: user.permissions || DEFAULT_ROLE_PERMISSIONS[user.role] || {},
    });
    return {
      user: safeUser,
      token,
      sessionExpiresAt: null,
      forcePasswordChange: Boolean(user.forcePasswordChange),
    };
  },

  async revokeSession(sessionId) {
    if (sessionId) await db.revokeAuthSession(sessionId);
  },

  async issuePasswordResetToken(email) {
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = Date.now() + RESET_LINK_TTL_MS;
    await db.update(async (data) => {
      data.otps = (data.otps || []).filter((entry) => entry.expiresAt > Date.now() - 24 * 60 * 60 * 1000);
      for (const entry of data.otps) {
        if (entry.email === email.toLowerCase() && entry.purpose === 'password-reset-link') entry.used = true;
      }
      data.otps.unshift({
        id: crypto.randomUUID(), email: email.toLowerCase(), purpose: 'password-reset-link',
        tokenHash, expiresAt, used: false, createdAt: Date.now(),
      });
      return data;
    });
    return { token, expiresAt };
  },

  async resetPasswordWithToken(token, newPassword) {
    const tokenHash = crypto.createHash('sha256').update(String(token || '')).digest('hex');
    let userId = null;
    let resetUser = null;
    await db.update(async (data) => {
      const record = (data.otps || []).find((entry) =>
        entry.purpose === 'password-reset-link' && !entry.used && entry.expiresAt > Date.now() &&
        entry.tokenHash === tokenHash
      );
      if (!record) return data;
      const index = (data.users || []).findIndex((user) => user.email?.toLowerCase() === record.email);
      record.used = true;
      if (index < 0) return data;
      data.users[index].password = await this.hashPassword(newPassword);
      data.users[index].forcePasswordChange = false;
      data.users[index].failedLoginAttempts = 0;
      userId = data.users[index].id;
      resetUser = { email: data.users[index].email, fullName: data.users[index].fullName };
      return data;
    });
    if (resetUser) await db.revokeUserSessions(userId);
    return resetUser;
  },

  async login(identifier, password) {
    const result = await this.verifyCredentials(identifier, password);
    if (result.error) return result;
    return this.createLoginSession(result.user);
  },

  async setupAdmin({ username, password, fullName, email }) {
    const data = await db.getAll();
    if (data.users?.length > 0) {
      throw new Error('Setup already completed');
    }

    const hashedPassword = await this.hashPassword(password);
    const newUser = {
      id: Date.now(),
      username,
      password: hashedPassword,
      fullName,
      email,
      role: 'super_admin',
      status: 'active',
      permissions: DEFAULT_ROLE_PERMISSIONS.super_admin,
      forcePasswordChange: false,
      failedLoginAttempts: 0,
      loginHistory: [],
    };

    data.users = [newUser];
    await db.save(data);

    return stripPassword(newUser);
  },

  async updateProfile(userId, updates) {
    let updatedUser = null;

    await db.update(async (data) => {
      const idx = (data.users || []).findIndex((u) => u.id === userId);
      if (idx === -1) throw new Error('User not found');

      const { password, ...safeUpdates } = updates;
      data.users[idx] = { ...data.users[idx], ...safeUpdates };

      if (password) {
        data.users[idx].password = await this.hashPassword(password);
        data.users[idx].forcePasswordChange = false;
      }

      updatedUser = stripPassword(data.users[idx]);
      return data;
    });

    if (updates.password) await db.revokeUserSessions(userId);
    return updatedUser;
  },

  async resetPassword(email, newPassword) {
    let updated = false;

    await db.update(async (data) => {
      const idx = (data.users || []).findIndex(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      );
      if (idx === -1) return data;

      data.users[idx].password = await this.hashPassword(newPassword);
      data.users[idx].forcePasswordChange = false;
      updated = true;
      return data;
    });

    if (updated) {
      const user = await this.findUserByEmail(email);
      if (user) await db.revokeUserSessions(user.id);
    }
    return updated;
  },

  async addUser(userData) {
    const data = await db.getAll();
    if ((data.users || []).some((u) => u.username === userData.username)) {
      throw new Error('Username already exists');
    }

    const hashedPassword = await this.hashPassword(userData.password);
    const item = {
      id: Date.now(),
      ...userData,
      password: hashedPassword,
      status: userData.status || 'active',
      permissions: userData.permissions || DEFAULT_ROLE_PERMISSIONS[userData.role] || {},
      forcePasswordChange: Boolean(userData.forcePasswordChange),
      failedLoginAttempts: 0,
      loginHistory: [],
    };

    await db.update(async (d) => {
      if (!d.users) d.users = [];
      d.users.unshift(item);
      return d;
    });

    return stripPassword(item);
  },
};

export default authService;
