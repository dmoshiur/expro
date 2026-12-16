import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resend } from 'resend';
import env from './config/env.js';

const app = express();
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: env.isProduction ? { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"],
    objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], upgradeInsecureRequests: [],
  } } : false,
}));
app.use(compression());
app.use(express.json({ limit: '20kb' }));

const runtimeConfig = () => ({
  websiteName: 'Expro Group', email: env.supportEmail, supportEmail: env.supportEmail,
  maintenanceMode: env.maintenanceMode, maintenanceMessage: env.maintenanceMessage,
});
app.get('/runtime-config.js', (_req, res) => {
  res.type('application/javascript').send(`window.__EXPRO_CONFIG__ = ${JSON.stringify(runtimeConfig())};`);
});
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'expro-static-site' }));
app.get('/api/config', (_req, res) => res.json({
  websiteName: 'Expro Group',
  email: env.supportEmail,
  supportEmail: env.supportEmail,
  maintenanceMode: env.maintenanceMode,
  maintenanceMessage: env.maintenanceMessage,
}));

const contactLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false });
app.post('/api/messages', contactLimiter, async (req, res) => {
  const { name, email, subject, message } = req.body || {};
  const normalizedEmail = String(email || '').trim();
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254 ||
      typeof subject !== 'string' || !subject.trim() || subject.length > 180 ||
      typeof message !== 'string' || message.trim().length < 5 || message.length > 5000) {
    return res.status(422).json({ success: false, message: 'Please provide a name, valid email, subject and message.' });
  }
  if (!env.resendApiKey || !env.resendFromEmail || !env.contactToEmail) {
    return res.status(503).json({ success: false, message: 'Message delivery is not configured. Please email us directly.' });
  }
  try {
    const safeName = name.trim().replace(/[<>\r\n]/g, '');
    const safeSubject = subject.trim().replace(/[\r\n]/g, ' ').slice(0, 180);
    const resend = new Resend(env.resendApiKey);
    const { data, error } = await resend.emails.send({
      from: `${env.resendFromName.replace(/[<>\r\n]/g, '').trim()} <${env.resendFromEmail}>`,
      to: [env.contactToEmail],
      replyTo: normalizedEmail,
      subject: `Website enquiry: ${safeSubject}`,
      text: `Name: ${safeName}\nEmail: ${normalizedEmail}\nSubject: ${safeSubject}\n\n${message.trim()}`,
    });
    if (error) return res.status(502).json({ success: false, message: 'The message could not be delivered. Please try again or email us directly.' });
    return res.status(200).json({ success: true, delivered: true, id: data?.id || null });
  } catch (error) {
    console.error('Contact email delivery failed:', error?.message || error);
    return res.status(502).json({ success: false, message: 'The message could not be delivered. Please try again or email us directly.' });
  }
});

if (process.env.NODE_ENV === 'test') {
  app.use((_req, res) => res.status(404).json({ success: false, message: 'Not found' }));
} else {
  app.use(express.static(distDir, { index: false, maxAge: env.isProduction ? '1d' : 0, setHeaders(res, file) { if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get(/^(?!\/api).*/, (req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(path.join(distDir, 'index.html'), (error) => { if (error) next(error); });
  });
  app.use((_req, res) => res.status(404).type('text/plain').send('Not found'));
}

app.use((error, _req, res, _next) => {
  console.error('Request failed:', error?.message || error);
  res.status(500).json({ success: false, message: 'The request could not be completed.' });
});

export default app;
