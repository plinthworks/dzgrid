// `<DzGrid>` in a React app, bundled with React 18 or 19 (scripts/browser-react.mjs, docs/behaviors/react.md): a cell
// drawn by a React component (a button that emits), an editor written in React, a live density from React state, the
// grid unmounted by React. Made-up stock rows. `window.t` holds what the script reads.
import { createElement as h, useRef, useState, version } from 'react';
import { createRoot } from 'react-dom/client';
import { DzGrid, DzGridHandle, reactPart, type DzColumns, type DzPartProps } from '@dzgrid/react';
import { edit } from '@dzgrid/dom/edit';
import { editors } from '@dzgrid/dom/editors';
import { FR } from '@dzgrid/dom/locales/fr';
import { FR_EDIT } from '@dzgrid/dom/locales/fr-edit';
import { FR_EDITORS } from '@dzgrid/dom/locales/fr-editors';

type Item = { id: string; name: string; qty: number; state: 'ok' | 'low' };
const ROWS: Item[] = Array.from({ length: 2000 }, (_, i) => ({ id: `i${i}`, name: `Article ${i}`, qty: (i * 7) % 50, state: i % 2 ? 'low' : 'ok' }));
const MESSAGES = { ...FR, text: { ...FR.text, ...FR_EDIT.text, ...FR_EDITORS.text } };
const life = { made: 0, gone: 0 };

function State({ cell }: DzPartProps<'cell'>) {
  return h('button', { type: 'button', className: 'badge', 'data-row': (cell.row as Item).id, onClick: () => cell.emit('open', (cell.row as Item).id) }, cell.text);
}
function Qty({ cell }: DzPartProps<'editor'>) {
  const f = useRef<HTMLInputElement>(null);
  cell.reads(() => ({ text: f.current!.value }));
  cell.focuses(() => (f.current!.focus(), f.current!.select(), true));
  return h('input', { ref: f, className: 'qty', defaultValue: cell.text, 'aria-label': 'Quantité', inputMode: 'numeric' });
}
function Counted({ cell }: DzPartProps<'cell'>) {
  const r = useRef(false);
  if (!r.current) (r.current = true), life.made++;
  return h('span', null, cell.text);
}

const COLUMNS: DzColumns<Item> = [
  { id: 'name', header: 'Article', width: 200, ui: { cell: Counted } },
  { id: 'qty', header: 'Quantité', type: 'number', width: 120, editable: true, edit: { editor: 'qty' } },
  { id: 'state', header: 'État', width: 120, ui: { cell: State } },
];
const PARTS = { qty: reactPart('editor', Qty) };
const FEATURES = [edit<Item>(), editors()];
const t = { ready: false, version, actions: [] as string[], edited: [] as unknown[], handle: null as DzGridHandle<Item> | null, life };
(window as unknown as { t: typeof t }).t = t;

function App() {
  const [density, setDensity] = useState<'compact' | 'spacious'>('compact');
  const [shown, setShown] = useState(true);
  const [last, setLast] = useState('');
  const ref = useRef<DzGridHandle<Item>>(null);
  return h(
    'div',
    null,
    h('p', null, h('button', { id: 'density', type: 'button', onClick: () => setDensity((d) => (d === 'compact' ? 'spacious' : 'compact')) }, 'Densité'), ' ', h('button', { id: 'toggle', type: 'button', onClick: () => setShown((s) => !s) }, 'Afficher / masquer'), ' ', h('output', { id: 'last' }, last)),
    shown &&
      h(DzGrid<Item>, {
        ref,
        rows: ROWS,
        columns: COLUMNS,
        getRowId: (r) => r.id,
        messages: MESSAGES,
        features: FEATURES,
        parts: PARTS,
        density,
        label: 'Stock',
        onCellAction: (e) => (t.actions.push(String(e.detail)), setLast(String(e.detail))),
        onCellEdited: (e) => t.edited.push(e.value),
        onGridReady: (g) => ((t.handle = g), (t.ready = true)),
      }),
  );
}
createRoot(document.getElementById('root')!).render(h(App));
