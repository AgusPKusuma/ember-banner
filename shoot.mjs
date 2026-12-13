// Take the entry's screenshots: serve the staged scenes (?shot=...) to headless
// Chrome and save each frame named in shots.json into screenshots/.
// Real renders of the game's own code; also reports any console error.
// Usage: node serve.ts --port 8124 &  then  node shoot.mjs
import { readFileSync } from 'node:fs';
import puppeteer from '../shot-tmp/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';

const CHROME = '/home/hatch/.cache/puppeteer/chrome-headless-shell/linux-158.0.8127.91/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.env.SHOT_BASE ?? 'http://localhost:8124';
const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on('console', (msg) => { if (msg.type() === 'error') console.log('CONSOLE ERROR:', msg.text()); });
page.on('pageerror', (err) => console.log('PAGE ERROR:', err.message));

for (const shot of shots) {
  await page.goto(`${BASE}/index.html${shot.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 200));
  await page.screenshot({ path: new URL(`./screenshots/${shot.name}`, import.meta.url).pathname, type: 'jpeg', quality: 86 });
  console.log('shot', shot.name);
}
await browser.close();
