// @vitest-environment node
// On a server (react.md 8): importing touches no DOM; renderToString gives the empty div, no grid, no throw.
import { describe, it, expect } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { DzGrid, DzGridProvider, reactPart, type DzGridProps } from '@dzgrid/react';

type R = { id: string };
type P = DzGridProps<R>;
// `DzGrid` is typed as a generic function for the app's inference; createElement wants a component type.
const G = (p: P) => createElement(DzGrid as ComponentType<P>, p);

describe('on a server', () => {
  it('imports and renders without a document: one empty div', () => {
    expect(typeof document).toBe('undefined');
    reactPart('cell', () => null);
    // Words never read on a server: the grid is not made there.
    const html = renderToString(createElement(DzGridProvider, { messages: { locale: 'en', text: {} } as never }, G({ rows: [{ id: 'a' }], columns: [{ id: 'id' }], getRowId: (r) => r.id, className: 'g' })));
    expect(html).toBe('<div class="g" style="display:contents" data-dzg-react=""></div>');
  });
});
