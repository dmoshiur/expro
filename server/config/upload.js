import multer from 'multer';
import { logger } from '../services/logger.js';
import sharp from 'sharp';
import { sendError } from '../utils/response.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Allowed: JPEG, PNG, GIF, WebP, SVG'));
  }
};

export const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
});

export const validateImageUpload = async (req, res, next) => {
  if (!req.file) return next();
  try {
    const metadata = await sharp(req.file.buffer, { limitInputPixels: 40_000_000, failOn: 'error' }).metadata();
    const expected = { 'image/jpeg': ['jpeg', 'jpg'], 'image/png': ['png'], 'image/gif': ['gif'], 'image/webp': ['webp'], 'image/svg+xml': ['svg'] }[req.file.mimetype] || [];
    if (!expected.includes(metadata.format)) return sendError(res, 'Image content does not match its declared MIME type.', 400);
    return next();
  } catch {
    return sendError(res, 'The uploaded file is not a valid image.', 400);
  }
};

export const logUpload = (req, file, url = '') => {
  if (file) {
    logger.upload(url || file.originalname, file.mimetype, req.ip);
  }
};

// Legacy path kept for backward compatibility with existing /uploads URLs
export const UPLOADS_DIR = null;
