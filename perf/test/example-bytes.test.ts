// @vitest-environment node
// K.8 in the Angular example's real build (step 23, docs/behaviors/angular-example.md): the DzGrid
// share of the first load is the default build's initial files less the baseline's (the same
// shell drawing a plain table). The parsing of index.html runs always; the measure needs the
// example's fresh, stamped build (`npm run example:build`): a missing, failed or stale one FAILS under CI or the
// release check (DZG_RELEASE_CHECK=1) and is skipped, with a note, on a laptop's test:ci (Phase 6 close review: the
// build takes minutes and the network, so it runs in the release check, not in every test run).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// @ts-expect-error a plain .mjs script
import { exampleGate, initialFiles, measureExample, stampProblem } from '../../scripts/example-lib.mjs';

const EXAMPLE = fileURLToPath(new URL('../../examples/angular-audit/', import.meta.url));
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const problem: string | null = stampProblem(EXAMPLE, ROOT);
const gate: 'measure' | 'fail' | 'skip' = exampleGate(stampProblem(EXAMPLE, ROOT), process.env);
if (gate === 'skip') console.warn(`example-bytes: skipped (${problem}); CI and DZG_RELEASE_CHECK=1 fail instead`);
const skip = gate === 'skip';

describe('the initial files of an Angular build', () => {
  it('takes the module scripts, the module preloads and the stylesheets, once each, in page order', () => {
    const html = `<!doctype html><html><head>
      <link rel="stylesheet" href="styles-AB12.css" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="styles-AB12.css"></noscript>
      <link rel="modulepreload" href="chunk-ZZ.js">
      <link rel="icon" href="favicon.ico">
      <style>.dzg{color:red}</style>
    </head><body><app-root></app-root>
      <script src="https://cdn.example.org/x.js"></script>
      <script src="main-Q9.js" type="module"></script>
      <link rel="modulepreload" href="chunk-ZZ.js">
    </body></html>`;
    expect(initialFiles(html)).toEqual({ scripts: ['chunk-ZZ.js', 'main-Q9.js'], styles: ['styles-AB12.css'], entries: ['main-Q9.js'], preloads: 1 });
  });
});

describe('the real example\'s ceiling', () => {
  it('is 98 800 in example:bytes (+2 % rule at 1.4.0, 2026-11-04, measured 98 624; 1.3.0: 97 400; owner 2026-10-28, Phase 6 step 12: measured 94 596; S12-Q10 92 500, S9-Q7 92 000, Q17a 90 000 before)', () => {
    const src = readFileSync(fileURLToPath(new URL('../../scripts/example.mjs', import.meta.url)), 'utf8');
    expect(/const K8 = ([\d_]+);/.exec(src)?.[1]).toBe('105_600'); // owner 2026-11-29 (« A relève tout », measured 105 536); 1.17.0 release (+2 % rule, measured 104 964: the advanced filter in the core, the PDF format and the full-width part seam); before 104_200: 1.16.0 release (+2 % rule, measured 104 189); before 104_000: 1.15.0 release (+2 % rule, measured 103 979); before 103_800: 1.14.0 release (+2 % rule, measured 103 734); before 103_650: 1.13.0 Angular detail options and the Ctrl+Home fix (+2 % rule, measured 103 593); before 103_500: 1.13.0 the owner's options (owner 2026-11-16 « A », +2 % rule, measured 103 485); before 103_150: 1.13.0 (+2 % rule, measured 103 109: filterButton, the header part's width, the header keys; 1.12.1 never published); before 103_050: 1.12.0 review fixes (owner 2026-11-14 « oui », +2 % rule, measured 103 014: a waiting tooltip dropped); 1.12.0 the pager's icons (+2 % rule, measured 102 965); 1.12.0 tooltips and popovers (owner Q-T1 B, +2 % rule, measured 102 697); 1.12.0's five corrections (+2 % rule, measured 102 115); 1.12.0 release (+2 % rule, measured 102 079); 1.11.0 (+2 % rule, measured 101 661): 101 700; 1.10.0 release (+2 % rule, measured 101 165: the 1.10.0 base, the yes / no words): 101 500; +2 % rule at the 1.9.0 release (measured 100 752: the 1.9.0 base); Phase 11 close (measured 99 717); Phase 8 close (measured 99 425); Phase 7 close (measured 98 833); 1.4.0 (measured 98 624); 1.3.0 (2026-11-02, measured 97 173)
  });
});

describe.skipIf(skip)('K.8 from the real ng build', () => {
  it('the example build is there, clean and fresh (its stamp)', () => {
    expect(problem, 'the example build').toBeNull();
  });

  it('the DzGrid share (default less baseline: initial JS and global CSS, gzip 9) stays within 98 800 (+2 % rule at 1.4.0; owner 2026-10-28, step 12; S12-Q10 92 500, S9-Q7 92 000, Q17a 90 000, Q14 87 000)', () => {
    const m = measureExample(EXAMPLE);
    expect(m.audit.files.length).toBeGreaterThan(0);
    expect(m.baseline.total).toBeGreaterThan(20_000);
    expect(m.share).toBeLessThanOrEqual(105_600); // owner 2026-11-29 (« A relève tout »); 1.17.0 release (+2 % rule, measured 104 964: the advanced filter in the core, the PDF format and the full-width part seam); before 104_200: 1.16.0 release (+2 % rule, measured 104 189); before 104_000: 1.15.0 release (+2 % rule, measured 103 979); before 103_800: 1.14.0 release (+2 % rule, measured 103 734); before 103_650: 1.13.0 Angular detail options and the Ctrl+Home fix (+2 % rule, measured 103 593); before 103_500: 1.13.0 the owner's options (owner 2026-11-16 « A », +2 % rule, measured 103 485); before 103_150: 1.13.0 (+2 % rule, measured 103 109: filterButton, the header part's width, the header keys; 1.12.1 never published); before 103_050: 1.12.0 review fixes (owner 2026-11-14 « oui », +2 % rule, measured 103 014: a waiting tooltip dropped); 1.12.0 the pager's icons (+2 % rule, measured 102 965); 1.12.0 tooltips and popovers (owner Q-T1 B, +2 % rule, measured 102 697); 1.12.0's five corrections (+2 % rule, measured 102 115); 1.12.0 release (+2 % rule, measured 102 079); 1.11.0 (+2 % rule, measured 101 661): 101 700; 1.10.0 release (+2 % rule, measured 101 165: the 1.10.0 base, the yes / no words): 101 500; the K8 line, +2 % rule at the 1.9.0 release
    // DzGrid loads with the page: a share far below the esbuild profile would mean it did not.
    expect(m.share).toBeGreaterThan(40_000);
    expect(m.wrapper.min).toBeGreaterThan(0);
    expect(m.wrapper.gz).toBeLessThan(10_000);
  });
});

// Phase 6 step 12 (owner Q12-3): the page's address on a second screen, `?screen=audit-url`, loaded on demand as the
// « stock » screen is; the default audit screen pays nothing for it (none of `@dzgrid/core/state` nor `@dzgrid/dom/state`
// in its first load); `example:bytes` reports it apart as (5). Written before the screen.
describe('the URL screen (?screen=audit-url, owner Q12-3)', () => {
  const src = (f: string) => readFileSync(fileURLToPath(new URL(`../../examples/angular-audit/src/${f}`, import.meta.url)), 'utf8');
  it('both browser bootstraps load it on demand; the default screen imports no state code; example:bytes prints (5)', () => {
    for (const f of ['main.ts', 'main.zone.ts']) expect(src(f), f).toContain(`import('./app/audit-url')`);
    expect(src('app/audit.component.ts')).not.toMatch(/@dzgrid\/(core|dom)\/state/);
    const url = src('app/audit-url.ts');
    for (const name of ['gridState', 'fromSearchParams', 'toSearchParams', 'replaceState', 'AUDIT_ADDRESS']) expect(url).toContain(name);
    // The audit screen reads the address's state through an optional token: two bindings, no state code.
    expect(src('app/audit.component.ts')).toMatch(/\[state\]="address\?\.initial" \(stateChanged\)="address\?\.keep\(\$event\.state\)"/);
    expect(readFileSync(fileURLToPath(new URL('../../scripts/example.mjs', import.meta.url)), 'utf8')).toMatch(/\(5\) the « audit-url » screen/);
  });

  it.skipIf(skip)('measured: its lazy chunks hold the state code, the first load holds none of it', () => {
    // @ts-expect-error a plain .mjs script
    return import('../../scripts/example-lib.mjs').then(({ measureLazy, measureBuild }) => {
      const dist = fileURLToPath(new URL('../../examples/angular-audit/dist/audit', import.meta.url));
      const lazy = measureLazy(dist, /src\/app\/audit-url\.ts/);
      expect(lazy.total).toBeGreaterThan(1_500);
      const read = (f: string) => readFileSync(`${dist}/browser/${f}`, 'utf8');
      expect(lazy.files.some((f: { file: string }) => read(f.file).includes('state-group'))).toBe(true);
      expect(measureBuild(dist).files.some((f: { file: string }) => read(f.file).includes('state-group'))).toBe(false);
    });
  });
});
