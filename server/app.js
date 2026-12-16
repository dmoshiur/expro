import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import env from './config/env.js';
import db from './database/index.js';
import authRoutes from './routes/authRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.join(__dirname, '..');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: env.isProduction
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
            imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
            connectSrc: ["'self'"],
            // Without an explicit frameSrc the map iframe falls back to
            // default-src 'self' and is blocked in production.
            frameSrc: ["'self'", 'https://www.google.com', 'https://maps.google.com', 'https://www.openstreetmap.org'],
            mediaSrc: ["'self'", 'https:', 'blob:'],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            upgradeInsecureRequests: [],
          },
        }
      : false,
  })
);

app.use(
  cors({
    origin: env.isProduction
      ? [env.appUrl, env.appUrl.replace(/\/$/, '')]
      : true,
    credentials: true,
  })
);

app.use(compression());
app.use(requestLogger);
app.use(apiLimiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve the maintenance/config state before client JavaScript mounts, so an
// offline site never briefly exposes public content during startup.
app.get('/runtime-config.js', async (_req, res) => {
  const data = await db.getAll();
  res.set('Cache-Control', 'no-store');
  res.type('application/javascript').send(`window.__EXPRO_CONFIG__ = ${JSON.stringify(data.config || {})};`);
});

app.use('/api', authRoutes);
app.use('/api', contentRoutes);
app.use('/api', settingsRoutes);
app.use('/api', adminRoutes);
app.use('/api', dashboardRoutes);

const uploadsPath = path.join(ROOT_DIR, 'uploads');
app.use('/uploads', express.static(uploadsPath, { maxAge: env.isProduction ? '30d' : 0, immutable: env.isProduction }));
app.use('/uploads', (_req, res) => res.status(404).type('text/plain').send('Upload not found'));

const distPath = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath, {
    index: false,
    maxAge: env.isProduction ? '1d' : 0,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }));

  app.get(/^(?!\/api).*/, (req, res, next) => {
    if (req.method !== 'GET') return next();
    const filePath = path.join(distPath, req.path);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return res.sendFile(filePath);
    }
    res.sendFile(path.join(distPath, 'index.html'), (err) => {
      if (err) next(err);
    });
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
