import cloudinaryService from './cloudinaryService.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOCAL_UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const EXTENSION_BY_MIME = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg' };

const uploadLocally = async (file, previousUrl = '') => {
  const extension = EXTENSION_BY_MIME[file.mimetype];
  if (!extension || !Buffer.isBuffer(file.buffer) || file.size > 10 * 1024 * 1024) throw new Error('Invalid image upload. Allowed formats are JPEG, PNG, WebP, GIF and SVG (maximum 10 MB).');
  await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  const filename = `${randomUUID()}.webp`;
  const safeImage = await sharp(file.buffer, { limitInputPixels: 40_000_000, failOn: 'error' }).rotate().webp({ quality: 88 }).toBuffer();
  await fs.writeFile(path.join(LOCAL_UPLOADS_DIR, filename), safeImage, { flag: 'wx', mode: 0o644 });
  if (previousUrl.startsWith('/uploads/')) {
    const previousName = path.basename(decodeURIComponent(previousUrl.slice('/uploads/'.length)));
    if (previousName && previousName === previousUrl.slice('/uploads/'.length)) await fs.unlink(path.join(LOCAL_UPLOADS_DIR, previousName)).catch(() => {});
  }
  return { url: `/uploads/${filename}`, thumbnail: `/uploads/${filename}` };
};

const FOLDER_MAP = {
  companies: 'expro/companies',
  products: 'expro/products',
  news: 'expro/news',
  media: 'expro/media',
  partners: 'expro/partners',
  logo: 'expro/branding',
  favicon: 'expro/branding',
  avatar: 'expro/avatars',
};

export const imageService = {
  async upload(file, type = 'products', previousUrl = '') {
    if (!file) return { url: previousUrl, thumbnail: previousUrl };

    const folder = FOLDER_MAP[type] || 'expro/uploads';
    cloudinaryService.configure();
    if (!cloudinaryService.isConfigured()) return uploadLocally(file, previousUrl);
    const result = await cloudinaryService.uploadFromMulter(file, folder);
    if (previousUrl) await cloudinaryService.deleteByUrl(previousUrl);
    return { url: result.url, thumbnail: result.thumbnail, publicId: result.publicId };
  },

  async delete(url) {
    if (url?.startsWith('/uploads/')) {
      const filename = decodeURIComponent(url.slice('/uploads/'.length));
      if (filename && filename === path.basename(filename)) {
        await fs.unlink(path.join(LOCAL_UPLOADS_DIR, filename)).catch(() => {});
        return true;
      }
      return false;
    }
    return cloudinaryService.deleteByUrl(url);
  },
};

export default imageService;
