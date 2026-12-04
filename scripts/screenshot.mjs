// Renders the three.js models headlessly and writes PNGs into assets/screenshots/.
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
  { file: 'v3.png', url: 'web/v3.html', w: 1500, h: 950 },
  { file: 'card-cr1.png', url: 'web/cr1.html?shot', w: 640, h: 560 },
  { file: 'card-v4.png', url: 'web/v4.html?shot', w: 640, h: 560 },
  { file: 'card-v3.png', url: 'web/v3.html?shot', w: 640, h: 560 },
  { file: 'card-v2.png', url: 'web/v2.html?shot', w: 640, h: 560 },
  { file: 'card-v1.png', url: 'web/v1.html?shot', w: 640, h: 520 },
  { file: 'rocket-hero.png',        url: 'web/rocket.html?shot&pose&spin',             w: 1400, h: 1100, cam: '660,440,760,0,265,0' },
  { file: 'rocket-exploded.png',    url: 'web/rocket.html?shot&explode=0.8',        w: 1400, h: 1100, cam: '880,380,1000,0,230,0' },
  { file: 'rocket-gimbal.png',      url: 'web/rocket.html?shot&pose&select=tvc',    w: 1400, h: 1100, cam: '260,260,300,0,150,0' },
  { file: 'monocopter-hero.png',    url: 'web/monocopter-model.html?shot&pose',           w: 1400, h: 1100, cam: '440,300,500,0,25,0' },
  { file: 'monocopter-exploded.png',url: 'web/monocopter-model.html?shot&explode=1',      w: 1400, h: 1100, cam: '640,420,720,0,50,0' },
  { file: 'ui-rocket.png',          url: 'web/rocket.html?pose&select=tvc',         w: 1600, h: 900 },
  { file: 'ui-monocopter.png',      url: 'web/monocopter-model.html?pose&select=vanes',   w: 1600, h: 900 },
  { file: 'ui-assembly.png',        url: 'web/assembly.html?model=rocket&step=4',   w: 1600, h: 900 },
  { file: 'ui-assembly-monocopter.png', url: 'web/assembly.html?model=monocopter&step=3', w: 1600, h: 900 },
  { file: 'ui-wiring.png',          url: 'web/wiring.html?model=rocket',            w: 1400, h: 1000 },
  { file: 'ui-sizing.png',          url: 'web/sizing.html?model=rocket',            w: 1400, h: 1000 },
  { file: 'ui-parts.png',           url: 'web/parts.html?part=gimbal-ring',         w: 1400, h: 900 },
  { file: 'ui-index.png',           url: 'index.html',                              w: 1400, h: 1000, full: true },
  { file: 'ui-pid.png',             url: 'web/pid.html',                            w: 1400, h: 1000 },
  { file: 'ui-control-phone.png',   url: 'firmware/monocopter/web/control.html?demo=1', w: 390, h: 844 },
  { file: 'ui-control.png',         url: 'web/control.html',                        w: 1400, h: 1000 },
  { file: 'ui-dark-index.png',      url: 'index.html',                              w: 1400, h: 1000, theme: 'dark' },
  { file: 'ui-dark-monocopter.png', url: 'web/monocopter-model.html?pose&select=vanes',   w: 1600, h: 900, theme: 'dark' },
  { file: 'ui-dark-rocket.png',     url: 'web/rocket.html?pose&select=tvc',         w: 1600, h: 900, theme: 'dark' },
  { file: 'ui-gimbal.png',          url: 'web/gimbal.html',                         w: 1400, h: 1000 },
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
