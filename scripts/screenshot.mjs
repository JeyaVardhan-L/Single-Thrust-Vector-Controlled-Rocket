// Renders the 3D models and the home page headlessly and writes PNGs into assets/screenshots/.
// Needs Chrome/Chromium/Edge: set CHROME_PATH if it is not found automatically.
// Usage: npm run screenshots
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { startServer } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'assets', 'screenshots');
fs.mkdirSync(out, { recursive: true });

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
if (!executablePath) { console.error('No Chrome found. Set CHROME_PATH.'); process.exit(1); }

const shots = [
  { file: 'rk1.png',          url: 'web/model.html?m=rk1&shot',               w: 1200, h: 1300 },
  { file: 'rk1-exploded.png', url: 'web/model.html?m=rk1&shot&explode=0.8',   w: 1200, h: 1300 },
  { file: 'rk1-gimbal.png',   url: 'web/model.html?m=rk1&shot&cam=260,330,300,0,268,0', w: 1400, h: 1100 },
  { file: 'side.png',         url: 'web/model.html?m=side&shot',              w: 1200, h: 1300 },
  { file: 'top.png',          url: 'web/model.html?m=top&shot',               w: 1200, h: 1300 },
];

const only = process.argv.slice(2);
const { server, port } = await startServer(0);
const browser = await puppeteer.launch({
  executablePath, headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  for (const s of shots) {
    if (only.length && !only.some((o) => s.file.includes(o))) continue;
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.evaluateOnNewDocument((t) => { try { localStorage.setItem('tvc-theme', t); } catch (e) { /* none */ } }, s.theme || 'light');
    await page.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 1 });
    const url = `http://localhost:${server.address().port}/${s.url}` + (s.cam ? `&cam=${s.cam}` : '');
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.waitForFunction('window.__ready === true', { timeout: 30000 }).catch(() => errors.push('timeout waiting for __ready'));
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: path.join(out, s.file), fullPage: !!s.full });
    console.log(errors.length ? `! ${s.file}: ${errors.join(' | ')}` : `ok ${s.file}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
