import db from '../database/index.js';
import authService from '../services/authService.js';
import adminService from '../services/adminService.js';
import otpService from '../services/otpService.js';
import settingsService from '../services/settingsService.js';
import mailService from '../services/mailService.js';
import { logger } from '../services/logger.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { sanitizeObject } from '../utils/sanitize.js';
import env from '../config/env.js';

export const authController = {
  async checkSetup(req, res) {
    const data = await db.getAll();
    const needsSetup = !data.users || data.users.length === 0;
    return sendSuccess(res, 'Setup status retrieved', { needsSetup });
  },

  async setup(req, res) {
    try {
      const safeBody = sanitizeObject(req.body);
      const user = await authService.setupAdmin(safeBody);
      return sendSuccess(res, 'Setup completed successfully', { user }, 201);
    } catch (err) {
      return sendError(res, err.message, 403, err.message);
    }
  },

  async login(req, res) {
    const identifier = req.body.identifier || req.body.username || '';
    const { password, rememberMe = false, otp } = req.body;
    const credentials = await authService.verifyCredentials(identifier, password);

    if (credentials.error) {
      logger.loginAttempt(identifier, false, req.ip);
      const user = await authService.findUserByIdentifier(identifier);
      if (user) await adminService.recordLogin(user, req, false, rememberMe);
      return sendError(res, credentials.error, 401, credentials.error);
    }

    const user = credentials.user;
    if (!otp) {
      if (!user.email) return sendError(res, 'A recovery email is required to complete secure sign-in.', 403);
      const mailConfig = await settingsService.getEffectiveResendConfig();
      if (!mailConfig.enabled) {
        return sendError(res, 'Email verification is not configured. Ask the super admin to enable Resend OTP delivery.', 503);
      }
      try {
        await otpService.createAndSendOtp(user.email, 'login', req.ip);
      } catch (err) {
        return sendError(res, err.message, err.statusCode || 429, err.message);
      }
      const [local, domain] = user.email.split('@');
      const emailHint = `${local.slice(0, 1)}${'*'.repeat(Math.max(2, local.length - 1))}@${domain}`;
      return sendSuccess(res, 'A sign-in verification code was sent to your email.', {
        otpRequired: true, emailHint,
      }, 202);
    }

    try {
      await otpService.verifyOtp(user.email, otp, 'login', { consume: true, ip: req.ip });
    } catch (err) {
      logger.loginAttempt(identifier, false, req.ip);
      return sendError(res, err.message, 401, err.message);
    }

    const result = await authService.createLoginSession(user);
    logger.loginAttempt(identifier, true, req.ip);
    await adminService.recordLogin(user, req, true, rememberMe);
    return sendSuccess(res, 'Login successful', result);
  },

  async logout(req, res) {
    await authService.revokeSession(req.user?.sessionId);
    await adminService.recordLogout(req);
    return sendSuccess(res, 'Logged out successfully', null);
  },

  async updateProfile(req, res) {
    try {
      const { userId, ...updates } = sanitizeObject(req.body);
      if (req.user && req.user.userId !== userId && req.user.role !== 'super_admin') {
        return sendError(res, 'Not authorized to update this profile', 403);
      }
      const user = await authService.updateProfile(Number(userId), updates);
      return sendSuccess(res, 'Profile updated successfully', { user });
    } catch (err) {
      return sendError(res, err.message, 404, err.message);
    }
  },

  async forgotPassword(req, res) {
    const email = String(req.body.email || '').trim().toLowerCase();
    const genericMessage = 'If an account exists for that email, a password reset link has been sent.';
    const mailConfig = await settingsService.getEffectiveResendConfig();
    if (!mailConfig.enabled || mailConfig.enableForgotPassword === false) {
      return sendError(res, 'Password reset email delivery is not configured.', 503);
    }

    const user = await authService.findUserByEmail(email);
    if (!user) {
      logger.passwordReset(email, false, req.ip);
      return sendSuccess(res, genericMessage, { requestAccepted: true }, 202);
    }

    try {
      const { token } = await authService.issuePasswordResetToken(email);
      const resetUrl = new URL('/admin/reset-password', env.appUrl);
      resetUrl.searchParams.set('token', token);
      await mailService.sendPasswordResetLink({ to: user.email, fullName: user.fullName, resetUrl: resetUrl.toString() });
      logger.passwordReset(email, true, req.ip);
      return sendSuccess(res, genericMessage, { requestAccepted: true }, 202);
    } catch (err) {
      logger.error('Password reset link delivery failed', { email, error: err.message });
      return sendError(res, 'Password reset email could not be sent. Please try again later.', 503);
    }
  },

  async resetPassword(req, res) {
    const { token, newPassword } = req.body;
    const user = await authService.resetPasswordWithToken(token, newPassword);
    if (!user) return sendError(res, 'This password reset link is invalid, expired, or already used.', 400);
    try {
      await mailService.sendPasswordResetSuccess({ to: user.email, fullName: user.fullName });
    } catch (err) {
      logger.error('Password reset confirmation email failed', { error: err.message });
    }
    logger.passwordReset(user.email, true, req.ip);
    return sendSuccess(res, 'Password changed successfully. You can now sign in with your new password.', null);
  },
};

export const otpController = {
  async sendOtp(req, res) {
    const { email, purpose = 'verification' } = req.body;

    if (purpose === 'reset' || purpose === 'login') return sendError(res, 'Use the secure account flow for this verification code.', 400);

    try {
      const result = await otpService.createAndSendOtp(email, purpose, req.ip);
      return sendSuccess(res, 'OTP sent successfully', result);
    } catch (err) {
      return sendError(res, err.message, 429, err.message);
    }
  },

  async verifyOtp(req, res) {
    const { email, otp, purpose = 'verification' } = req.body;

    if (purpose === 'reset' || purpose === 'login') return sendError(res, 'Use the secure account flow for this verification code.', 400);

    try {
      const consume = purpose !== 'reset';
      const result = await otpService.verifyOtp(email, otp, purpose, { consume, ip: req.ip });
      return sendSuccess(res, 'OTP verified successfully', result);
    } catch (err) {
      return sendError(res, err.message, 400, err.message);
    }
  },

  async resendOtp(req, res) {
    const { email, purpose = 'verification' } = req.body;

    if (purpose === 'reset' || purpose === 'login') return sendError(res, 'Use the secure account flow for this verification code.', 400);

    try {
      const result = await otpService.resendOtp(email, purpose, req.ip);
      return sendSuccess(res, 'OTP resent successfully', result);
    } catch (err) {
      return sendError(res, err.message, 429, err.message);
    }
  },
};
