// `<DzGrid>`: settings, events, the handle, strict mode (docs/behaviors/react.md 1–12).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createElement, createRef, type ComponentType, type Ref } from 'react';
import type { GridEvent, Problem } from '@dzgrid/core';
import { DzGrid, DzGridHandle, type DzGridProps } from '@dzgrid/react';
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

describe('<DzGrid>', () => {
  it('draws the grid into one div in display: contents, with the app\'s class, id and style', () => {
    t = mount();
    t.render(G(base({ id: 'g1', className: 'mine', style: { color: 'red' } })));
    const host = t.container.querySelector<HTMLElement>('[data-dzg-react]')!;
    expect(host.id).toBe('g1');
    expect(host.className).toBe('mine');
    expect(host.style.display).toBe('contents');
    expect(host.style.color).toBe('red');
    expect(host.querySelector(':scope > .dzg')).not.toBeNull();
    expect(t.cell(0, 'name')!.textContent).toBe('ann0');
  });

  it('sends only the live settings whose value changed; the same arrays again send nothing', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    t.render(G(base({ ref, density: 'compact' })));
    const g = ref.current!.grid()!;
    const update = vi.spyOn(g, 'update');
    t.render(G(base({ ref, density: 'compact' })));
    expect(update).not.toHaveBeenCalled();
    t.render(G(base({ ref, density: 'spacious' })));
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]![0]).toEqual({ density: 'spacious' });
    const fewer = ROWS.slice(0, 3);
    t.render(G(base({ ref, density: 'spacious', rows: fewer })));
    expect(update.mock.calls[1]![0]).toEqual({ rows: fewer });
    expect(ref.current!.kernel()!.rows.displayed.count).toBe(3);
  });

  it('reads the fixed settings once: a new getRowId or features array later is ignored, nothing told', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    const problems: Problem[] = [];
    t.render(G(base({ ref, getRowId: (r) => r.id, features: [], onProblems: (p) => problems.push(...p) })));
    const update = vi.spyOn(ref.current!.grid()!, 'update');
    t.render(G(base({ ref, getRowId: (r) => r.id, features: [], onProblems: (p) => problems.push(...p) })));
    expect(update).not.toHaveBeenCalled();
    expect(problems).toEqual([]);
  });

  it('waits for messages: no grid without them, made when the provider or the prop brings them', () => {
    t = mount();
    const ready = vi.fn();
    const { messages: _, ...rest } = base();
    t.render(G({ ...rest, onGridReady: ready }));
    expect(t.container.querySelector('.dzg')).toBeNull();
    expect(ready).not.toHaveBeenCalled();
    t.render(G({ ...rest, messages: MESSAGES, onGridReady: ready }));
    expect(t.container.querySelector('.dzg')).not.toBeNull();
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('takes its messages from the provider', () => {
    t = mount({ messages: MESSAGES });
    const { messages: _, ...rest } = base();
    t.render(G(rest));
    expect(t.cell(1, 'name')!.textContent).toBe('bob1');
  });

  it('keeps a locale or time zone Intl refuses from the grid, told once per value', () => {
    t = mount();
    const problems: Problem[] = [];
    const on = (p: readonly Problem[]) => problems.push(...p);
    t.render(G(base({ locale: 'not a locale!', onProblems: on })));
    expect(t.container.querySelector('.dzg')).not.toBeNull();
    t.render(G(base({ locale: 'not a locale!', timeZone: 'Mars/Base', onProblems: on })));
    expect(problems.filter((p) => p.code === 'invalid-setting')).toEqual([
      { code: 'invalid-setting', severity: 'warning', path: 'locale', detail: 'not a locale!' },
      { code: 'invalid-setting', severity: 'warning', path: 'timeZone', detail: 'Mars/Base' },
    ]);
  });

  it('in strict mode (effects run twice) ends with one grid, and a working one', () => {
    t = mount({ strict: true });
    const ref = createRef<DzGridHandle<R>>();
    t.render(G(base({ ref })));
    expect(t.container.querySelectorAll('.dzg')).toHaveLength(1);
    expect(ref.current!.ready).toBe(true);
    expect(t.cell(2, 'n')!.textContent).toBe('2');
  });

  it('destroys the grid on unmount: the handle goes back to null', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    let handle: DzGridHandle<R> | null = null;
    t.render(G(base({ ref, onGridReady: (h) => (handle = h) })));
    expect(handle).toBe(ref.current);
    t.render(null);
    expect(handle!.kernel()).toBeNull();
    expect(t.container.querySelector('.dzg')).toBeNull();
  });
});

describe('events', () => {
  it('calls on<Type> for each event, the latest render\'s handler; onGridEvent hears them all', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    const first = vi.fn();
    const second = vi.fn();
    const all: GridEvent<R>[] = [];
    t.render(G(base({ ref, onSortChanged: first, onGridEvent: (e) => all.push(e) })));
    t.render(G(base({ ref, onSortChanged: second, onGridEvent: (e) => all.push(e) })));
    ref.current!.dispatch({ type: 'sort.set', sort: [{ column: 'n', dir: 'desc' }] });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(second.mock.calls[0]![0].type).toBe('sortChanged');
    expect(all.some((e) => e.type === 'sortChanged')).toBe(true);
    expect(ref.current!.kernel()!.query.sort).toEqual([{ column: 'n', dir: 'desc' }]);
    expect(t.cell(0, 'n')!.textContent).toBe('299');
  });

  it('a click on a cell calls onCellClicked with its row key and column', () => {
    t = mount();
    const clicked = vi.fn();
    t.render(G(base({ onCellClicked: clicked })));
    t.cell(3, 'name')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(clicked.mock.calls[0]![0]).toMatchObject({ type: 'cellClicked', column: 'name' });
  });

  it('holds the events of the making until after onGridReady, in order', () => {
    t = mount();
    const order: string[] = [];
    t.render(G(base({ onGridReady: () => order.push('ready'), onGridEvent: (e) => order.push(e.type) })));
    expect(order[0]).toBe('ready');
    expect(order.length).toBeGreaterThan(1);
  });
});
