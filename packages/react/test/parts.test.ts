// Parts as React components (docs/behaviors/react.md 15–20): portals, rebinding, emit, focus, contexts, a throw.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createContext, createElement, createRef, useContext, useEffect, type ComponentType, type Ref } from 'react';
import type { ColumnOrGroup, GridEvent } from '@dzgrid/core';
import { DzGrid, DzGridHandle, reactPart, useDzGrid, type DzColumns, type DzGridProps, type DzPartProps } from '@dzgrid/react';
import { COLUMNS, MESSAGES, ROWS, mount, rowId, type R } from './support';

type P = DzGridProps<R> & { ref?: Ref<DzGridHandle<R>> };
// `DzGrid` is typed as a generic function for the app's inference; createElement wants a component type.
const G = (p: P) => createElement(DzGrid as ComponentType<P>, p);
const WITH_STATUS: ColumnOrGroup<R>[] = [COLUMNS[0]!, COLUMNS[1]!, { id: 's', header: 'Status', ui: { cell: 'status' } }];

const life = { made: 0, gone: 0 };
function Status({ cell }: DzPartProps<'cell'>) {
  useEffect(() => {
    life.made++;
    return () => void life.gone++;
  }, []);
  return createElement('button', { type: 'button', className: 'st', onClick: () => cell.emit('open', cell.text) }, cell.text);
}
const status = reactPart('cell', Status);

let t: ReturnType<typeof mount> | null = null;
afterEach(() => {
  t?.unmount();
  t = null;
  life.made = life.gone = 0;
});

describe('a React component as a cell part', () => {
  it('renders in each cell of its column, with the context in `cell`, before the commit ends', () => {
    t = mount();
    t.render(G({ rows: ROWS, columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status } }));
    const buttons = t.container.querySelectorAll('.dzg-layer [data-col="s"] button.st');
    expect(buttons.length).toBeGreaterThan(5);
    expect(life.made).toBe(buttons.length);
    expect(t.cell(3, 's')!.textContent).toBe('odd');
    expect(t.cell(4, 's')!.textContent).toBe('even');
  });

  it('a scroll outside React rebinds pooled cells at once (flushSync): same instances, new text', () => {
    t = mount();
    t.render(G({ rows: ROWS, columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status } }));
    const made = life.made;
    t.scroll(40 * 32);
    // Read right after the scroll, no act(): the grid painted, React rendered in the same task.
    const first = t.container.querySelector<HTMLElement>('.dzg-layer .dzg-row[aria-rowindex] [data-col="s"] button.st');
    expect(first).not.toBeNull();
    const rows = [...t.container.querySelectorAll<HTMLElement>('.dzg-layer .dzg-row[aria-rowindex]')];
    for (const r of rows) {
      const i = Number(r.getAttribute('aria-rowindex')) - 2;
      const b = r.querySelector('[data-col="s"] button.st');
      if (b) expect(b.textContent).toBe(i % 2 ? 'odd' : 'even');
    }
    expect(life.made - made).toBeLessThanOrEqual(rows.length);
  });

  it('a click in the component emits cellAction with the row\'s key and the column', () => {
    t = mount();
    const actions: GridEvent<R>[] = [];
    t.render(G({ rows: ROWS, columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status }, onCellAction: (e) => actions.push(e) }));
    act(() => t!.cell(5, 's')!.querySelector('button')!.click());
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ type: 'cellAction', column: 's', name: 'open', detail: 'odd', source: 'user' });
  });

  it('a column\'s ui.cell may be the component itself', () => {
    t = mount();
    const cols: DzColumns<R> = [COLUMNS[0]!, { id: 's', header: 'Status', ui: { cell: Status } }];
    t.render(G({ rows: ROWS, columns: cols, getRowId: rowId, messages: MESSAGES }));
    expect(t.cell(2, 's')!.querySelector('button.st')!.textContent).toBe('even');
  });

  it('reaches the app\'s React contexts and the grid\'s handle (useDzGrid)', () => {
    const Theme = createContext('none');
    let seen: DzGridHandle<R> | null = null;
    function Tinted({ cell }: DzPartProps<'cell'>) {
      seen = useDzGrid<R>();
      return createElement('i', null, `${useContext(Theme)}:${cell.text}`);
    }
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    const cols: DzColumns<R> = [{ id: 'name', header: 'Name', ui: { cell: Tinted } }];
    t.render(createElement(Theme.Provider, { value: 'dark' }, G({ ref, rows: ROWS, columns: cols, getRowId: rowId, messages: MESSAGES })));
    expect(t.cell(0, 'name')!.textContent).toBe('dark:ann0');
    expect(seen).toBe(ref.current);
  });

  it('unmounting the grid unmounts every part and leaves no node', () => {
    t = mount();
    t.render(G({ rows: ROWS, columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status } }));
    expect(life.made).toBeGreaterThan(0);
    t.render(null);
    expect(life.gone).toBe(life.made);
    expect(t.container.innerHTML).toBe('');
  });

  it('fewer rows: only their parts are on the page (the pool keeps the others for later rows)', () => {
    t = mount();
    t.render(G({ rows: ROWS, columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status } }));
    const made = life.made;
    t.render(G({ rows: ROWS.slice(0, 2), columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status } }));
    expect(t.container.querySelectorAll('button.st')).toHaveLength(2);
    t.render(G({ rows: ROWS, columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status } }));
    // Back to many rows: the pooled components serve again, none made twice.
    expect(life.made).toBe(made);
  });

  it('a component that throws empties its own cells only, reported once; the grid and the app stay', () => {
    const reported = vi.fn();
    const was = (globalThis as { reportError?: unknown }).reportError;
    (globalThis as { reportError?: unknown }).reportError = reported;
    // React logs the caught error itself; silenced for the test's output.
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      function Broken(): never {
        throw new Error('boom');
      }
      t = mount();
      const cols: DzColumns<R> = [COLUMNS[0]!, { id: 'b', header: 'B', ui: { cell: Broken } }];
      t.render(G({ rows: ROWS, columns: cols, getRowId: rowId, messages: MESSAGES }));
      expect(t.cell(0, 'name')!.textContent).toBe('ann0');
      expect(t.cell(0, 'b')!.textContent).toBe('');
      expect(reported).toHaveBeenCalledTimes(1);
      expect((reported.mock.calls[0]![0] as Error).message).toBe('boom');
    } finally {
      (globalThis as { reportError?: unknown }).reportError = was;
      log.mockRestore();
    }
  });

  it('focus: the component\'s focuses() if given, else its first tabbable element', () => {
    t = mount();
    const ref = createRef<DzGridHandle<R>>();
    t.render(G({ ref, rows: ROWS, columns: WITH_STATUS, getRowId: rowId, messages: MESSAGES, parts: { status } }));
    const g = ref.current!.grid()!;
    const d = ref.current!.kernel()!.rows.displayed;
    const key = d.keyAt(d.index(1)!)!;
    act(() => g.api.focusCell(key, 's'));
    // The grid focuses the cell; Enter on a cell with a part asks the part to take the focus.
    const cell = t.cell(1, 's')!;
    act(() => void cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(document.activeElement).toBe(cell.querySelector('button.st'));
  });
});
