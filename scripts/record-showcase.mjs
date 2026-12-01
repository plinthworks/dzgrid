/**
 * Records the README's animated demo (B, owner 2026-12-01 « A puis B »): `node scripts/record-showcase.mjs`.
 * Bundles docs/media/showcase/app.ts (made-up shipments), plays it in Chrome at 1 280 × 720 — sort, search, a fast
 * scroll, a grouping with totals, Arabic right to left, dark — through the CDP screencast, then ffmpeg makes
 * docs/media/dzgrid-demo.gif (two-pass palette, 12 fps, 960 px wide). ffmpeg must be on the PATH.
 */
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { build } from 'esbuild';
import { serve, browser } from '../spikes/kit.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${ROOT}node_modules/.cache/dzgrid-showcase`;
const FRAMES = `${OUT}/frames`;
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
await build({ entryPoints: [`${ROOT}docs/media/showcase/app.ts`], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: `${OUT}/app.js`, absWorkingDir: ROOT, logLevel: 'error' });

const site = await serve(new URL('../docs/media/showcase/index.html', import.meta.url).href);
const b = await browser('chrome');
const frames = [];
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(site.url('index.html'));
  await page.waitForFunction(() => window.demo?.ready === true, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  const cdp = await page.context().newCDPSession(page);
  cdp.on('Page.screencastFrame', async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data });
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  const wait = (ms) => page.waitForTimeout(ms);
  await wait(900);
  await page.click('.dzg-hcell[data-col="qty"]');
  await wait(700);
  await page.click('.dzg-hcell[data-col="qty"]');
  await wait(900);
  await page.click('#q');
  await page.keyboard.type('lamp', { delay: 140 });
  await wait(900);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace', { delay: 60 });
  await wait(400);
  await page.mouse.move(640, 420);
  for (let i = 0; i < 18; i++) { await page.mouse.wheel(0, 2400); await wait(45); }
  await wait(800);
  await page.evaluate(() => window.demo.group(['region']));
  await wait(1100);
  await page.click('.dzg-layer > .dzg-row[aria-rowindex="3"] .dzg-cell[data-col="product"]');
  await page.keyboard.press('ArrowRight');
  await wait(1400);
  await page.evaluate(() => window.demo.arabic());
  await wait(500);
  await page.evaluate(() => window.demo.openFirst());
  await wait(1300);
  await page.evaluate(() => window.demo.dark());
  await wait(1600);
  await cdp.send('Page.stopScreencast');
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await b.close();
  await site.close();
}

// Each frame held until the next one; the last for one second.
const list = [];
frames.forEach((f, i) => {
  const file = `${FRAMES}/f${String(i).padStart(5, '0')}.png`;
  writeFileSync(file, Buffer.from(f.data, 'base64'));
  const next = frames[i + 1]?.t ?? f.t + 1;
  list.push(`file '${file}'`, `duration ${Math.max(0.02, next - f.t).toFixed(3)}`);
});
list.push(`file '${FRAMES}/f${String(frames.length - 1).padStart(5, '0')}.png'`);
writeFileSync(`${FRAMES}/list.txt`, list.join('\n') + '\n');
const gif = `${ROOT}docs/media/dzgrid-demo.gif`;
const vf = 'fps=12,scale=960:-1:flags=lanczos';
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${FRAMES}/list.txt`, '-vf', `${vf},palettegen=stats_mode=diff`, `${OUT}/palette.png`]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${FRAMES}/list.txt`, '-i', `${OUT}/palette.png`, '-lavfi', `${vf}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, gif]);
console.log(`${frames.length} frames → ${gif.slice(ROOT.length)} (${Math.round(statSync(gif).size / 1024)} KB)`);
