/** Verify the requested static, image-free site constraints. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const sourceFiles = [];
const walk = (dir) => { for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { const rel = path.join(dir, entry.name); if (entry.isDirectory()) walk(rel); else if (/\.(tsx?|jsx?)$/.test(entry.name)) sourceFiles.push(rel); } };
for (const dir of ['pages', 'components', 'services', 'server']) if (fs.existsSync(path.join(root, dir))) walk(dir);
const source = sourceFiles.map(read).join('\n');
const packageJson = JSON.parse(read('package.json'));
const checks = [
  ['no image tags, image upload components or remote image URLs', !/<img\b|backgroundImage|images\.unsplash\.com|placehold\.co|type=["']file["']/.test(source)],
  ['no database, local JSON content store, uploads or admin panel directories', !['server/database', 'data.json', 'uploads', 'pages/admin'].some((file) => fs.existsSync(path.join(root, file)))],
  ['no database or image hosting dependencies', !['@libsql/client', 'cloudinary', 'multer', 'sharp'].some((name) => packageJson.dependencies?.[name])],
  ['no browser-side storage APIs', !/localStorage|sessionStorage|indexedDB/.test(source)],
  ['no full-screen loading screen', !/Loading site|Preloader|loading screen/i.test(source)],
  ['maintenance mode comes from runtime environment settings', /SITE_MAINTENANCE_MODE/.test(read('server/config/env.js'))],
  ['no admin routes or sign-in link in the app', !/admin\/(login|setup)|AdminLayout/.test(read('App.tsx'))],
  ['body clips horizontal overflow safely', /overflow-x:\s*clip/.test(read('index.css'))],
  ['global box sizing is border-box', /box-sizing:\s*border-box/.test(read('index.css'))],
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) failed += 1; }
console.log(`\n${checks.length - failed}/${checks.length} static-site checks passed`);
assert.equal(failed, 0, `${failed} static-site constraint(s) failed`);
