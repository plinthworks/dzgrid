/**
 * `@dzgrid/react` in real browsers, bundled with React 18 and with React 19 (1.18.0, docs/behaviors/react.md):
 * `node scripts/browser-react.mjs [chrome|firefox|webkit…]` (all three by default). The page
 * `packages/react/test/browser/react.html` loads `app.ts` bundled here by esbuild twice (React 19 as installed; React 18
 * through the `react18` / `react-dom18` aliases), React in development mode so its warnings count as page errors.
 * Checked for each version and engine: the grid drawn with its cells drawn by React components; a click in a React
 * cell emits `cellAction` and React state shows it; a scroll (outside React) shows the right rows' components at once;
 * an editor written in React opened by F2, focused, its value kept by Enter; a density from React state (the same grid,
 * taller rows); the grid unmounted by React (no node left); axe 0; no page error.
 */
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { serve, browser } from '../spikes/kit.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${ROOT}node_modules/.cache/dzgrid-react`;
mkdirSync(OUT, { recursive: true });
const ALIASES = { 18: { react: 'react18', 'react-dom': 'react-dom18' }, 19: {} };
for (const [v, alias] of Object.entries(ALIASES)) {
  await build({
    entryPoints: [`${ROOT}packages/react/test/browser/app.ts`],
    bundle: true, format: 'esm', target: 'es2022', outfile: `${OUT}/app-${v}.js`, absWorkingDir: ROOT, logLevel: 'error', alias,
    define: { 'process.env.NODE_ENV': '"development"' },
  });
}

const results = [];
const ENGINES = process.argv.slice(2).length ? process.argv.slice(2) : ['chrome', 'firefox', 'webkit'];
let at = '';
const check = (label, ok, detail) => {
  results.push(!!ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${at}: ${label}${ok ? '' : `  ${JSON.stringify(detail ?? null).slice(0, 900)}`}`);
};
const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

const site = await serve(new URL('../packages/react/test/browser/react.html', import.meta.url).href);
try {
  for (const engine of ENGINES) {
    const b = await browser(engine);
    try {
      for (const v of ['18', '19']) {
        at = `${engine} React ${v}`;
        const page = await b.newPage();
        try {
          await page.setViewportSize({ width: 1100, height: 900 });
          const errors = [];
          page.on('pageerror', (e) => errors.push(e.message));
          page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
          await page.goto(site.url(`react.html?react=${v}`));
          await page.waitForFunction(() => window.t?.ready === true, null, { timeout: 30000 });
          await frames(page, 3);

          const drawn = await page.evaluate(() => ({
            version: window.t.version,
            rows: document.querySelectorAll('.dzg-layer > .dzg-row').length,
            badges: [...document.querySelectorAll('.dzg-cell[data-col="state"] button.badge')].slice(0, 2).map((b) => b.textContent),
            names: [...document.querySelectorAll('.dzg-cell[data-col="name"] span')].slice(0, 2).map((s) => s.textContent),
            display: getComputedStyle(document.querySelector('[data-dzg-react]')).display,
          }));
          check(`React ${drawn.version} drawn: ${drawn.rows} rows, the État and Article cells drawn by React components`,
            drawn.version.startsWith(v + '.') && drawn.rows > 5 && drawn.badges.join() === 'ok,low' && drawn.names.join() === 'Article 0,Article 1' && drawn.display === 'contents', drawn);

          await page.click('.dzg-row[aria-rowindex="5"] .dzg-cell[data-col="state"] button.badge');
          await frames(page, 2);
          const act = await page.evaluate(() => ({ actions: window.t.actions, shown: document.getElementById('last').textContent }));
          check(`a click in a React cell: cellAction heard (${act.actions.join()}), React state shows it`, act.actions.join() === 'i3' && act.shown === 'i3', act);

          const scrolled = await page.evaluate(async () => {
            const vp = document.querySelector('.dzg-viewport');
            vp.scrollTop = 28 * 1200;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const box = vp.getBoundingClientRect();
            const rows = [...document.querySelectorAll('.dzg-layer > .dzg-row[aria-rowindex]')]
              .filter((r) => { const b = r.getBoundingClientRect(); return b.height > 0 && b.top >= box.top && b.bottom <= box.bottom; })
              .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
            const wrong = rows.filter((r) => {
              const i = Number(r.getAttribute('aria-rowindex')) - 2;
              const b = r.querySelector('button.badge');
              const s = r.querySelector('[data-col="name"] span');
              return !b || b.dataset.row !== `i${i}` || s?.textContent !== `Article ${i}`;
            }).map((r) => r.getAttribute('aria-rowindex'));
            return { first: rows[0]?.getAttribute('aria-rowindex'), count: rows.length, wrong };
          });
          check(`a scroll to row ~1200: every row shown has its own React cells (first ${scrolled.first}, ${scrolled.count} rows)`, Number(scrolled.first) > 1000 && scrolled.wrong.length === 0, scrolled);

          const row = Number(scrolled.first) + 2;
          await page.click(`.dzg-row[aria-rowindex="${row}"] .dzg-cell[data-col="qty"]`);
          await page.keyboard.press('F2');
          await frames(page, 2);
          const focused = await page.evaluate(() => document.activeElement?.className);
          await page.keyboard.type('42');
          await page.keyboard.press('Enter');
          await frames(page, 3);
          const ed = await page.evaluate((row) => ({ edited: window.t.edited, text: document.querySelector(`.dzg-row[aria-rowindex="${row}"] .dzg-cell[data-col="qty"]`)?.textContent.trim(), editor: !!document.querySelector('input.qty') }), row);
          check(`the React editor: F2 focuses it (${focused}), 42 kept by Enter (${ed.edited.join()}), shown, closed`, focused === 'qty' && ed.edited.join() === '42' && ed.text === '42' && !ed.editor, { focused, ...ed });

          const before = await page.evaluate(() => ({ grid: window.t.handle.grid(), h: document.querySelector('.dzg-layer > .dzg-row').getBoundingClientRect().height }));
          await page.click('#density');
          await frames(page, 3);
          const dens = await page.evaluate((h0) => ({ same: window.t.handle.grid() !== null, h: document.querySelector('.dzg-layer > .dzg-row').getBoundingClientRect().height, h0 }), before.h);
          check(`density from React state: rows ${Math.round(dens.h0)} → ${Math.round(dens.h)} px, the same grid`, dens.same && dens.h > dens.h0, dens);

          await page.addScriptTag({ path: `${ROOT}node_modules/axe-core/axe.min.js` });
          const vio = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((x) => `${x.id}: ${x.nodes.length} (${x.nodes[0]?.target?.join(' ')})`));
          check('axe 0', vio.length === 0, vio);

          await page.click('#toggle');
          await frames(page, 2);
          const gone = await page.evaluate(() => ({ grid: document.querySelector('.dzg'), badges: document.querySelectorAll('button.badge').length, handle: window.t.handle.kernel() }));
          check('unmounted by React: no grid, no React cell left, the handle back to null', gone.grid === null && gone.badges === 0 && gone.handle === null, gone);
          check('no page error, no React warning', errors.length === 0, errors);
        } finally {
          await page.close();
        }
      }
    } finally {
      await b.close();
    }
  }
} finally {
  await site.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} / ${results.length} passed`);
process.exit(failed ? 1 : 0);
