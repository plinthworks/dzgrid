// @vitest-environment node
// Step 25 (the Phase 3 close): scripts/rebudget.mjs sets every budget from a measure, by the owner's
// rule (step25-decisions.md Q2, Q3): sizes = measure + 10 % rounded up to 50 B, never above the
// plan's ceilings, never below the measure; Node times = max(m × 1.1, m + 0.5 ms) to the half-ms for
// lines of 5 ms and more, the others keep their ceiling; headless-Chrome times = measure + 35 %.
import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  sizeBudget, ceilingFor, rebudgetSizes, parseSizeOutput,
  nodeTimeBudget, browserBudget, parseBenchOutput, medianOfRuns, rebudgetTimes, BROWSER_CEILINGS,
  // @ts-expect-error a plain .mjs script
} from '../rebudget.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** Step 11b (S11b-Q5): the lazy HTML reader's line, its measure + 10 % (rounded up to 50 B). */
const LAZY_HTML = 600; // review 3 moved the long-text count into the chunk: measured 517
const SCRIPT = join(ROOT, 'scripts/rebudget.mjs');
/** The DOM and core base lines and ceilings: 29 000 and 21 980 until Phase 6 step 8b-1 (owner Q2, pinned rows: core up to 29 150, the DOM base up to 22 400, Q-B). */
const CORE = 30500; // 1.17.0 review (+2 % rule over 29 800, measured 30 289: the advanced filter's shortcuts seen by hasRelative): core 30 240 → 30 300; 1.17.0 advanced filter (+2 % rule, measured 30 228): core 29 800 → 30 240; 1.16.0 sparklines (+2 % rule; measured 29 772: the 'sparkline' type's codec): core 29 590 → 29 800; owner 2026-11-12: the header floor (measured 29 584); 1.9.0 lot B (+2 % rule, measured 29 507): 29 300 → 29 550, columns that collapse; Phase 8 steps 2–3 (owner Q-B 2026-11-05, +2 % rule): 29 250 → 29 300; Phase 7 step 2 (owner Q-B 2026-11-04, +2 % rule): 29 150 → 29 250, the grouping seams
/** @dzgrid/dom/range and /fill's ceilings: 4 950 and 3 000 until Phase 6 step 8b-2 (owner Q1: blocks and the fill in the pinned bands, up to ~5 200 and ~3 150). */
const RANGE = 5220; // audit 2026-11-29 fixes (+2 %, measured 5 214): 5 200 → 5 220;
const FILL = 3264; // Phase 8 step 5 (+2 %): 3 200 → 3 264; // Phase 9 (owner Q-CM4, 2026-11-02): 3 150 → 3 200 (the fill's `along` and `can`)
const DOM = 26400; // 1.17.0 fix (+2 % rule, measured 26 256: a full-width row's named part); 1.15.0 (+2 % rule, sortMark's button; measured DOM 26 229, theme 3 167): DOM 26 250; 1.14.0 (+2 % rule, measured 26 115: rowHeight a function's missing-feature and its refresh, showAs's missing-feature): DOM 26 120; before: 1.13.0 (+2 % rule, measured 25 977: the focus ring for the keyboard only, headers: 'none', a column the keys skip); before 25 700: owner 2026-11-14 (rich tooltips moved to @dztooltip): DOM 25 800 → 25 700 (measured 25 653: the simple tooltip, a column's one-line options, the tooltip seam); owner 2026-11-14 (« ok », +2 % rule, measured 25 784: a column's one-line tooltip, a headerTooltip spec): DOM 25 800; owner 2026-11-14 (« oui », +2 % rule, measured 25 724: a tooltip's show waiting dropped by a press, Escape, the focus leaving, a popover opening): DOM 25 730; owner Q-T1 B 2026-11-14 (+2 % rule, measured 25 686: tooltips and popovers' shared bubble): DOM 25 704; owner 2026-11-13 (« A partout »): DOM 25 200 (measured 25 155: 1.12.0, reload); 1.11.0 (+2 % rule, measured 24 921: features told and skipped, an edit option without a feature that edits told): DOM 24 950; 1.11.0 (+2 % rule, measured 24 819: something not a feature in `features` told, not thrown): DOM 24 820; 1.10.0 release (+2 % rule, measured 24 721: the yes / no words): DOM 24 750; 1.10.0 release review (+2 % rule, measured 24 665: a height no JSON can write told, not thrown): DOM 24 700; 1.10.0 (+2 % rule, measured 24 630: group heights, headerWrap's missing-feature): DOM 24 650; 1.9.0 presentation settings (+2 % rule, measured 24 498); headerHeight 24 200 before it; 1.9.0 lot A: 24 050 (+2 % rule, measured 24 013: hidden headers written on the header rows, missing-feature for total and headerVertical); Phase 11 L9: 23 850 (+2 % rule, the unbounded view); Phase 11 L4a (+2 % rule, the window follows the focus): 23 660 → 23 690; Phase 8 step 4 (+2 % rule, a block list in the base): 23 290 → 23 660; 1.4.0 (+2 % rule): 22 440 → 22 880; the busy bar: 23 070; the busy part: 23 250; Phase 7 `shapeAfter`: 23 290

describe('sizes: measure + 10 %, rounded up to 50 B', () => {
  it('rounds up to the next 50 B', () => {
    expect(sizeBudget(1000)).toBe(1100);
    expect(sizeBudget(1001)).toBe(1150);
    expect(sizeBudget(26986)).toBe(29700); // 29 684.6, no ceiling given
    expect(sizeBudget(593)).toBe(700); // 652.3 → 700
    expect(sizeBudget(98)).toBe(150); // a small entry gets more than 10 % from the rounding
  });

  it('the K.8 profile: 75 879 → 83 500 (owner Q3, "about 83 500")', () => {
    expect(sizeBudget(75879, ceilingFor('profile: audit screen (K.8)'))).toBe(83500);
  });

  it('never above the plan ceiling (§5.2), never below the measure', () => {
    expect(sizeBudget(26986, 28000)).toBe(28000); // 29 684.6 → capped at 28 000
    expect(sizeBudget(27990, 28000)).toBe(28000);
    expect(sizeBudget(1999, 2000)).toBe(2000);
    for (const m of [1, 49, 50, 51, 777, 19360, 27999]) expect(sizeBudget(m, 28000)).toBeGreaterThanOrEqual(m);
  });

  it('a measure above its ceiling is refused, not hidden by a budget', () => {
    expect(() => sizeBudget(28001, 28000)).toThrow(/ceiling/);
  });

  it('the plan ceilings at the Phase 4 close: the owner\'s grants (decisions.md Q17b), the other entries their plan ceilings', () => {
    // Q17b (owner, 2026-10-22): the measure + 10 %, never above what the owner granted. The DOM and theme
    // bases since the showcase themes' grants (T7, 2026-10-23): 21 980 and 3 050.
    const grants: Record<string, number> = {
      '@dzgrid/core': CORE, '@dzgrid/dom': DOM, '@dzgrid/angular': 9300, // 1.13.0 Angular detail options (+2 % rule, measured 8 790: [dzgNestedArrows], [dzgNestedInlineScroll]); before 8 650: owner 2026-11-11 (« Monter à 8 650 »): Angular 8 650, measured 8 590 ([motion], 19 outputs); 1.9.0 presentation settings (+2 %): 8 100; 1.9.0 headerHeight (+2 %): 8 000; 1.9.0 lot A (+2 %): 7 975; Phase 11 L2 (+2 %): 7 950 (R9)
      '@dzgrid/dom/tree': 4250, '@dzgrid/dom/detail': 4440, // 1.16.0 (+2 % rule, measured 4 419: the masters seam for the Excel details): detail 4 360 → 4 440; 1.13.0 Angular detail options (+2 % rule, measured 4 349: the panel's adopt, hold.ts); before 4 284: 1.13.0 (+2 % rule, measured 4 277: the arrows through a panel's grid and its sideways follow, their chunk's import()); detail before 4 200; 1.9.0 presentation settings (+2 %): tree 4 250, detail 4 200; Phase 9 (Q-CM4, +2 % rule): tree 4 200; S8-O1, S8-O3, S8-O7 (step 8); tree Q9-5 (Phase 6 step 9): 3 850; owner step 14/15 (2026-10-29): 3 950; « étape 7 » (owner 2026-11-01): 4 080; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
     
      '@dzgrid/dom/filters': 12350, '@dzgrid/theme': 3170, // 1.15.0 (+2 % rule, sortMark's button; measured DOM 26 229, theme 3 167): theme 3 170; 1.13.0 (+2 % rule, measured 3 093: the keyboard-only ring, the detail's inset): theme 3 110; 1.13.0 (+2 % rule, a narrow header's title): filters 12 350; owner 2026-11-13 (« A partout »): filters 12 200, theme 3 050; owner 2026-11-12: filters 12 180, filters-base 12 125 (the header floor); 1.10.0 (+2 % rule, the filter row's height): filters 12 150, filters-base 12 100; 1.9.0 presentation settings (+2 %): 12 050, 2 990; Phase 8 step 4 (+2 %): 2 907 → 2 960; filters: owner's-look budgets (2026-10-27) 10 000 → 10 100; Phase 9 (Q-F6) 11 400
      '@dzgrid/core/tree': 3510, // 1.17.1 audit fixes (+2 %): 3 500 → 3 510; // theme: Q-C2 (Phase 5 close), « up to 2 750 within T7's 3 050 »
      '@dzgrid/core/rules': 600, '@dzgrid/dom/parts': 800, // Q-C3 (Phase 5 close): the rule's raises accepted, now grants
      '@dzgrid/core/tree-lazy': 1530, '@dzgrid/dom/tree-lazy': 1000, // 1.17.0 review (+2 % rule, measured 1 502 over the core: the same 3 254 B min, the core under it grew with the advanced filter's shortcuts): 1 500 → 1 530
      // Q7 (2026-10-21): « core/csv up to 2 000 », a grant the close keeps (1 847 + 10 % would be 2 050).
      '@dzgrid/core/csv': 2110, // 1.9.0 lot B (+2 %): 2 085 → 2 110; Phase 11 L9: 23 850 (+2 % rule, the unbounded view); Phase 11 L4a (+2 %): 2 080 → 2 085; Phase 8 step 4 (+2 %): 2 040 → 2 080; Phase 7 close (+2 %): grouped files, 2 000 → 2 040
    };
    for (const [name, grant] of Object.entries(grants)) {
      expect(ceilingFor(name), name).toBe(grant);
      // Far under its grant, an entry still gets its 10 %; near it, the grant; over it, refused.
      expect(sizeBudget(Math.floor(grant * 0.95), ceilingFor(name)), name).toBe(grant);
      expect(sizeBudget(grant, ceilingFor(name)), name).toBe(grant);
      expect(() => sizeBudget(grant + 1, ceilingFor(name)), name).toThrow(/ceiling/);
    }
    // Today's measures (step 13 plan) would have raised these to the measure + 10 %: the grants hold them.
    expect(sizeBudget(20700, ceilingFor('@dzgrid/dom'))).toBe(22800); // 1.4.0: under the 22 880 ceiling, 20 700 + 10 % rounds to 22 800; 22 770 → 21 980 (the T7 grant since 2026-10-23; 21 300 at the Phase 4 close)
    expect(sizeBudget(6700, ceilingFor('@dzgrid/angular'))).toBe(7400); // owner step 16: the ceiling 7 450 is above 6 700 + 10 % = 7 370 → 7 400; 7 370 → 7 350 (owner « clearFilters/resetState »; 7 300 at step 12, Q12-1; before: owner S9-Q6: 6 250 + 650 Q16 + 50 T8 + 50 D3 = 7 000)
    expect(sizeBudget(3688, ceilingFor('@dzgrid/dom/tree'))).toBe(4100); // Phase 9: the ceiling 4 200, the measure + 10 % rules (4 057 → 4 100); S8-O1 (step 8): 3 700 → 3 800; Q9-5: 3 850; step 14/15: 3 950; étape 7: 4 080
    expect(sizeBudget(1348, ceilingFor('@dzgrid/core/tree-lazy'))).toBe(1500);
    expect(sizeBudget(877, ceilingFor('@dzgrid/dom/tree-lazy'))).toBe(1000); // 964.7 → 1 000, not 1 050
    // The other entries keep their plan ceilings; the small text bundles follow the rule (≤ 2 kB).
    expect(ceilingFor('@dzgrid/core/server')).toBe(6320); // Phase 5 S2-O4: 6 000 → 6 100; owner E5-8: 6 150 for the hold seam; Q8-5: 6 200
    expect(ceilingFor('@dzgrid/core/detail')).toBe(1170); // 1.10.0 release (+2 % rule, gzip noise): 1 170; Phase 5 S2-O5: 1 000 → 1 050 (gzip noise over the grown core); owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    expect(ceilingFor('@dzgrid/core/edit')).toBe(3270); // 1.17.0 (+2 % rule, the grown base's gzip): 3 238 → 3 270; Phase 5 Q16 3 000, owner S3-O4 (2026-10-23) → 3 100; Q8-5 → 3 150; owner « set include only » (2026-10-29) → 3 160
    expect(() => sizeBudget(3271, ceilingFor('@dzgrid/core/edit'))).toThrow(/ceiling/);
    expect(ceilingFor('@dzgrid/dom/locales/ar')).toBe(2000);
    expect(ceilingFor('@dzgrid/dom/locales/fr-tree')).toBe(2000);
    expect(sizeBudget(146, ceilingFor('@dzgrid/dom/locales/fr-tree'))).toBe(200);
    expect(ceilingFor('@dzgrid/dom/filters: set (lazy)')).toBe(4850); // Phase 9 (owner Q-F6): 4 850; owner's-look budgets (2026-10-27): a written grant, 4 250; owner « set include only » (2026-10-29): 4 350; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    expect(ceilingFor('@dzgrid/dom/export')).toBeNull();
  });

  it('Phase 5 step 4 (owner S4-O1, Q16): @dzgrid/dom/edit and /editors share 8 000; the -edit texts 560 / 630 / 810 (S4-O4); the DOM base under 21 980', () => {
    // dom/edit: its measure + 10 % (3 311 → 3 650 at the step), /editors the rest of the 8 000; owner S7-O1 (step 7): 3 750.
    expect(ceilingFor('@dzgrid/dom/edit')).toBe(4190); // S8-O1 (step 8)
    // Owner S6-O1 (step 6): /editors 4 350 → 6 500, a new grant over Q16's 8 000; S7-O1: 6 650 (the step-7 test below).
    // Owner S4-O4 (2026-10-23): the texts 560 / 630 / 810 (measure + 10 %), edit.css 1 350, the dom entry 21 700.
    expect(ceilingFor('@dzgrid/dom/locales/en-edit')).toBe(560);
    expect(ceilingFor('@dzgrid/dom/locales/fr-edit')).toBe(630);
    expect(ceilingFor('@dzgrid/dom/locales/ar-edit')).toBe(900); // S8-O1 (step 8): 810 → 900 at the measure
    expect(ceilingFor('@dzgrid/theme/edit.css')).toBe(2280); // 1.9.0 presentation settings (+2 %): 2 280; S5-O2 (step 5): 1 350 → 1 700; S6-O6 (step 6): 2 100; S7-O1 reserve used (step 7): 2 200; owner step 14 (2026-10-29): 2 250
    expect(ceilingFor('@dzgrid/dom')).toBe(DOM);
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null }> }).entries;
    expect(['@dzgrid/dom/locales/en-edit', '@dzgrid/dom/locales/fr-edit', '@dzgrid/dom/locales/ar-edit', '@dzgrid/theme/edit.css', '@dzgrid/dom', '@dzgrid/dom/edit'].map((n) => e[n]!.maxGzip)).toEqual([560, 630, 900, 2280, DOM, 4190]); // Phase 5 close: dom 21 980 (Q-C2) // S8-O1 (step 8): dom/edit 4 000
  });

  it('Phase 5 step 5 (owner S5-O1…O3): the -editors texts 450 / 500 / 620; core/edit and dom/edit unchanged (/editors and edit.css: step 6)', () => {
    expect(ceilingFor('@dzgrid/dom/locales/en-editors')).toBe(450);
    expect(ceilingFor('@dzgrid/dom/locales/fr-editors')).toBe(500);
    expect(ceilingFor('@dzgrid/dom/locales/ar-editors')).toBe(620);
    expect(ceilingFor('@dzgrid/core/edit')).toBe(3270); // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    expect(ceilingFor('@dzgrid/dom/edit')).toBe(4190); // S8-O1 (step 8) // S7-O1 (step 7)
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null; external?: string[] }> }).entries;
    expect(['@dzgrid/dom/locales/en-editors', '@dzgrid/dom/locales/fr-editors', '@dzgrid/dom/locales/ar-editors'].map((n) => e[n]?.maxGzip)).toEqual([450, 500, 600]); // Phase 5 close: ar 533 + 10 % = 600 (a lower)
    // The editors reach the edit controller through the grid: @dzgrid/dom/edit and the core's edit are never bundled in.
    expect(e['@dzgrid/dom/editors']!.external).toEqual(expect.arrayContaining(['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/core/edit', '@dzgrid/dom/internal']));
  });

  it('Phase 5 step 6 (owner S6-O1, S6-O6): /editors 6 500 over the popup, edit.css 2 100, @dzgrid/dom/internal at its measure + 50 up to 1 250, the lazy calendar 1 500; the others unchanged', () => {
    // Owner S7-O1 (step 7): 6 500 → 6 650.
    expect(ceilingFor('@dzgrid/dom/editors')).toBe(6910); // audit 2026-11-29 fixes (+2 %, measured 6 902): 6 900 → 6 910; // 1.15.0 (+2 % rule): 6 765 → 6 900, the searching list and the row editor's hooks; 1.14.0: 6 720 → 6 765, the textarea kind; // QB5 (step 12)
    expect(ceilingFor('@dzgrid/theme/edit.css')).toBe(2280); // 1.9.0 presentation settings (+2 %): 2 280; S7-O1's reserve, used at step 7; owner step 14 (2026-10-29): 2 250
    expect(ceilingFor('@dzgrid/dom/internal')).toBe(3890); // 1.13.0 (+2 % rule, 47) // Phase 9 status bar: the shared strip (3 750 asked, 3 800 by the 2 % rule); Phase 9 (owner Q-CM4): the menus' shared list
    expect(ceilingFor('@dzgrid/dom/editors: calendar (lazy)')).toBe(1520); // feedback pass Q1: tzslot's lazy entry (`ready`), by the strict need
    expect(() => sizeBudget(6911, ceilingFor('@dzgrid/dom/editors'))).toThrow(/ceiling/);
    expect(() => sizeBudget(3891, ceilingFor('@dzgrid/dom/internal'))).toThrow(/ceiling/); // Phase 9 status bar: 3 800; Phase 9 (Q-CM4): 1 250 → 3 700
    // Untouched by the step.
    expect(ceilingFor('@dzgrid/core')).toBe(CORE);
    expect(ceilingFor('@dzgrid/core/edit')).toBe(3270); // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    expect(ceilingFor('@dzgrid/dom/edit')).toBe(4190); // S8-O1 (step 8) // S7-O1 (step 7)
    expect(ceilingFor('@dzgrid/dom/filters')).toBe(12350); // 1.13.0 (+2 % rule, a narrow header's title): 12 350; 1.12.0 five corrections (+2 % rule): 12 250; owner 2026-11-13 (« A partout »): 12 200; owner 2026-11-12: the header floor; 1.10.0 (+2 % rule, the filter row's height): filters 12 150, filters-base 12 100; 1.9.0 presentation settings (+2 %): 12 050; owner's-look budgets; Phase 9 (owner Q-F6 then B, F1–F2 measured): 12 000
    type Entry = { maxGzip: number | null; external?: string[]; over?: string; files?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    expect(['@dzgrid/dom/editors', '@dzgrid/theme/edit.css', '@dzgrid/dom/editors: calendar (lazy)', '@dzgrid/core', '@dzgrid/core/edit', '@dzgrid/dom/edit', '@dzgrid/dom', '@dzgrid/dom/filters'].map((n) => e[n]?.maxGzip)).toEqual([6910, 2280, 1520, CORE, 3270, 4190, DOM, 12350]); // 1.13.0 (+2 % rule): filters 12 350; 1.12.0 five corrections (+2 % rule): filters 12 250; owner 2026-11-13 (« A partout »): filters 12 200; owner 2026-11-12: filters 12 180; 1.10.0 (+2 % rule, the filter row's height): filters 12 150, filters-base 12 100; 1.9.0 presentation settings (+2 %): filters 12 050; Phase 9 (owner B after F1–F2): filters 12 000; // Q8-5: core/edit 3 150; // Phase 5 close: dom 21 980 (Q-C2) // S7-O1 (step 7): /editors 6 650, dom/edit 3 750; QB5 (step 12): /editors 6 720 // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    // The internal entry: its measure with the filters' loader moved in, + 50 (S6-O6), never above 1 250.
    expect(e['@dzgrid/dom/internal']!.maxGzip).toBeGreaterThan(900);
    expect(e['@dzgrid/dom/internal']!.maxGzip).toBeLessThanOrEqual(3890); // Phase 9 status bar: 3 800; Phase 9 (owner Q-CM4): 1 250 → 3 700, the menus' shared list
    // The editors measured over the popup host (a consumer with the filters pays it once); the calendar chunk is lazy
    // (never in the entry), and tzslot is never DzGrid's bytes.
    const x = e['@dzgrid/dom/editors']!;
    expect(x.over).toBe('@dzgrid/dom/popup');
    expect(x.external).toEqual(expect.arrayContaining(['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/core/edit', '@dzgrid/dom/internal', './editors/dates/*'])); // 1.2.0: the calendar's import() in the entry module (editors-base names none)
    const cal = e['@dzgrid/dom/editors: calendar (lazy)']!;
    expect(cal.files).toEqual(['packages/dom/src/editors/dates/calendar.ts']);
    expect(cal.external).toEqual(expect.arrayContaining(['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/dom/internal', '@tzslot/*']));
  });

  it('Phase 5 step 6 (owner S6-O7): the list in its own entry @dzgrid/dom/editors-list, over the popup, at its measure + 10 % (about 1 650); /editors still 6 500', () => {
    const c = ceilingFor('@dzgrid/dom/editors-list');
    expect(c).not.toBeNull();
    expect(c!).toBeGreaterThan(1000);
    expect(c!).toBeLessThanOrEqual(1800);
    expect(ceilingFor('@dzgrid/dom/editors')).toBe(6910); // audit 2026-11-29 fixes (+2 %, measured 6 902): 6 900 → 6 910; // 1.15.0 (+2 % rule): 6 765 → 6 900, the searching list and the row editor's hooks; 1.14.0: 6 720 → 6 765, the textarea kind; // S7-O1 (step 7); QB5 (step 12)
    type Entry = { file?: string; maxGzip: number | null; external?: string[]; over?: string };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    const l = e['@dzgrid/dom/editors-list']!;
    expect(l.file).toBe('packages/dom/src/editors-list.ts');
    expect(l.maxGzip).toBe(1350); // the Phase 6 close: lowered to its measure + 10 % (1 224 → 1 350), under its ceiling
    expect(l.maxGzip!).toBeLessThanOrEqual(c!);
    expect(l.over).toBe('@dzgrid/dom/popup');
    expect(l.external).toEqual(expect.arrayContaining(['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/dom/internal']));
  });

  it('Phase 5 step 7 (owner S7-O1, Q16): dom/edit 3 750, /editors 6 650, edit.css up to 2 200 only on a browser fix, the motion run chunk inside 3 500; the rest untouched', () => {
    expect(ceilingFor('@dzgrid/dom/edit')).toBe(4190); // S8-O1 (step 8)
    expect(ceilingFor('@dzgrid/dom/editors')).toBe(6910); // audit 2026-11-29 fixes (+2 %, measured 6 902): 6 900 → 6 910; // 1.15.0 (+2 % rule): 6 765 → 6 900, the searching list and the row editor's hooks; 1.14.0: 6 720 → 6 765, the textarea kind; // QB5 (step 12)
    expect(() => sizeBudget(4191, ceilingFor('@dzgrid/dom/edit'))).toThrow(/ceiling/); // S8-O1 (step 8)
    expect(() => sizeBudget(6911, ceilingFor('@dzgrid/dom/editors'))).toThrow(/ceiling/);
    // Q16: the run chunk's written grant is 3 500 (its line follows the measure under it).
    expect(ceilingFor('@dzgrid/dom/motion-gsap: run (lazy)')).toBe(3500);
    expect(() => sizeBudget(3501, ceilingFor('@dzgrid/dom/motion-gsap: run (lazy)'))).toThrow(/ceiling/);
    // edit.css: the 2 200 reserve, used for the owner's step-7 request (the saving border apart from the focus ring).
    expect(ceilingFor('@dzgrid/theme/edit.css')).toBe(2280); // 1.9.0 presentation settings (+2 %): 2 280; owner step 14 (2026-10-29): 2 200 → 2 250
    expect(() => sizeBudget(2281, ceilingFor('@dzgrid/theme/edit.css'))).toThrow(/ceiling/);
    // Untouched (S7-O1): core 29 000, core/edit 3 100 (frozen), the DOM base 21 700 (grant 21 980).
    expect(ceilingFor('@dzgrid/core')).toBe(CORE);
    expect(ceilingFor('@dzgrid/core/edit')).toBe(3270); // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    expect(ceilingFor('@dzgrid/dom')).toBe(DOM);
    type Entry = { maxGzip: number | null };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    expect(['@dzgrid/dom/edit', '@dzgrid/dom/editors', '@dzgrid/core', '@dzgrid/core/edit', '@dzgrid/dom'].map((n) => e[n]?.maxGzip)).toEqual([4190, 6910, CORE, 3270, DOM]); // 1.14.0 (+2 % rule): editors 6 765; // Q8-5: core/edit 3 150; // Phase 5 close: dom 21 980 (Q-C2) // S8-O1/O6 (step 8): dom/edit 4 150; QB5 (step 12): /editors 6 720 // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    const run = e['@dzgrid/dom/motion-gsap: run (lazy)']!.maxGzip!;
    expect(run).toBeGreaterThan(3150);
    expect(run).toBeLessThanOrEqual(3500);
  });

  it('Phase 5 step 8 (owner S8-O1, S8-O3, S8-O6): dom/edit 4 150 (S8-O6), dom/tree 3 800, dom/detail 4 000; core 29 000, core/edit 3 100 (frozen), /editors 6 650 and the DOM base untouched', () => {
    expect(ceilingFor('@dzgrid/dom/edit')).toBe(4190);
    expect(ceilingFor('@dzgrid/dom/tree')).toBe(4250); // 1.9.0 presentation settings (+2 %): 4 250; 4 200 since Phase 9 (Q-CM4, +2 % rule); 3 800 (S8-O1), 3 850 since Q9-5, 3 950 since the owner's step 14/15 answers, 4 080 since « étape 7 » (owner 2026-11-01)
    expect(ceilingFor('@dzgrid/dom/detail')).toBe(4440); // 1.16.0 (+2 % rule, measured 4 419: the masters seam for the Excel details): detail 4 360 → 4 440; 1.13.0 Angular detail options (+2 % rule, measured 4 349: the panel's adopt, hold.ts); before 4 284: 1.13.0 (+2 %, measured 4 277): 4 284; 1.9.0 presentation settings (+2 %): 4 200; S8-O7
    // The Arabic undo sentences (five plural forms each) took it over 810 at the measure: 900 (S8-O1, only if needed).
    expect(ceilingFor('@dzgrid/dom/locales/ar-edit')).toBe(900);
    expect(ceilingFor('@dzgrid/dom/locales/en-edit')).toBe(560);
    expect(ceilingFor('@dzgrid/dom/locales/fr-edit')).toBe(630);
    for (const [n, c] of [['@dzgrid/dom/edit', 4190], ['@dzgrid/dom/tree', 4250], ['@dzgrid/dom/detail', 4440]] as const) expect(() => sizeBudget(c + 1, ceilingFor(n)), n).toThrow(/ceiling/);
    // Untouched by the step.
    expect(ceilingFor('@dzgrid/core')).toBe(CORE);
    expect(ceilingFor('@dzgrid/core/edit')).toBe(3270); // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    expect(ceilingFor('@dzgrid/dom/editors')).toBe(6910); // audit 2026-11-29 fixes (+2 %, measured 6 902): 6 900 → 6 910; // 1.15.0 (+2 % rule): 6 765 → 6 900, the searching list and the row editor's hooks; 1.14.0: 6 720 → 6 765, the textarea kind; // QB5 (step 12)
    expect(ceilingFor('@dzgrid/dom')).toBe(DOM);
    type Entry = { maxGzip: number | null };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    expect(['@dzgrid/dom/edit', '@dzgrid/dom/tree', '@dzgrid/dom/detail', '@dzgrid/dom/editors', '@dzgrid/core', '@dzgrid/core/edit', '@dzgrid/dom', '@dzgrid/dom/locales/ar-edit'].map((n) => e[n]?.maxGzip)).toEqual([4190, 4250, 4440, 6910, CORE, 3270, DOM, 900]); // 1.16.0 (+2 % rule, measured 4 419: the masters seam for the Excel details): detail 4 360 → 4 440; 1.13.0 Angular detail options (+2 % rule, measured 4 349: the panel's adopt, hold.ts); before 4 284: 1.13.0 (+2 %): detail 4 284; 1.9.0 presentation settings (+2 %): tree 4 250, detail 4 200; Phase 9: tree 4 200 // Q8-5: core/edit 3 150; // Phase 5 close: dom 21 980 (Q-C2) // QB5 (step 12): /editors 6 720 // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    // The budget line at the step-9 measure + 50 (6 743 after its review → 6 793), under the S9-Q6 ceiling; step 12
    // (`range()`, `fill()`, two outputs): 6 813 + 50 → 6 863. The Phase 5 close (Q-C2): 6 813 + 10 %, capped at 7 000.
    expect(e['@dzgrid/angular']?.maxGzip).toBe(9300); // 1.13.0 Angular detail options (+2 % rule, measured 8 790: [dzgNestedArrows], [dzgNestedInlineScroll]); before 8 650: owner 2026-11-11 (« Monter à 8 650 »): Angular 8 650, measured 8 590 ([motion], 19 outputs); 1.9.0 presentation settings (+2 %): 8 100, [theme] and [icons]; 1.9.0 headerHeight (+2 %): 8 000, the [headerHeight] input; 1.9.0 lot A (+2 %): 7 975; Phase 11 L2 (+2 % rule): 7 950, `(rowMove)` and `ctl.rowDrag()` (R9); // Phase 8 close 7 900; Phase 7 close 7 810 (+2 %); busy bar 7 665; owner 2026-11-03: 7 650 (component classes in ui.cell) // owner « clearFilters/resetState »: 7 350; step 12 (owner Q12-1, the Q-B grant): 7 300; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
  });

  it('Phase 5 step 10 (owner Q16, Part B): @dzgrid/core/range a new entry, ceiling 4 000 over the core; core 29 000 and core/edit 3 100 (frozen) untouched', () => {
    expect(ceilingFor('@dzgrid/core/range')).toBe(4000);
    expect(() => sizeBudget(4001, ceilingFor('@dzgrid/core/range'))).toThrow(/ceiling/);
    expect(ceilingFor('@dzgrid/core')).toBe(CORE);
    expect(ceilingFor('@dzgrid/core/edit')).toBe(3270); // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    type Entry = { file?: string; maxGzip: number | null; over?: string };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    expect(e['@dzgrid/core/range']).toEqual({ file: 'packages/core/src/range.ts', maxGzip: 3329, over: '@dzgrid/core' }); // Phase 11 R1 (+2 %): 3 329; Phase 8 step 5 (+2 %): 3 264; Phase 5 close: 2 897 + 10 % (a lower)
    expect(['@dzgrid/core', '@dzgrid/core/edit'].map((n) => e[n]?.maxGzip)).toEqual([CORE, 3270]); // Q8-5 // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
  });

  it('owner S12-Q14 (2026-10-26): @dzgrid/dom/range 4 800 → 4 950 for the outside-press clear (measured 4 873); 5 200 since step 8b-2 (owner Q1)', () => {
    expect(ceilingFor('@dzgrid/dom/range')).toBe(RANGE);
    expect(() => sizeBudget(RANGE + 1, ceilingFor('@dzgrid/dom/range'))).toThrow(/ceiling/);
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null }> }).entries;
    expect(e['@dzgrid/dom/range']!.maxGzip).toBeLessThanOrEqual(RANGE);
  });

  it('Phase 5 step 12 (owner S12-Q1, S12-Q4, QB5; S12-Q9): @dzgrid/dom/fill 3 000 over dom/range; the -fill texts 250 / 300 / 380; fill.css 460; /editors 6 720; dom/range 4 800, dom/edit 4 150, core 29 000 unchanged', () => {
    expect(ceilingFor('@dzgrid/dom/fill')).toBe(FILL); // S12-Q9: 1 600 → 3 000 (measured 2 729); step 8b-2 (owner Q1): 3 150
    expect(() => sizeBudget(FILL + 1, ceilingFor('@dzgrid/dom/fill'))).toThrow(/ceiling/);
    for (const [lang, c] of [['en', 250], ['fr', 300], ['ar', 380]] as const) {
      expect(ceilingFor(`@dzgrid/dom/locales/${lang}-fill`), lang).toBe(c);
      expect(() => sizeBudget(c + 1, ceilingFor(`@dzgrid/dom/locales/${lang}-fill`)), lang).toThrow(/ceiling/);
    }
    expect(ceilingFor('@dzgrid/theme/fill.css')).toBe(460); // S12-Q9: 300 → 460 (measured 415)
    expect(() => sizeBudget(461, ceilingFor('@dzgrid/theme/fill.css'))).toThrow(/ceiling/);
    expect(ceilingFor('@dzgrid/dom/editors')).toBe(6910); // audit 2026-11-29 fixes (+2 %, measured 6 902): 6 900 → 6 910; // 1.15.0 (+2 % rule): 6 765 → 6 900, the searching list and the row editor's hooks; 1.14.0: 6 720 → 6 765, the textarea kind;
    expect(() => sizeBudget(6911, ceilingFor('@dzgrid/dom/editors'))).toThrow(/ceiling/);
    expect(['@dzgrid/dom/range', '@dzgrid/dom/edit', '@dzgrid/core', '@dzgrid/core/range', '@dzgrid/core/edit'].map(ceilingFor)).toEqual([RANGE, 4190, CORE, 4000, 3270]); // Q8-5: core/edit 3 150; // dom/range: S12-Q14, 8b-2 Q1 // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    const ext = ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/core/range', '@dzgrid/dom/internal', './html/*'];
    expect(e['@dzgrid/dom/fill']).toEqual({ file: 'packages/dom/src/fill.ts', maxGzip: e['@dzgrid/dom/fill']!.maxGzip, over: '@dzgrid/dom/range', external: ext });
    expect(e['@dzgrid/dom/fill']!.maxGzip).toBeLessThanOrEqual(FILL);
    expect(e['@dzgrid/dom/fill']!.maxGzip).toBeGreaterThan(1600);
    expect(['en', 'fr', 'ar'].map((l) => e[`@dzgrid/dom/locales/${l}-fill`]?.file)).toEqual(['en', 'fr', 'ar'].map((l) => `packages/dom/src/locales/${l}-fill.ts`));
    ['en', 'fr', 'ar'].forEach((l, i) => expect(e[`@dzgrid/dom/locales/${l}-fill`]!.maxGzip, l).toBeLessThanOrEqual([250, 300, 380][i]!));
    expect(e['@dzgrid/theme/fill.css']).toEqual({ file: 'packages/theme/fill.css', maxGzip: e['@dzgrid/theme/fill.css']!.maxGzip });
    expect(e['@dzgrid/theme/fill.css']!.maxGzip).toBeLessThanOrEqual(460);
    expect(e['@dzgrid/theme/fill.css']!.maxGzip).toBeGreaterThan(300);
    expect(e['@dzgrid/dom/editors']!.maxGzip).toBeLessThanOrEqual(6910); // audit 2026-11-29: 6 910; // 1.14.0 (+2 % rule)
    expect(['@dzgrid/dom/edit', '@dzgrid/core'].map((n) => e[n]?.maxGzip)).toEqual([4190, CORE]);
    expect(e['@dzgrid/dom/range']!.maxGzip).toBeLessThanOrEqual(RANGE); // S12-Q14, 8b-2 Q1
  });

  it('Phase 5 close (owner Q-C2, Q-C3, 2026-10-26): theme up to 2 750, core/rules 600, dom/parts 800 become ceilings; angular 7 000 and dom/internal 1 250 kept; the close measures give these budgets', () => {
    expect(['@dzgrid/theme', '@dzgrid/core/rules', '@dzgrid/dom/parts', '@dzgrid/angular', '@dzgrid/dom/internal'].map(ceilingFor)).toEqual([3170, 600, 800, 9300, 3890]); // 1.15.0 (+2 % rule, sortMark's button; measured DOM 26 229, theme 3 167): theme 3 170; 1.13.0 Angular detail options (+2 % rule, measured 8 790: [dzgNestedArrows], [dzgNestedInlineScroll]); before 8 650: 1.13.0 (+2 %): theme 3 110; owner 2026-11-13 (« A partout »): theme 3 050; owner 2026-11-11 (« Monter à 8 650 »): Angular 8 650, measured 8 590 ([motion], 19 outputs); 1.9.0 lot A: Angular 7 975 (+2 %); Phase 11 L2 (+2 % rule): 7 950, `(rowMove)` and `ctl.rowDrag()` (R9); // theme: Phase 8 step 4 // Angular: Phase 7 close 7 810; // Phase 9 status bar: internal 3 800; Phase 9 (Q-CM4): internal 3 700, the menus' shared list; // angular 7 300 since step 12 (Q12-1) // theme 2 850 since the owner's third look; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    for (const n of ['@dzgrid/theme', '@dzgrid/core/rules', '@dzgrid/dom/parts']) expect(() => sizeBudget(ceilingFor(n)! + 1, ceilingFor(n)), n).toThrow(/ceiling/);
    // The close's own measures (step13-plan §3, the dry run of 2026-10-26), each by the rule.
    const close: [string, number, number][] = [
      ['@dzgrid/theme', 2494, 2750], ['@dzgrid/core/rules', 512, 600], ['@dzgrid/dom/parts', 689, 800],
      ['@dzgrid/angular', 6813, 7500], // measure + 10 % (the ceiling 7 650 since 2026-11-03 no longer caps it)
      ['@dzgrid/dom/internal', 1184, 1350], ['@dzgrid/dom', 21565, 23750], // dom: 21 565 + 10 % rounded up to 50, under the ceiling since L9 (23 850); internal: capped at 1 250 then; 1 184 + 10 % under Phase 9's ceiling 3 700
      ['@dzgrid/core/range', 2897, 3200], ['@dzgrid/core/spans', 3438, 3800], ['@dzgrid/dom/locales/ar-editors', 533, 600],
      ['@dzgrid/dom/locales/ar-fill', 299, 350], ['@dzgrid/dom/locales/ar-range', 500, 535], ['@dzgrid/core/edit', 3098, 3270], // 3 100 at the close; the ceiling 3 150 since Q8-5, 3 160 since the owner's « set include only » (2026-10-29)
      ['@dzgrid/theme/midnight.css', 446, 500], ['@dzgrid/theme/clinic.css', 472, 550], ['@dzgrid/theme/bootstrap.css', 293, 350],
    ];
    for (const [n, m, b] of close) expect(sizeBudget(m, ceilingFor(n)), n).toBe(b);
    // A lower never goes under the measure (ar-range sits at its cap, 0 B left: 535 since Phase 8 step 5, the owner's to decide).
    expect(sizeBudget(535, ceilingFor('@dzgrid/dom/locales/ar-range'))).toBe(535);
  });

  it('Phase 5 step 11b (owner S11b-Q3, S11b-Q5): @dzgrid/dom/range at most 4 800, its pasted-HTML reader a lazy chunk with its own line (the measure + 10 %), the -range texts unchanged', () => {
    expect(ceilingFor('@dzgrid/dom/range')).toBe(RANGE); // S12-Q14, 8b-2 Q1
    expect(ceilingFor('@dzgrid/dom/range: html (lazy)')).toBe(LAZY_HTML);
    for (const [lang, c] of [['en', 350], ['fr', 400], ['ar', 535]] as const) expect(ceilingFor(`@dzgrid/dom/locales/${lang}-range`), lang).toBe(c);
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    const ext = ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/core/range', '@dzgrid/dom/internal', './html/*'];
    expect(e['@dzgrid/dom/range']).toEqual({ file: 'packages/dom/src/range.ts', maxGzip: e['@dzgrid/dom/range']!.maxGzip, over: '@dzgrid/dom', external: ext });
    expect(e['@dzgrid/dom/range']!.maxGzip).toBeLessThanOrEqual(RANGE); // S12-Q14, 8b-2 Q1
    expect(e['@dzgrid/dom/range']!.maxGzip).toBeGreaterThan(4500);
    // The Phase 6 close: lowered to its measure + 10 % (500 → 550), under its ceiling LAZY_HTML.
    expect(e['@dzgrid/dom/range: html (lazy)']).toEqual({ file: 'packages/dom/src/range/html/index.ts', maxGzip: 550, over: '@dzgrid/dom/range', external: ext }); // './html/*' kept: the line's « alone » build of dom/range must leave the chunk out, or the chunk is counted in it (review 6, answered)
  });

  it('Phase 5 step 11a (owner Q16, Part B budgets): @dzgrid/dom/range a new entry, ceiling 4 500 over the DOM base; the -range texts 350 / 400 / 500; range.css 500; core 29 000, core/edit 3 100 and core/range 4 000 untouched; the DOM base inside 21 980', () => {
    expect(ceilingFor('@dzgrid/dom/range')).toBe(RANGE); // step 11b, owner S11b-Q3; S12-Q14; 8b-2 Q1
    for (const [lang, c] of [['en', 350], ['fr', 400], ['ar', 535]] as const) {
      expect(ceilingFor(`@dzgrid/dom/locales/${lang}-range`), lang).toBe(c);
      expect(() => sizeBudget(c + 1, ceilingFor(`@dzgrid/dom/locales/${lang}-range`)), lang).toThrow(/ceiling/);
    }
    expect(ceilingFor('@dzgrid/theme/range.css')).toBe(500);
    expect(() => sizeBudget(501, ceilingFor('@dzgrid/theme/range.css'))).toThrow(/ceiling/);
    expect(ceilingFor('@dzgrid/core')).toBe(CORE);
    expect(ceilingFor('@dzgrid/core/edit')).toBe(3270); // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    expect(ceilingFor('@dzgrid/core/range')).toBe(4000);
    expect(ceilingFor('@dzgrid/dom')).toBe(DOM);
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    // Step 11b (S11b-Q3, S11b-Q5) moved the line and its externals: see the next test.
    expect(e['@dzgrid/dom/range']).toMatchObject({ file: 'packages/dom/src/range.ts', over: '@dzgrid/dom' });
    expect(['en', 'fr', 'ar'].map((l) => e[`@dzgrid/dom/locales/${l}-range`])).toEqual(['en', 'fr', 'ar'].map((l, i) => ({ file: `packages/dom/src/locales/${l}-range.ts`, maxGzip: [350, 400, 535][i] }))); // Phase 8 step 5: ar 535 (the owner decides)
    expect(e['@dzgrid/theme/range.css']).toEqual({ file: 'packages/theme/range.css', maxGzip: 500 });
    expect(['@dzgrid/core', '@dzgrid/core/edit', '@dzgrid/core/range'].map((n) => e[n]?.maxGzip)).toEqual([CORE, 3270, 3329]); // Phase 11 R1: core/range 3 329 (+2 %) // Phase 8 step 5: core/range 3 264 (+2 %) // Q8-5: core/edit 3 150; // Phase 5 close: core/range 2 897 + 10 % (a lower) // owner « set include only » (2026-10-29): core/edit 3 150 → 3 160
    expect(e['@dzgrid/dom']!.maxGzip).toBeLessThanOrEqual(DOM);
  });

  it('the showcase themes\' grants (owner T7, 2026-10-23): each theme 650, the theme base up to 3 050, the DOM base 21 980', () => {
    expect(ceilingFor('@dzgrid/theme/midnight.css')).toBe(650);
    expect(ceilingFor('@dzgrid/theme/clinic.css')).toBe(650);
    expect(ceilingFor('@dzgrid/theme')).toBe(3170); // 1.15.0 (+2 % rule, sortMark's button; measured DOM 26 229, theme 3 167): theme 3 170; 1.13.0 (+2 %, measured 3 093): 3 110; owner 2026-11-13 (« A partout »): 3 050; 1.9.0 presentation settings (+2 %): 2 990; Phase 8 step 4: 2 960; // busy bar 2 907; // T7 3 050; the Phase 5 close (Q-C2): up to 2 750; the owner's third look: 2 850
    expect(ceilingFor('@dzgrid/dom')).toBe(DOM);
    // T8: the Angular wrapper 6 250 → 6 300 for its [rowClass] input; D3 6 350; S9-Q6 (step 9, editing): at most 7 000.
    expect(ceilingFor('@dzgrid/angular')).toBe(9300); // 1.13.0 Angular detail options (+2 % rule, measured 8 790: [dzgNestedArrows], [dzgNestedInlineScroll]); before 8 650: owner 2026-11-11 (« Monter à 8 650 »): Angular 8 650, measured 8 590 ([motion], 19 outputs); 1.9.0 presentation settings (+2 %): 8 100; 1.9.0 headerHeight (+2 %): 8 000; 1.9.0 lot A (+2 %): 7 975; Phase 11 L2 (+2 % rule): 7 950, `(rowMove)` and `ctl.rowDrag()` (R9); // Phase 8 close 7 900; Phase 7 close 7 810 (+2 %); busy bar 7 665; owner 2026-11-03: 7 650 // owner « clearFilters/resetState »; 7 300 at step 12 (Q12-1); owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    // Each framework bridge 500 (step 5).
    for (const b of ['tailwind.css', 'tailwind3.css', 'bootstrap.css']) expect(ceilingFor(`@dzgrid/theme/${b}`)).toBe(500);
    // A theme far under its grant gets its 10 %; near it, the grant; over it, refused.
    expect(sizeBudget(500, ceilingFor('@dzgrid/theme/midnight.css'))).toBe(550);
    expect(sizeBudget(600, ceilingFor('@dzgrid/theme/clinic.css'))).toBe(650);
    expect(() => sizeBudget(651, ceilingFor('@dzgrid/theme/clinic.css'))).toThrow(/ceiling/);
    expect(() => sizeBudget(3171, ceilingFor('@dzgrid/theme'))).toThrow(/ceiling/); // 1.15.0 (+2 %): 3 170; 1.13.0 (+2 %): 3 110
  });

  it('Phase 6 step 2 (owner Q-B): @dzgrid/dom/columns 3 500 over the DOM base (part 1 accepted at its measure ~2 800 + margin, 2 900: decisions « Step 2 lead »); the -columns texts 500 / 600 / 800; columns.css 1 100; core 29 000 and the DOM base untouched', () => {
    // Step 6 (owner Q6-6) raised these ceilings: checked in its own test below.
    expect(['@dzgrid/core', '@dzgrid/dom'].map(ceilingFor)).toEqual([CORE, DOM]);
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    expect({ ...e['@dzgrid/dom/columns'], maxGzip: 0 }).toEqual({ file: 'packages/dom/src/columns.ts', maxGzip: 0, over: '@dzgrid/dom', external: ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/dom/internal'] });
    ['en', 'fr', 'ar'].forEach((l) => expect(e[`@dzgrid/dom/locales/${l}-columns`]?.file, l).toBe(`packages/dom/src/locales/${l}-columns.ts`));
    expect(e['@dzgrid/theme/columns.css']?.file).toBe('packages/theme/columns.css');
    expect(['@dzgrid/core', '@dzgrid/dom'].map((n) => e[n]?.maxGzip)).toEqual([CORE, DOM]);
  });

  it('Phase 6 step 3 (owner Q-B, Q3-2, Q3-3, Q3-5): @dzgrid/dom/column-menu 4 300 over the popup host; its own -column-menu texts 500 / 600 / 700; the core (width: null) and the DOM base (the shortcuts seam) hold their lines 29 000 / 21 980 (grants 29 150 / 22 400 not needed); columns.css still 1 100', () => {
    // Owner Q3-5 (2026-10-26): 3 000 → 4 300 (measured 3 951); texts 450 / 550 / 650 → 500 / 600 / 700.
    expect(ceilingFor('@dzgrid/dom/column-menu')).toBe(4300);
    expect(() => sizeBudget(4301, ceilingFor('@dzgrid/dom/column-menu'))).toThrow(/ceiling/);
    // Phase 9 « Clear all filters » (find.md 15): 500 / 600 / 700 → 510 / 610 / 710 by the 2 % rule.
    for (const [lang, c] of [['en', 510], ['fr', 610], ['ar', 710]] as const) {
      expect(ceilingFor(`@dzgrid/dom/locales/${lang}-column-menu`), lang).toBe(c);
      expect(() => sizeBudget(c + 1, ceilingFor(`@dzgrid/dom/locales/${lang}-column-menu`)), lang).toThrow(/ceiling/);
    }
    expect(['@dzgrid/core', '@dzgrid/dom'].map(ceilingFor)).toEqual([CORE, DOM]);
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    const m = e['@dzgrid/dom/column-menu']!;
    expect({ ...m, maxGzip: 0 }).toEqual({ file: 'packages/dom/src/column-menu.ts', maxGzip: 0, over: '@dzgrid/dom/popup', external: ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/dom/internal'] });
    expect(m.maxGzip).toBeGreaterThan(0);
    expect(m.maxGzip).toBeLessThanOrEqual(4300);
    expect(m.maxGzip).toBeGreaterThanOrEqual(3951);
    ['en', 'fr', 'ar'].forEach((l, i) => {
      const t = e[`@dzgrid/dom/locales/${l}-column-menu`]!;
      expect(t.file, l).toBe(`packages/dom/src/locales/${l}-column-menu.ts`);
      expect(t.maxGzip, l).toBe([510, 610, 710][i]!); // Phase 9: the 2 % rule
    });
    expect(['@dzgrid/core', '@dzgrid/dom'].map((n) => e[n]?.maxGzip)).toEqual([CORE, DOM]);
  });

  it('Phase 6 step 4 (owner Q-B, Q4-1, Q4-2, Q4-4): @dzgrid/dom/columns-panel 4 000 (up to 4 400) over the popup host; its texts in -columns (500 / 600 / 800 kept); columns-panel.css new, at most 1 000; the popup host 1 650; core and the DOM base unchanged', () => {
    const cap = ceilingFor('@dzgrid/dom/columns-panel');
    expect(cap).toBeGreaterThanOrEqual(4000);
    expect(cap).toBeLessThanOrEqual(4600); // owner « ok taille » 2026-11-07 (measured 4 569); before 4520: Phase 10 follow-up (+2 % rule, measured 4 510): the panel's top for a pivot; Phase 9 dock (+2 % rule over 4 400): the panel in the dock
    expect(() => sizeBudget(cap + 1, cap)).toThrow(/ceiling/);
    const css = ceilingFor('@dzgrid/theme/columns-panel.css');
    expect(css).toBeGreaterThan(0);
    expect(css).toBeLessThanOrEqual(1720); // owner « ok » 2026-11-15 (1.13.0, measured 1 686); before 1 400: owner « ok taille » 2026-11-07 (visual polish, measured 1 359); before 1 000
    expect(['@dzgrid/core', '@dzgrid/dom'].map(ceilingFor)).toEqual([CORE, DOM]);
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    const p = e['@dzgrid/dom/columns-panel']!;
    expect({ ...p, maxGzip: 0 }).toEqual({ file: 'packages/dom/src/columns-panel.ts', maxGzip: 0, over: '@dzgrid/dom/popup', external: ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/dom/internal'] });
    expect(p.maxGzip).toBeGreaterThan(0);
    expect(p.maxGzip).toBeLessThanOrEqual(cap);
    const c = e['@dzgrid/theme/columns-panel.css']!;
    expect(c.file).toBe('packages/theme/columns-panel.css');
    expect(c.maxGzip).toBeLessThanOrEqual(css);
    expect(e['@dzgrid/dom/popup']?.maxGzip).toBe(1710); // audit 2026-11-29 fixes (+2 %, measured 1 706): 1 700 → 1 710; // Phase 9 (Q-CM4): 1 650 → 1 700 (a submenu flips to its start side)

    expect(['@dzgrid/core', '@dzgrid/dom'].map((n) => e[n]?.maxGzip)).toEqual([CORE, DOM]);
  });

  it('Phase 6 step 5 (owner Q-B, E5-1): @dzgrid/core/state 1 500 over the core, @dzgrid/dom/state 1 150 (E5-8) over the DOM base (core/state outside it); the core within 29 150, the DOM base within 22 400; the server 6 150 for its hold seam (E5-8)', () => {
    expect(ceilingFor('@dzgrid/core/state')).toBe(1660); // 1.16.0 (+2 % rule, measured 1 625: the state code unchanged, the base's gzip moved by the sparkline codec): 1 615 → 1 640; Phase 11 L2 (+2 %): 1 615; // Phase 10 follow-up (+2 %): 1 610; Phase 10 pivot (+2 %): 1 601; Phase 9 dock (+2 %): 1 570; Phase 7 close (+2 %, rowGroups): 1 540; owner « set include only » (2026-10-29): core/state 1 500 → 1 510
    expect(ceilingFor('@dzgrid/dom/state')).toBe(1300); // Phase 10 DOM batch (+2 %): 1 300 // Phase 9 dock (+2 %): 1 289 // Phase 8 step 7 (+2 %) // Phase 7 close 1 240; // owner +2 % rule (step 16): 1 224; owner « clearFilters/resetState »: 1 150 → 1 200; E5-8: 800 → 1 150
    expect(() => sizeBudget(1661, ceilingFor('@dzgrid/core/state'))).toThrow(/ceiling/);
    expect(() => sizeBudget(1301, ceilingFor('@dzgrid/dom/state'))).toThrow(/ceiling/);
    expect(ceilingFor('@dzgrid/core')).toBeLessThanOrEqual(CORE);
    expect(ceilingFor('@dzgrid/dom')).toBeLessThanOrEqual(DOM);
    expect(ceilingFor('@dzgrid/core/server')).toBe(6320);
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    expect(e['@dzgrid/core/state']).toEqual({ file: 'packages/core/src/state.ts', maxGzip: e['@dzgrid/core/state']!.maxGzip, over: '@dzgrid/core' });
    expect(e['@dzgrid/core/state']!.maxGzip).toBeLessThanOrEqual(1660); // 1.16.0 (+2 % rule, measured 1 625: the state code unchanged, the base's gzip moved by the sparkline codec): 1 615 → 1 640; Phase 11 L2 1 615 (+2 %); // Phase 10 follow-up 1 610 (+2 %); Phase 10 pivot 1 601 (+2 %); Phase 9 dock 1 570 (+2 %); Phase 7 close 1 540; owner « set include only » (2026-10-29): core/state 1 500 → 1 510
    const d = e['@dzgrid/dom/state']!;
    expect({ ...d, maxGzip: 0 }).toEqual({ file: 'packages/dom/src/state.ts', maxGzip: 0, over: '@dzgrid/dom', external: ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/core/state', '@dzgrid/dom/internal'] });
    expect(d.maxGzip).toBeLessThanOrEqual(1300); // Phase 10 DOM batch (+2 %) // Phase 9 dock (+2 %) // Phase 8 step 7 // Phase 7 close 1 240; // owner +2 % rule (step 16): 1 224
    expect(d.maxGzip).toBeGreaterThanOrEqual(1058);
    expect(e['@dzgrid/core/server']!.maxGzip).toBe(6320); // owner E5-8: confirmed 6 150; Q8-5: 6 200
    expect(e['@dzgrid/core']!.maxGzip).toBeLessThanOrEqual(CORE);
    expect(e['@dzgrid/dom']!.maxGzip).toBeLessThanOrEqual(DOM);
    expect(e['@dzgrid/core/server']!.maxGzip).toBeLessThanOrEqual(ceilingFor('@dzgrid/core/server')!);
  });

  it('Phase 6 step 6 (owner Q6-6): @dzgrid/dom/columns 4 200 (the resize mode and auto-size in the same entry, measured 3 996), columns.css 1 200, the -columns texts 550 / 650 / 850; each line at its measure plus a small margin, within the grant; the DOM base keeps 21 980 (the double-click seam, +71)', () => {
    expect(ceilingFor('@dzgrid/dom/columns')).toBe(4500); // 1.14.0 +2 %; // owner « A » 2026-11-18 (drag out to hide); before 4 250: 1.10.0 release (+2 % rule, gzip noise over the grown base): 4 250
    expect(() => sizeBudget(4501, ceilingFor('@dzgrid/dom/columns'))).toThrow(/ceiling/);
    expect(ceilingFor('@dzgrid/theme/columns.css')).toBe(1290); // 1.14.0 (+2 %, measured 1 262); // 1.14.0 (+2 % rule, dragOutHides' hide state) // 1.13.0 (+2 % rule, 46) // 1.12.0 (+2 % rule): the header's buttons pushed by a growing item
    expect(() => sizeBudget(1291, ceilingFor('@dzgrid/theme/columns.css'))).toThrow(/ceiling/);
    // Q8-1 (step 7): 600 / 720 / 900 since.
    for (const [lang, c] of [['en', 600], ['fr', 720], ['ar', 900]] as const) {
      expect(ceilingFor(`@dzgrid/dom/locales/${lang}-columns`), lang).toBe(c);
      expect(() => sizeBudget(c + 1, ceilingFor(`@dzgrid/dom/locales/${lang}-columns`)), lang).toThrow(/ceiling/);
    }
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null }> }).entries;
    // The lines, by hand: measure 3 996 → 4 100; 1 111 → 1 150; texts 512 → 530, 614 → 630, 746 → 800 (kept).
    // The Phase 6 close (measure + 10 %, capped by Q6-6): 3 988 → 4 200; 1 111 → 1 200.
    expect(e['@dzgrid/dom/columns']?.maxGzip).toBe(4500); // 1.14.0 +2 %; // owner « A » 2026-11-18; before 4 250 (1.10.0, +2 % rule)
    expect(e['@dzgrid/theme/columns.css']?.maxGzip).toBe(1290); // 1.14.0 +2 %; // 1.14.0 (+2 % rule) // 1.13.0 (+2 % rule) // 1.12.0 (+2 % rule)
    expect(['en', 'fr', 'ar'].map((l) => e[`@dzgrid/dom/locales/${l}-columns`]?.maxGzip)).toEqual([600, 720, 900]); // Q8-1 (step 7)
    expect(e['@dzgrid/dom']?.maxGzip).toBe(DOM);
  });

  it('Phase 6 step 7 (owner Q8-1, Q8-4, Q8-5): the -columns texts 600 / 720 / 900; @dzgrid/dom/groups a new entry at its measure + 10 % (1 893 → 2 100); core/edit 3 150, core/server 6 200, the K.8 guard 84 000 (compression only); dom/spans within 5 300', () => {
    for (const [lang, c] of [['en', 600], ['fr', 720], ['ar', 900]] as const) expect(ceilingFor(`@dzgrid/dom/locales/${lang}-columns`), lang).toBe(c);
    expect(sizeBudget(1893, ceilingFor('@dzgrid/dom/groups'))).toBe(2100);
    expect([ceilingFor('@dzgrid/core/edit'), ceilingFor('@dzgrid/core/server'), ceilingFor('profile: audit screen (K.8)'), ceilingFor('@dzgrid/dom/spans')]).toEqual([3270, 6320, 94500, 5300]); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-10 (« augmente la limite »): K.8 91 000; K.8: 84 150 since Q9-3, 84 300 since the owner's look, 84 450 since the third; owner « set include only » (2026-10-29): core/edit 3 160, K.8 84 950; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null }> }).entries;
    expect(['@dzgrid/dom/groups', '@dzgrid/core/edit', '@dzgrid/core/server', 'profile: audit screen (K.8)'].map((n) => e[n]?.maxGzip)).toEqual([2100, 3270, 6320, 94500]); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-10 (« augmente la limite »): K.8 91 000; owner « set include only » (2026-10-29): core/edit 3 160, K.8 84 950; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    expect(['en', 'fr', 'ar'].map((l) => e[`@dzgrid/dom/locales/${l}-columns`]?.maxGzip)).toEqual([600, 720, 900]);
  });

  it('Phase 6 step 8b-1 (owner Q2): core 29 150, the DOM base 22 400; @dzgrid/dom/pinned-rows a new entry over the DOM base (2 000, up to 2 300 for editing), its -pinned texts 120 / 140 / 170, pinned-rows.css about 450 (its measure + 10 %)', () => {
    expect([ceilingFor('@dzgrid/core'), ceilingFor('@dzgrid/dom')]).toEqual([CORE, DOM]);
    expect(() => sizeBudget(CORE + 1, ceilingFor('@dzgrid/core'))).toThrow(/ceiling/);
    expect(() => sizeBudget(DOM + 1, ceilingFor('@dzgrid/dom'))).toThrow(/ceiling/); // 1.4.0: 22 440 → 22 880 (+2 % rule)
    expect(ceilingFor('@dzgrid/dom/pinned-rows')).toBeLessThanOrEqual(2300);
    expect(ceilingFor('@dzgrid/dom/pinned-rows')).toBeGreaterThanOrEqual(2000);
    for (const [lang, c] of [['en', 120], ['fr', 140], ['ar', 170]] as const) {
      expect(ceilingFor(`@dzgrid/dom/locales/${lang}-pinned`), lang).toBe(c);
      expect(() => sizeBudget(c + 1, ceilingFor(`@dzgrid/dom/locales/${lang}-pinned`)), lang).toThrow(/ceiling/);
    }
    expect(ceilingFor('@dzgrid/theme/pinned-rows.css')).toBeLessThanOrEqual(500);
    type Entry = { file?: string; maxGzip: number | null; over?: string; external?: string[] };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    expect(['@dzgrid/core', '@dzgrid/dom'].map((n) => e[n]?.maxGzip)).toEqual([CORE, DOM]);
    const p = e['@dzgrid/dom/pinned-rows']!;
    expect({ ...p, maxGzip: 0 }).toEqual({ file: 'packages/dom/src/pinned-rows.ts', maxGzip: 0, over: '@dzgrid/dom', external: ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/dom/internal'] });
    expect(p.maxGzip).toBeLessThanOrEqual(ceilingFor('@dzgrid/dom/pinned-rows'));
    for (const lang of ['en', 'fr', 'ar']) {
      const t = e[`@dzgrid/dom/locales/${lang}-pinned`]!;
      expect(t.file, lang).toBe(`packages/dom/src/locales/${lang}-pinned.ts`);
      expect(t.maxGzip, lang).toBeLessThanOrEqual(ceilingFor(`@dzgrid/dom/locales/${lang}-pinned`));
    }
    // The lines by hand (8b-1 measures): the entry 2 080 → 2 150 (inside 2 300: the editing glue, ~180 B, needs more than 2 000);
    // the texts at their grants (116 / 130 / 156); the sheet 301 + 10 % → 350.
    expect(ceilingFor('@dzgrid/dom/pinned-rows')).toBe(2300);
    expect(p.maxGzip).toBe(2300); // 2 150, then 2 200 (Q9-6, compression alone); the Phase 6 close: 2 158 + 10 % capped at Q2's 2 300
    expect(['en', 'fr', 'ar'].map((l) => e[`@dzgrid/dom/locales/${l}-pinned`]?.maxGzip)).toEqual([120, 140, 170]);
    expect(sizeBudget(301, ceilingFor('@dzgrid/theme/pinned-rows.css'))).toBe(350);
    const css = e['@dzgrid/theme/pinned-rows.css']!;
    expect(css.file).toBe('packages/theme/pinned-rows.css');
    expect(css.maxGzip).toBeLessThanOrEqual(ceilingFor('@dzgrid/theme/pinned-rows.css'));
  });

  it('Phase 6 step 8b-2 (owner Q1): @dzgrid/dom/range up to 5 200 and /fill up to 3 150 (blocks and the fill in the pinned bands); their lines the measures plus a small margin (5 002 → 5 050, 3 042 → 3 100); pinned-rows, core, the DOM base and dom/edit unchanged', () => {
    expect([ceilingFor('@dzgrid/dom/range'), ceilingFor('@dzgrid/dom/fill')]).toEqual([5220, 3264]); // audit 2026-11-29: range 5 200 → 5 220; // Phase 8 step 5: fill 3 264 // Phase 9 (Q-CM4): fill 3 200
    expect(() => sizeBudget(5221, ceilingFor('@dzgrid/dom/range'))).toThrow(/ceiling/);
    expect(() => sizeBudget(FILL + 1, ceilingFor('@dzgrid/dom/fill'))).toThrow(/ceiling/);
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null }> }).entries;
    // The Phase 6 close: the measures + 10 % capped by Q1's grants (5 025 → 5 200, 3 042 → 3 150).
    expect(['@dzgrid/dom/range', '@dzgrid/dom/fill'].map((n) => e[n]?.maxGzip)).toEqual([5220, 3264]); // Phase 8 step 5 // Phase 9 (Q-CM4): fill 3 200
    expect(['@dzgrid/dom/pinned-rows', '@dzgrid/core', '@dzgrid/dom', '@dzgrid/dom/edit', '@dzgrid/core/state'].map((n) => e[n]?.maxGzip)).toEqual([2300, CORE, DOM, 4190, 1660]); // 1.16.0 (+2 % rule, measured 1 625: the state code unchanged, the base's gzip moved by the sparkline codec): 1 615 → 1 640; core/state 1 615 (Phase 11 L2, +2 %); // core/state 1 610 (Phase 10 follow-up, +2 %); 1 601 (Phase 10 pivot, +2 %); 1 570 (Phase 9 dock, +2 %); 1 540 at the Phase 7 close; // pinned-rows 2 200 since Q9-6, 2 300 at the close (Q2's cap) // owner « set include only » (2026-10-29): core/state 1 500 → 1 510
    expect(['@dzgrid/dom/pinned-rows', '@dzgrid/dom/edit'].map(ceilingFor)).toEqual([2300, 4190]);
  });

  it('the K.8 profile guard: 83 500 (Q17a), 84 000 since Q8-5, 84 150 since Q9-3, 84 300 since the owner\'s look, 84 450 since the third (the real example\'s 92 500, S12-Q10, is guarded by example:bytes, not here)', () => {
    expect(ceilingFor('profile: audit screen (K.8)')).toBe(94500); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-10 (« augmente la limite »): K.8 91 000; owner « set include only » (2026-10-29): 84 900 → 84 950; step 12 (Q12-1) // the owner's third look (2026-10-27); 84 300 at the first; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    expect(sizeBudget(79000, ceilingFor('profile: audit screen (K.8)'))).toBe(86900); // owner step 16: under the 90 000 ceiling, 79 000 + 10 % = 86 900; 86 900 → 84 950 (owner « set include only » (2026-10-29); 84 900 at « clearFilters/resetState »)
    expect(() => sizeBudget(94501, ceilingFor('profile: audit screen (K.8)'))).toThrow(/ceiling/); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-10 (« augmente la limite »): K.8 91 000; owner step 16: past 90 000
  });

  it('1.16.0, master / detail in Excel (owner 2026-11-21 « A pour Excel », beyond +2 %): @dzgrid/core/xlsx 7 350 → 7 650', () => {
    expect(ceilingFor('@dzgrid/core/xlsx')).toBe(7700); // owner 2026-11-21: measured 7 616, the details' seam in the writer
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null }> }).entries;
    expect(e['@dzgrid/core/xlsx']?.maxGzip).toBe(7700); // owner 2026-11-21 « A pour Excel »
    expect(() => sizeBudget(7701, ceilingFor('@dzgrid/core/xlsx'))).toThrow(/ceiling/); // the owner's line is a ceiling
  });

  it('Phase 6 step 9, owner Q9-5 / Q9-6: dom/tree 3 850 (the sticky copies capped in pixels), dom/pinned-rows 2 200 (compression alone)', () => {
    expect(ceilingFor('@dzgrid/dom/tree')).toBe(4250); // 1.9.0 presentation settings (+2 %): 4 250; Phase 9 (Q-CM4, +2 % rule): 4 200; owner step 14/15 (2026-10-29): 3 850 → 3 950; « étape 7 » (owner 2026-11-01): 4 080
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { maxGzip: number | null }> }).entries;
    expect(['@dzgrid/dom/tree', '@dzgrid/dom/pinned-rows'].map((n) => e[n]?.maxGzip)).toEqual([4250, 2300]); // 1.9.0 presentation settings (+2 %): tree 4 250; Phase 9 (Q-CM4, +2 % rule): tree 4 200; tree 4 080 (« étape 7 », owner 2026-11-01; 3 950 at step 14/15); pinned-rows 2 300 at the Phase 6 close (Q2's cap)
  });

  it('Phase 6 step 9 (owner Q-B, Q9-3): @dzgrid/dom/auto-height 1 400 over the DOM base (core/detail outside it), the K.8 guard 84 150', () => {
    expect(ceilingFor('@dzgrid/dom/auto-height')).toBe(1400);
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, { file?: string; maxGzip: number | null; over?: string; external?: string[] }> }).entries;
    expect(e['@dzgrid/dom/auto-height']).toMatchObject({ file: 'packages/dom/src/auto-height.ts', over: '@dzgrid/dom' });
    expect(e['@dzgrid/dom/auto-height']!.maxGzip).toBeLessThanOrEqual(1400);
    expect(e['@dzgrid/dom/auto-height']!.external).toEqual(expect.arrayContaining(['@dzgrid/core', '@dzgrid/core/detail']));
    expect(e['profile: audit screen (K.8)']!.maxGzip).toBe(94500); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-10 (« augmente la limite »): K.8 91 000; owner « set include only » (2026-10-29): 84 950; the owner's third look (84 300 at the first); owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
  });
});

describe('rebudgetSizes: the size-budget.json document', () => {
  const doc = () => ({
    $comment: 'A very long history of every decision. '.repeat(40),
    entries: {
      '@dzgrid/core': { file: 'packages/core/src/index.ts', maxGzip: 27100 },
      '@dzgrid/dom/export': { file: 'packages/dom/src/export.ts', maxGzip: 1200, external: ['@dzgrid/core'] },
      'tzslot kit: date': { files: ['x.ts'], maxGzip: null, without: ['@tzslot/*'] },
      'profile: audit screen (K.8)': { file: 'perf/profiles/audit.ts', split: true, maxGzip: 85000 },
    },
  });
  const measures = { '@dzgrid/core': 26986, '@dzgrid/dom/export': 1200, 'tzslot kit: date': 36394, 'profile: audit screen (K.8)': 75879 };

  it('sets each budgeted entry; an entry without a grant never rises (Phase 6 close: export at its line, 1 200, not 1 350)', () => {
    const { budget, rows } = rebudgetSizes(doc(), measures, { date: '2026-10-21' });
    expect(budget.entries['@dzgrid/core'].maxGzip).toBe(29700); // 26 986 + 10 % (29 684.6, rounded up to 50), under the ceiling (CORE, 29 800 since 1.16.0); before, capped at it
    expect(budget.entries['@dzgrid/dom/export'].maxGzip).toBe(1200);
    expect(budget.entries['profile: audit screen (K.8)'].maxGzip).toBe(83500);
    expect(rows.find((r: { name: string }) => r.name === '@dzgrid/dom/export')).toMatchObject({ old: 1200, measure: 1200, next: 1200 });
  });

  it('keeps the entries without a budget (maxGzip null) as they are, and every other field', () => {
    const { budget } = rebudgetSizes(doc(), measures, { date: '2026-10-21' });
    expect(budget.entries['tzslot kit: date']).toEqual(doc().entries['tzslot kit: date']);
    expect(budget.entries['@dzgrid/dom/export'].external).toEqual(['@dzgrid/core']);
    expect(budget.entries['profile: audit screen (K.8)'].split).toBe(true);
    expect(Object.keys(budget.entries)).toEqual(Object.keys(doc().entries));
  });

  it('a budgeted entry without a measure is reported, its budget kept', () => {
    const { budget, missing } = rebudgetSizes(doc(), { ...measures, '@dzgrid/core': undefined }, { date: '2026-10-21' });
    expect(missing).toEqual(['@dzgrid/core']);
    expect(budget.entries['@dzgrid/core'].maxGzip).toBe(27100);
  });

  it('keeps a $comment, shortened to the rule, the date and a pointer to ROADMAP and decisions.md', () => {
    const { budget } = rebudgetSizes(doc(), measures, { date: '2026-10-22' });
    expect(typeof budget.$comment).toBe('string');
    expect(budget.$comment.length).toBeLessThan(doc().$comment.length);
    // The Phase 6 close: the history lives in ROADMAP « Phase 6 — close » (« Final budgets (Phase 5) » before it); the
    // comment names the rule (Q-B: measure + 10 %, rounded up to 50, never above the owner's grants; a line without a
    // grant is its own ceiling) and stays short.
    expect(budget.$comment.length).toBeLessThan(700);
    expect(budget.$comment).toMatch(/10 %/);
    expect(budget.$comment).toMatch(/rounded up to 50 B/);
    expect(budget.$comment).toMatch(/2026-10-22/);
    expect(budget.$comment).toMatch(/ROADMAP/);
    expect(budget.$comment).toMatch(/Phase 6 — close/);
    expect(budget.$comment).toMatch(/docs\/phase-6-steps\/decisions\.md/);
    expect(budget.$comment).toMatch(/Q-B/);
    expect(budget.$comment).toMatch(/without a grant keeps its line/);
    expect(budget.$comment).toMatch(/90 000/); // the K.8 guard named in the comment: 84 800 at step 12; owner « set include only » (2026-10-29): 84 950; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    expect(budget.$comment).not.toMatch(/Final budgets \(Phase 5\)/);
    expect(budget.$comment).not.toMatch(/Phase 3 close/);
  });

  it('does not change the document it is given', () => {
    const d = doc();
    rebudgetSizes(d, measures, { date: '2026-10-21' });
    expect(d).toEqual(doc());
  });
});

describe('parseSizeOutput: check:size lines', () => {
  it('reads plain, "over" and split lines, names with colons included', () => {
    const out = [
      'ok   @dzgrid/core: 81234 B min, 26986 B gz (budget 27100)',
      'ok   @dzgrid/core/server: 17000 B min, 5559 B gz over @dzgrid/core (budget 6000)',
      'OVER @dzgrid/dom/export: 3000 B min, 1250 B gz (budget 1200)',
      'ok   tzslot kit: date: 99999 B min, 36394 B gz (budget recorded)',
      'ok   profile: audit screen (K.8): initial 75879 B gz (js 73833 in 7 files, css 2046) (budget 85000)',
      '       lazy, beside (no budget): x: 1 B min, 1 B gz',
    ].join('\n');
    expect(parseSizeOutput(out)).toEqual({
      '@dzgrid/core': 26986, '@dzgrid/core/server': 5559, '@dzgrid/dom/export': 1250, 'tzslot kit: date': 36394, 'profile: audit screen (K.8)': 75879,
    });
  });
});

describe('Node times: max(m × 1.1, m + 0.5 ms) to the half-ms, lines of 5 ms and more', () => {
  it('rounds up to the half-ms', () => {
    expect(nodeTimeBudget(10, 40)).toBe(11);
    expect(nodeTimeBudget(5, 15)).toBe(5.5); // 5.5 both ways
    expect(nodeTimeBudget(5.2, 15)).toBe(6); // 5.72 → 6
    expect(nodeTimeBudget(6.1, 15)).toBe(7); // 6.71 → 7
    expect(nodeTimeBudget(421, 1000)).toBe(463.5); // 463.1 → 463.5
  });

  it('lines under 5 ms (sub-ms ones included) keep their ceiling', () => {
    expect(nodeTimeBudget(0.2, 0.5)).toBe(0.5);
    expect(nodeTimeBudget(0.0, 1)).toBe(1);
    expect(nodeTimeBudget(3.1, 4)).toBe(4);
    expect(nodeTimeBudget(4.9, 5)).toBe(5);
  });

  it('never below the measure', () => {
    for (const m of [5, 5.01, 7.3, 19.99, 250.2]) expect(nodeTimeBudget(m, 1)).toBeGreaterThan(m);
  });
});

describe('browser times: measure + 35 %, capped by the plan, counts kept', () => {
  it('ms lines: + 35 % to the half-ms', () => {
    expect(browserBudget('sort click on 100 000 (numeric, warm) to the next frame', 30, 'ms', 57)).toBe(40.5); // 30 × 1.35 = 40.5
    expect(browserBudget('one-row transaction to the next frame', 10.1, 'ms', 20)).toBe(14); // 13.635 → 14
  });

  it('capped by a plan ceiling (frames at 58 fps, first render 120)', () => {
    expect(BROWSER_CEILINGS['first render of A']).toBe(120);
    expect(browserBudget('first render of A', 100, 'ms', 120)).toBe(120);
    expect(browserBudget('wheel scroll 50 px a frame: median frame', 16.7, 'ms', 17.2)).toBe(17.2);
  });

  it('a measure over its plan ceiling is refused', () => {
    expect(() => browserBudget('first render of A', 125, 'ms', 120)).toThrow(/ceiling/);
  });

  it('sub-ms lines keep their ceiling (a synchronous fetch, 0 = no task over 50 ms)', () => {
    expect(browserBudget('"next" click to fetch called (server, C)', 0.1, 'ms', 17)).toBe(17);
    expect(browserBudget('CSV export of A in the browser: longest task', 0, 'ms', 50)).toBe(50);
    expect(browserBudget('wheel scroll 50 px a frame: script per frame', 0.3, 'ms', 6)).toBe(6);
    expect(browserBudget('scrollbar drag 2 000 px a frame: script per frame', 1.5, 'ms', 6)).toBe(2.5); // 2.025 → 2.5
  });

  it('counts, percentages and megabytes keep their budget', () => {
    expect(browserBudget('body nodes after first render', 640, 'nodes', 1000)).toBe(1000);
    expect(browserBudget('page errors', 0, 'errors', 0)).toBe(0);
    expect(browserBudget('1 000 create/destroy cycles: heap retained', 0.1, 'MB', 1)).toBe(1);
  });
});

describe('parseBenchOutput and the median of the runs', () => {
  const run = (a: number, b: number) => [
    `ok   numeric sort 100 000 (cold keys + sort): ${a.toFixed(1)} ms (budget 40)`,
    `OVER 1 000 000 rows (scaled), wheel-like scroll: median frame: ${b.toFixed(1)} ms (budget 17.2)`,
    'ok   store overhead bytes/row (100 000 rows): 101.3 (budget 120)',
    'ok   body nodes after first render: 640 nodes (budget 1000)',
    'MISSING something',
  ].join('\n');

  it('reads value and unit; a line without a unit has none', () => {
    const p = parseBenchOutput(run(12.3, 16.8));
    expect(p['numeric sort 100 000 (cold keys + sort)']).toEqual({ value: 12.3, unit: 'ms' });
    expect(p['1 000 000 rows (scaled), wheel-like scroll: median frame']).toEqual({ value: 16.8, unit: 'ms' });
    expect(p['store overhead bytes/row (100 000 rows)']).toEqual({ value: 101.3, unit: '' });
    expect(p['body nodes after first render']).toEqual({ value: 640, unit: 'nodes' });
  });

  it('the median of three runs, line by line', () => {
    const m = medianOfRuns([run(12, 16.9), run(10, 16.6), run(11, 17.1)].map(parseBenchOutput));
    expect(m['numeric sort 100 000 (cold keys + sort)'].value).toBe(11);
    expect(m['1 000 000 rows (scaled), wheel-like scroll: median frame'].value).toBe(16.9);
  });

  it('rebudgetTimes (node): sets the ms lines, keeps memory lines and the lines it has no measure for', () => {
    const doc = { $comment: 'old', runs: 7, budgets: { 'numeric sort 100 000 (cold keys + sort)': 40, 'update 1 row of 100 000': 1, 'not measured': 9 }, memory: { 'store overhead bytes/row (100 000 rows)': 120 } };
    const measured = { 'numeric sort 100 000 (cold keys + sort)': { value: 11, unit: 'ms' }, 'update 1 row of 100 000': { value: 0.1, unit: 'ms' }, 'store overhead bytes/row (100 000 rows)': { value: 101.3, unit: '' } };
    const { budget, missing } = rebudgetTimes('node', doc, measured, { date: '2026-10-21' });
    expect(budget.budgets['numeric sort 100 000 (cold keys + sort)']).toBe(12.5); // 12.1 → 12.5
    expect(budget.budgets['update 1 row of 100 000']).toBe(1);
    expect(budget.budgets['not measured']).toBe(9);
    expect(missing).toEqual(['not measured']);
    expect(budget.memory).toEqual(doc.memory);
    expect(budget.runs).toBe(7);
    expect(budget.$comment).toMatch(/2026-10-21/);
  });
});

describe('the command: --dry by default, --write to save', () => {
  const tmp = () => mkdtempSync(join(tmpdir(), 'dzg-rebudget-'));

  it('sizes from a saved check:size output: dry leaves the file, --write sets it', () => {
    const dir = tmp();
    const file = join(dir, 'size-budget.json');
    const out = join(dir, 'size.txt');
    const before = JSON.stringify({ $comment: 'x'.repeat(2000), entries: { '@dzgrid/dom/export': { file: 'e.ts', maxGzip: 1200 } } }, null, 2) + '\n';
    writeFileSync(file, before);
    writeFileSync(out, 'ok   @dzgrid/dom/export: 3000 B min, 1000 B gz (budget 1200)\n');
    const dry = execFileSync(process.execPath, [SCRIPT, 'sizes', '--from', out, '--file', file], { encoding: 'utf8' });
    expect(dry).toMatch(/dry/i);
    expect(dry).toMatch(/1200.*1100/);
    expect(readFileSync(file, 'utf8')).toBe(before);
    execFileSync(process.execPath, [SCRIPT, 'sizes', '--from', out, '--file', file, '--write'], { encoding: 'utf8' });
    expect(JSON.parse(readFileSync(file, 'utf8')).entries['@dzgrid/dom/export'].maxGzip).toBe(1100);
  });

  it('node times from three saved bench outputs: the median, dry by default', () => {
    const dir = tmp();
    const file = join(dir, 'budgets.json');
    const before = JSON.stringify({ $comment: 'c', runs: 7, budgets: { 'a line': 40 } }, null, 2) + '\n';
    writeFileSync(file, before);
    const outs = [10, 12, 11].map((v, i) => {
      const f = join(dir, `bench${i}.txt`);
      writeFileSync(f, `ok   a line: ${v.toFixed(1)} ms (budget 40)\n`);
      return f;
    });
    expect(execFileSync(process.execPath, [SCRIPT, 'node', '--file', file, ...outs], { encoding: 'utf8' })).toMatch(/dry/i);
    expect(readFileSync(file, 'utf8')).toBe(before);
    execFileSync(process.execPath, [SCRIPT, 'node', '--file', file, '--write', ...outs], { encoding: 'utf8' });
    expect(JSON.parse(readFileSync(file, 'utf8')).budgets['a line']).toBe(12.5); // median 11 → 12.1 → 12.5
  });

  it("the owner's-look budgets (decisions.md, 2026-10-27): filters 10 100, the set chunk 4 250, the date adapters 2 800, K.8 84 300; the theme and the popup host unchanged", () => {
    type Entry = { maxGzip: number | null };
    const e = (JSON.parse(readFileSync(new URL('../../size-budget.json', import.meta.url), 'utf8')) as { entries: Record<string, Entry> }).entries;
    const names = ['@dzgrid/dom/filters', '@dzgrid/dom/filters: set (lazy)', '@dzgrid/dom/filters: date adapters (lazy)', 'profile: audit screen (K.8)'];
    // The owner's third look (« Comfort stylesheet »): the date adapters 2 850, K.8 84 450, the theme 2 850.
    expect(names.map(ceilingFor)).toEqual([12350, 4850, 2850, 94500]); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); 1.13.0 (+2 % rule): filters 12 350; owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-13 (« A partout »): filters 12 200; owner 2026-11-12: filters 12 180; owner 2026-11-10 (« augmente la limite »): K.8 91 000; 1.10.0 (+2 % rule, the filter row's height): filters 12 150, filters-base 12 100; Phase 9 (owner Q-F6): filters 11 400, set chunk 4 850; // K.8 84 800 since step 12; owner « set include only » (2026-10-29): the set chunk 4 350, K.8 84 950; owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    expect(names.map((n) => e[n]?.maxGzip)).toEqual([12350, 4850, 2850, 94500]); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); 1.13.0 (+2 % rule): filters 12 350; owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-13 (« A partout »): filters 12 200; owner 2026-11-12: filters 12 180; owner 2026-11-10 (« augmente la limite »): K.8 91 000; 1.10.0 (+2 % rule): filters 12 150; Phase 9 (owner Q-F6); // owner « set include only » (2026-10-29); owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
    expect(['@dzgrid/theme', '@dzgrid/dom/popup', '@dzgrid/dom'].map((n) => e[n]?.maxGzip)).toEqual([3170, 1710, DOM]); // audit 2026-11-29: popup 1 710; // 1.15.0 (+2 % rule, sortMark's button; measured DOM 26 229, theme 3 167): theme 3 170; 1.13.0 (+2 %): theme 3 110; owner 2026-11-13 (« A partout »): theme 3 050; 1.9.0 presentation settings (+2 %): theme 2 990; theme: Phase 8 step 4 // Phase 9 (Q-CM4): the popup host 1 700
  });

  it('Phase 6 step 11 (owner Q-B): @dzgrid/dom/print 1 600 over the DOM base, its -print texts 150 / 150 / 200, print.css and its unlayered twin 400 each; nothing else raised', () => {
    expect(['@dzgrid/dom/print', '@dzgrid/dom/locales/en-print', '@dzgrid/dom/locales/fr-print', '@dzgrid/dom/locales/ar-print', '@dzgrid/theme/print.css', '@dzgrid/theme/print.unlayered.css'].map(ceilingFor)).toEqual([1750, 150, 150, 200, 400, 400]); // 1.16.0 (+2 % rule, measured 1 727: its code unchanged, the grown core's gzip): print 1 720 → 1 750; print 1 720 at 1.13.0 (+2 %, measured 1 712: gzip over the grown base); print 1 710 at 1.9.0 lot A (+2 %, measured 1 699); print 1 697 at Phase 11 L5 (+2 %, the plan's cap; measured 1 675); print 1 664 at Phase 8 step 4 (+2 %); // print 1 632 at the Phase 7 close (+2 %)
    expect(['@dzgrid/dom', '@dzgrid/core', 'profile: audit screen (K.8)', '@dzgrid/angular'].map(ceilingFor)).toEqual([DOM, CORE, 94500, 9300]); // owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); 1.13.0 Angular detail options (+2 % rule, measured 8 790: [dzgNestedArrows], [dzgNestedInlineScroll]); before 8 650: owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); owner 2026-11-11 (« Monter à 8 650 »): Angular 8 650, measured 8 590 ([motion], 19 outputs); owner 2026-11-10 (« augmente la limite »): K.8 91 000; 1.9.0 lot A: Angular 7 975 (+2 %); Phase 11 L2 (+2 % rule): 7 950, `(rowMove)` and `ctl.rowDrag()` (R9); // Angular 7 810 at the Phase 7 close; // K.8 and Angular raised at step 12 (Q12-1); K.8 84 950 (owner « set include only » (2026-10-29)); owner step 16 (2026-10-29, « ok pour les hausses »): K.8 90 000, set chunk 4 500, core/detail 1 150, Angular 7 450
  });
});
