// An editor as a React component (docs/behaviors/react.md 16–19): `reads(fn)` is what Enter, Tab and a blur keep,
// `focuses(fn)` takes the focus; opened by a key outside React, rendered at once (flushSync).
import { describe, it, expect, afterEach } from 'vitest';
import { act, createElement, createRef, useRef, type ComponentType, type Ref } from 'react';
import { dataKey, type ColumnDef, type GridEvent } from '@dzgrid/core';
import type { GridMessages } from '@dzgrid/dom';
import { edit } from '@dzgrid/dom/edit';
import { editors } from '@dzgrid/dom/editors';
import { EN_EDIT } from '@dzgrid/dom/locales/en-edit';
import { EN_EDITORS } from '@dzgrid/dom/locales/en-editors';
import { DzGrid, DzGridHandle, reactPart, useDzGrid, type DzGridProps, type DzPartProps } from '@dzgrid/react';
import { MESSAGES, mount } from './support';

type St = { id: string; name: string; stock: number; note: string };
const STOCK: St[] = Array.from({ length: 60 }, (_, i) => ({ id: `p${i}`, name: `item ${i}`, stock: i * 10, note: `n${i}` }));
const SCOLS: ColumnDef<St, any>[] = [
  { id: 'name', header: 'Name', width: 120 },
  { id: 'note', header: 'Note', width: 140, editable: true, edit: { editor: 'note', maxLength: 20 } },
];
const EMSG: GridMessages = { ...MESSAGES, text: { ...MESSAGES.text, ...EN_EDIT.text, ...EN_EDITORS.text } } as GridMessages;
type P = DzGridProps<St> & { ref?: Ref<DzGridHandle<St>> };
// `DzGrid` is typed as a generic function for the app's inference; createElement wants a component type.
const G = (p: P) => createElement(DzGrid as ComponentType<P>, p);

const seen = { focus: 0, handles: [] as unknown[] };
function NoteEditor({ cell }: DzPartProps<'editor'>) {
  const f = useRef<HTMLInputElement>(null);
  seen.handles.push(useDzGrid());
  cell.reads(() => ({ text: f.current!.value.toUpperCase() }));
  cell.focuses(() => (seen.focus++, f.current!.focus(), true));
  return createElement('input', { ref: f, className: 'cmp', defaultValue: cell.text });
}
const note = reactPart('editor', NoteEditor);

const key = (k: string, on: Element = document.activeElement!) => on.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const typeIn = (f: HTMLInputElement, text: string) => {
  f.value = text;
  f.dispatchEvent(new Event('input', { bubbles: true }));
};

let t: ReturnType<typeof mount> | null = null;
afterEach(() => {
  t?.unmount();
  t = null;
  seen.focus = 0;
  seen.handles = [];
});

describe('an editor as a React component', () => {
  it('F2 (outside React) renders it at once and focuses it; Enter keeps what reads() gives', () => {
    t = mount();
    const ref = createRef<DzGridHandle<St>>();
    const all: GridEvent<St>[] = [];
    const features = [edit<St>(), editors()];
    document.body.append(t.container);
    t.render(G({ ref, rows: STOCK.map((r) => ({ ...r })), columns: SCOLS, getRowId: (r) => r.id, messages: EMSG, features, parts: { note }, onGridEvent: (e) => all.push(e) }));
    act(() => ref.current!.focusCell(dataKey('p2')!, 'note'));
    // No act(): a user's key, outside React; the editor is there right after.
    key('F2');
    const input = t.container.querySelector<HTMLInputElement>('input.cmp');
    expect(input).not.toBeNull();
    expect(seen.focus).toBe(1);
    expect(document.activeElement).toBe(input);
    expect(seen.handles[0]).toBe(ref.current);
    typeIn(input!, 'abc');
    act(() => void key('Enter', input!));
    const saved = all.filter((e) => e.type === 'cellEdited').map((e) => [(e as { column: string }).column, (e as { value: unknown }).value]);
    expect(saved).toEqual([['note', 'ABC']]);
    expect(t.container.querySelector('input.cmp')).toBeNull();
  });
});
