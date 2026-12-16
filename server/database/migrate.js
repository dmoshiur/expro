import 'dotenv/config';
import db from './index.js';

try {
  await db.initialize();
  const data = await db.getAll();
  const counts = Object.fromEntries(['users', 'companies', 'products', 'news', 'messages', 'media', 'visitors', 'otps', 'auditLogs'].map((key) => [key, (data[key] || []).length]));
  console.log('Turso is ready. Imported record counts:', JSON.stringify(counts, null, 2));
  console.log('The original data.json file and its timestamped .backup-* copy have been retained.');
  process.exitCode = 0;
} catch (error) {
  console.error('Turso migration failed; the production server must not be switched to this database until the issue is resolved.');
  console.error(error.message);
  process.exitCode = 1;
}
