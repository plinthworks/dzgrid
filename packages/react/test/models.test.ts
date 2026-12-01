// Values the app holds (docs/behaviors/react.md 13–14): written as the host, no echo, the user's changes back.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement, createRef, useState, type ComponentType, type Ref } from 'react';
import { dataKey, type FilterModel, type Problem, type RowKey, type SelectionState } from '@dzgrid/core';
import { DzGrid, DzGridHandle, expandedIds, selectedIds, type DzGridProps } from '@dzgrid/react';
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
});

describe('controlled values', () => {
  it('quick: the host\'s value searched; the user\'s search back through onQuickChanged; the same value not written again', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    const heard: string[] = [];
    function App() {
      const [q, setQ] = useState('ann');
      return G(base({ ref, quick: q, onQuickChanged: (e) => (heard.push(e.text), setQ(e.text)) }));
    }
    t.render(createElement(App));
    const k = ref.current!.kernel()!;
    expect(k.query.quick).toBe('ann');
    const dispatch = vi.spyOn(k, 'dispatch');
    act(() => void k.dispatch({ type: 'quick.set', text: 'bob1' }, 'user'));
    // The host's own write is an event too (source host); then the user's.
    expect(heard).toEqual(['ann', 'bob1']);
    // The host took the user's text: nothing written back as the host.
    expect(dispatch.mock.calls.filter((c) => c[1] === 'host')).toEqual([]);
    expect(k.query.quick).toBe('bob1');
  });

  it('filter: written as the host when the prop changes, not on every render (a stale value never undoes the user)', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    const f: FilterModel = { s: { type: 'text', op: 'equals', value: 'odd' } };
    t.render(G(base({ ref, filter: f })));
    const k = ref.current!.kernel()!;
    expect(k.rows.displayed.count).toBe(150);
    act(() => void k.dispatch({ type: 'filter.set', filter: {} }, 'user'));
    expect(k.rows.displayed.count).toBe(300);
    // A render with the same (stale) object: not written again.
    t.render(G(base({ ref, filter: f, density: 'compact' })));
    expect(k.rows.displayed.count).toBe(300);
    t.render(G(base({ ref, filter: { s: { type: 'text', op: 'equals', value: 'even' } } })));
    expect(k.rows.displayed.count).toBe(150);
  });

  it('selected: the host\'s selection set; selectedIds gives the app\'s ids', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    const sel: SelectionState = { mode: 'include', keys: new Set([dataKey('r1')!, dataKey('r4')!]) };
    t.render(G(base({ ref, selection: { mode: 'multi' }, selected: sel })));
    expect(selectedIds(ref.current!)!.ids.sort()).toEqual(['r1', 'r4']);
  });

  it('expanded: unset, onExpandedChange follows the grid; a host set opens and closes; expandedIds by app ids', () => {
    type T = { id: string; parentId: string | null; name: string };
    const rows: T[] = [
      { id: 'a', parentId: null, name: 'A' },
      { id: 'a1', parentId: 'a', name: 'A1' },
      { id: 'b', parentId: null, name: 'B' },
      { id: 'b1', parentId: 'b', name: 'B1' },
    ];
    type PT = DzGridProps<T> & { ref?: Ref<DzGridHandle<T>> };
    // As G, for the tree's row type.
    const GT = (p: PT) => createElement(DzGrid as ComponentType<PT>, p);
    return import('@dzgrid/dom/tree').then(({ tree }) => {
      t = mount();
      const ref = createRef<DzGridHandle<T>>();
      const told: ReadonlySet<RowKey>[] = [];
      const feats = [tree({ parentId: (r: T) => r.parentId })];
      const p = (open?: ReadonlySet<RowKey>): PT => ({ ref, rows, columns: [{ id: 'name', header: 'Name' }], getRowId: (r) => r.id, messages: { ...MESSAGES, text: { ...MESSAGES.text, ...EN_TREE.text } }, features: feats, onExpandedChange: (s) => told.push(s), ...(open && { expanded: open }) });
      t.render(GT(p(new Set([dataKey('b')!]))));
      expect(expandedIds(ref.current!)).toEqual(['b']);
      t.render(GT(p(new Set([dataKey('a')!]))));
      expect(expandedIds(ref.current!)).toEqual(['a']);
      const k = ref.current!.kernel()!;
      act(() => void k.dispatch({ type: 'rows.expand', rows: [dataKey('b')!], expanded: true }, 'user'));
      expect([...told.at(-1)!].sort()).toEqual([dataKey('a')!, dataKey('b')!].sort());
    });
  });

  it('save, state, groupBy, pinnedRows without their feature: missing-feature once per prop', () => {
    t = mount();
    const problems: Problem[] = [];
    const on = (p: readonly Problem[]) => problems.push(...p);
    // `state` typed by the gridState feature, absent here: any object is refused before it is read.
    t.render(G(base({ save: async () => ({ ok: true }), groupBy: ['s'], pinnedRows: { top: [] }, state: { version: 1 } as never, onProblems: on })));
    // As above: a state the missing feature never reads.
    t.render(G(base({ save: async () => ({ ok: true }), groupBy: ['n'], pinnedRows: { top: [] }, state: { version: 1 } as never, onProblems: on })));
    const miss = problems.filter((p) => p.code === 'missing-feature').map((p) => `${p.path}:${p.detail}`);
    expect(miss.sort()).toEqual(['groupBy:grouping', 'pinnedRows:pinned-rows', 'save:edit', 'state:state']);
  });
});

describe('the handle', () => {
  it('answers null / false before the grid and after it; dispatches while it lives', () => {
    const h = new DzGridHandle<R>();
    expect(h.kernel()).toBeNull();
    expect(h.dispatch({ type: 'quick.set', text: 'x' }).ok).toBe(false);
    expect(h.openFilter('name')).toBe(false);
    expect(h.edit()).toBeNull();
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    t.render(G(base({ ref })));
    expect(ref.current!.dispatch({ type: 'quick.set', text: 'ann' }).ok).toBe(true);
    expect(ref.current!.clearFilters()).toBe(true);
    expect(ref.current!.kernel()!.query.quick).toBe('');
    expect(ref.current!.applyTransaction({ add: [{ id: 'z', name: 'zed', n: 999, s: 'odd' }] })).not.toBeNull();
    expect(ref.current!.kernel()!.rows.displayed.count).toBe(301);
  });
});
