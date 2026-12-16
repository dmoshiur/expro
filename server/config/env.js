import dotenv from 'dotenv';
dotenv.config();

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const isTrue = (value) => ['1', 'true', 'yes', 'on'].includes(String(value || '').toLowerCase());

export const env = {
  port: parsePort(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  resendApiKey: process.env.RESEND_API_KEY || '',
  resendFromEmail: process.env.RESEND_FROM_EMAIL || '',
  resendFromName: process.env.RESEND_FROM_NAME || 'Expro Group',
  contactToEmail: process.env.CONTACT_TO_EMAIL || process.env.RESEND_REPLY_TO || '',
  supportEmail: process.env.SUPPORT_EMAIL || process.env.CONTACT_TO_EMAIL || 'info@exprogroup.com',
  maintenanceMode: isTrue(process.env.SITE_MAINTENANCE_MODE),
  maintenanceMessage: process.env.SITE_MAINTENANCE_MESSAGE || 'We are improving our website. Please check back soon.',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
};
export default env;
