# DzGrid

A data grid written from scratch in TypeScript, for applications where right-to-left text, Arabic, time zones and screen readers are not an afterthought.

**Server-side rows, pivot, set filters, Excel and PDF export, ranges, master/detail, row grouping, batch editing — MIT,
no dependency, for React, Angular, a Web Component or plain TypeScript.**

![DzGrid: 200 000 made-up rows sorted, searched, scrolled, grouped with totals, then in Arabic right to left and dark](docs/media/dzgrid-demo.gif)

[Documentation](https://plinthworks.github.io/dzgrid/) · [React](https://plinthworks.github.io/dzgrid/getting-started/react/) · [Angular](https://plinthworks.github.io/dzgrid/getting-started/angular/) · [Web Component](https://plinthworks.github.io/dzgrid/getting-started/web-component/) · [Try React in StackBlitz](https://stackblitz.com/github/plinthworks/dzgrid/tree/main/examples/react-starter) · [Benchmark](docs/benchmark/README.md) · [Changelog](CHANGELOG.md)

## How it compares

What an application usually needs from a grid's paid tier, and where DzGrid stands (a fuller list, with what is
partial or missing: [`docs/gap-aggrid-2026-11.md`](docs/gap-aggrid-2026-11.md), in French).

| | DzGrid | AG Grid Community | AG Grid Enterprise | Tabulator |
|---|---|---|---|---|
| Licence | MIT | MIT | Commercial | MIT |
| Server-side rows (sort, filter, group on the server) | ✅ | partial (no groups) | ✅ | partial (no groups) |
| Pivot, also computed by the server | ✅ | — | ✅ | — |
| Set filter (a value list with counts) | ✅ | — | ✅ | partial |
| Excel export (.xlsx) | ✅ | — | ✅ | ✅ |
| PDF export (generated, not printed) | ✅ | — | — | ✅ |
| Cell ranges, clipboard, fill handle | ✅ | — | ✅ | partial |
| Row grouping with totals, master/detail, tree | ✅ | — | ✅ | ✅ |
| Integrated charts | — | — | ✅ | — |
| Bundle of the benchmark's page (JS + CSS, gzip) ¹ | 54 KB | 330 KB | — | 110 KB |

Read from each grid's public documentation (2026-11); tell us in an issue if a line is wrong. ¹ DzGrid's page
loaded its core and DOM entries only (each feature is its own entry); the others load every feature.

The benchmark ([method and every number](docs/benchmark/README.md), DzGrid 1.7.0, 2026-11-09), 100 000 rows × 20
columns in Chrome: first render 35 ms (AG Grid 70, Tabulator 69), a sort 33 ms (99, 124), an update of 1 000 rows
24 ms (43, 625), 3 MB of heap (24, 17). Where DzGrid is slower: jumping to a row (one frame more), and a first render
of a million rows (Tabulator 175 ms, DzGrid 258).

- **A pure core** (`@dzgrid/core`): rows, columns, sorting, filtering, quick search, selection, paging, the keyboard model — no DOM, no dependency, the same results in Node and in the browser.
- **A DOM layer** (`@dzgrid/dom`): virtual scrolling over a million rows, pinned columns, keyboard navigation following the WAI-ARIA grid pattern, tooltips, popups in the browser's top layer, rows that follow the reader's text zoom; a tree (WAI-ARIA treegrid) and master/detail rows with nested grids, each its own entry.
- **Editing** (`@dzgrid/core/edit`, `@dzgrid/dom/edit`, `/editors`, `/editors-list`): F2, Enter, a double click or typing opens a field (text, number, day, instant with a tzslot calendar loaded on demand, yes/no, a list); the application's `save` decides, one gesture is one request; a refused value blinks and says why; undo and redo, 100 gestures.
- **Blocks of cells, the clipboard, the fill handle** (`@dzgrid/core/range`, `@dzgrid/dom/range`, `/fill`): Shift+arrows, a drag, Ctrl+A; copy, cut, paste and Delete in TSV that Excel and Sheets read (the locale's numbers, formula starts guarded); the fill handle, a click-then-click fill, the keyboard fill mode, Ctrl+D / Ctrl+R, Ctrl+Enter for a whole block — each one save and one undo, right to left included.
- **A theme** (`@dzgrid/theme`): CSS custom properties in a cascade layer, light and dark, every text and part checked for contrast; two showcase themes (Midnight, Clinic) and bridges to Tailwind CSS 3 and 4 and Bootstrap 5.3.
- **Angular** (`@dzgrid/angular`): `<dz-grid>` with signals, zoneless first, cells and other parts as Angular components or templates; Angular 19 to 22.
- **React** (`@dzgrid/react`): `<DzGrid>` for React 18 and 19, settings as props, events as `on…` props, cells and editors as React components (portals: your providers reach them).
- **A Web Component** (`@dzgrid/element`): `<dz-grid>` for plain HTML and any framework (Vue, Svelte…): properties and attributes, `dzg-*` DOM events, in the page so the theme applies.

> **Status: 1.18.0** (see [`CHANGELOG.md`](CHANGELOG.md)). From 1.0.0 on, breaking changes need a major version. Still
> open by hand: input methods and phones, real Excel / Google Sheets / Safari checks, screen-reader listening, the
> Arabic review — see [`docs/STATUS.md`](docs/STATUS.md).

## What it cares about

- **Right to left for real.** Direction is logical everywhere — start and end, never left and right: pinned columns, scrolling, the keyboard, popups, the theme.
- **Languages.** Sorting and searching follow the language (Arabic hamza forms, short vowels and tatweel, Arabic-Indic digits). English, French and Arabic messages ship, with their plural rules.
- **Time zones.** Days and instants are different types. A filter on "5 March" is resolved in the grid's zone, half-open, to the millisecond — also when it is sent to a server.
- **Server data without surprises.** A request gate guarantees that only the answer to the last request of the current query is shown, whatever order answers arrive in. Pages, cursors, unknown totals, retry and errors are part of the model.
- **Cells spanning rows and columns**, like an HTML table's `rowspan` and `colspan`: merged identical values, spans decided by the data, grouped headers, full-width rows.
- **Problems are values.** A bad column, filter or server answer is reported as a structured problem — never a silent failure, never a crash.
- **Small.** Every entry has a size budget (`npm run check:size`); what a grid does not use, it does not load: each feature is its own entry, and the heavy parts (date pickers, the value list, the export run, motion) load on first use. The audit screen's whole first load — core, server, DOM, filters, paging, export, theme, Angular wrapper, one language — is 93 073 B gzipped (guard 94 000); in a real Angular 21 build (`ng build`, `npm run example:bytes`), DzGrid's share of the audit screen's first load is 104 189 B (ceiling 104 200, owner decision; the editable « stock » screen loads apart).

## Install

```sh
npm install @dzgrid/core @dzgrid/dom @dzgrid/theme
npm install @dzgrid/angular            # with Angular 19 to 22
npm install @dzgrid/react              # with React 18 or 19
npm install @dzgrid/element            # <dz-grid> as a Web Component, any page or framework
```

The `@dzgrid/*` packages ask for each other at the exact same version (from 1.17.1): install and upgrade them together.

ESM only, no runtime dependency (the Angular package: `tslib` only). Optional peers, only for the features that use them: `@tzslot/core` and
`@tzslot/dom` (`>=2.4.0 <3`, date filters and date editors; needed at build time by `@dzgrid/dom/editors` and
`@dzgrid/dom/filters`, date column or not — `@dzgrid/dom/editors-base` and `@dzgrid/dom/filters-base` name none), `gsap` (`^3.13.0`, the `@dzgrid/dom/motion-gsap`
entry; never bundled, under its own licence). Each package has a short README:
[core](packages/core/README.md), [dom](packages/dom/README.md), [theme](packages/theme/README.md),
[angular](packages/angular/README.md), [react](packages/react/README.md).

## A first grid

```ts
import { createGrid } from '@dzgrid/dom';
import { FR } from '@dzgrid/dom/locales/fr';
import '@dzgrid/theme/dzgrid.css';

type Patient = { id: string; name: string; ward: string; born: string; seen: string };

const grid = createGrid<Patient>(document.getElementById('grid')!, {
  rows: patients,
  getRowId: (p) => p.id,
  columns: [
    { id: 'name', header: 'Nom', pinned: 'start' },
    { id: 'ward', header: 'Service' },
    { id: 'born', header: 'Naissance', type: 'day' },
    { id: 'seen', header: 'Dernière visite', type: 'instant' },
  ],
  messages: FR,
  locale: 'fr-FR',
  timeZone: 'Africa/Algiers',
  selection: { mode: 'multi', checkbox: true },
  pagination: { pageSize: 50 },
  onEvent: (e) => {
    if (e.type === 'selectionChanged') console.log(e.count);
    // A setting the grid refuses (a selection rule without `rules()`, an unknown part…) is told here, never thrown
    // nor logged by the grid: log it while developing. A problem never carries row data.
    if (e.type === 'problems') for (const p of e.problems) console.warn('dzgrid', p.code, p.path, p.detail);
  },
});
```

In Angular, the same through `(problems)`:
`<dz-grid … (problems)="onProblems($event)" />` with
`onProblems(ps: readonly Problem[]) { if (isDevMode()) for (const p of ps) console.warn('dzgrid', p.code, p.path, p.detail); }`.

Rows from a server instead of memory:

```ts
import { sourceRows } from '@dzgrid/core/server';

createGrid<Patient>(host, {
  // req carries the filters (in their wire form), the sort, the page and an abort signal.
  source: sourceRows({ fetch: (req) => api.patients(req) }),
  operations: 'server',
  pagination: { pageSize: 50 },
  getRowId: (p) => p.id,
  columns,
  messages: FR,
});
```

## Documentation

- **[The documentation site](https://plinthworks.github.io/dzgrid/)** — **how to use it**, in English and
  [French](https://plinthworks.github.io/dzgrid/fr/): getting started in TypeScript, Angular and as a Web Component,
  then one guide per task, each with a live grid and its code in the three flavours; every example type-checked by a
  test. Its sources are in [`website/`](website/).
- [`llms.txt`](llms.txt) and [`llms-full.txt`](llms-full.txt) — the site for a language model (an index, and every
  English page in one file), made from the site by `node scripts/llms.mjs`; `llms.txt` also ships in `@dzgrid/dom`.
- [`docs/STATUS.md`](docs/STATUS.md) — where the work is, what comes next.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — the design and every decision taken (in French).
- [`ROADMAP.md`](ROADMAP.md) — phases, steps and measures.
- [`docs/behaviors/`](docs/behaviors/) — one sheet per behaviour: what the user does, what they observe, what DzGrid does, and the tests.
- [`conformance/`](conformance/) — the core's behaviour as JSON cases, so any implementation can be checked against the same expectations.
- [`CLEANROOM.md`](CLEANROOM.md) — DzGrid takes *behaviour* from public documentation and standards, never code from other grids.

## Entries and sizes

Minified and gzipped, each entry bundled as a consumer ships it, the packages it builds on left out (`npm run check:size`, measured for 1.14.0, 2026-11-21).

| Entry | What it holds | Size (B gz) |
|---|---|---|
| `@dzgrid/core` | rows, columns, codecs, sort, filters, quick search, selection, client model, paging, expansion, the edit seams | 29 584 |
| `@dzgrid/core/server` | request gate, `sourceRows` (with server children), `toWire` (over the core) | 6 166 |
| `@dzgrid/core/csv` | `toCsv`, chunks, scopes, trees (over the core) | 2 097 |
| `@dzgrid/core/spans` | the span map, siblings inside a tree too (over the core) | 4 064 |
| `@dzgrid/core/rules` | selection rules (over the core) | 499 |
| `@dzgrid/core/tree` | `treeShape`: parent ids, nested rows, paths, rows always open (over the core) | 3 475 |
| `@dzgrid/core/tree-lazy` | `lazyShape`: children loaded on demand (over the tree) | 1 478 |
| `@dzgrid/core/detail` | `detailShape`, `sparseRowLayout` (over the core) | 1 154 |
| `@dzgrid/core/edit` | `createEdits`: saves, checks, refusals, undo / redo (over the core) | 3 156 |
| `@dzgrid/core/range` | blocks, TSV, copied values, paste and fill plans (over the core) | 3 297 |
| `@dzgrid/core/state` | the grid's state as small versioned JSON: columns, groups, sort, filters, search, page, density (over the core) | 1 609 |
| `@dzgrid/core/row-gaps` | where the gaps between categories stand, and the row layout that places them (over the core) | 408 |
| `@dzgrid/dom` | the grid in the browser | 26 115 |
| `@dzgrid/dom/tree` | the tree on screen, sticky parents, rows always open | 4 232 |
| `@dzgrid/dom/tree-lazy` | `lazyChildren` on screen | 948 |
| `@dzgrid/dom/detail` | detail panels, `nestedGrid` | 4 348 |
| `@dzgrid/dom/edit` | editing wired to the grid: marks, saves, stale rows, undo keys | 4 150 |
| `@dzgrid/dom/editors` | the fields, keys and bubble (over `@dzgrid/dom/popup`, 1 633) / the lazy calendar (tzslot apart) | 6 760 / 1 517 |
| `@dzgrid/dom/editors-base` | the same editors without tzslot's calendar (1.2.0) | 6 731 |
| `@dzgrid/dom/editors-list` | the list editor (over the popup) | 1 225 |
| `@dzgrid/dom/range` | blocks by keys and pointer, the clipboard (over the DOM) / the lazy pasted-HTML reader | 5 197 / 505 |
| `@dzgrid/dom/fill` | the fill handle, fill mode, Ctrl+D / R, bulk, one axis only (over the range entry) | 3 223 |
| `@dzgrid/dom/filters` | floating row (shown and hidden live) and filter popup (over `@dzgrid/dom/popup`) | 12 345 |
| `@dzgrid/dom/filters-base` | the same filters without tzslot's date forms (1.2.0) | 12 290 |
| `@dzgrid/dom/filters`, lazy | the value list / the three date adapters (tzslot apart) | 4 813 / 2 809 |
| `@dzgrid/dom/search` | binds the host's search input | 1 475 |
| `@dzgrid/dom/pagination` | footer and pager | 3 366 |
| `@dzgrid/dom/export` | `csvExport`, eager / its lazy run (with the CSV core) | 1 249 / 5 511 |
| `@dzgrid/dom/spans` | spans in the DOM | 4 968 |
| `@dzgrid/dom/groups` | collapsible header groups | 1 953 |
| `@dzgrid/dom/columns` | moving and sizing columns, by drag and by keys (over the DOM) | 4 447 |
| `@dzgrid/dom/column-menu` | the column ⋮ menu: sort, pin, size, move, filter, hide, density (over the popup) | 3 495 |
| `@dzgrid/dom/columns-panel` | « choose the columns », a dialog (over the popup) | 4 585 |
| `@dzgrid/dom/state` | `gridState()`, browser storage, the page address (over the DOM) | 1 281 |
| `@dzgrid/dom/pinned-rows` | rows pinned above and below the body (over the DOM) | 2 259 |
| `@dzgrid/dom/auto-height` | rows as tall as their wrapped text (over the DOM) | 1 225 |
| `@dzgrid/dom/row-gaps` | `rowGaps`: a space between categories (over the DOM) | 549 |
| `@dzgrid/dom/fresh-rows` | `freshRows`: the rows a refresh brought, marked 5 s (over the DOM) | 557 |
| `@dzgrid/dom/print` | `preparePrint`, `print` (over the DOM) | 1 717 |
| `@dzgrid/dom/print-menu` | `printOnMenu`, the browser's own print (over print) | 76 |
| `@dzgrid/dom/slots` | header, overlay and tooltip slots | 1 412 |
| `@dzgrid/dom/parts` | `badge()`, `cellBoolean` | 689 |
| `@dzgrid/dom/rules` | selection rules in the DOM | 676 |
| `@dzgrid/dom/motion-gsap` | `motion()`, eager / its lazy run (GSAP apart) | 648 / 3 484 |
| `@dzgrid/dom/internal` | shared by the features (the lazy loader) | 3 871 |
| `@dzgrid/dom/locales/{en,fr,ar}` | the grid's messages | 535 / 654 / 843 |
| `@dzgrid/dom/locales/{en,fr,ar}-tree` | the tree's messages | 162 / 197 / 266 |
| `@dzgrid/dom/locales/{en,fr,ar}-detail` | the detail panels' messages | 133 / 146 / 159 |
| `@dzgrid/dom/locales/{en,fr,ar}-edit` | editing's messages | 517 / 598 / 895 |
| `@dzgrid/dom/locales/{en,fr,ar}-editors` | the editors' messages | 383 / 434 / 533 |
| `@dzgrid/dom/locales/{en,fr,ar}-range` | blocks' and the clipboard's messages | 338 / 400 / 535 |
| `@dzgrid/dom/locales/{en,fr,ar}-fill` | the fill handle's messages | 231 / 278 / 299 |
| `@dzgrid/dom/locales/{en,fr,ar}-columns` | moving columns' and the chooser's messages | 589 / 708 / 876 |
| `@dzgrid/dom/locales/{en,fr,ar}-column-menu` | the column menu's messages | 505 / 603 / 709 |
| `@dzgrid/dom/locales/{en,fr,ar}-pinned` | the pinned rows' messages | 116 / 130 / 156 |
| `@dzgrid/dom/locales/{en,fr,ar}-print` | printing's messages | 132 / 140 / 160 |
| `@dzgrid/dom/locales/{en,fr,ar}-fresh` | the new rows' sentence | 115 / 132 / 197 |
| `@dzgrid/theme` | the stylesheet / its comfortable density (`dzgrid.comfort.css`) | 3 167 / 565 |
| `@dzgrid/theme/{edit,range,fill}.css` | editing, blocks, the fill handle | 2 266 / 481 / 457 |
| `@dzgrid/theme/{columns,columns-panel,pinned-rows}.css` | columns, the columns chooser, pinned rows | 1 262 / 1 706 / 332 |
| `@dzgrid/theme/print.css` | printing / its unlayered copy | 369 / 326 |
| `@dzgrid/theme/{midnight,clinic}.css` | the showcase themes | 446 / 497 |
| `@dzgrid/theme/{tailwind,tailwind3,bootstrap}.css` | the framework bridges | 325 / 325 / 340 |
| `@dzgrid/angular` | the Angular wrapper | 8 826 |
| `@dzgrid/element` | the Web Component, over the DOM layer | 1 690 |
| profile: the audit screen (K.8) | everything above it uses, first load, with the theme and one language | 93 073 |
| the same screen in a real Angular 21 build | DzGrid's share of the first load (`ng build`, `npm run example:bytes`, at the 1.16.0 release) | 104 189 |

Optional peers: `@tzslot/core` and `@tzslot/dom` 2.4 (date filters and date editors), `gsap` 3.13 (motion).

## Developing

```bash
npm install            # legacy-peer-deps is set in .npmrc
npm test               # core, conformance, DOM (jsdom), Angular, theme and tools
npm run test:ci        # the same on one worker
npm run test:perm      # 1 000 permutations of the audit screen and of the export, per configuration
npm run test:tz        # again in Auckland and Los Angeles
npm run typecheck      # TypeScript, and the Angular templates with ngc
npm run build          # every package into its dist/
npm run pack:local     # the four 1.1.0 tarballs, in packed/
npm run check:size     # minified + gzipped, against size-budget.json
npm run check:contrast # every colour pair of the theme
npm run bench          # Node, against perf/budgets.json
npm run bench:browser  # headless Chrome, against perf/browser-budgets.json
npm run test:browser   # the grid in headless Chrome
npm run test:audit     # the audit screen in Chrome (-- --full: 1 000 permutations)
npm run example:build  # the Angular 21 example from the tarballs (then example:bytes, example:csv,
                       # example:ssr, example:browser; example:smoke -- 19|22 by hand)
npm start              # playground on http://127.0.0.1:4700 (and /rtl.html)
```

MIT — see [`LICENSE`](LICENSE).
