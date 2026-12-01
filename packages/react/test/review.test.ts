// The review of @dzgrid/react (2026-12-01): a part that threw comes back on another row; the handle used from an
// app's effect renders without React's lifecycle warning; a grid made again (strict mode) starts clean; no event
// told while the grid is destroyed; a model prop written only when it changes itself.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement, createRef, useEffect, type ComponentType, type Ref } from 'react';
import { dataKey, type GridEvent, type RowKey, type SelectionState } from '@dzgrid/core';
import { DzGrid, DzGridHandle, type DzColumns, type DzGridProps, type DzPartProps } from '@dzgrid/react';
import { EN_TREE } from '@dzgrid/dom/locales/en-tree';
import { COLUMNS, MESSAGES, ROWS, mount, rowId, type R } from './support';

type P = DzGridProps<R> & { ref?: Ref<DzGridHandle<R>> };
// `DzGrid` is typed as a generic function for the app's inference; createElement wants a component type.
const G = (p: P) => createElement(DzGrid as ComponentType<P>, p);
const base = (o: Partial<P> = {}): P => ({ rows: ROWS, columns: COLUMNS, getRowId: rowId, messages: MESSAGES, ...o });

let t: ReturnType<typeof mount> | null = null;
afterEach(() => {
  t?.unmount();
  t = null;
  vi.restoreAllMocks();
});

describe('the review of @dzgrid/react', () => {
  it('a part that threw on one row draws again when its pooled cell shows another row', () => {
    const was = (globalThis as { reportError?: unknown }).reportError;
    (globalThis as { reportError?: unknown }).reportError = () => {};
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      function Picky({ cell }: DzPartProps<'cell'>) {
        if (cell.text === 'ann0') throw new Error('row 0');
        return createElement('b', null, cell.text);
      }
      t = mount();
      const cols: DzColumns<R> = [{ id: 'name', header: 'Name', ui: { cell: Picky } }];
      t.render(G(base({ columns: cols })));
      expect(t.cell(0, 'name')!.textContent).toBe('');
      expect(t.cell(1, 'name')!.textContent).toBe('bob1');
      // Row 0 filtered away: its pooled cell now shows another row, drawn.
      t.render(G(base({ columns: cols, quick: 'bob' })));
      expect(t.cell(0, 'name')!.textContent).toBe('bob1');
      // A scroll: the pooled cells move to far rows; none stays empty.
      t.render(G(base({ columns: cols })));
      t.scroll(32 * 150);
      const shown = [...t.container.querySelectorAll<HTMLElement>('.dzg-layer .dzg-row[aria-rowindex] [data-col="name"]')].filter((c) => Number(c.closest('.dzg-row')!.getAttribute('aria-rowindex')) > 100);
      expect(shown.length).toBeGreaterThan(3);
      expect(shown.filter((c) => c.textContent === '')).toEqual([]);
    } finally {
      (globalThis as { reportError?: unknown }).reportError = was;
    }
  });

  it('the handle used from the app\'s own effect: the parts drawn, no React warning', () => {
    const log = vi.spyOn(console, 'error');
    function Cell({ cell }: DzPartProps<'cell'>) {
      return createElement('i', null, cell.text);
    }
    const cols: DzColumns<R> = [{ id: 'name', header: 'Name', ui: { cell: Cell } }];
    const ref = createRef<DzGridHandle<R>>();
    function App() {
      useEffect(() => void ref.current!.applyTransaction({ update: [{ ...ROWS[0]!, name: 'aaa-new' }] }), []);
      return G(base({ ref, columns: cols }));
    }
    t = mount();
    t.render(createElement(App));
    expect(log).not.toHaveBeenCalled();
    expect(t.cell(0, 'name')!.textContent).toBe('aaa-new');
    expect([...t.container.querySelectorAll('.dzg-cell[data-col="name"] i')].some((i) => i.textContent === 'aaa-new')).toBe(true);
  });

  it('strict mode: the grid made again tells what it opened itself (no model left from the first)', () => {
    type T = { id: string; parentId: string | null; name: string };
    const rows: T[] = [{ id: 'a', parentId: null, name: 'A' }, { id: 'a1', parentId: 'a', name: 'A1' }];
    type PT = DzGridProps<T>;
    // As G, for the tree's row type.
    const GT = (p: PT) => createElement(DzGrid as ComponentType<PT>, p);
    return import('@dzgrid/dom/tree').then(({ tree }) => {
      const told: ReadonlySet<RowKey>[] = [];
      t = mount({ strict: true });
      // `initial` is the tree feature's option; typed loosely here to stay with this test's row type.
      const feats = [tree({ parentId: (r: T) => r.parentId, initial: 'all' } as never)];
      t.render(GT({ rows, columns: [{ id: 'name', header: 'Name' }], getRowId: (r) => r.id, messages: { ...MESSAGES, text: { ...MESSAGES.text, ...EN_TREE.text } }, features: feats, onExpandedChange: (s) => told.push(s) }));
      expect(told.length).toBeGreaterThanOrEqual(2);
      expect([...told.at(-1)!]).toEqual([dataKey('a')!]);
    });
  });

  it('no event reaches the app while the grid is destroyed', () => {
    const heard: GridEvent<R>[] = [];
    t = mount();
    const sel: SelectionState = { mode: 'include', keys: new Set([dataKey('r1')!]) };
    t.render(G(base({ selection: { mode: 'multi' }, selected: sel, onGridEvent: (e) => heard.push(e) })));
    const n = heard.length;
    t.render(null);
    expect(heard.length).toBe(n);
  });

  it('a model prop is written only when it changes itself: a new quick does not put back a stale selection', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    const sel: SelectionState = { mode: 'include', keys: new Set([dataKey('r1')!]) };
    t.render(G(base({ ref, selection: { mode: 'multi' }, selected: sel, quick: '' })));
    const k = ref.current!.kernel()!;
    act(() => void k.dispatch({ type: 'selection.set', selection: { mode: 'include', keys: new Set([dataKey('r2')!]) } }, 'user'));
    t.render(G(base({ ref, selection: { mode: 'multi' }, selected: sel, quick: 'bob' })));
    expect([...k.selection.keys]).toEqual([dataKey('r2')!]);
  });
});

