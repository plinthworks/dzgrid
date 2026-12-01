// The second review of @dzgrid/react (2026-12-01, owner « il faut faire relire le react »): a scroll renders only the
// parts it rebinds; a sibling that suspends hides the grid without remaking it; components named in one grid's
// columns never touch another grid; a prop may be given as `undefined` under `exactOptionalPropertyTypes`; `rows`
// back to undefined shows no rows.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement, createRef, Fragment, Suspense, type ComponentType, type Ref } from 'react';
import { DzGrid, DzGridHandle, type DzColumns, type DzGridProps, type DzPartProps } from '@dzgrid/react';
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

describe('the second review of @dzgrid/react', () => {
  it('a scroll renders the parts it rebinds, not every part once per rebound cell', () => {
    let renders = 0;
    function C({ cell }: DzPartProps<'cell'>) {
      renders++;
      return createElement('i', null, cell.text);
    }
    const cols: DzColumns<R> = Array.from({ length: 10 }, (_, i) => ({ id: 'c' + i, header: 'C' + i, width: 80, value: (r: R) => r.name + i, ui: { cell: C } }));
    t = mount({ block: 1000 });
    t.render(G(base({ columns: cols })));
    const parts = t.container.querySelectorAll('.dzg-cell i').length;
    expect(parts).toBeGreaterThan(200);
    renders = 0;
    t.scroll(32);
    // One row scrolled: about one row of cells (10) rebound, a few rows of overscan at most.
    expect(renders).toBeLessThan(80);
    renders = 0;
    t.scroll(32 * 100);
    // A page: each part at most a couple of times, never parts × parts.
    expect(renders).toBeLessThan(parts * 3);
    expect(t.cell(100, 'c0')!.textContent).toBe(ROWS[100]!.name + '0');
  });

  it('a sibling that suspends hides the grid: the same grid comes back, its query kept, onGridReady once', () => {
    const never = new Promise(() => {});
    function Sib({ wait }: { wait: boolean }) {
      if (wait) throw never;
      return null;
    }
    const ref = createRef<DzGridHandle<R>>();
    const ready: unknown[] = [];
    t = mount();
    const tree = (wait: boolean) => createElement(Suspense, { fallback: 'wait' }, G(base({ ref, onGridReady: (h) => ready.push(h) })), createElement(Sib, { wait }));
    t.render(tree(false));
    const k1 = ref.current!.kernel()!;
    act(() => void k1.dispatch({ type: 'quick.set', text: 'bob' }, 'user'));
    t.render(tree(true));
    t.render(tree(false));
    expect(ref.current!.kernel()).toBe(k1);
    expect(k1.query.quick).toBe('bob');
    expect(ready.length).toBe(1);
    expect(t.container.querySelectorAll('.dzg').length).toBe(1);
  });

  it('a component named in one grid\'s columns: the other grid is not sent new parts', () => {
    const a = createRef<DzGridHandle<R>>();
    const b = createRef<DzGridHandle<R>>();
    const cols = (): DzColumns<R> => {
      // A new component each time, as one written inside a `useMemo` whose deps change.
      const C = ({ cell }: DzPartProps<'cell'>) => createElement('i', null, cell.text);
      return [{ id: 'name', header: 'Name', ui: { cell: C } }];
    };
    t = mount();
    const both = (ca: DzColumns<R>) => createElement(Fragment, null, G(base({ ref: a, columns: ca })), G(base({ ref: b })));
    t.render(both(cols()));
    const spy = vi.spyOn(b.current!.grid()!, 'update');
    t.render(both(cols()));
    t.render(both(cols()));
    expect(spy.mock.calls.filter(([patch]) => 'parts' in patch)).toEqual([]);
    expect(t.container.querySelector('.dzg-cell[data-col="name"] i')!.textContent).toBe('ann0');
  });

  it('`rows` back to undefined (a refetch): no rows shown, not the old ones', () => {
    t = mount();
    t.render(G(base()));
    expect(t.cell(0, 'name')!.textContent).toBe('ann0');
    const { rows: _, ...rest } = base();
    t.render(G({ ...rest, rows: undefined }));
    expect(t.cell(0, 'name')).toBeNull();
  });

  it('typed: an optional prop takes `undefined` (exactOptionalPropertyTypes)', () => {
    const maybe = (): string | undefined => undefined;
    const props: DzGridProps<R> = { ...base(), quick: maybe(), className: maybe(), onCellClicked: undefined, selected: undefined };
    t = mount();
    t.render(G(props));
    expect(t.cell(0, 'name')!.textContent).toBe('ann0');
  });
});
