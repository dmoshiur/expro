import { Resend } from 'resend';
import env from '../config/env.js';
import settingsService from './settingsService.js';
import templates from './mailTemplates.js';
import logger from './logger.js';

const REQUEST_TIMEOUT_MS = 15000;
let startupStatus = { verified: false, message: 'Not verified yet', lastCheck: null };

const resolveEmail = async (override = null) => {
  if (override) return { ...override, provider: 'resend' };
  return settingsService.getEffectiveResendConfig();
};

const apiError = (error) => {
  const message = error?.message || 'Resend API request failed';
  const wrapped = new Error(message);
  wrapped.name = error?.name || 'ResendError';
  wrapped.statusCode = error?.statusCode;
  return wrapped;
};

const fromHeader = (email) => {
  const value = String(email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error('A valid sender email address is required. Use an address on a domain verified with Resend.');
  return value;
};

export const mailService = {
  getStartupStatus() { return startupStatus; },

  async verifyOnStartup() {
    try {
      const email = await settingsService.getEffectiveResendConfig();
      if (!email.enabled) {
        startupStatus = { verified: false, message: 'Email delivery disabled', lastCheck: new Date().toISOString() };
        console.log(startupStatus.message);
        return startupStatus;
      }
      if (!email.apiKey || !email.fromEmail) {
        startupStatus = { verified: false, message: 'Resend is not configured — add an API key and verified sender', lastCheck: new Date().toISOString() };
        console.log(startupStatus.message);
        return startupStatus;
      }
      const { data, error } = await new Resend(email.apiKey).domains.list({ limit: 1 });
      if (error) throw apiError(error);
      startupStatus = { verified: true, message: 'Resend API connected', lastCheck: new Date().toISOString(), domains: data?.data?.length ?? 0 };
      console.log(startupStatus.message);
      return startupStatus;
    } catch (error) {
      startupStatus = { verified: false, message: `Resend connection failed — ${error.message}`, lastCheck: new Date().toISOString(), error: error.message };
      logger.error('Resend startup verification failed', { error: error.message });
      console.error(startupStatus.message);
      return startupStatus;
    }
  },

  async isConfigured() {
    const email = await settingsService.getEffectiveResendConfig();
    return Boolean(email.enabled && email.apiKey && email.fromEmail);
  },

  async sendWithConfig({ to, subject, text, html, resendOverride = null }) {
    const email = await resolveEmail(resendOverride);
    if (!email.enabled || !email.apiKey || !email.fromEmail) {
      if (env.isProduction) throw new Error('Resend email delivery is not configured');
      logger.warn('email', 'Development mode — Resend not configured; message not sent', { to, subject });
      return { delivered: false, devMode: true, messageId: null, to, subject };
    }

    const fromEmail = fromHeader(email.fromEmail);
    const from = email.fromName ? `${String(email.fromName).replace(/[<>\r\n]/g, '').trim()} <${fromEmail}>` : fromEmail;
    const client = new Resend(email.apiKey);
    const { data, error } = await client.emails.send({
      from,
      to: Array.isArray(to) ? to : [to],
      subject: String(subject || '').slice(0, 998),
      text: text || undefined,
      html: html || undefined,
      ...(email.replyTo ? { replyTo: email.replyTo } : {}),
    }, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (error) throw apiError(error);

    logger.info('email', 'Email sent with Resend', { to, subject, messageId: data?.id });
    return { delivered: true, devMode: false, messageId: data?.id || null, to, subject };
  },

  async testConnection(testEmail, resendOverride = null) {
    try {
      const email = await resolveEmail(resendOverride);
      if (!email.apiKey) throw new Error('Resend API key is required');
      if (testEmail) fromHeader(email.fromEmail);
      const { error } = await new Resend(email.apiKey).domains.list({ limit: 1 }, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      if (error) throw apiError(error);
      if (testEmail) {
        await this.sendWithConfig({
          to: testEmail,
          subject: 'Expro Group — Resend delivery test',
          text: 'Resend API connection verified successfully.',
          html: templates.emailTest(),
          resendOverride: { ...email, enabled: true },
        });
      }
      return { success: true, message: testEmail ? 'Resend API verified and test email sent.' : 'Resend API key verified.' };
    } catch (error) {
      logger.error('Resend test failed', { error: error.message });
      return { success: false, message: `Resend test failed — ${error.message}` };
    }
  },

  async sendOtpEmail(to, otp, purpose = 'verification') {
    const email = await settingsService.getEffectiveResendConfig();
    if (!email.enabled || (purpose !== 'login' && !email.enableOtp)) {
      if (!env.isProduction) {
        logger.warn('email', 'Development OTP email skipped', { to, purpose, otp });
        return { delivered: false, devMode: true };
      }
      throw new Error('OTP email is disabled');
    }
    const subject = purpose === 'login' ? 'Expro Group — Sign-in verification code' : 'Expro Group — Verification code';
    return this.sendWithConfig({ to, subject, text: `Your ${purpose === 'login' ? 'sign-in ' : ''}verification code is ${otp}. It expires in 5 minutes.`, html: templates.otp(otp, purpose) });
  },

  async sendPasswordResetLink({ to, fullName, resetUrl }) {
    const email = await settingsService.getEffectiveResendConfig();
    if (!email.enabled || email.enableForgotPassword === false) throw new Error('Password reset email is disabled');
    return this.sendWithConfig({
      to,
      subject: 'Expro Group — Reset your admin password',
      text: `Hello ${fullName || 'there'},\n\nUse this one-time link to reset your password. It expires in 30 minutes:\n${resetUrl}\n\nIf you did not request this, ignore this message.`,
      html: templates.passwordResetLink({ fullName, resetUrl }),
    });
  },

  async sendPasswordResetSuccess({ to, fullName }) {
    return this.sendWithConfig({
      to,
      subject: 'Expro Group — Password changed',
      text: `Hello ${fullName || 'there'},\n\nYour admin password has been changed. All existing sign-in sessions have been revoked.`,
      html: templates.passwordResetSuccess({ fullName }),
    });
  },

  async sendContactFormNotification(messageData) {
    const email = await settingsService.getEffectiveResendConfig();
    if (!email.enabled || !email.enableContactForm) {
      logger.warn('email', 'Contact notification skipped — Resend or contact email is disabled');
      return { attempted: 0, delivered: 0, failed: 0, skipped: true, results: [] };
    }
    const settings = await settingsService.getSettings(true);
    const recipients = (settings.contact.notificationEmails || []).filter(Boolean);
    if (!recipients.length) {
      logger.warn('email', 'No notification email addresses configured');
      return { attempted: 0, delivered: 0, failed: 0, skipped: true, results: [] };
    }
    const subject = `Contact Form: ${messageData.subject}`;
    const html = templates.contactForm(messageData);
    const text = `From: ${messageData.name} (${messageData.email})\nSubject: ${messageData.subject}\n\n${messageData.message}`;
    const results = await Promise.all(recipients.map(async (to) => {
      try { await this.sendWithConfig({ to, subject, text, html }); return { to, ok: true }; }
      catch (error) { logger.error('Contact notification failed', { to, error: error.message }); return { to, ok: false, error: error.message }; }
    }));
    return { attempted: results.length, delivered: results.filter((result) => result.ok).length, failed: results.filter((result) => !result.ok).length, skipped: false, results };
  },

  async sendContactConfirmation(messageData) {
    const email = await settingsService.getEffectiveResendConfig();
    if (!email.enabled) return { delivered: false, skipped: true };
    try {
      return await this.sendWithConfig({
        to: messageData.email,
        subject: 'Expro Group — We received your message',
        text: `Hi ${messageData.name},\n\nThank you for contacting Expro Group. We received your message and will respond shortly.\n\nSubject: ${messageData.subject}`,
        html: templates.contactConfirmation(messageData),
      });
    } catch (error) {
      logger.error('Contact confirmation failed', { to: messageData.email, error: error.message });
      return { delivered: false, error: error.message };
    }
  },

  async sendAdminInvitation({ to, fullName, username, tempPassword, loginUrl }) {
    const email = await settingsService.getEffectiveResendConfig();
    if (!email.enabled) { logger.warn('email', 'Admin invitation skipped — Resend disabled', { to }); return null; }
    return this.sendWithConfig({ to, subject: 'Expro Group — Admin Account Invitation', text: `Username: ${username}\nTemporary Password: ${tempPassword}\nLogin: ${loginUrl}`, html: templates.adminInvitation({ fullName, username, tempPassword, loginUrl }) });
  },

  async sendWelcomeEmail({ to, fullName }) {
    const email = await settingsService.getEffectiveResendConfig();
    if (!email.enabled || !email.enableWelcome) return null;
    return this.sendWithConfig({ to, subject: 'Welcome to Expro Group', text: `Welcome ${fullName}!`, html: templates.welcome({ fullName }) });
  },
};

export default mailService;
