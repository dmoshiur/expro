/**
 * Renders the real app in jsdom and asserts each public route produces content.
 *
 * API responses are mocked so the route suite never needs a database or live provider.
 */
import { build } from 'esbuild';
import { JSDOM, VirtualConsole } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const BASE = 'http://expro.test';
const BUNDLE = path.join(ROOT, 'tests', '.render-bundle.cjs');

const ROUTES = [
  { path: '/', mustContain: ['Legacy of Excellence', 'impact areas'] },
  { path: '/companies', mustContain: ['Companies & subsidiaries'] },
  { path: '/products', mustContain: ['Products & services'] },
  {
    path: '/products',
    maintenance: true,
    minChars: 120,
    mustContain: ['A little work behind the scenes.', 'Temporary maintenance for testing', 'Administrator sign in'],
    mustNotContain: ['Products & services'],
  },
  { path: '/media', mustContain: ['Media & gallery'] },
  { path: '/contact', mustContain: ['Send a message', 'Get in touch'] },
  { path: '/about/strategies', mustContain: ['Core Principles'] },
  { path: '/about/vision', mustContain: ['Our vision'] },
  { path: '/about/chairman', mustContain: ['Founder & Chairman'] },
  { path: '/about/md', mustContain: ['Managing Director'] },
  { path: '/about/coordinator', mustContain: ['Coordinator'] },
  { path: '/this-page-does-not-exist', mustContain: ['This page has moved on'] },
  // /admin is a clean entry point and sends unauthenticated visitors to login.
  { path: '/admin', expectedPath: '/admin/login', maintenance: true, mustContain: ['Welcome back', 'Expro Group Management'], minChars: 60 },
  // A compact form, so it legitimately has far less text than the public pages.
  { path: '/admin/login', maintenance: true, mustContain: ['Welcome back', 'Expro Group Management'], minChars: 60 },
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
const check = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (err) {
    console.log(`  FAIL ${name}\n       ${err.message}`);
    process.exitCode = 1;
  }
};

const makeDom = (path, maintenance = false) => {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => errors.push(`jsdomError: ${e.message}`));
  virtualConsole.on('error', (...args) => {
    const text = args.map(String).join(' ');
    // React logs caught render errors here; network noise from images is fine.
    if (!/Could not load img|Error: Not implemented/.test(text)) errors.push(text);
  });

  const dom = new JSDOM(
    `<!DOCTYPE html><html><body><div id="root"></div></body></html>`,
    {
      url: `${BASE}${path}`,
      runScripts: 'outside-only',
      pretendToBeVisual: true,
      virtualConsole,
    }
  );

  const { window } = dom;

  // Deterministic API fixtures keep this route suite independent of Turso.
  const config = {
    logoUrl: 'https://nexalite-org.github.io/storage/logo.png',
    websiteName: 'Expro Group', phone: '+880 1712 345678', email: 'support@example.com',
    supportEmail: 'support@example.com', address: 'Dhaka, Bangladesh', footerText: 'Expro Group',
    mapUrl: '', facebookUrl: '', linkedinUrl: '', youtubeUrl: '', notificationEmails: [],
    maintenanceMode: Boolean(maintenance),
    maintenanceMessage: maintenance ? 'Temporary maintenance for testing' : 'Scheduled maintenance',
  };
  window.__EXPRO_CONFIG__ = config;
  const about = {
    introTitle: 'Strategic Excellence', introText: 'A group focused on sustainable progress.',
    chairmanName: 'Md. Motaher Hossain', chairmanMessage: 'Creating value for generations.', chairmanImage: '',
    mdName: 'Md. Hashan Sofiul Karir', mdMessage: 'Focused leadership.', mdImage: '',
    coordinatorName: 'Md. Abdul Mottalib', coordinatorMessage: 'Coordinated action.', coordinatorImage: '',
    vision: 'Our vision', mission: ['Fostering Development', 'Creating Value'],
  };
  window.fetch = async (input) => {
    const url = new URL(typeof input === 'string' ? input : input.url, BASE);
    let data = [];
    if (url.pathname === '/api/config') data = config;
    else if (url.pathname === '/api/about') data = about;
    else if (url.pathname === '/api/slides') data = [{ id: 1, image: '', subtitle: 'WELCOME TO EXPRO GROUP', title: 'Legacy of Excellence', description: 'Building lasting value through responsible growth.', buttonText: 'Discover More', link: '/about' }];
    else if (url.pathname === '/api/companies') data = [{ id: 1, name: 'Expro Test Subsidiary', slug: 'expro-test-subsidiary', short_description: 'Fixture company.', description: '', website_url: 'https://example.org', logo_url: '', cover_image: '', is_active: true }];
    else if (url.pathname === '/api/services') data = [{ id: 1, title: 'Responsible growth', description: 'Building value for the long term.', icon: 'fa-seedling' }];
    else if (url.pathname === '/api/check-setup') data = { needsSetup: false };
    else if (url.pathname === '/api/settings') data = {};
    return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  // Reveal-on-scroll: report every element as visible immediately.
  window.IntersectionObserver = class {
    constructor(cb) { this.cb = cb; }
    observe(el) { this.cb([{ isIntersecting: true, target: el }], this); }
    unobserve() {}
    disconnect() {}
  };

  window.matchMedia = window.matchMedia || ((query) => ({
    matches: false, query, onchange: null,
    addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
  }));

  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};

  return { dom, window, errors };
};

const run = async () => {
  // Bundle the real App for the browser-ish jsdom environment.
  await build({
    entryPoints: [path.join(ROOT, 'tests', 'render.entry.tsx')],
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    outfile: BUNDLE,
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"development"' },
    logLevel: 'silent',
  });
  const bundleSource = fs.readFileSync(BUNDLE, 'utf8');

  console.log(`rendering with deterministic API fixtures\n`);

  for (const route of ROUTES) {
    const { dom, window, errors } = makeDom(route.path, route.maintenance);
    try {
      window.eval(bundleSource);
    } catch (err) {
      console.log(`  FAIL ${route.path}\n       bundle threw: ${err.message}`);
      process.exitCode = 1;
      continue;
    }

    // Allow React effects and fixture responses to settle.
    await wait(250);

    const text = window.document.body.textContent || '';
    const headings = [...window.document.querySelectorAll('h1,h2,h3')].map((h) => h.textContent.trim()).filter(Boolean);

    check(`${route.path} renders`, () => {
      const min = route.minChars ?? 200;
      assert.ok(text.length > min, `page body is nearly empty (${text.length} chars, expected > ${min})`);
      assert.ok(headings.length > 0, 'no headings rendered');
    });
    check(`${route.path} uses a clean path without hash routing`, () => {
      assert.equal(window.location.pathname, route.expectedPath || route.path);
      assert.equal(window.location.hash, '');
    });

    if (route.path === '/companies') {
      check('company cards render an official website button when a custom URL is saved', () => {
        const link = window.document.querySelector('a[href="https://example.org"]');
        assert.ok(link, 'expected the custom company website link');
        assert.match(link.textContent, /Visit Website/i);
        assert.equal(link.getAttribute('target'), '_blank');
      });
    }

    for (const needle of route.mustContain) {
      check(`${route.path} contains "${needle}"`, () => {
        assert.ok(
          text.toLowerCase().includes(needle.toLowerCase()),
          `expected to find "${needle}"`
        );
      });
    }

    for (const needle of route.mustNotContain || []) {
      check(`${route.path} excludes "${needle}"`, () => {
        assert.ok(
          !text.toLowerCase().includes(needle.toLowerCase()),
          `did not expect to find "${needle}"`
        );
      });
    }

    check(`${route.path} has no console/jsdom errors`, () => {
      assert.deepEqual(errors, [], errors.join('\n'));
    });

    dom.window.close();
  }

  try { fs.unlinkSync(BUNDLE); } catch { /* ignore */ }
  console.log(`\n${passed} checks passed${process.exitCode ? ' — FAILURES PRESENT' : ''}`);
};

run().catch((err) => {
  console.error('Render test crashed:', err);
  process.exit(1);
});
