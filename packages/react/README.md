# @dzgrid/react

[DzGrid](https://github.com/plinthworks/dzgrid) for React 18 and 19: one component, `<DzGrid>`, whose props are the
grid's settings and whose `on…` props are its events. Cells, headers, tooltips and editors can be React components,
rendered through portals so your providers reach them. No dependency beyond React and the DzGrid packages.

## Install

```sh
npm install @dzgrid/core @dzgrid/dom @dzgrid/theme @dzgrid/react
```

The `@dzgrid/*` packages ask for each other at the exact same version: install and upgrade them together.

## A first grid

```tsx
import { DzGrid } from '@dzgrid/react';
import type { ColumnOrGroup } from '@dzgrid/core';
import { FR } from '@dzgrid/dom/locales/fr';
import '@dzgrid/theme/dzgrid.css';

type Moon = { id: string; name: string; radius: number };
const COLUMNS: ColumnOrGroup<Moon>[] = [
  { id: 'name', header: 'Lune', flex: 1 },
  { id: 'radius', header: 'Rayon (km)', type: 'number' },
];

export function Moons({ moons }: { moons: Moon[] }) {
  return <DzGrid rows={moons} columns={COLUMNS} getRowId={(m) => m.id} messages={FR} density="compact" onCellClicked={(e) => console.log(e.column)} />;
}
```

`<DzGrid>` draws into a `<div>` in `display: contents`: size the grid itself (`.dzg { block-size: 480px; }`).

- **Settings** are props of the same name. Live ones (`rows`, `columns`, `locale`, `density`…) are sent when their
  value changes (by identity): keep arrays, objects and functions stable (a module constant, `useMemo`). Those read
  once (`getRowId`, `features`, `pagination`…) may be written inline; give the grid a new `key` to change them.
- **Events**: `on` + the event's type (`onSortChanged`, `onCellEdited`…), `onProblems`, `onGridEvent` for all.
- **Cells and editors as components**: `({ cell }: DzPartProps<'cell'>) => …` in a column's `ui.cell`, or
  `reactPart('editor', MyEditor)` in `parts`; an editor gives its value with `cell.reads(fn)`.
- **Values the app holds**: `quick`, `filter`, `selected`, `expanded`, `groupBy`… set from state, the user's changes
  back through their events.
- **The handle**: `ref`, `onGridReady`, or `useDzGrid()` inside a part — `dispatch`, `applyTransaction`, `reload`,
  each feature's API.
- **On a server**: renders an empty `<div>`; the grid is made in the browser (`'use client'` in the Next.js app router).

The guide: <https://plinthworks.github.io/dzgrid/getting-started/react/>.

## Licence

MIT.
