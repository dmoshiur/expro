import settingsService from '../services/settingsService.js';
import mailService from '../services/mailService.js';
import cloudinaryService from '../services/cloudinaryService.js';
import auditService from '../services/auditService.js';
import imageService from '../services/imageService.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { sanitizeObject } from '../utils/sanitize.js';

export const settingsController = {
  async getSettings(req, res) {
    const settings = await settingsService.getSettings(false);
    return sendSuccess(res, 'Settings retrieved', {
      ...settings,
      systemStatus: {
        email: mailService.getStartupStatus(),
        cloudinary: cloudinaryService.getStartupStatus(),
      },
    });
  },

  async updateSettings(req, res) {
    try {
      const { resendApiKey, clearResendApiKey, ...updates } = req.body;
      if (resendApiKey !== undefined && (typeof resendApiKey !== 'string' || resendApiKey.length > 256)) {
        return sendError(res, 'Resend API key must be a string no longer than 256 characters', 400);
      }
      const settings = await settingsService.updateSettings(sanitizeObject(updates, 2000), {
        resendApiKey,
        clearResendApiKey,
      });

      await auditService.log(req, 'Global Settings Updated', {
        sections: Object.keys(updates),
      });

      if (updates.resend || resendApiKey || clearResendApiKey) {
        await auditService.log(req, 'Resend Email Settings Changed', { sections: ['resend'], apiKeyUpdated: Boolean(resendApiKey), apiKeyCleared: Boolean(clearResendApiKey) });
      }

      return sendSuccess(res, 'Settings saved successfully', settings);
    } catch (err) {
      return sendError(res, err.message, 400);
    }
  },

  async testEmail(req, res) {
    try {
      const { testEmail, resendApiKey } = req.body;
      const recipient = testEmail || req.user?.email;
      if (!recipient) return sendError(res, 'Test recipient email is required', 400);
      const current = await settingsService.getEffectiveResendConfig();
      const override = { ...current, ...(resendApiKey ? { apiKey: resendApiKey } : {}), enabled: true };
      const result = await mailService.testConnection(recipient, override);
      await auditService.log(req, 'Resend Email Test', { success: result.success, recipient });
      if (result.success) return sendSuccess(res, 'Resend email test succeeded', result);
      return sendError(res, result.message, 400, result);
    } catch (error) {
      return sendError(res, `Resend email test failed — ${error.message}`, 400);
    }
  },

  async uploadLogo(req, res) {
    try {
      const settings = await settingsService.getSettings(true);
      const result = await imageService.upload(req.file, 'logo', settings.branding.logoUrl);
      const updated = await settingsService.updateSettings({ branding: { logoUrl: result.url } });
      await auditService.log(req, 'Logo Updated', { logoUrl: result.url });
      return sendSuccess(res, 'Logo uploaded successfully', updated.branding);
    } catch (err) {
      return sendError(res, err.message, 400, err.message);
    }
  },

  async uploadFavicon(req, res) {
    try {
      const settings = await settingsService.getSettings(true);
      const result = await imageService.upload(req.file, 'favicon', settings.branding.faviconUrl);
      const updated = await settingsService.updateSettings({ branding: { faviconUrl: result.url } });
      await auditService.log(req, 'Favicon Updated', { faviconUrl: result.url });
      return sendSuccess(res, 'Favicon uploaded successfully', updated.branding);
    } catch (err) {
      return sendError(res, err.message, 400, err.message);
    }
  },

  async addContactEmail(req, res) {
    try {
      const emails = await settingsService.addNotificationEmail(req.body.email);
      await auditService.log(req, 'Contact Email Added', { email: req.body.email });
      return sendSuccess(res, 'Email added', { notificationEmails: emails });
    } catch (err) {
      return sendError(res, err.message, 400);
    }
  },

  async removeContactEmail(req, res) {
    try {
      const emails = await settingsService.removeNotificationEmail(req.body.email);
      await auditService.log(req, 'Contact Email Removed', { email: req.body.email });
      return sendSuccess(res, 'Email removed', { notificationEmails: emails });
    } catch (err) {
      return sendError(res, err.message, 400);
    }
  },

  async updateContactEmail(req, res) {
    try {
      const emails = await settingsService.updateNotificationEmail(
        req.body.oldEmail,
        req.body.newEmail
      );
      await auditService.log(req, 'Contact Email Edited', {
        oldEmail: req.body.oldEmail,
        newEmail: req.body.newEmail,
      });
      return sendSuccess(res, 'Email updated', { notificationEmails: emails });
    } catch (err) {
      return sendError(res, err.message, 400);
    }
  },

  async testUpload(req, res) {
    try {
      if (!req.file) {
        return sendError(res, 'No file uploaded', 400);
      }

      logger.info('upload', 'Test upload received', {
        filename: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        fieldname: req.file.fieldname,
      });

      const result = await cloudinaryService.uploadFromMulter(req.file, 'test-uploads');

      await auditService.log(req, 'Test Upload', {
        filename: req.file.originalname,
        url: result.url,
      });

      return sendSuccess(res, 'Upload test successful', {
        url: result.url,
        publicId: result.publicId,
        thumbnail: result.thumbnail,
        file: {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
        },
      });
    } catch (err) {
      logger.error('Test upload failed', {
        error: err.message,
        http_code: err.http_code,
        name: err.name,
        file: req.file ? {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
        } : null,
      });
      return sendError(
        res,
        err.message || 'Upload failed',
        400,
        {
          error: err.message,
          http_code: err.http_code,
          name: err.name,
        }
      );
    }
  },
};

export default settingsController;
