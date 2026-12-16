import 'dotenv/config';
import db from './index.js';

try {
  await db.initialize();
  const data = await db.getAll();
  const counts = Object.fromEntries(['users', 'companies', 'products', 'news', 'messages', 'media', 'visitors', 'otps', 'auditLogs'].map((key) => [key, (data[key] || []).length]));
  console.log('Turso schema is ready. Current record counts:', JSON.stringify(counts, null, 2));
  console.log('No local JSON database or file import is used.');
  process.exitCode = 0;
} catch (error) {
  console.error('Turso migration failed; the production server must not be switched to this database until the issue is resolved.');
  console.error(error.message);
  process.exitCode = 1;
}
