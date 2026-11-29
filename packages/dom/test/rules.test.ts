// Selection rules in the grid (step 21, docs/behaviors/selection-rules.md; decisions step21-decisions.md).
import { describe, it, expect, afterEach, vi } from 'vitest';
import type { GridMessages } from '../src/messages.js';
import { rules, RULES_KEYS } from '../src/rules.js';
import { EN } from '../src/locales/en.js';
import { EN_RULES } from '../src/locales/en-rules.js';
import { FR_RULES } from '../src/locales/fr-rules.js';
import { AR_RULES } from '../src/locales/ar-rules.js';
import { createGrid } from '../src/grid.js';
import { readFileSync } from 'node:fs';
import { cleanup, grids, held, k, refuse, rmake, ROWS, type R, type Rule } from './support-rules.js';

afterEach(cleanup);
const hadReport = (window as unknown as { reportError?: unknown }).reportError;
afterEach(() => { (window as unknown as { reportError?: unknown }).reportError = hadReport; });

/** The live region's text once its beat has passed. */
async function heard(t: ReturnType<typeof rmake>): Promise<string> {
  await new Promise((r) => setTimeout(r, 60));
  return t.ctx.live.el.textContent ?? '';
}

describe('a refused row', () => {
  it('a click on its box leaves the selection as it was, says it, and tells selectionRefused', async () => {
    const t = rmake({ rule: refuse(['r3']) });
    t.clickBox('r1');
    t.clickBox('r3');
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
    expect(t.refusals()).toEqual([{ type: 'selectionRefused', source: 'user', rows: [k('r3')], reason: null, cause: 'rule' }]);
    expect(await heard(t)).toBe('Not selectable');
    expect(t.rowEl('r3')!.getAttribute('aria-selected')).toBe('false');
  });

  it('Space on it says the refusal, and says it again on a second try', async () => {
    const t = rmake({ rule: refuse(['r2']) });
    t.focusRow('r2');
    t.press(' ');
    expect(await heard(t)).toBe('Not selectable');
    const n = t.said().length;
    t.press(' ');
    expect(t.said().length).toBe(n + 1);
    expect(t.said().at(-1)).toBe('Not selectable');
    expect(t.g.kernel.selection.keys.size).toBe(0);
  });

  it('a plain click (click selection) on it never empties the selection', () => {
    const t = rmake({ rule: refuse(['r4']), settings: { selection: { mode: 'multi', checkbox: true, click: true, canSelect: refuse(['r4']) } } });
    t.clickBox('r1');
    t.clickBox('r2');
    t.rowEl('r4')!.querySelector<HTMLElement>('.dzg-cell')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(held(t.g.kernel.selection)).toEqual(['r1', 'r2']);
  });

  it('a string the rule returns is said inside the refusal', async () => {
    const t = rmake({ rule: refuse(['r1'], 'Row 4 is ticked') });
    t.clickBox('r1');
    expect(await heard(t)).toBe('Row 4 is ticked');
  });

  it('an empty string from the rule is a plain refusal: "Not selectable", never an empty sentence', async () => {
    const t = rmake({ rule: refuse(['r1'], '') });
    t.clickBox('r1');
    expect(await heard(t)).toBe('Not selectable');
    expect(t.refusals()).toEqual([{ type: 'selectionRefused', source: 'user', rows: [k('r1')], reason: null, cause: 'rule' }]);
  });

  it('is greyed on its box (data-dzg-refused), never aria-disabled', () => {
    const t = rmake({ rule: refuse(['r3', 'r5']) });
    expect(t.check('r3')!.hasAttribute('data-dzg-refused')).toBe(true);
    expect(t.check('r5')!.hasAttribute('data-dzg-refused')).toBe(true);
    expect(t.check('r4')!.hasAttribute('data-dzg-refused')).toBe(false);
    expect(t.host.querySelector('[aria-disabled]')).toBeNull();
  });

  it('the look follows the selection: "if row 4 is ticked, row 8 cannot be"', () => {
    const rule: Rule = (row, s) => !(row.data.id === 'r8' && s.keys.has(k('r4')));
    const t = rmake({ rule });
    expect(t.check('r8')!.hasAttribute('data-dzg-refused')).toBe(false);
    t.clickBox('r4');
    expect(t.check('r8')!.hasAttribute('data-dzg-refused')).toBe(true);
    t.clickBox('r4');
    expect(t.check('r8')!.hasAttribute('data-dzg-refused')).toBe(false);
  });

  it('a selected row is never greyed, even when the rule would refuse it now', () => {
    const t = rmake({ rule: null, settings: { selection: { mode: 'multi', checkbox: true } } });
    t.clickBox('r2');
    t.g.update({ selection: { mode: 'multi', checkbox: true, canSelect: refuse(['r2']) } });
    expect(t.check('r2')!.hasAttribute('data-dzg-refused')).toBe(false);
  });
});

describe('several rows at once', () => {
  it('a Shift range ticks the allowed rows in screen order and says one combined sentence', async () => {
    const rule: Rule = (row, s) => !(row.data.id === 'r8' && s.keys.has(k('r4')));
    const t = rmake({ rule });
    t.clickBox('r2');
    t.clickBox('r9', { shiftKey: true });
    expect(held(t.g.kernel.selection)).toEqual(['r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r9']);
    expect(await heard(t)).toBe('7 rows selected, 1 not selectable');
    expect(t.events.filter((e) => e.type === 'selectionChanged' || e.type === 'selectionRefused').slice(-2).map((e) => e.type)).toEqual(['selectionChanged', 'selectionRefused']);
  });

  it('Ctrl+A takes the rows shown, skipping refused ones; the box then reads ticked', async () => {
    const t = rmake({ rule: refuse(['r1', 'r5']), rows: ROWS.slice(0, 8) });
    t.focusRow('r0');
    t.press('a', { ctrlKey: true });
    expect(held(t.g.kernel.selection)).toEqual(['r0', 'r2', 'r3', 'r4', 'r6', 'r7']);
    expect(await heard(t)).toBe('6 rows selected, 2 not selectable');
    expect(t.headerBox()!.getAttribute('aria-checked')).toBe('true');
  });

  it('the header box ticks what is allowed; a second click clears', () => {
    const t = rmake({ rule: refuse(['r1']), rows: ROWS.slice(0, 4) });
    t.headerBox()!.click();
    expect(held(t.g.kernel.selection)).toEqual(['r0', 'r2', 'r3']);
    expect(t.headerBox()!.getAttribute('aria-checked')).toBe('true');
    t.headerBox()!.click();
    expect(t.g.kernel.selection.keys.size).toBe(0);
  });

  it('nothing accepted: no "selected" sentence, the plural refusal', async () => {
    const t = rmake({ rule: refuse(['r0', 'r1', 'r2']), rows: ROWS.slice(0, 3) });
    t.headerBox()!.click();
    expect(t.events.some((e) => e.type === 'selectionChanged')).toBe(false);
    expect(await heard(t)).toBe('3 not selectable');
  });

  it('unticking is always allowed', () => {
    const t = rmake({ rule: null, settings: { selection: { mode: 'multi', checkbox: true } } });
    t.clickBox('r1');
    t.g.update({ selection: { mode: 'multi', checkbox: true, canSelect: () => false } });
    t.clickBox('r1');
    expect(t.g.kernel.selection.keys.size).toBe(0);
    expect(t.refusals()).toEqual([]);
  });
});

describe('pages and servers', () => {
  it('on browser pages the box takes the page; the footer offers no "Select all N rows"', () => {
    const t = rmake({ mode: 'paged', rule: refuse(['r3']) });
    t.headerBox()!.click();
    expect(held(t.g.kernel.selection)).toEqual(['r0', 'r1', 'r2', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9']);
    const all = t.host.querySelector<HTMLElement>('.dzg-footer button[data-act="all"]');
    expect(all === null || all.hidden).toBe(true);
  });

  it('without a rule, the same page offers "Select all N rows" (the guard of the test above)', () => {
    const t = rmake({ mode: 'paged', rule: null });
    t.headerBox()!.click();
    expect(t.host.querySelector<HTMLElement>('.dzg-footer button[data-act="all"]')!.hidden).toBe(false);
  });

  it('on server pages the box and Ctrl+A take the rows shown, other pages keep their keys', () => {
    const t = rmake({ mode: 'offset', rule: refuse(['r12']) });
    t.answer(0, 10, { total: 40 });
    t.clickBox('r1');
    t.g.kernel.dispatch({ type: 'page.go', index: 1 }, 'user');
    t.answer(10, 10, { total: 40 });
    t.headerBox()!.click();
    expect(t.g.kernel.selection.mode).toBe('include');
    expect(held(t.g.kernel.selection)).toEqual(['r1', 'r10', 'r11', 'r13', 'r14', 'r15', 'r16', 'r17', 'r18', 'r19']);
    expect(t.headerBox()!.getAttribute('aria-checked')).toBe('true');
    // The box again: that page's rows only leave.
    t.headerBox()!.click();
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
  });

  it('select all matching (the API) is refused under a rule, and said', async () => {
    const t = rmake({ mode: 'paged', rule: refuse([]) });
    t.g.kernel.dispatch({ type: 'selection.allFiltered' }, 'user');
    expect(t.g.kernel.selection.mode).toBe('include');
    expect(t.refusals().at(-1)).toMatchObject({ cause: 'needs-rows' });
    expect(await heard(t)).toBe('30 not selectable');
  });

  it('a host selection.set refused is told as a problem, not said', async () => {
    const t = rmake({ rule: refuse(['r2']) });
    t.g.kernel.dispatch({ type: 'selection.set', selection: { mode: 'include', keys: new Set([k('r1'), k('r2')]) } }, 'host');
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
    expect(t.problems()).toContainEqual({ code: 'selection-refused', severity: 'warning', path: 'selection', detail: 'rule' });
    expect(t.said().some((s) => /selectable/.test(s))).toBe(false);
  });
});

describe('the rule and its context', () => {
  it('gets the row, the selection it would join and settings.context', () => {
    const seen: unknown[] = [];
    const ctxA = { ward: 'A' };
    const t = rmake({ rule: (row, s, c) => (seen.push([row.data.id, held(s), c]), true), settings: { context: ctxA } });
    seen.length = 0;
    t.clickBox('r1');
    t.clickBox('r2');
    expect(seen.filter((x) => (x as unknown[])[0] === 'r2')).toContainEqual(['r2', ['r1'], ctxA]);
  });

  it('a new rule or a new context applies at once, without re-vetting what is selected', () => {
    const t = rmake({ rule: refuse([]) });
    t.clickBox('r1');
    t.g.update({ selection: { mode: 'multi', checkbox: true, canSelect: refuse(['r1', 'r2']) } });
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
    expect(t.check('r2')!.hasAttribute('data-dzg-refused')).toBe(true);
    const byCtx: Rule = (row, _s, c) => (c as { off: string }).off !== row.data.id;
    t.g.update({ selection: { mode: 'multi', checkbox: true, canSelect: byCtx }, context: { off: 'r3' } });
    expect(t.check('r3')!.hasAttribute('data-dzg-refused')).toBe(true);
    expect(t.check('r2')!.hasAttribute('data-dzg-refused')).toBe(false);
    t.g.update({ context: { off: 'r4' } });
    expect(t.check('r3')!.hasAttribute('data-dzg-refused')).toBe(false);
    expect(t.check('r4')!.hasAttribute('data-dzg-refused')).toBe(true);
    t.clickBox('r4');
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
  });

  it('a rule that throws refuses that row, and the error is reported', () => {
    const reported: unknown[] = [];
    (window as unknown as { reportError: unknown }).reportError = (e: unknown) => { reported.push(e); };
    const t = rmake({ rule: (row) => { if (row.data.id === 'r2') throw new Error('rule broke'); return true; } });
    t.clickBox('r2');
    t.clickBox('r1');
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
    expect(reported.some((e) => (e as Error).message === 'rule broke')).toBe(true);
  });

  it('asks the rule for the rows mounted only, and not again on a scroll back', () => {
    const calls: string[] = [];
    const rows = Array.from({ length: 2000 }, (_, i) => ({ id: `r${i}`, name: `n${i}`, n: i }));
    const t = rmake({ rows, rule: (row) => (calls.push(row.data.id), true), block: 320 });
    const first = calls.length;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(40);
    t.scrollTo(32 * 500);
    const after = calls.length;
    expect(after - first).toBeLessThan(40);
    t.scrollTo(0);
    expect(calls.length).toBe(after);
  });
});

describe('fail closed and the texts', () => {
  it('canSelect without rules() is an error problem and no row can be selected', () => {
    const t = rmake({ rule: refuse([]), features: [] });
    expect(t.problems()).toContainEqual({ code: 'missing-feature', severity: 'error', path: 'settings.selection.canSelect', detail: 'rules' });
    // No box column: the mode is none.
    expect(t.check('r1')).toBeNull();
    t.focusRow('r2');
    t.press(' ');
    expect(t.g.kernel.selection.keys.size).toBe(0);
    expect(t.vp.hasAttribute('aria-multiselectable')).toBe(false);
  });

  it('a rule given later to a grid without rules() clears the selection and is told once', () => {
    const t = rmake({ rule: null, features: [] });
    t.clickBox('r1');
    expect(t.g.kernel.selection.keys.size).toBe(1);
    t.g.update({ selection: { mode: 'multi', checkbox: true, canSelect: () => true } });
    t.g.update({ selection: { mode: 'multi', checkbox: true, canSelect: () => true } });
    expect(t.g.kernel.selection.keys.size).toBe(0);
    expect(t.problems().filter((p) => p.path === 'settings.selection.canSelect')).toHaveLength(1);
    expect(t.check('r1')).toBeNull();
    t.focusRow('r1');
    t.press(' ');
    expect(t.g.kernel.selection.keys.size).toBe(0);
  });

  it('rules() without a rule changes nothing', () => {
    const t = rmake({ rule: null, mode: 'offset' });
    t.answer(0, 10, { total: 40 });
    t.g.kernel.dispatch({ type: 'selection.all' }, 'user');
    expect(t.g.kernel.selection.mode).toBe('exclude');
    expect(t.check('r1')!.hasAttribute('data-dzg-refused')).toBe(false);
  });

  it('rules() names a missing text', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const messages: GridMessages = { locale: 'en', text: { ...EN.text } };
    expect(() => grids.push(createGrid<R>(host, { rows: ROWS, getRowId: (r) => r.id, columns: [{ id: 'name' }], messages, features: [rules()] }) as never)).toThrow(/rules: missing rules\.refused/);
  });

  it('every bundle has every key', () => {
    for (const b of [EN_RULES, FR_RULES, AR_RULES]) expect(Object.keys(b.text).sort()).toEqual([...RULES_KEYS].sort());
  });

  it('says the sentences in French and Arabic', async () => {
    const fr = rmake({ lang: 'fr', rule: refuse(['r1']) });
    fr.clickBox('r1');
    expect(await heard(fr)).toBe('Non sélectionnable');
    const ar = rmake({ lang: 'ar', rule: refuse(['r1']) });
    ar.clickBox('r1');
    expect(await heard(ar)).toBe('غير قابل للتحديد');
  });

  it('the feature taken down removes the gate', () => {
    const t = rmake({ rule: refuse(['r1']) });
    for (const h of t.ctx.features) h.destroy();
    t.g.kernel.dispatch({ type: 'selection.toggle', row: k('r1') }, 'user');
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
  });
});

describe('single mode', () => {
  it('Space on a refused row keeps the row selected before', () => {
    const t = rmake({ selection: 'single', rule: refuse(['r2']) });
    t.focusRow('r1');
    t.press(' ');
    t.focusRow('r2');
    t.press(' ');
    expect(held(t.g.kernel.selection)).toEqual(['r1']);
    vi.restoreAllMocks();
  });
});

describe('the size lines (owner, 2026-10-20, step 21; reset at the Phase 3 close, step 25)', () => {
  it('hold the budgets set at the close (measure + 10 %, rounded up to 50 B, owner Q2)', () => {
    const b = (JSON.parse(readFileSync(`${process.cwd()}/size-budget.json`, 'utf8')) as { entries: Record<string, { file?: string; maxGzip: number | null; external?: string[]; over?: string }> }).entries;
    expect(b['@dzgrid/core']!.maxGzip).toBe(30500); // 1.17.0 review (+2 % rule over 29 800, measured 30 289: the advanced filter's shortcuts seen by hasRelative): core 30 240 → 30 300; 1.17.0 advanced filter (+2 % rule, measured 30 228): core 29 800 → 30 240; 1.16.0 sparklines (+2 % rule; measured 29 772: the 'sparkline' type's codec): core 29 590 → 29 800; owner 2026-11-12: 29 590 (the header floor); 1.9.0 lot B: 29 550 (+2 % rule, columns that collapse); Phase 8: 29 300 (+2 % rule, bounded walks); Phase 7 step 2: 29 250 (+2 % rule, the grouping seams); Phase 6 step 8b-1 (owner Q2): 29 150; before: the owner's grant, Phase 4 close (Q17b)
    expect(b['@dzgrid/dom']!.maxGzip).toBe(26400); // 1.17.0 full-width part (+2 % rule, measured 26 256): DOM 26 250 → 26 300; 1.15.0 (+2 % rule, sortMark's button; measured DOM 26 229, theme 3 167): DOM 26 250; 1.14.0 (+2 % rule): DOM 26 120; 1.13.0 (+2 % rule, measured 25 977): DOM 26 000;  owner 2026-11-14 (rich tooltips moved to @dztooltip): DOM 25 800 → 25 700 (measured 25 653: the simple tooltip, a column's one-line options, the tooltip seam); owner 2026-11-14 (« ok », +2 % rule, measured 25 784: a column's one-line tooltip, a headerTooltip spec): DOM 25 800; owner 2026-11-14 (« oui », +2 % rule, measured 25 724: a waiting tooltip dropped): DOM 25 730; owner Q-T1 B 2026-11-14 (+2 % rule, measured 25 690: tooltips and popovers' shared bubble): DOM 25 704; owner 2026-11-13 (« A partout »): DOM 25 200 (measured 25 155); 1.11.0 (+2 % rule, measured 24 921: features told and skipped, an edit option without a feature that edits told): DOM 24 950; 1.11.0 (+2 % rule, measured 24 819: something not a feature in `features` told, not thrown): DOM 24 820; 1.10.0 release (+2 % rule, measured 24 721: the yes / no words, a height that cannot be JSON told): DOM 24 750; 1.10.0 (+2 % rule, measured 24 630: group heights, headerWrap's missing-feature): DOM 24 650; 1.9.0 presentation settings (+2 % rule): DOM 24 550, theme 2 990, Angular 8 100 (headerHeight had moved DOM to 24 200 and Angular to 8 000); 1.9.0 lot A: 24 050 (+2 % rule, measured 24 013: hidden headers written on the header rows, missing-feature for total and headerVertical); Phase 11 L9: 23 850 (+2 % rule, the unbounded view); Phase 11 L4a: 23 690 (+2 % rule, the window follows the focus); Phase 8 step 4: 23 660 (+2 % rule, a block list); Phase 7 `shapeAfter`: 23 290 (+2 % rule); 1.4.0 busy part: 23 250 (+2 % rule); busy bar: 23 070 (+2 % rule); // Phase 6 step 8b-1 (owner Q2): 22 400; before: Phase 5 close (Q-C2): the measure 21 565 + 10 %, capped at the T7 grant 21 980 // 1.4.0: 22 440 → 22 880 (+2 % rule, the row numbers strip)
    // Owner S6-O6 (Phase 5 step 6): the filters' loader moved in, its measure + 50 (1 184 → 1 234), ceiling 1 250;
    // Phase 5 close (Q-C2): the measure 1 184 + 10 %, capped at that ceiling → 1 250.
    expect(b['@dzgrid/dom/internal']!.maxGzip).toBe(3890); // 1.13.0 (+2 % rule, measured 3 871: presentation-settings.md 47); // Phase 9 status bar (owner 2026-11-03: 3 750, measured 3 799: 3 800 by the 2 % rule); Phase 9 (owner Q-CM4, 2026-11-02): the menus' shared list moved in
    expect(b['@dzgrid/dom/slots']!.maxGzip).toBe(1430); // audit 2026-11-29 fixes (+2 %, measured 1 427): 1 425 → 1 430; 1.13.0 (+2 % rule, measured 1 412: a part's label grows, 46)
    expect(b['@dzgrid/core/rules']).toEqual({ file: 'packages/core/src/rules.ts', maxGzip: 600, over: '@dzgrid/core' }); // Phase 4 close: 492 + 10 % = 550; Phase 5 close (Q-C3): 512 + 10 % = 600
    expect(b['@dzgrid/dom/rules']).toEqual({ file: 'packages/dom/src/rules.ts', maxGzip: 750, external: ['@dzgrid/core', '@dzgrid/core/internal', '@dzgrid/dom/internal'] });
    expect([b['@dzgrid/dom/locales/en-rules']!.maxGzip, b['@dzgrid/dom/locales/fr-rules']!.maxGzip, b['@dzgrid/dom/locales/ar-rules']!.maxGzip]).toEqual([200, 200, 250]);
    expect(b['@dzgrid/dom/filters']!.maxGzip).toBe(12350); // 1.13.0 (+2 % rule, measured 12 317: a narrow header's title); 1.12.0 five corrections (+2 % rule, measured 12 217); owner 2026-11-13 (« A partout »): 12 200 (measured 12 181); owner 2026-11-12: 12 180 (the header floor); 1.10.0 (+2 % rule, the filter row's height): filters 12 150, filters-base 12 100; Phase 9 (owner B after F1–F2, 2026-11-02): 12 000; Q-F6: 10 210 → 11 400; the owner's grant (Q17b), §5.2's /filters 10 kB; 10 100 since the owner's look (2026-10-27)
    expect(b['@dzgrid/theme']!.maxGzip).toBe(3170); // 1.15.0 (+2 % rule, sortMark's button; measured DOM 26 229, theme 3 167): theme 3 170; 1.13.0 (+2 % rule, measured 3 093): theme 3 110;  owner 2026-11-13 (« A partout »): 3 050 (measured 3 043); Phase 8 step 4: 2 960 (+2 % rule, loading rows); 1.4.0 busy bar (+2 % rule); // the owner's third look (decisions.md « Comfort stylesheet »); Phase 5 close (Q-C2): 2 750, the measure 2 494 + 10 %
    // owner 2026-11-13 (« A partout »): filters-base 12 150 (measured 12 129); menu.css 800 (measured 775) and variables.css
    // 1 900 (measured 1 853: the tooltip's arrow, 38 variables) beyond the +2 % rule, accepted by the owner.
    // 1.12.0's five corrections (owner « oui lance les 5 corrections », +2 % rule): variables.css 1 900 → 1 938 (measured 1 921).
    expect([b['@dzgrid/dom/filters-base']!.maxGzip, b['@dzgrid/theme/menu.css']!.maxGzip, b['@dzgrid/theme/variables.css']!.maxGzip]).toEqual([12300, 800, 1970]); // 1.15.0 (+2 % rule, measured 1 966: the unsorted mark's colour): variables.css 1 970; 1.13.0 (+2 % rule, measured 1 946: the keyboard-only ring, the detail's inset): variables.css 1 950; 1.13.0 (+2 % rule, measured 12 266): filters-base 12 300; filters-base 12 200 (+2 %, measured 12 164)
    expect(b['@dzgrid/dom/pagination']!.maxGzip).toBe(3450); // Phase 4 close: 3 211 + 10 % → 3 550; Phase 6 close: 3 132 + 10 % → 3 450
    expect(b['@dzgrid/dom/export']!.maxGzip).toBe(1350); // a raise: it was at its cap
  });
});
