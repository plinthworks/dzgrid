// @vitest-environment jsdom
// The second audit of the DOM layer (2026-12-01): pinned rows' and cell menu's ids, the pivot bar's dialog listeners, the
// resize mode in a shadow root, Ctrl+F from a dialog's field, a stale chip drag, a host attached late, dock ids, a text
// folding to nothing, the filters panel's search. Expectations written by hand from the sheets.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup as pcleanup, pm, tot, type R as PR } from './support-pinned.js';
import { cleanup as ccleanup, colmake, SIX, CMSG } from './support-columns.js';
import { cleanup as gcleanup, gmake, ROWS, COLUMNS, BUNDLES } from './support-grouping.js';
import { cleanup as fcleanup, make as fmake } from './support-filters.js';
import { createGrid } from '../src/grid.js';
import { grouping } from '../src/grouping.js';
import { groupZone } from '../src/group-zone.js';
import { pivot } from '../src/pivot.js';
import { pivotBar } from '../src/pivot-bar.js';
import { spans } from '../src/spans.js';
import { columnsChooser } from '../src/columns-panel.js';
import { find } from '../src/find.js';
import { dock } from '../src/dock.js';
import { filters } from '../src/filters.js';
import { filtersPanel } from '../src/filters-panel.js';
import { responsive } from '../src/responsive.js';
import { EN } from '../src/locales/en.js';
import { EN_FIND } from '../src/locales/en-find.js';
import { EN_RANGE } from '../src/locales/en-range.js';
import { EN_DOCK } from '../src/locales/en-dock.js';
import { EN_DETAIL } from '../src/locales/en-detail.js';
import { EN_FILTERS } from '../src/locales/en-filters.js';
import { EN_FILTERS_PANEL } from '../src/locales/en-filters-panel.js';
import { EN_PIVOT_BAR } from '../src/locales/en-pivot-bar.js';
import { EN_COLUMNS } from '../src/locales/en-columns.js';
import { EN_COLUMN_MENU } from '../src/locales/en-column-menu.js';
import { PIVOT_BUNDLES, SALES, SALE_COLUMNS } from './support-pivot.js';
import { rmake, join } from './support-range.js';
import type { GridContext } from '../src/context.js';
import type { GridInstance } from '../src/grid.js';

const own: GridInstance<any>[] = [];
afterEach(() => {
  pcleanup(); ccleanup(); gcleanup(); fcleanup();
  for (const g of own.splice(0)) g.destroy();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});
const problemsOf = (events: readonly { type: string }[]) => events.filter((e) => e.type === 'problems').flatMap((e) => (e as unknown as { problems: unknown[] }).problems);
const geometry = () => ({ read: () => ({ block: 320, inline: 900, scrollTop: 0, scrollInline: 0 }), writeScrollTop() {}, writeScrollInline() {} });

describe('M1 pinned rows: a getRowId that throws, a row that is not an object (pinned-rows.md 1)', () => {
  it('at creation: the grid comes up, the row refused, invalid-row-id', () => {
    const p = pm({ bottom: [tot()], settings: { getRowId: (r: PR) => { if (r.id === 'tot') throw new Error('no id'); return r.id; } } });
    expect(p.api.rows('bottom').count).toBe(0);
    expect(problemsOf(p.events)).toContainEqual({ code: 'invalid-row-id', severity: 'error', path: 'pinnedRows.bottom[0]', detail: 'undefined' });
  });
  it('at set: a null row refused, the other kept', () => {
    const p = pm();
    // A null row: what an application's bad data gives at run time, outside the type.
    p.api.set({ bottom: [null as never, tot()] });
    expect(p.api.rows('bottom').count).toBe(1);
    expect(problemsOf(p.events)).toContainEqual({ code: 'invalid-row-id', severity: 'error', path: 'pinnedRows.bottom[0]', detail: 'undefined' });
  });
});

describe('M2 pivot bar: the columns chooser opened again and again holds no more listeners', () => {
  it('the same count after each opening; the document keydown removed with its dialog', () => {
    const p = pivot({ columns: ['month'], values: { amount: 'sum' } });
    const gf = grouping({ by: ['region'], pivot: p });
    const chooser = columnsChooser();
    const b = PIVOT_BUNDLES.en;
    const messages = { ...b, text: { ...b.text, ...EN_PIVOT_BAR.text, ...EN_COLUMNS.text, ...EN_COLUMN_MENU.text } };
    // The sales fixture's rows and columns, not the grouping fixture's.
    const t = gmake({ rows: SALES as never, columns: SALE_COLUMNS as never, grouping: null, settings: { messages }, features: [spans(), gf, pivotBar({ use: { grouping: gf, pivot: p } }), chooser] });
    const ctx = (t.g as unknown as { context: GridContext<unknown> }).context;
    const add = vi.spyOn(document, 'addEventListener');
    const rem = vi.spyOn(document, 'removeEventListener');
    const counts: number[] = [];
    for (let i = 0; i < 3; i++) {
      chooser.api(t.g)!.open();
      chooser.api(t.g)!.close();
      chooser.api(t.g)!.open();
      counts.push(ctx.scope.listenerCount, ctx.scope.pending);
      chooser.api(t.g)!.close();
    }
    expect(counts.slice(2)).toEqual([...counts.slice(0, 2), ...counts.slice(0, 2)]);
    const kd = (m: typeof add) => m.mock.calls.filter((c) => c[0] === 'keydown').length;
    // Each dialog's bar: one keydown added, removed when the next opening replaces it.
    expect(kd(rem)).toBeGreaterThanOrEqual(kd(add) - 1);
  });
});

describe('M3 columns: the keyboard resize mode in a shadow root stays on (column-resize keys)', () => {
  it('resizeMode from the API: on, the focus on its header', () => {
    const outer = document.body.appendChild(document.createElement('div'));
    const host = outer.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
    const t = colmake({ columns: SIX(), host });
    const cell = () => t.ctx.el.header.querySelector<HTMLElement>('.dzg-hcell[data-col="b"]')!;
    expect(t.api().resizeMode('b')).toBe(true);
    expect(cell().hasAttribute('data-dzg-resizing')).toBe(true);
    expect((cell().getRootNode() as ShadowRoot).activeElement).toBe(cell());
  });
});

describe('M5 find: Ctrl+F from a field of the grid\'s dialog is the browser\'s (find.md 2)', () => {
  it('in the chooser\'s search: not taken, the bar closed, the focus in the dialog', () => {
    const f = find();
    const ch = columnsChooser();
    // casts: the merged message bundle and the helper's loose settings are not the strict GridMessages / settings types
    const t = colmake({ columns: SIX(), messages: { locale: 'en', text: { ...CMSG.en.text, ...EN_FIND.text } } as never, more: [f, ch] });
    ch.api(t.g)!.open();
    const dlg = t.ctx.el.root.querySelector<HTMLElement>('[aria-modal=true]')!;
    const search = dlg.querySelector<HTMLInputElement>('input[type=search]')!;
    search.focus();
    const e = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true });
    search.dispatchEvent(e);
    expect([e.defaultPrevented, f.api(t.g)!.state().open, dlg.contains(document.activeElement)]).toEqual([false, false, true]);
  });
});

describe('L1 group zone: a chip press released outside the band leaves no drag', () => {
  it('a later hover marks no gap; × then removes its own chip only', () => {
    const g = grouping({ by: ['region', 'fruit', 'day'] });
    const t = gmake({ grouping: null, features: [g, groupZone({ use: { grouping: g } })] });
    const api = g.api(t.g)!;
    const zone = t.host.querySelector<HTMLElement>('.dzg-gzone')!;
    const box = (l: number, w: number) => () => ({ left: l, right: l + w, top: 0, bottom: 40, width: w, height: 40, x: l, y: 0, toJSON: () => ({}) }) as DOMRect;
    zone.getBoundingClientRect = box(0, 600);
    [...zone.querySelectorAll<HTMLElement>('.dzg-gchip')].forEach((c, i) => (c.getBoundingClientRect = box(10 + i * 120, 100)));
    const pt = (type: string, x: number, extra: PointerEventInit = {}) => new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 20, pointerId: 1, button: 0, pointerType: 'mouse', ...extra });
    zone.querySelector<HTMLElement>('.dzg-chip')!.dispatchEvent(pt('pointerdown', 50, { buttons: 1 }));
    document.body.dispatchEvent(pt('pointerup', 900));
    zone.dispatchEvent(pt('pointermove', 400));
    expect(zone.querySelectorAll('[data-dzg-gap]')).toHaveLength(0);
    const x = [...zone.querySelectorAll<HTMLElement>('.dzg-chip-x')].at(-1)!;
    x.dispatchEvent(pt('pointerdown', 400, { buttons: 1 }));
    x.dispatchEvent(pt('pointerup', 400));
    expect(api.by()).toEqual(['region', 'fruit', 'day']);
  });
});

describe('L2 group zone on a host attached after createGrid', () => {
  it('Delete on a chip: the focus stays in the band; the style in the document\'s head', () => {
    const host = document.createElement('div');
    const g = grouping({ by: ['region', 'fruit'] });
    const grid = createGrid(host, { rows: ROWS, getRowId: (r) => r.id, columns: COLUMNS, messages: BUNDLES.en, features: [g, groupZone({ use: { grouping: g } })] }, { geometry: geometry(), sync: true });
    own.push(grid);
    document.body.append(host);
    const zone = host.querySelector<HTMLElement>('.dzg-gzone')!;
    const chip = zone.querySelector<HTMLElement>('.dzg-chip')!;
    chip.focus();
    chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }));
    expect(g.api(grid)!.by()).toEqual(['fruit']);
    expect(zone.contains(document.activeElement)).toBe(true);
    expect([!!document.head.querySelector('style[data-dzgrid-zone]'), !!host.querySelector('style[data-dzgrid-zone]')]).toEqual([true, false]);
  });
});

describe('L2 responsive on a host attached after createGrid', () => {
  it('its style in the document\'s head, not in the host', () => {
    const host = document.createElement('div');
    const grid = createGrid(host, { rows: ROWS, getRowId: (r) => r.id, columns: COLUMNS, messages: join(BUNDLES.en, EN_DETAIL), features: [responsive()] }, { geometry: geometry(), sync: true });
    own.push(grid);
    document.body.append(host);
    expect([!!document.head.querySelector('style[data-dzgrid-responsive]'), !!host.querySelector('style[data-dzgrid-responsive]')]).toEqual([true, false]);
  });
});

describe('N4 group zone: Escape during a chip drag is the drag\'s only', () => {
  it('the grid\'s own Escape (a later document listener) never hears it', () => {
    const g = grouping({ by: ['region', 'fruit'] });
    const t = gmake({ grouping: null, features: [g, groupZone({ use: { grouping: g } })] });
    const zone = t.host.querySelector<HTMLElement>('.dzg-gzone')!;
    const pt = (type: string, x: number) => new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 20, pointerId: 1, button: 0, buttons: 1, pointerType: 'mouse' });
    const c = zone.querySelector<HTMLElement>('.dzg-chip')!;
    c.dispatchEvent(pt('pointerdown', 10));
    c.dispatchEvent(pt('pointermove', 60));
    const heard = vi.fn();
    document.addEventListener('keydown', heard, { capture: true });
    try {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    } finally {
      document.removeEventListener('keydown', heard, { capture: true });
    }
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('L6 pivot bar in a shadow root: a chip released over another part moves there', () => {
  it('the part found through the shadow root\'s elementFromPoint', () => {
    const outer = document.body.appendChild(document.createElement('div'));
    const sr = outer.attachShadow({ mode: 'open' });
    const host = sr.appendChild(document.createElement('div'));
    const p = pivot({ columns: ['month'], values: { amount: 'sum' } });
    const gf = grouping({ by: ['region'], pivot: p });
    const b = PIVOT_BUNDLES.en;
    const messages = { ...b, text: { ...b.text, ...EN_PIVOT_BAR.text } };
    // casts: the sales fixture rows and columns are loosely typed; the grid reads them as any rows
    const grid = createGrid(host, { rows: SALES as never, getRowId: (r: { id: string }) => r.id, columns: SALE_COLUMNS as never, messages, features: [spans(), gf, pivotBar({ use: { grouping: gf, pivot: p } })] }, { geometry: geometry(), sync: true });
    own.push(grid);
    const parts = [...host.querySelectorAll<HTMLElement>('.dzg-pzone > .dzg-ppart')];
    // jsdom draws nothing: the document sees the shadow host, the shadow root the « Rows » part.
    (document as { elementFromPoint?: unknown }).elementFromPoint = () => outer;
    (sr as { elementFromPoint?: unknown }).elementFromPoint = () => parts[0];
    try {
      const c = parts[1]!.querySelector<HTMLElement>('.dzg-gchip[data-col="month"]')!;
      const ev = (type: string, x: number) => new PointerEvent(type, { bubbles: true, composed: true, button: 0, pointerId: 1, clientX: x, clientY: 0, pointerType: 'mouse' });
      c.dispatchEvent(ev('pointerdown', 0));
      c.dispatchEvent(ev('pointermove', 30));
      c.dispatchEvent(ev('pointerup', 30));
    } finally {
      delete (document as { elementFromPoint?: unknown }).elementFromPoint;
    }
    expect([gf.api(grid)!.by(), p.api(grid)!.by()]).toEqual([['region', 'month'], []]);
  });
});

describe('L3 dock: two panels with one id', () => {
  it('the second refused (invalid-setting), its tab never made, its mount never run', () => {
    const mounted: string[] = [];
    const mk = (id: string, title: string) => ({ id, title, mount(h: HTMLElement) { mounted.push(title); h.textContent = title; } });
    const d = dock({ panels: [mk('a', 'First'), mk('a', 'Second'), mk('b', 'Other')], open: { a: 'end', b: 'end' } });
    const events: { type: string }[] = [];
    // cast: the merged dock messages and onEvent in a loose settings object, the helper's parameter type
    const t = fmake({ features: [d], settings: { onEvent: (e: { type: string }) => void events.push(e), messages: { locale: 'en', text: { ...EN.text, ...EN_DOCK.text } } } as never });
    const tabs = [...t.host.querySelectorAll<HTMLElement>('.dzg-dock[data-area=end] .dzg-dock-tab')];
    expect(tabs.map((b) => b.textContent)).toEqual(['First', 'Other']);
    expect(mounted).toEqual(['First', 'Other']);
    expect(problemsOf(events)).toContainEqual({ code: 'invalid-setting', severity: 'warning', path: 'dock.panels', detail: 'a' });
  });
});

describe('L4 find: a text that folds to nothing finds nothing', () => {
  it('a lone combining acute, a lone fatha', () => {
    const f = find();
    const t = rmake({ messages: join(EN, EN_RANGE, EN_FIND), features: () => [f] });
    f.api(t.g)!.open('́');
    expect(f.api(t.g)!.state().count).toBe(0);
    f.api(t.g)!.open('َ');
    expect(f.api(t.g)!.state().count).toBe(0);
  });
});

describe('L5 filters panel: open(column) on a column the panel\'s search hides', () => {
  it('the search emptied: the item shown after the next paint, the focus kept in it', () => {
    vi.useFakeTimers();
    try {
      const p = filtersPanel();
      // casts: plain column defs and merged message bundles, the helper's loose parameter types
      const t = fmake({ columns: [{ id: 'name', header: 'Name' }, { id: 'n', header: 'Number', type: 'number' }] as never, features: [filters(), p], settings: { messages: { locale: 'en', text: { ...EN.text, ...EN_FILTERS.text, ...EN_FILTERS_PANEL.text } } as never } });
      const api = p.api(t.g)!;
      api.open();
      const root = t.host.querySelector<HTMLElement>('.dzg')!;
      const q = root.querySelector<HTMLInputElement>('.dzg-fpanel input[type=search]')!;
      q.value = 'nam';
      q.dispatchEvent(new Event('input', { bubbles: true }));
      const li = () => root.querySelector<HTMLElement>('.dzg-fp-item[data-col=n]')!;
      expect(li().hidden).toBe(true);
      expect(api.open('n')).toBe(true);
      t.g.kernel.dispatch({ type: 'focus.set', focus: { kind: 'header', column: 'name' } }, 'api');
      vi.advanceTimersByTime(50);
      expect([q.value, li().hidden, li().contains(document.activeElement)]).toEqual(['', false, true]);
    } finally {
      vi.useRealTimers();
    }
  });
});
