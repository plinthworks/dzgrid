// Shared fixtures for the React wrapper's tests (docs/behaviors/react.md).
import { act, createElement, StrictMode, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ColumnOrGroup } from '@dzgrid/core';
import type { Geometry, GridMessages, ViewportBox } from '@dzgrid/dom';
import { EN } from '@dzgrid/dom/locales/en';
import { EN_FILTERS } from '@dzgrid/dom/locales/en-filters';
import { DzGridProvider } from '@dzgrid/react';

export type R = { id: string; name: string; n: number; s: string };
export const ROWS: R[] = Array.from({ length: 300 }, (_, i) => ({ id: `r${i}`, name: i % 3 ? `bob${i}` : `ann${i}`, n: i, s: i % 2 ? 'odd' : 'even' }));
export const COLUMNS: ColumnOrGroup<R>[] = [
  { id: 'name', header: 'Name' },
  { id: 'n', header: 'N', type: 'number' },
  { id: 's', header: 'Status' },
];
export const MESSAGES: GridMessages = { locale: 'en', text: { ...EN.text, ...EN_FILTERS.text } };
export const rowId = (r: R): string => r.id;

/** A fake geometry (jsdom has no layout) and synchronous paints. */
export function fakeEnv(o: { block?: number; inline?: number } = {}) {
  const box: { -readonly [K in keyof ViewportBox]: ViewportBox[K] } = { block: o.block ?? 320, inline: o.inline ?? 900, scrollTop: 0, scrollInline: 0 };
  const geometry: Geometry = { read: () => ({ ...box }), writeScrollTop: (px) => { box.scrollTop = px; }, writeScrollInline: (px) => { box.scrollInline = px; } };
  return { box, env: { geometry, sync: true } };
}

/** A React root in a fresh container, the fake env given by a provider; `render` again with new children. */
export function mount(o: { strict?: boolean; block?: number; messages?: GridMessages } = {}) {
  const container = document.createElement('div');
  document.body.append(container);
  const { box, env } = fakeEnv(o);
  let root: Root;
  const wrap = (children: ReactNode): ReactNode => {
    const inner = createElement(DzGridProvider, { env, ...(o.messages && { messages: o.messages }) }, children);
    return o.strict ? createElement(StrictMode, null, inner) : inner;
  };
  act(() => {
    root = createRoot(container);
  });
  return {
    container,
    box,
    render(children: ReactNode) {
      act(() => root.render(wrap(children)));
    },
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
    /** Scrolls the grid to `top` px, outside React (a user's scroll), and lets it paint. */
    scroll(top: number) {
      box.scrollTop = top;
      container.querySelector('.dzg-viewport')!.dispatchEvent(new Event('scroll'));
    },
    cell(row: number, col: string) {
      return container.querySelector<HTMLElement>(`.dzg-row[aria-rowindex="${row + 2}"] [data-col="${col}"]`);
    },
  };
}
