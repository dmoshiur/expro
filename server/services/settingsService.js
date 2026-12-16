import env from '../config/env.js';
import db from '../database/index.js';
import { encryptSecret, decryptSecret, maskSecret } from './cryptoService.js';

const DEFAULT_SETTINGS = {
  general: {
    websiteName: 'Expro Group',
    timezone: 'Asia/Dhaka',
    currency: 'BDT',
    language: 'en',
    maintenanceMode: false,
    maintenanceMessage: 'We are currently performing scheduled maintenance. Please check back soon.',
  },
  contact: {
    phone: '+880 1712 345678',
    email: 'info@exprogroup.com',
    supportEmail: 'support@exprogroup.com',
    address: 'Expro Tower, Gulshan-2, Dhaka-1212, Bangladesh',
    mapUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3650.5983460988937!2d90.4190289759715!3d23.797313086973347!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3755c7a0f443577d%3A0x6e65e656d0d21658!2sGulshan%2C%20Dhaka!5e0!3m2!1sen!2sbd!4v1714567890123!5m2!1sen!2sbd',
    notificationEmails: ['admin@exprogroup.com'],
  },
  branding: {
    logoUrl: 'https://nexalite-org.github.io/storage/logo.png',
    faviconUrl: '',
  },
  social: {
    facebook: '#',
    instagram: '',
    linkedin: '#',
    twitter: '',
    youtube: '#',
    whatsapp: '',
    telegram: '',
    messenger: '',
  },
  seo: {
    metaTitle: 'Expro Group - Legacy of Excellence',
    metaDescription: 'Leading conglomerate committed to sustainable development and quality.',
    keywords: 'expro, group, bangladesh, industry',
    googleAnalyticsId: '',
    facebookPixelId: '',
  },
  footer: {
    copyright:
      'We are a conglomerate committed to sustainable development, transparency, and quality.',
  },
  resend: {
    apiKeyEncrypted: '',
    fromEmail: '',
    fromName: 'Expro Group',
    replyTo: '',
    enabled: false,
    enableContactForm: true,
    enableOtp: true,
    enableForgotPassword: true,
    enableWelcome: true,
  },
  cloudinary: {
    enabled: Boolean(env.cloudinary?.cloudName),
    cloudName: env.cloudinary?.cloudName || '',
  },
  otp: {
    length: 6,
    expiryMinutes: 5,
    maxAttempts: 5,
    cooldownSeconds: 60,
  },
  security: {
    maxLoginAttempts: 5,
    sessionHours: 24,
    rememberMeDays: 30,
  },
};

const envResendDefaults = () => ({
  apiKeyEncrypted: env.resend.apiKey ? encryptSecret(env.resend.apiKey.trim()) : '',
  fromEmail: env.resend.fromEmail || '',
  fromName: env.resend.fromName || 'Expro Group',
  replyTo: env.resend.replyTo || '',
  enabled: Boolean(env.resend.apiKey && env.resend.fromEmail),
});

const migrateFromLegacyConfig = (config = {}) => ({
  contact: {
    phone: config.phone || DEFAULT_SETTINGS.contact.phone,
    email: config.email || DEFAULT_SETTINGS.contact.email,
    supportEmail: config.supportEmail || config.email || DEFAULT_SETTINGS.contact.supportEmail,
    address: config.address || DEFAULT_SETTINGS.contact.address,
    mapUrl: config.mapUrl || DEFAULT_SETTINGS.contact.mapUrl,
    notificationEmails: config.notificationEmails || DEFAULT_SETTINGS.contact.notificationEmails,
  },
  branding: {
    logoUrl: config.logoUrl || DEFAULT_SETTINGS.branding.logoUrl,
    faviconUrl: config.faviconUrl || '',
  },
  social: {
    facebook: config.facebookUrl || config.facebook || DEFAULT_SETTINGS.social.facebook,
    instagram: config.instagramUrl || config.instagram || '',
    linkedin: config.linkedinUrl || config.linkedin || DEFAULT_SETTINGS.social.linkedin,
    twitter: config.twitterUrl || config.twitter || '',
    youtube: config.youtubeUrl || config.youtube || DEFAULT_SETTINGS.social.youtube,
    whatsapp: config.whatsappUrl || config.whatsapp || '',
    telegram: config.telegramUrl || config.telegram || '',
    messenger: config.messengerUrl || config.messenger || '',
  },
  footer: {
    copyright: config.footerText || DEFAULT_SETTINGS.footer.copyright,
  },
  seo: {
    metaTitle: config.metaTitle || DEFAULT_SETTINGS.seo.metaTitle,
    metaDescription: config.metaDescription || DEFAULT_SETTINGS.seo.metaDescription,
    keywords: config.keywords || DEFAULT_SETTINGS.seo.keywords,
    googleAnalyticsId: config.googleAnalyticsId || '',
    facebookPixelId: config.facebookPixelId || '',
  },
});

const deepMerge = (base, patch) => {
  const result = { ...base };
  for (const key of Object.keys(patch || {})) {
    if (patch[key] && typeof patch[key] === 'object' && !Array.isArray(patch[key])) {
      result[key] = deepMerge(base[key] || {}, patch[key]);
    } else if (patch[key] !== undefined) {
      result[key] = patch[key];
    }
  }
  return result;
};

export const settingsService = {
  async ensureSettings() {
    const data = await db.getAll();

    const legacy = data.config ? migrateFromLegacyConfig(data.config) : {};

    // Always deep-merge over the defaults. A data.json written by an older
    // version can be missing whole groups (branding, otp, security...), and
    // syncPublicConfig reads those paths unconditionally — without this the
    // first settings update after an upgrade throws a TypeError.
    const merged = deepMerge(deepMerge(DEFAULT_SETTINGS, legacy), {
      resend: deepMerge(DEFAULT_SETTINGS.resend, envResendDefaults()),
    });

    const { smtp: _legacySmtp, ...persistedSettings } = data.settings || {};
    const completed = deepMerge(merged, persistedSettings);

    if (!data.settings || JSON.stringify(completed) !== JSON.stringify(data.settings)) {
      data.settings = completed;
      await this.syncPublicConfig(data);
      await db.save(data);
    }

    return data.settings;
  },

  syncPublicConfig(data) {
    const s = data.settings || {};
    // Destructured with defaults so a partially-populated settings object can
    // never throw here — this runs on every settings write and at startup.
    const {
      branding = {},
      contact = {},
      social = {},
      footer = {},
      seo = {},
      general = {},
    } = s;

    data.config = {
      ...(data.config || {}),
      logoUrl: branding.logoUrl,
      faviconUrl: branding.faviconUrl,
      phone: contact.phone,
      email: contact.email,
      supportEmail: contact.supportEmail,
      address: contact.address,
      mapUrl: contact.mapUrl,
      notificationEmails: contact.notificationEmails,
      facebookUrl: social.facebook,
      instagramUrl: social.instagram,
      linkedinUrl: social.linkedin,
      twitterUrl: social.twitter,
      youtubeUrl: social.youtube,
      whatsappUrl: social.whatsapp,
      telegramUrl: social.telegram,
      messengerUrl: social.messenger,
      footerText: footer.copyright,
      metaTitle: seo.metaTitle,
      metaDescription: seo.metaDescription,
      keywords: seo.keywords,
      googleAnalyticsId: seo.googleAnalyticsId,
      facebookPixelId: seo.facebookPixelId,
      websiteName: general.websiteName,
      timezone: general.timezone,
      currency: general.currency,
      language: general.language,
      maintenanceMode: general.maintenanceMode,
      maintenanceMessage: general.maintenanceMessage,
    };
    return data.config;
  },

  maskSecrets(settings) {
    const masked = JSON.parse(JSON.stringify(settings));
    if (masked.resend) {
      masked.resend = { ...masked.resend, apiKeyEncrypted: maskSecret(masked.resend.apiKeyEncrypted), hasApiKey: Boolean(masked.resend.apiKeyEncrypted) };
    }
    return masked;
  },

  async getSettings(includeSecrets = false) {
    await this.ensureSettings();
    const data = await db.getAll();
    return includeSecrets ? data.settings : this.maskSecrets(data.settings);
  },

  async getEffectiveResendConfig() {
    await this.ensureSettings();
    const data = await db.getAll();
    const resend = data.settings.resend || {};
    const envDefaults = envResendDefaults();
    const encryptedKey = resend.apiKeyEncrypted || envDefaults.apiKeyEncrypted;
    return {
      provider: 'resend',
      apiKey: encryptedKey ? decryptSecret(encryptedKey) : '',
      fromEmail: resend.fromEmail || envDefaults.fromEmail,
      fromName: resend.fromName || envDefaults.fromName || 'Expro Group',
      replyTo: resend.replyTo || envDefaults.replyTo || '',
      enabled: resend.enabled ?? envDefaults.enabled,
      enableContactForm: resend.enableContactForm ?? true,
      enableOtp: resend.enableOtp ?? true,
      enableForgotPassword: resend.enableForgotPassword ?? true,
      enableWelcome: resend.enableWelcome ?? true,
    };
  },

  async updateSettings(updates, { resendApiKey, clearResendApiKey = false } = {}) {
    await this.ensureSettings();

    // Never accept or persist provider credentials from the retired SMTP config.
    if (updates && typeof updates === 'object') delete updates.smtp;

    let savedSettings = null;

    await db.update(async (data) => {
      const current = data.settings;

      if (updates.resend) {
        const resendUpdate = { ...updates.resend };
        delete resendUpdate.apiKeyEncrypted;
        delete resendUpdate.hasApiKey;
        delete resendUpdate.apiKey;
        if (resendApiKey) resendUpdate.apiKeyEncrypted = encryptSecret(resendApiKey.trim());
        else if (clearResendApiKey) resendUpdate.apiKeyEncrypted = '';
        updates.resend = resendUpdate;
      } else if (resendApiKey || clearResendApiKey) {
        updates.resend = {
          ...(resendApiKey ? { apiKeyEncrypted: encryptSecret(resendApiKey.trim()) } : {}),
          ...(clearResendApiKey ? { apiKeyEncrypted: '' } : {}),
        };
      }

      if (updates.contact?.notificationEmails) {
        updates.contact.notificationEmails = [
          ...new Set(
            updates.contact.notificationEmails
              .map((e) => String(e).trim().toLowerCase())
              .filter(Boolean)
          ),
        ];
      }

      data.settings = deepMerge(current, updates);
      this.syncPublicConfig(data);
      savedSettings = this.maskSecrets(data.settings);
      return data;
    });

    return savedSettings;
  },

  async addNotificationEmail(email) {
    const normalized = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      throw new Error('Invalid email format');
    }

    await this.ensureSettings();
    let emails = [];

    await db.update(async (data) => {
      if (!data.settings) data.settings = { ...DEFAULT_SETTINGS };
      const list = data.settings.contact.notificationEmails || [];
      if (list.includes(normalized)) {
        throw new Error('Email already exists');
      }
      data.settings.contact.notificationEmails = [...list, normalized];
      this.syncPublicConfig(data);
      emails = data.settings.contact.notificationEmails;
      return data;
    });

    return emails;
  },

  async removeNotificationEmail(email) {
    const normalized = String(email).trim().toLowerCase();
    let emails = [];

    await db.update(async (data) => {
      data.settings.contact.notificationEmails = (
        data.settings.contact.notificationEmails || []
      ).filter((e) => e !== normalized);
      settingsService.syncPublicConfig(data);
      emails = data.settings.contact.notificationEmails;
      return data;
    });

    return emails;
  },

  async updateNotificationEmail(oldEmail, newEmail) {
    const oldNorm = String(oldEmail).trim().toLowerCase();
    const newNorm = String(newEmail).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newNorm)) {
      throw new Error('Invalid email format');
    }

    let emails = [];

    await db.update(async (data) => {
      const list = data.settings.contact.notificationEmails || [];
      if (list.includes(newNorm) && newNorm !== oldNorm) {
        throw new Error('Email already exists');
      }
      data.settings.contact.notificationEmails = list.map((e) => (e === oldNorm ? newNorm : e));
      settingsService.syncPublicConfig(data);
      emails = data.settings.contact.notificationEmails;
      return data;
    });

    return emails;
  },
};

export default settingsService;
