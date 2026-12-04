# DzGrid for React — `@dzgrid/react` (1.18.0)

Owner, 2026-12-01: « A puis B » (the React wrapper, then the showcase); cells and editors as React components in
the first version; React 18 and 19; shipped as 1.18.0, after 1.17.1 (published 2026-12-04). Written before the code; the
Angular wrapper (`angular-parts.md`) is the model, said here in React's terms. No other grid's React code is read.

## 1. The component

```tsx
import { DzGrid } from '@dzgrid/react';
<DzGrid rows={rows} columns={COLUMNS} getRowId={(r) => r.id} messages={FR} onCellClicked={(e) => …} />
```

1. `<DzGrid>` takes every `createGrid` setting as a prop of the same name (`rows`, `source`, `columns`, `getRowId`,
   `messages`, `locale`, `timeZone`, … — the list is `UPDATE_POLICY`'s keys, so a new setting reaches the wrapper
   without a list to keep), and renders one `<div>` in `display: contents` the grid draws into. `className`, `style`
   and `id` go on that `<div>` (`style` merged over `display: contents`).
2. **Live settings** (`UPDATE_POLICY` « live ») go to `grid.update()` after each render, only those whose value is
   not the same (`Object.is`) as the one given last. A new array or function each render is a change: `columns`,
   `rowClass`, `theme`… kept stable (module constants, `useMemo`, `useCallback`) are not sent again. Said in the
   README and the site's React page.
3. **Fixed settings** (`getRowId`, `features`, `pagination`, `operations`, `filterKinds`, `clock`, `injectStyles`,
   `nonce`, `multiSort`, `sameRow`) are read when the grid is made. A new value later is ignored and nothing is told
   (unlike Angular): React re-creates functions and arrays on every render (`getRowId={(r) => r.id}` is the common
   way), so a warning would fire on every render of a correct app. To change one, give `<DzGrid>` a new `key`.
4. Without `messages` (the prop's nor the provider's) there is no grid yet; it is made when they come, as Angular.
5. A `locale` or `timeZone` that `Intl` refuses is not given to the grid (its formatters would throw): the grid
   keeps its default and `invalid-setting` (warning, path the prop's name, detail the value) is told once per value.
6. A patch the grid refuses (throws) is told as `invalid-setting` at `update`, never thrown out of React's commit.
7. Strict mode (effects run, cleaned, run again): the grid is made, destroyed, made again; one grid at the end. A
   sibling that suspends (or an `<Activity>` hidden) keeps the grid: its query, selection and scroll are there when it
   shows again, `onGridReady` is not told twice (the grid goes in a passive cleanup, which hiding does not run).
   `rows` back to `undefined` (no `source`) shows no rows. Every optional prop takes `undefined`
   (`exactOptionalPropertyTypes`).
8. On a server (`renderToString`) the component renders the empty `<div>` and makes no grid; importing the package
   never touches `document` or `window`.

## 2. Events

9. Every grid event calls the prop `on` + its type with a capital: `cellClicked` → `onCellClicked(e)`,
   `selectionChanged` → `onSelectionChanged(e)` — one rule, no list, typed from `GridEvent`. `problems` calls
   `onProblems(problems)` with the list. `onGridEvent(e)` hears every event.
10. The handler called is the latest render's: a new arrow each render is fine and changes nothing in the grid.
11. Events told while the grid is being made are held, then told after `onGridReady(handle)`, in order.

## 3. The handle

12. `ref` (`useRef<DzGridHandle<Row>>()`) gives the grid's handle; so does `onGridReady(handle)` and, inside a part,
    `useDzGrid()`. Same methods as Angular's controller: `kernel()`, `grid()`, `dispatch`, `focusCell`,
    `ensureVisible`, `ensureColumnVisible`, `refresh`, `reload`, `applyTransaction(Async)`, `announce`,
    `openFilter`, `closeFilter`, `clearFilters`, `resetState`, `edit()`, `batch()`, `range()`, `fill()`,
    `grouping()`, `rowDrag()`, `use(feature)`. Null / false / nothing before the grid and after it.

## 4. Values the app holds (controlled)

13. `quick`, `filter`, `advancedFilter`, `selected`, `expanded`, `groupBy`: unset, the grid owns them; set, each new
    value is written as the host unless the grid already holds it (no echo); the user's changes come back through
    `onQuickChanged` (`e.text`), `onFilterChanged` (`e.filter`), `onAdvancedFilterChange(expr)`,
    `onSelectionChanged` (`e.selection`), `onExpandedChange(set)`, `onGroupByChanged` (`e.by`). The rules are
    Angular's models' (`angular-parts.md`): an expanded key whose row is not held yet waits for it; under a tree's
    filter the set is not written back; `filter` and `advancedFilter` both set make one write.
14. `state`, `pinnedRows`, `save`, `floatingFilters`: as Angular's inputs of the same names (state not applied when
    it equals the grid's own; `save` once set always the grid's save; `floatingFilters` only on its own changes).
    Without the feature they need: `missing-feature` once per grid and prop.

## 5. Parts as React components

15. `reactPart(slot, Component)` makes a registry entry (`parts={{ status: reactPart('cell', Status) }}`, then
    `ui: { cell: 'status' }`); a column's `ui.cell`, `ui.header`, `ui.tooltip` may also be the component itself
    (named `dzg-react-<slot>-<n>` for the grid). `DzGridProvider` gives parts, messages, defaults and env to every
    grid under it (over the features' parts, under the `parts` prop), `part-shadowed` as Angular's layers.
16. The component gets one prop, `cell`: the slot's context, plus `emit(name, detail?)` (`cellAction` from a cell,
    `partAction` from another slot) and, for an editor, `reads(fn)` (what Enter, Tab and a blur keep) — one prop
    and not the context spread, because the context has a `key` and React keeps that name.
17. Each mounted part is a React portal into a `<div style="display: contents">` the wrapper puts in the slot's
    element: React's context (the app's providers, `useDzGrid()`) reaches it. A pooled cell rebound keeps its
    component (same instance, new `cell`); a destroyed part leaves no node.
18. A part mounted outside React's own work (a scroll, a key) is rendered at once (`flushSync`): the grid can focus
    or measure it right after. Mounted while React is committing (the grid made or updated by the wrapper) it is
    rendered in the same commit, before the browser paints. Each part keeps its portal until its context changes: a
    pass renders the parts rebound, not every part (second review, 2026-12-01). A component named in `columns` is
    this grid's own part, released with its columns, never sent to another grid.
19. Focus: the part's `cell.focuses(fn)` if it gave one, else the first tabbable element inside.
20. A component that throws while rendering is caught for that part alone (the rest of the app and the grid stay):
    its cell is empty and the error is reported once per component as the grid reports a part's own bug
    (`reportError`, the page's error handlers see it) — a bug, not bad input, so not a `Problem`.

## 6. Nested grids

21. `nested={cell}` (a detail panel's context), `nestedArrows="rows"`, `nestedInlineScroll="master"`: as Angular's
    `dzgNested*` (Escape back to the panel's cell, the depth told, `adopt`).

## 7. Shipping

22. A sixth package, `@dzgrid/react`, at the siblings' version, peers exact on `@dzgrid/core` and `@dzgrid/dom`,
    `react` / `react-dom` `^18.2.0 || ^19.0.0`. No JSX in the sources (plain `createElement`): no transform to
    configure, the same build as the element (`tsc`). Its own size line. Checked in jsdom (React 19) and in real
    Chrome with React 18 and 19 bundled (`npm run test:react`).
