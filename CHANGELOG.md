# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.18.0] - 2026-12-01

A minor: a sixth package, **`@dzgrid/react`** (owner 2026-12-01, « A puis B »). Additive: nothing removed or changed in
the five others. It also carries 1.17.1's fixes (1.17.1 was prepared, then shipped inside 1.18.0).

### Added
- **`@dzgrid/react`, DzGrid for React 18 and 19** (react.md): `<DzGrid>` takes every `createGrid` setting as a prop
  (the live ones sent by identity, those read once taken at creation — `getRowId` may be written inline), every grid
  event as `on<Type>` (`onCellClicked`, `onSelectionChanged`…, `onProblems`, `onGridEvent`), the latest render's
  handler always. Cells, headers, tooltips and editors as React components (`ui: { cell: Component }` or
  `reactPart(slot, Component)`): rendered through portals, the app's contexts reach them, a pooled cell keeps its
  instance, a scroll or a key renders them at once (`flushSync`); one prop, `cell`, with `emit`, `reads` (an editor's
  value) and `focuses`; a component that throws empties its own cells only and is reported. `quick`, `filter`,
  `advancedFilter`, `selected`, `expanded`, `groupBy` held by the app (written as the host, no echo, the user's changes
  back by their events, `onAdvancedFilterChange`, `onExpandedChange`); `state`, `pinnedRows`, `save`,
  `floatingFilters`; `nested` for a grid in a detail panel. The handle (`ref`, `onGridReady`, `useDzGrid()`): the
  Angular controller's methods. `DzGridProvider` for messages, parts, defaults. Strict mode, server rendering (an
  empty `<div>`). Size: 4 435 B gz over `@dzgrid/dom` (line 4 900). Checked in jsdom (React 19) and in Chrome,
  Firefox and WebKit with React 18.3 and 19.3 (`npm run test:react`).
- The site: « Getting started » › React, in English and French; the API reference of `@dzgrid/react`.

## [1.17.1] - 2026-12-01

A patch: the second pass of the code audit (owner 2026-12-01, « corrige les 4 »). Nothing added to the API, every
default unchanged, except the three changes marked **Changed**.

### Changed
- **The `@dzgrid/*` packages ask for each other at the exact same version**, no longer a `^` range: they read each
  other's internal entries, so only the siblings released together are paired. Install and upgrade them together.
- **`tree-orphan` and `tree-cycle` are one problem each, the detail how many rows** (it was one problem per row,
  naming its id): a problem never names a row. Told again only when the number changes.
- **Ctrl+A follows the letter typed on a Latin layout**: on AZERTY Ctrl+A selects every cell, Ctrl+Q no longer does;
  on a non-Latin layout (Arabic) the physical key still counts. Ctrl/Cmd+F inside a popup or a field other than the
  find bar's own (a floating filter, the columns chooser) is left to the browser.

### Fixed
- **Server rows** (`infiniteRows`, `serverSideRows`): a block asked again after a refresh that fails becomes a
  failed block with Retry, instead of being asked again at every paint; an answer to a request sent before a refresh
  or a transaction is kept stale and asked again (a row could go missing); a duplicate row id no longer breaks every
  later request; a `total` beyond what a level can hold is cut and told (`invalid-page-response`), not a throw; the
  error lasts until the block that failed answers; a `patch` entry that is not an object is `invalid-row-id`.
- **Never a throw**: a `getRowId` that throws on a pinned row (`invalid-row-id`), also from the cell menu's Pin; a
  file whose bytes cannot be read at import (« This file cannot be read », `import-file`), the reading chunk asked
  again for the next file.
- **The pivot bar's columns chooser** no longer keeps its listeners after each opening; a chip drag whose release was
  missed ends; Escape during a chip drag stays in the band.
- **A grid in a shadow root or attached later**: the keyboard resize mode, the chip drop in the pivot bar, the focus
  after a chip is removed, and the styles of the group zone, pivot bar, import and responsive features.
- **Dock**: two panels with the same id: the second refused (`invalid-setting`), no empty tab.
- **Find**: a text that folds to nothing (a lone accent) finds nothing.
- **Filters panel**: `open(column)` on a column its search hides empties the search.
- **CI**: every workflow action pinned to a commit, npm exact in the release job.

## [1.17.0] - 2026-11-26

The advanced filter, the PDF export and a full-width row's named part. A minor: additions, nothing removed; every
default unchanged. The advanced filter (owner 2026-11-21, « on passe au filtre avancé… tu peux continuer en autonome »;
`docs/behaviors/advanced-filter.md`, plan and decisions `docs/phase-14-steps/advanced-filter-plan.md`). Opt-in; every
default unchanged.

### Added
- **One filter expression across columns, AND / OR groups nested** (5 levels): a group `{ join: 'and' | 'or', items }`,
  a condition `{ column, filter }` holding a column filter as written today (every type and operator). It is the filter
  model's `''` entry — `{ '': { type: 'advanced', expression } }` — evaluated by the core, AND with the column filters,
  carried by the saved state, `[(filter)]`, `filterChanged` and a server's request (each condition in its wire form);
  value lists ignore it; « Clear all filters » clears it. A bad expression never throws: it does not apply, each fault
  a problem with its path (`advancedFilter.items[1].column`). `advancedOf`, `withAdvanced`, `setAdvanced` in
  `@dzgrid/core`; `WireExpression` in `@dzgrid/core/server`.
- **`advancedFilter()`** (`@dzgrid/dom/advanced-filter`): the builder beside `filters()`, a modal dialog (`api(grid).open()`
  or `bind(button)`) with groups, conditions in the columns' own filter forms (an enum column gets the value list), a
  join switch per group, Apply / Clear / Cancel, keys and announcements; right to left, light and dark. Texts
  `locales/<lang>-advanced-filter` (en, fr, ar); look `@dzgrid/theme/advanced-filter.css` (`--dzg-adv-group-line`,
  `--dzg-adv-root-line`, `--dzg-adv-condition-bg`; theme keys `advGroupLine`, `advRootLine`, `advConditionBg`).
- **Angular** `<dz-grid [(advancedFilter)]="expression">`; **element** `el.advancedFilter`.
- **PDF export** (owner « … et l'export »; `docs/behaviors/pdf-export.md`, plan and decisions
  `docs/phase-14-steps/pdf-export-plan.md`): `csvExport({ pdf: true | { … } })`, `run(scope, { format: 'pdf' })`,
  `bind(button, { format: 'pdf' })`. The Excel file's rows and columns, each cell as print writes it, across pages: A4
  or Letter, landscape when the columns do not fit (`orientation: 'auto'`), the header on every page, « 1 / 3 », title /
  subtitle / footer as Excel's, numbers end-aligned, a wide table shrunk to fit, long text wrapped to 3 lines then cut
  with « … », fixed print colours. Helvetica (Latin text; other characters « ? », `pdf-glyph`); `font` / `boldFont`
  embed the application's TrueType font, subset, with ToUnicode. Arabic, Hebrew and shaped scripts are refused
  (`pdf-script`, nothing written): use `print()`. A pure writer `@dzgrid/core/pdf` (`pdfParts`, `pdfFile`, `toPdf`:
  the same rows give the same bytes, Node too) and a lazy chunk; the cell menu's `use.pdf` with `locales/<lang>-pdf`.

### Fixed
- **Code audit, 2026-11-29** (owner « fais relire le code… audit sur tout plus la sécurité », « corrige »):
  - CSV, Excel and PDF files write a cell's committed edit, as the screen, print, JSON and the clipboard do.
  - A cell editor opened on a column not yet drawn (Tab in a wide grid) starts from the cell's text, not as if it had
    been typed: Enter saves nothing, seconds are kept.
  - The row editor: Tab past the last field no longer closes the next row; a grid in a shadow root reads its focus
    from its own root (menus, popups, the row editor, the fill handle).
  - The advanced filter: two conditions on the same list column each answer their own search.
  - `<dz-grid>` keeps an advanced filter restored by `gridState`; Angular writes `[(filter)]` with
    `[(advancedFilter)]` once, tells a `[locale]` / `[timeZone]` Intl refuses (`invalid-setting`) instead of throwing,
    makes the grid when `messages` come later, and emits `(gridReady)` after the first render (no NG0100).
  - Never a throw: adding 200 000 rows at once, pasting 100 000 cells, an invalid `numberFormat` (now
    `invalid-column`), a non-finite date cell in an imported file (that cell refused), a saved filter nested deeper
    than 32 (`state-field`). Indian digit grouping (`12,34,567.5`) reads back.
  - Security hardening: number and money texts read in linear time (a long pasted text froze the page); the CSV group
    count gets the formula guard; no field path through `__proto__`, `constructor`, `prototype`; an HTML paste the
    browser refuses and a cancelled Excel export leave no unhandled rejection.
  - The theme package ships `_controls.scss` (its Sass sources compile); `publish` refuses changed package files or a
    branch other than `main`; the release workflow runs `check:api` and `test:tz`.
- **A full-width row's named part is drawn** (found in the owner's demo, 2026-11-22): `fullWidth` answering
  `{ part: 'name' }` was typed and documented but ignored — the row always drew the first visible column's cell. The
  registered `cell` part of that name now draws it (an Angular `dzgPart` template or `componentPart('cell', C)` too),
  with the first visible column's cell context, mounted / updated / destroyed with the row; an unknown name is
  `unknown-part` at `settings.fullWidth` and the plain text. `true` unchanged; exports, print and the clipboard keep the
  first column's text. Core: `SpanMap.fullPart?(row)`, `RowSpanPlan.part`. +2 % rule: `@dzgrid/dom` 26 250 → 26 300
  (measured 26 256: the base's cell reads the part), `@dzgrid/dom/spans` 5 050 → 5 100 (5 082), `@dzgrid/core/spans`
  4 100 → 4 150 (4 133); K.8 93 770 / 94 000.

### Fixed (independent review, before the release; each with a test that failed first)
- Advanced filter: a date shortcut (« today », « last 7 days ») inside the expression was not seen as one — the grid
  armed no midnight timer, and a server source sent no advanced filter at all (the shortcut refused for want of a
  clock). It is now a shortcut wherever it sits (advanced-filter.md 17b).
- Full-width rows: a `fullWidth` rule answering `undefined` or `null` for an ordinary row (plain JavaScript,
  `row.x && { part }`) was told as `invalid-span` « fullWidth threw » on every such row; it is « not full width »
  again, as before 1.17.0 (spans.md).
- PDF: a TrueType font damaged inside (advances or `loca` outside their tables) threw out of the export instead of
  `pdf-font`; it is now checked when read (Helvetica instead), and a composite glyph's component walk stops at the
  glyph's end (pdf-export.md 13).
- PDF: with a big `fontSize` and `wrap`, a row taller than the page ran off its bottom; its lines are now cut to what
  fits, and a first row with no room under the title starts the next page (pdf-export.md 16b).
- PDF: a title with a character outside the first plane (an emoji) lost its second UTF-16 unit in the document's
  properties.
- Sizes after the review (+2 % rule): `@dzgrid/core` 30 240 → 30 300 (measured 30 289: the shortcuts seen in the
  expression), `@dzgrid/core/tree-lazy` 1 500 → 1 530 (1 502: the same minified bytes over a larger core); the real
  Angular app 104 200 → 105 000 (104 964); K.8 93 825 / 94 000.

### Notes for an upgrade
- `ColumnFilter` gains `{ type: 'advanced'; expression }` and `WireFilter` `{ type: 'advanced'; expression }` (valid
  under the key `''` only): a `switch` over `type` that must be exhaustive needs the new case. A server receives the
  `''` entry only when the application uses the advanced filter.
- `SpanMap` (`@dzgrid/core/spans`) gains the optional `fullPart(row)` and `RowSpanPlan` the optional `part`: an object
  implementing `SpanMap` itself is unaffected (optional), one reading a plan may see the new key.
- Not yet: a typed text form of the expression.
- `ExportFormat`, `ExportRequest.format` and the export events' `format` gain `'pdf'`; `ProblemCode` gains `pdf-glyph`,
  `pdf-text-cut`, `pdf-script`, `pdf-font`.

## [1.16.0] - 2026-11-21

Sparklines, master / detail in Excel and a tree's cascading ticks (owner 2026-11-21, « commence par les mini-courbes
et le reste »; « A pour Excel, prépare la 1.16 »). A minor: additions, nothing removed; every default unchanged.

**Already in 1.15.0's files.** The three entries below (`@dzgrid/dom/sparkline`, `@dzgrid/core/xlsx-detail` with the
`xlsx.detail` options, `@dzgrid/dom/tree-select`) were built into the 1.15.0 packages published on 2026-11-21, before
their review and without a word here. 1.16.0 is their official release: documented, reviewed, with the fixes listed
under « Fixed ». An application that already imports them from 1.15.0 changes nothing but its version.

### Added
- **Sparklines** (`type: 'sparkline'`, `sparklines()` of `@dzgrid/dom/sparkline`, opt-in; sparklines.md): a column
  holding a list of numbers in time order (an array, a `null` a gap, or text of numbers between spaces) drawn as a
  small SVG chart of our own — `kind: 'line' | 'area' | 'bar' | 'winloss'`, a range fixed by `min` / `max` or each
  row's own, `markers: 'last' | 'minmax' | 'none'`; `sparklines(options)` the grid's defaults, a column's `sparkline`
  winning key by key. The cell's words are a summary for screen readers (« 12 values, from 3 to 41, last 27 »), the
  drawing hidden from them; the pointer over it shows the nearest point (« 41 (3 of 12) ») in the grid's tooltip — so
  a tooltip feature such as DzTooltip's bridge shows it too — with a ring on it; a keyboard focus shows the summary;
  `tooltip: false` turns the point tooltip off. **Decisions**: time runs left to right in right to left too (never
  mirrored, as numbers and clock times in Arabic text); sorting uses each row's last value; CSV, Excel, JSON, the
  clipboard, print and find carry the numbers between spaces (`3 5 41 27`, read back by a paste or an import), never
  the summary. Without the feature the numbers show as text (`sparkline` options without it: `missing-feature`). New
  texts `locales/<lang>-sparkline` (`sparkline.summary`, `sparkline.point`, type `SparklineMessageKey`), look
  `@dzgrid/theme/sparkline.css` (`--dzg-sparkline-line`, `-area`, `-negative`, `-marker`, theme keys
  `sparklineLine`…, 3:1 on the rows), core `sparklineCodec`, types `SparklineOptions`, `SparklineValues`. Checked in
  Chrome, Firefox and WebKit, French and Arabic, light and dark (`scripts/browser-1-16.mjs`); 10 000 rows scroll at
  the same frame times as text.
- **Master / detail in the Excel file** (`csvExport({ xlsx: { detail } })`, opt-in; xlsx-export.md 12–19): beside
  `detail()`, each master's detail rows under it — `'expanded'` the masters open on screen, `'all'` every master — a
  header row of the detail's labels (bold, no filter buttons) then its rows, one column in and one Excel outline level
  under the master (its + / −), open. The rows and visible columns of a `nestedGrid` by default (its `settings`, as the
  application gives them, not the panel's sort or filters); otherwise `detailRows(master, { key, signal })` and
  `detailColumns` (Angular's `[dzgNested]` grids: give both). **Decisions**: a promise (a server's detail) is awaited
  one master after another before the file is written, counted in the `preparing` progress, its `signal` aborted by a
  cancel (`cancelled`); a rejection fails the export (`failed`, never a file with holes); the frozen panes, widths and
  filter buttons stay the master's; CSV and JSON unchanged (one table). Summary `details` (the detail rows written).
  New entry `@dzgrid/core/xlsx-detail` (`xlsxDetails`, handed in the writer's input `details` by a Node server; the DOM
  export loads it itself, in a chunk of its own); core `XlsxOptions.detail`, `detailRows`, `detailColumns`,
  `XlsxInput.expanded`, `details`, types `XlsxDetails`, `XlsxDetailContext`, `XlsxDetailBlocks`. Checked in Chrome,
  Firefox and WebKit (the browser's deflate), French and Arabic (`scripts/browser-1-16.mjs --only xlsx`).
- **Cascading ticks in a tree, `treeSelect()`** (`@dzgrid/dom/tree-select`, opt-in; tree-selection.md « Cascading
  ticks »): beside `tree()` with checkbox selection, a click on a row's box or Space on the row ticks (or unticks) the
  row and every row under it — every level, open or closed, after the filters and the search — then each row above is
  ticked when every row under it is, unticked otherwise; one `selectionChanged`. A parent's box is a checkbox named by
  its row, ticked / unticked / partly ticked (`mixed`). **Decisions**: other gestures (row clicks, Ctrl/Cmd+click,
  Shift ranges, Ctrl+A, the header box, the API) still select row by row, the boxes showing each branch as it is; a
  parent whose children are not loaded yet (lazy, a server's tree) acts on itself, its children arriving ticked under
  a ticked parent; rows hidden by a filter are never touched. Without it, each row is ticked on its own as before.
  Checked in Chrome, Firefox and WebKit, French and Arabic, light and dark (`scripts/browser-1-16.mjs --only tree`).

### Sizes
- **K.8 93 000 → 94 000** (owner 2026-11-21, « tu peux augmenter la taille s'il le faut »; measured 93 063: the
  `'sparkline'` type's codec in the core). +2 % rule: `@dzgrid/core` 29 590 → 29 800, `@dzgrid/core/state` 1 615 →
  1 640 and `@dzgrid/dom/print` 1 720 → 1 750 (their code unchanged), `@dzgrid/dom/theme` 2 550 → 2 600. New lines at their measure + 10 %: `dom/sparkline`
  2 350, `-sparkline` texts 200 / 200 / 300, `sparkline.css` 550.
- Master / detail in Excel: new lines `core/xlsx-detail` 600, the export's `xlsx detail` chunk 850; +2 %:
  `dom/detail` 4 360 → 4 440, the export run chunk 5 550 → 5 640. **For the owner**: `@dzgrid/core/xlsx` measures
  7 350 → 7 650 (owner 2026-11-21, « A pour Excel », beyond +2 %; measured 7 616: the details' seam in the writer).
- Cascading ticks: the new line `dom/tree-select` 1 050.
- The real Angular build (`example:bytes`) 104 000 → 104 200 by the +2 % rule (measured 104 189); K.8 93 073 / 94 000.

### Fixed (independent review; these were in 1.15.0's files)
- Sparklines: a very long list (300 000 points) drew nothing and its summary stayed empty — its smallest and largest
  were found with a spread past the engine's argument limit, which threw; now found by a loop.
- Sparklines: values at the ends of the number range (±1e308) gave a drawing with `NaN` coordinates (`max - min`
  overflowed to Infinity), so nothing showed; the range is now scaled by halves.

### Upgrading from 1.15.0
- Nothing to change; every addition is opt-in. **`ColumnType` gains `'sparkline'`**: an exhaustive `switch` over a
  column's `type` needs a case for it. `ColumnDef` gains the optional `sparkline`; `XlsxOptions` the optional
  `detail`, `detailRows`, `detailColumns`; `XlsxInput` the optional `expanded`, `details`; `XlsxSummary` the optional
  `details`.

## [1.15.0] - 2026-11-21

The option that retires the owner's app's last patch on DzGrid's own classes (owner 2026-11-21, « ★ partout »), and
form editing — batch, full row, a list searched on the server (owner 2026-11-21, « fais-les tous »; gap analysis Q-G2
« A »). A minor: additions, nothing removed; every default unchanged.

### Added
- **`sortMark: 'always'`** (`ColumnDef`, opt-in; presentation-settings.md 49, parts.md « Keys in a header cell holding
  a control »): for a header part that took the title's place (a search box), the grid keeps the sort usable. On a
  sortable column the mark shows unsorted too (`icons.sortNone`, else the theme's ⇅) and is a button —
  `<button type="button" class="dzg-sort">` at the header's end, named « Sort by {column} » (new text
  `header.sortButton` in the en / fr / ar base bundles, optional: a bundle without it names the button by the column's
  title). A click sorts as a title's click (ascending → descending → none; Shift adds). The state stays the header's
  (`aria-sort`, the precedence in its name). Keyboard: the grid stays one Tab stop; once the focus is in the part, Tab
  reaches the button, Enter or Space sorts, Escape goes back to the header; Shift+Enter on the header adds to the
  sort (Firefox does not carry Shift into a keyboard click). Checked in Chrome, Firefox and WebKit
  (`scripts/browser-1-15.mjs`, French and Arabic). A narrow header keeps it. Every other
  column: no mark until sorted, as before. An app no longer draws its own sort button nor hides the grid's mark.
  `@dzgrid/theme`: the ⇅ arrow and the button's reset (24 px target, the grid's focus ring, the resize grip's room);
  `variables.css`: an unsorted mark (this one or `icons.sortNone`) in `--dzg-sort-none-fg`. Type
  `SortButtonMessageKey`.

- **Batch editing, `editBatch()`** (`@dzgrid/dom/edit-batch`, opt-in; edit-batch.md): beside `edit()`, every gesture
  (a field, a toggle, Delete, an undo, a row) is checked and shown but kept **pending**, never sent. A paste (or a cut)
  and a fill are **saved at once** by default, one request each as without the batch (owner 2026-11-21: no « Save
  all » for them); `editBatch({ paste: 'pending', fill: 'pending' })` keeps them pending. Over a pending cell a paste
  or fill saved at once wins: `previous` the saved value, the pending change dropped and said « {n} changes
  discarded ».
  A pending cell carries `dzg-cell--unsaved` — a triangle in its inline-start top corner and a tint (`--dzg-pending-mark`,
  `--dzg-pending-bg`, theme keys `pendingMark`, `pendingBg`) — and is described « Not saved ». `batch.api(grid)`:
  `pending()` (`{ key, column, value, previous, row }`), `count`, `saveAll()` (every cell checked again, then the rows
  by `validateRow`; any local refusal sends nothing; else **one** `SaveRequest`, `origin: 'batch'`, the application's
  per-cell refusals shown as today; resolves `{ sent, refused }`), `discardAll()`, `discard(key, column?)`. Undo and
  redo across pending changes (back to the saved value: no longer pending). Kept by row key across sorting, filtering
  and a server source's pages; a row the application removes takes its changes along. `pendingChange` (`{ count }`) to
  warn before leaving: Angular `(pendingChange)` and `DzgController.batch()`, the element `dzg-pending-change`; the
  grid opens no dialog.
- **Full-row editing, `editors({ row: rowEditor })`** (`@dzgrid/dom/editors-row`, opt-in; edit-row.md): F2, Enter, a
  character or a double click opens every editable cell of the row at once (a yes/no cell a checkbox), the row outlined
  (`--dzg-row-editing-outline`, theme key `rowEditingOutline`); Tab / Shift+Tab between the fields, past the last one
  the row kept and the next opened; Enter keeps the row as one gesture (`origin: 'row'`; pending with `editBatch()`),
  Escape gives it up, a blur keeps it. Changed fields checked by their columns, then the row by
  `editors({ validateRow })`; one refusal keeps nothing (fields `aria-invalid`, the first focused with the bubble).
  Opening said « Editing row {row}, {n} fields ».
- **A list searched on the server**: column `edit: { search: (text, { signal, row, context }) => … }` (a promise, a
  list or an observable) with `editors({ search: searchEditor })` (`@dzgrid/dom/editors-search`, opt-in; editors.md
  23–29): an editable combobox asking on opening and 250 ms after the last key, the previous ask aborted, late answers
  ignored; « Searching… », « No result », « Search failed » shown and said; Down / Up, Enter, Escape, a click. No 500
  cap; `options` not checked when `search` is given.
- Texts in their own bundles `@dzgrid/dom/locales/<en|fr|ar>-forms` (`EN_FORMS`, …); the look in
  `@dzgrid/theme/forms.css`. Types: `SaveOrigin` gains `'batch'` and `'row'`, `GridEvent` gains `pendingChange`,
  `EditChecks.search` / `OptionSearch`, `RowRule`, `RowRefusal`, `PendingChange`, `SaveAllResult`, `EditBatchApi`.
  Checked in Chrome, Firefox and WebKit, French and Arabic, light and dark (`scripts/browser-1-15.mjs --only forms`).

### Sizes
- Form editing: `@dzgrid/core/edit` 3 175 → 3 238 (measured 3 232), `@dzgrid/dom/edit` 4 150 → 4 190 (4 183),
  `@dzgrid/dom/editors` 6 765 → 6 900 (6 898), `@dzgrid/angular` 8 800 → 8 830 (8 826), by the +2 % rule; new lines at
  their measure + 10 %: edit-batch 1 800 (1 628 over `/edit`), editors-row 3 200 (2 881 over `/editors`),
  editors-search 1 350 (1 200), `forms.css` 600 (513), the -forms texts 300 / 350 / 500; K.8 92 853 / 93 000.
- `@dzgrid/dom` 26 120 → 26 250 (measured 26 245 with the row seam), `@dzgrid/theme` 3 110 → 3 170 (measured 3 167), `variables.css` 1 950 → 1 970
  (measured 1 966), by the +2 % rule; K.8 92 814 / 93 000.
- The real Angular build (`example:bytes`) 103 800 → 104 000 by the +2 % rule (measured 103 979).

### Fixed (before release, independent review)
- The searching list: closing the field aborts its ask, and a search that rejects once aborted (what `fetch` does) no
  longer says « Search failed » after the field is gone.
- `editBatch()`: `saveAll()` resolves (`{ sent, refused: [] }`) when the grid is destroyed before the application
  answered, instead of never; the root's `data-dzg-pending` count is cleared when the last pending changes are
  discarded while none of their cells is on screen.

### Upgrading from 1.14.0
- Nothing to change; every addition is opt-in. **`GridEvent` gains `pendingChange`** (`{ count }`, sent only by
  `editBatch()`): an exhaustive `switch` over `GridEvent['type']` needs a case for it (accepted in `check:api`, as
  `groupByChanged` and `rowMove` before). **`SaveOrigin` gains `'batch'` and `'row'`**: a `save` that switches on
  `origin` sees them only with `editBatch()` or the row editor.
- **The base texts gain `header.sortButton`** (en / fr / ar, « Sort by {column} »): a bundle of your own may add it;
  without it the `sortMark: 'always'` button is named by the column's title.
- New entries: `@dzgrid/dom/edit-batch`, `@dzgrid/dom/editors-row`, `@dzgrid/dom/editors-search`,
  `@dzgrid/dom/locales/<en|fr|ar>-forms`, `@dzgrid/theme/forms.css`.

## [1.14.0] - 2026-11-19

Six opt-in additions from the ag-Grid gap analysis (owner 2026-11-18, « oui lance 1 à 5 », and dragging a header out to
hide it). A minor: additions only, nothing removed; every default unchanged.

### Added
- **`columns({ dragOutHides: true })`** (opt-in, owner 2026-11-18; column-move.md 22–28): a header dragged 40 px or
  more past the grid's box, on any side, shows a hide state — the light copy reads « ⊘ {column} hidden » (the
  chooser's `chooser.hidden` text, no new key), opaque and dashed, placed in the window so nothing clips it — and the
  landing bar goes; coming back cancels it; released there, the column is hidden as unticking it in the columns
  chooser does (one `column.state` patch, `columnsChanged` from the user, kept by `gridState`), said « {column}
  hidden ». Never a `hideable: false` column nor the last shown one (no hide state; releasing out does nothing);
  pinned columns the same; the mouse only, as moving. Default `false`: dragging out still does nothing.
  `@dzgrid/theme/columns.css`: `.dzg-move-ghost[data-dzg-hide]`.
- **Show a value as a share** (owner 2026-11-18 « oui lance 1 à 5 », opt-in; aggregation.md 19–24): `ColumnDef.showAs:
  'percentOfTotal' | 'percentOfGroup'` with `showAs({ digits })` from the new entry `@dzgrid/dom/show-as`. The total is
  the column's sum over the rows the filters and the search keep (every page, every group, edits at once); a group row
  shows its sum's share (`percentOfGroup`: of the group above it), the grand total and the totals row 100 %; written by
  `Intl` in the grid's language and digits, isolated left to right. Screen, find, print and the narrow screen's lines
  say the share; **the value stays the data**: sort, filters, editing, the clipboard and **CSV / Excel files write the
  value** (decided: a file is data a spreadsheet recomputes). Server rows: the value and `unsupported-combination`.
  Without the feature: `missing-feature` (as `wrap` without `autoHeight()`).
- **A long-text editor** (opt-in; editors.md 18–22): `edit: { editor: 'textarea' }` with `editors({ textarea:
  textareaEditor })` from the new entry `@dzgrid/dom/editors-textarea`. A multi-line box over the cell, growing to
  `--dzg-textarea-max-block` (12em), upward near the view's bottom; **Enter** (Shift, Alt) inserts a line,
  **Ctrl/Cmd+Enter** keeps (the block's bulk edit with `fill()`), Tab keeps and moves, Escape gives up; `dir="auto"`,
  named as any field. Without it: the one-line field and `missing-feature`.
- **Excel title and footer rows** (opt-in; xlsx-export.md 6–11): `xlsx: { title, subtitle, footer }` — a text, texts
  one row each, or a function of the export `({ rows, scope, query, now, ctx })`. Rows merged across the table, the
  title bold 14 pt, the others italic, an empty row between them and the table; the filter buttons, the
  `_FilterDatabase` name and the frozen panes stay on the table (the title frozen with the header). A bad value or a
  function that throws: left out, `invalid-setting` (the error reported). Absent: the same bytes. Types `XlsxText`,
  `XlsxTextContext` (`@dzgrid/core/xlsx`, re-exported by `@dzgrid/dom/export`).
- **Ticking a group ticks its rows** (opt-in; row-grouping.md 25–29): `groupSelect()` from the new entry
  `@dzgrid/dom/group-select`, beside `grouping()` with checkbox selection. A group row's box (a checkbox named by its
  label) is ticked, unticked or `mixed` from every row under it (open or closed, after the filters); a click on it or
  Space on the group row ticks them all, or unticks them; under « all » it adds or removes exceptions. Groups from a
  server: the rows held; a group never opened shows its box `aria-disabled`.
- **Row height by a function** (opt-in; virtual-scroll.md « Row height by a function » 1–6): `rowHeight: (row) =>
  number` with `rowHeights()` from the new entry `@dzgrid/dom/row-heights` (Angular `[rowHeight]` takes it too). Asked
  once per row key, again when its data changes, on `refresh()`, a new density or text size, or a new function;
  scaled with the text size, held to 24…1 000 (a bad answer: the density's height, `invalid-setting`; a throw:
  reported). Exact scrolling (running totals, binary search); detail panels keep theirs; pinned rows keep the
  density's; with `autoHeight()` the function wins. Without the feature: `missing-feature`. Measured on 100 000 rows
  (Chrome / Firefox / WebKit): first paint 50 / 82 / 71 ms (one height: 34 / 60 / 58), a new function 31 / 39 / 35 ms,
  scroll frames p95 18.3 / 18 / 18 ms as with one height (virtual-scroll.md « Row height by a function » 6).

### Fixed (before release, independent review)
- `showAs`: a pinned row (not counted in the total) printed blank in the share column; it prints its value, as the screen
  shows it.
- `groupSelect()` under a selection rule (`rules()`): a group whose rows were all ticked except those the rule refuses
  stayed « partly ticked », and its box could never untick them; it now reads ticked, as the header box does, and its
  click unticks them.

### Changed
- `api.refresh()` lays the rows out again (no data asked): a `rowHeights()` function is asked again for every row.

### Upgrading from 1.13.0
- Nothing to change. **`GridSettings.rowHeight` (Angular `[rowHeight]`) may now be a function** `(row) => number`: code
  that reads the setting back and assumed a number should check `typeof` (accepted in `check:api`, owner « AA »). The
  function needs `rowHeights()` (`@dzgrid/dom/row-heights`); without it, the density's height and `missing-feature`.
- Everything else is opt-in: `columns({ dragOutHides: true })`, `showAs` with `showAs()`, `edit: { editor: 'textarea' }`
  with `editors({ textarea: textareaEditor })`, `xlsx: { title, subtitle, footer }`, `groupSelect()`. Four new entries:
  `@dzgrid/dom/show-as`, `@dzgrid/dom/editors-textarea`, `@dzgrid/dom/group-select`, `@dzgrid/dom/row-heights`.
- `api.refresh()` also lays the rows out again (no request; it asks a row height function again).
- Size lines (owner « A », « AA »): `@dzgrid/dom/columns` 4 250 → 4 500, `@dzgrid/core/xlsx` 7 150 → 7 350; by the +2 %
  rule `@dzgrid/dom` 26 000 → 26 120, `/editors` 6 765, `/find` 2 690, the xlsx chunk 1 122, `columns.css` 1 290; new
  lines for the four entries. K.8 under 93 000.

## [1.13.0] - 2026-11-16

The columns panel looks finished, and a narrow column keeps its title (owner 2026-11-15, « pas du tout stylé, c'est
moche », seen in a real app in dark mode with Tailwind 3's preflight; docs/behaviors/presentation-settings.md 42–43).
Prepared as 1.12.1, never published: renumbered 1.13.0 (owner 2026-11-15, « mettre tout en 1.13.0 ») with four fixes
found by the owner's app (presentation-settings.md 44–47). Then, still unpublished, the options that retire the owner's
app's last patches on the grid's internal classes (owner 2026-11-16, « A, monte à 93 000 »). A minor: additions only,
nothing removed.

### Added
- **`focusVisible: 'keyboard'`** (a grid setting, live; Angular `[focusVisible]`, `<dz-grid focus-visible>`): after a
  press of the pointer in the grid, the focused cell, header cell or detail panel shows no ring, no inner line and no
  tint; any key — or the focus coming back from outside the grid — brings them back (presentation-settings.md 48). The
  grid notes the last gesture on its root (`data-dzg-ring`), so it works in Firefox too. Default `'always'`: as before.
- **`headers: 'none'`**: the header rows kept for screen readers, never shown and never reached by the keys (ArrowUp
  from the first row stays; Tab enters on a cell) — for a grid in a detail panel (hidden-headers.md 8).
- **`ColumnDef.keyboard: false`**: the arrows, Home and End jump over the column, in the header and the body, and Tab
  enters past it; a click still reaches it and it can hold content (reading-keyboard.md).
- **`nestedGrid({ arrows: 'rows' })`**: the arrows go through a panel's grid as rows of the outer list — Down from the
  row above an open panel to the inner grid's first row (same column, else its first one the keys take), Up from its
  first row back, Down from its last row to the row after the panel, Up from there to its last row
  (master-detail.md). Its code is a small chunk (`detail/through.js`) loaded with the first panel that wants it.
- **`nestedGrid({ inlineScroll: 'master' })`**: a panel's grid with no sideways scrollbar of its own, moved with the
  outer grid's horizontal scroll (a sideways wheel over it, a key in it and the browser bringing one of its cells into
  view — Tab, find in the page, `scrollIntoView` — move the outer grid) — for inner columns that follow the master's
  (master-detail.md); the wheel reaches the outer grid wherever the inner grid sits in the panel (inside a component too).
- **Both for an Angular detail grid**: `<dz-grid [dzgNested]="cell()" dzgNestedArrows="rows" dzgNestedInlineScroll="master">`
  (new inputs, read when the inner grid is made) — the arrows and the sideways follow as `nestedGrid`'s. Their seam, for
  any host making its own grid in a panel: the detail context's `adopt(grid, { arrows, inlineScroll })` (master-detail.md).
- **`--dzg-detail-inset`** (theme key `detailInset`): a detail panel's content inset at its inline start (default
  `.5rem`); with `--dzg-detail-line: none` and no frame on the inner grid, its first column sits under the master's.
- `ColumnDef.filterButton: false`: no filter button (funnel) in that column's header and no room kept for it (nor its
  80 px floor) — for a header part that offers the filter itself (its `filter` context). The filter stays reachable
  (Alt+ArrowDown on the header, the column menu, the floating row); the header still says when it is filtered.
- `--dzg-panel-search-placeholder`: the columns panel's search placeholder colour (default `--tz-fg-muted`, 4.5:1 on the
  field in light and dark), now held against a page's own placeholder rule (Tailwind 3's preflight, an app's
  `placeholder:` utility), which made it 4.18:1 light and 1.76:1 dark in a real app.

### Fixed
- A header part (`ui.header`) fills its header cell whatever the alignment; before, only with `headerAlign` set (or a
  number column) — with none it stayed as narrow as its content.
- Ctrl/Cmd+Home and Ctrl/Cmd+End landed on a `keyboard: false` column (the first or last one), and ArrowRight or
  ArrowDown from the select-all box on a first such column: every key that moves the focus now skips them, in the
  header and the body, both directions (reading-keyboard.md).
- Enter (or F2) pressed in the same frame as an arrow key on the headers went to the previous header and sorted the
  new column instead of entering its part's input: the pending paint is now done first and the key read on the header
  the focus moved to. Enter still sorts a header whose part takes no focus.

### Changed
- **The columns panel's default look** (`columns-panel.css`, `dock.css`, both copies; light and dark, both directions,
  with or without a page's reset): each box and its name on one line (centred), rows a compact `2rem` with a hover tint;
  the search one field — a magnifier, the text as placeholder and accessible name (no label floating above an empty box);
  a column that cannot be hidden shows a muted lock **in its box's place** (the box kept, still focused and announced as
  unavailable); the footer's « Show all » and « Reset » follow the grid's button variables (`--dzg-button-*`), after a
  separator; edges and separators drawn so a reset's `border-width: 0` cannot erase them. Docked: the head's title, then
  « Collapse », « Place », « Close » as square buttons of one glyph size, each with a tooltip equal to its name; the
  dock's focus ring on its own parts (a panel inside draws its own).
- New variables (defaults = the new look): `--dzg-panel-border`, `--dzg-panel-padding`, `--dzg-panel-gap`,
  `--dzg-panel-row-height`, `--dzg-panel-hover-bg`, `--dzg-panel-title-font-size`, `--dzg-panel-title-font-weight`
  (`--dzg-panel-bg` as before). The theming guide's table lists them.
- **A narrow header keeps its title**: a header with a filter button narrower than 6.5rem shows its title first — at
  least two letters and « … » at the 80 px floor. There the app's unsorted mark (`icons.sortNone`) is not drawn, and the
  filter button of a column that is not filtered takes no room until the header is hovered or holds the focus (still
  reached by the keyboard, named as before); a sorted mark and a filtered column's funnel always show. Auto-size still
  measures the whole title; the 80 px floor is unchanged.

### Upgrading from 1.12.0
- Nothing to change (an app that set `headerAlign: 'start'` only to make its header part fill the cell can drop it; one with its own search box in the header can add `filterButton: false`). An app that patched the grid's classes for the focus ring after a click, a detail grid's header row, its keys or its sideways scrollbar can use `focusVisible: 'keyboard'`, `headers: 'none'`, `keyboard: false`, `nestedGrid({ arrows: 'rows', inlineScroll: 'master' })` (Angular: `dzgNestedArrows="rows" dzgNestedInlineScroll="master"` beside `[dzgNested]`) and `--dzg-detail-inset` instead.
- Size lines (owner 2026-11-16, « A, monte à 93 000 »): the audit screen (K.8) 92 000 → 93 000 (measured 92 378); by
  the +2 % rule `@dzgrid/dom` 25 700 → 26 000, `@dzgrid/dom/detail` 4 200 → 4 360 (with the Angular detail options), `@dzgrid/theme` 3 050 → 3 110,
  `variables.css` 1 938 → 1 950, `@dzgrid/dom/theme` 2 530 → 2 550, `@dzgrid/dom/print` 1 710 → 1 720; a new line for
  the lazy chunk `@dzgrid/dom/detail: through (lazy)`, 1 400 (its measure + 10 %); the real Angular example 103 150 → 103 650 (measured 103 593); `@dzgrid/angular` 8 650 → 8 800 (measured 8 790: the two detail inputs). What you will see: the panel's new look; the search box's label is now its placeholder and
  `aria-label`; narrow filterable headers show their title and reveal the filter button on hover or focus.

## [1.12.0] - 2026-11-13

Every look a choice (owner 2026-11-13, « toujours laisser le choix »): a sensible default and a variable for each.
The grid's classes, pseudo-elements and `data-*` marks are internal (owner B): style through the variables, the
`theme` keys and the settings; the theming guide's table now lists every variable the sheets read (a test keeps it
complete, English and French).

### Upgrading from 1.11.0
- **To fetch the data again, call `reload()`** (new): `grid.api.reload()`, Angular's `ctrl.reload()`, `<dz-grid>`'s
  `el.reload()`. `refresh()` only paints again and sends no request — an application that called it after a save kept
  the old rows. Angular's `ctrl.refresh({})` still asks again (it is what `reload()` does); nothing is removed.
- `autoColumns()` takes the columns' type as a second, optional type argument (`autoColumns<Row, DzgColumnDef<Row>>`),
  so Angular columns with a component in `ui.cell` need no cast; without it, the columns are `ColumnDef<Row>[]` as
  before (owner 2026-11-13, accepted in `check:api`).
- **What you will see without changing anything**: filter boxes have a discreet edge in light mode (an outline;
  `--dzg-input-border: none` removes it); a column with a filter button and no `minWidth` is at least 80 px wide, an
  explicit `width` under 80 included (add `minWidth` to keep it narrower); the tooltip's text is the cells' size, and
  with `variables.css` loaded it has an arrow and sits 6 px further from its cell (`--dzg-tooltip-arrow-size: 0` gives
  the old place back); the last displayed row and the last column carry `data-last-row` / `data-last-col` (their lines
  by default are today's — not a promised hook: style them through `--dzg-last-row-line`, `--dzg-last-column-line`).
- Size lines raised to the measures (owner 2026-11-13): `@dzgrid/dom` 25 200, `@dzgrid/theme` 3 050, `/filters`
  12 200, `/filters-base` 12 150, `menu.css` 800, `variables.css` 1 900 (the last two beyond the +2 % rule).
- **The five corrections** (owner 2026-11-13, before publishing):
  - A header's title sent to the column's end under a reset: fixed in the grid's own layout and `columns.css`, for the
    layered and the unlayered sheets alike. Nothing to change: a header looks as before.
  - **New opt-in sheet `@dzgrid/theme/buttons.css`** (`buttons.unlayered.css` with the unlayered copies), after
    `variables.css`: the popups' buttons' looks as variables. Without it nothing changes.
  - **The set filter's popup grows with its longest value** (up to `min(32rem, 90vw)`; `--dzg-set-list-max-width`
    sets it, `--dzg-set-list-max-width: 14rem` gives the old width back).
  - Wanted the old « everything white on hover » look? `data-dzg-row-fg="force"` on the grid's host (with
    `--dzg-row-hover-fg` / `--dzg-row-selected-fg`). Without it, content with its own colour keeps it, as in 1.12.0.
  - **The pager's buttons apart from the popups' buttons** (owner 2026-11-13, « oui ajoute-les »): the pager's
    buttons and its rows-per-page select no longer read `--dzg-button-*` (1.9.0's `--dzg-button-bg` and `-border`
    included) — a popup's Clear drawn as a link left the pager borderless. An app that styled the pager through them
    sets `--dzg-pager-button-*` / `--dzg-pager-select-*` instead, with the new `@dzgrid/theme/pager.css` loaded
    (where the pager's variables live). Only the text size is shared: `--dzg-pager-button-font-size` falls back on
    `--dzg-button-font-size`.
  - Size lines: the audit screen (K.8) 91 000 → 92 000 (owner 2026-11-13, « tu peux augmenter »; measured 91 037: the
    header fix in the base); +2 % rule: `/filters` 12 250, `/filters-base` 12 200, `columns.css` 1 224, `variables.css`
    1 938, `@dzgrid/dom/theme` 2 499, the real Angular example 102 150; `buttons.css` new at 500, `pager.css` new at 760.

### Rich tooltips → `@dztooltip` (owner 2026-11-14, « ok partout »)
- The tones, placements, shapes, animations (`morph` among them), tooltips anywhere in the page and the popovers built
  for this release moved, before it was published, to their own packages: **DzTooltip** (`@dztooltip/core`,
  `@dztooltip/angular`, `@dztooltip/theme`, and `@dztooltip/dzgrid`, the bridge:
  `features: [dzTooltips({ … })]`). DzGrid ships none of `@dzgrid/dom/tooltip`, `/popover`, `@dzgrid/angular/tooltip`,
  `/popover`, `@dzgrid/theme/tooltips.css` — they were never published.

### Added — a column's tooltip in one line, and the tooltip seam (owner 2026-11-14)
- **A column's tooltip without a function**: `tooltip: true` (the cell's text as displayed — dates, numbers,
  translated values), `tooltip: { when: 'truncated' }` (only while the cell's text is cut), `tooltip: false` (none,
  whatever the grid says), and options `{ text, when, delayMs, content }` — `text` left out meaning the displayed text,
  `delayMs` the column's own hover delay, `content(value, row, context)` the cell's own answer laid over the options. A
  function may return such options too. The grid's `tooltips: { cells }`: `false` silences every column's tooltip,
  `'truncated'` gives every column that says nothing its cut text. `headerTooltip` takes words or options (`{ text }`).
  Keyboard focus on the cell opens it at once, as before.
- **A look the grid leaves to a feature**: a column's `tone`, `placement`, `animation`, `shape`, `style`, `maxWidth`
  and `html` are drawn by a feature that takes the tooltips over (DzTooltip's bridge); without one the grid shows the
  words (HTML: its `text`, or nothing) and tells it once (`missing-feature`, `columns[i].tooltip` / `.headerTooltip`).
- **The tooltip seam** (`FeatureHandle.tooltips`, types `TooltipSeam`, `TooltipShow`, `TipFor` in `@dzgrid/dom`): the
  grid still decides when (delay, keyboard, Escape, a press, a scroll) and what (the words, a failed save's reason, a
  part, `aria-describedby`); the feature shows and hides the grid's tooltip element, may answer a target first, refuse a
  show at the end of its delay, and clean a column's HTML. Sheet `tooltips.md` 10–13.
- Types (owner « A », accepted in `check:api`): `ColumnDef.tooltip` is now `function | boolean | ColumnTooltip<T, V>`
  and `headerTooltip` `string | TooltipSpec` (inputs that accept more; code that *calls* `def.tooltip` must check it is
  a function); new `ColumnTooltip`, `TooltipSpec`, `TooltipPlacement` in `@dzgrid/core`.
- Size lines: `@dzgrid/dom` 25 200 → 25 700 (measured 25 653: the column's options, the seam, the drop of a waiting
  show); K.8 measured 91 831 under its 92 000.

### Added — the pager's icons (owner 2026-11-14)
- **`icons: { pagerFirst, pagerPrevious, pagerNext, pagerLast }`** (with `theming()`): the pager's « « ‹ › » » marks
  as your own SVG icons, cleaned and refused like the other icons. Each is drawn only when given (the others keep
  their character), in the pager button's colour (dimmed on a button that cannot act), at its text size or
  `--dzg-icon-size`, and mirrored in right to left as the characters are (draw them for left to right). The buttons'
  names (« First page », …) do not change.
- Size lines: `@dzgrid/dom/theme` 2 499 → 2 530 (measured 2 513 once the rich tooltips left: the four keys); the rules that draw them are
  `pagination()`'s own CSS (`@dzgrid/dom/pagination` measured 3 366 under its 3 450); K.8 measured 91 873 under its 92 000; the real Angular example 102 700 → 103 000 (+0.3 %, measured 102 965).

### Added — the pager buttons' edges (owner 2026-11-14, « oui »)
- `--dzg-pager-button-disabled-border` (a button that cannot act; default the button's `--dzg-pager-button-border`, as
  today), `--dzg-pager-button-hover-border` and `--dzg-pager-button-active-border` (unset: no change; pressed falls back
  on hover), in `pager.css` (both copies). The rows-per-page select is never disabled: no variable for that state.
- Size line: `pager.css` 760 → 775 (+2 %, measured 767).

### Fixed
- **A tooltip waiting for its delay never appears late** (owner 2026-11-14, « oui »): a press on a cell or a header,
  Escape, or the focus leaving the grid now drop a cell's or a header's show still waiting; a touch alone never shows
  one. Nothing to change.
- **A keyboard-focused Retry button keeps its focus ring**: its rule had lost its body and ran into the pagination
  footer's, so a focused Retry took the strip's padding, edge and colours.
- **A header's title stays at its start under a page's reset** (seen with Tailwind 3's preflight and the unlayered
  copies): a column with a filter button (or the column menu's ⋮) showed its title, its sort mark and its funnel at the
  column's end. The preflight's `button { margin: 0 }` took the margin that pushed the buttons to the end, and the cell's
  end packing (1.11.0's fix for narrow columns) then moved everything there. The buttons are now pushed by an empty item
  that grows, a size no common reset touches, in the filters' layout and `columns.css` (both copies); checked in
  Chrome, Firefox and WebKit, start- and end-aligned columns, left to right and Arabic, with and without the reset.
- **An app's icon is never clipped nor overdrawn** by the grid's own mark, with the `*.unlayered.css` copies too (under
  an unlayered reset such as Tailwind 3's preflight the funnel was clipped and shrunk, the ⋮ and the submenu arrow cut
  to the default shapes): each default mark is drawn only where no icon replaces it.

- **The filter button and the resize grip no longer overlap.** A page's reset (`* { margin: 0 }`: Starlight,
  Tailwind's preflight) took away the gap between them, so a click on the funnel started a resize; the gap is now a
  size, which no reset touches, and the header's buttons sit over the grip. A column narrower than its header's
  content cuts at its title's side, never the gap.
- **A column with a filter button is never narrower than 80 px** (owner 2026-11-12) when it has no `minWidth` of its
  own: the button, the grip and the start of the title fit side by side. A `minWidth` you give wins, smaller too; a
  `width` under 80 alone is raised to 80 (add `minWidth` to keep it).


### Added
- **`reload()`** on the grid's api, `DzgController` and `<dz-grid>`: asks the data again (on a server, the page or the
  window's blocks, the rows shown kept meanwhile, filters, sort, page and selection unchanged; on given rows, nothing to
  fetch — the rows are worked out again and painted). The documentation of `refresh()` now says it only paints.
- `autoColumns<T, C>()`: the column type a wrapper uses (`DzgColumnDef<T>`), for `override`, `merge`, `add` and the
  result.
- `icons.sortNone`: a mark on sortable unsorted columns (decorative; `aria-sort` unchanged).
- The tooltip says its side (`data-side`) and, with `variables.css`, has an arrow toward its cell's middle, mirrored
  in right to left, `--dzg-tooltip-arrow-size` (`0`: none) and `--dzg-tooltip-arrow-color`.
- The grid marks the last displayed row and the last column's cells (through scroll, sort, filter, hidden, moved and
  pinned columns): `--dzg-last-row-line`, `--dzg-last-column-line`, `--dzg-header-separator-end`.
- Variables (each a `theme` key, defaults today's look, in `variables.css`): `--dzg-row-hover-fg`,
  `--dzg-row-selected-fg`, `--dzg-row-active-fg` (content with its own colour keeps it); `--dzg-column-separator`,
  `-size`, `-height` (a short centred divider between columns); `--dzg-header-padding-inline`,
  `--dzg-header-button-fg`, `--dzg-header-button-active-fg`, `--dzg-header-group-line`, `--dzg-sort-fg`;
  `--dzg-input-fg`, `--dzg-input-radius`, `--dzg-button-fg`, `--dzg-button-radius`; `--dzg-popup-radius`,
  `--dzg-popup-border`, `--dzg-popup-padding`, `--dzg-option-selected-bg`; the tooltip's font size, family, weight,
  line height, max width, paddings, radius, white space (`pre-line` keeps line breaks); `--dzg-overlay-fg`,
  `--dzg-overlay-bg`, `--dzg-footer-fg`, `--dzg-footer-bg`.

- **The pagination bar, every look a variable** (owner 2026-11-13, « donne la possibilité de styler la pagination »;
  presentation-settings.md 39–40), in the **new opt-in sheet `@dzgrid/theme/pager.css`** (`pager.unlayered.css` with the
  unlayered copies, after `variables.css`), each default today's look: the strip (the status
  bar's too) `--dzg-footer-line`, `-padding-block`, `-padding-inline`, `-height`, `-gap`, `-font-size`, `-justify`,
  `-align`; the pager's place `--dzg-pager-margin-inline-start` (`auto`); the texts `--dzg-pager-count-*`, `-page-*`,
  `-label-*`, `-selected-*` (each `-fg`, `-font-weight`, `-font-size`); the buttons `--dzg-pager-button-bg`, `-fg`,
  `-border`, `-radius`, `-padding-inline`, `-size`, `-font-size`, `-font-weight`, `-hover-bg`, `-hover-fg`,
  `-active-bg`, `-disabled-fg`, `-disabled-bg`; the rows-per-page select `--dzg-pager-select-bg`, `-fg`, `-border`,
  `-radius`, `-padding-inline`, `-height`, `-font-size`, `-font-weight` (each falling back on the pager button's; Safari
  keeps its native select's corners, padding and height, as today); the
  ring `--dzg-pager-focus-ring` (unset: the browser's). CSS variables only, not `theme` keys. The select's arrow stays
  the browser's (in its text colour); which parts show and in which order: `pagination({ footer })`.
- `--dzg-button-font-size` (`theme.buttonFontSize`): the popups' buttons' and Retry's text size (`1em`, today's).
- **The set filter's popup as wide as its longest value** (owner 2026-11-13): measured on the whole list at the opening
  and when values arrive (every value written into one hidden copy of a label and read once, no row per value: the list stays windowed), never while a search
  narrows it (the popup does not jump), between `--dzg-set-list-min-width` (14rem) and `--dzg-set-list-max-width`
  (`min(32rem, 90vw)`); a longer value keeps its ellipsis and its full text as its title; inside the window, right to
  left and Arabic alike. Option rows painted by an app's part keep today's width.
- **`--dzg-sort-none-fg`**: the unsorted mark's own colour (`icons.sortNone`), the sorted one's by default — grey the
  unsorted mark, keep the accent on the sort.
- **`@dzgrid/theme/buttons.css`**: every look of the popups' buttons (a filter's Clear and Apply, add / remove a
  condition, the period shortcuts, Retry; the pager apart, above) a variable: `--dzg-button-font-weight`,
  `--dzg-button-padding-inline`, `--dzg-button-height`, `--dzg-button-hover-bg`, `--dzg-button-hover-fg`,
  `--dzg-button-active-bg`, and for the primary one (Apply) `--dzg-button-primary-bg`, `-fg`, `-border`, `-hover-bg`,
  `-hover-fg`, `-active-bg`; defaults today's look (no hover or press look until you set one).
- **A hovered or selected row's text forced, opt-in**: `data-dzg-row-fg="force"` on the grid's host or an ancestor
  makes everything in such a row take the row's text colour, an app's coloured mark included (light and dark).
  `--dzg-row-state-fg` (written on a hovered, focused or selected row: the colour you gave its text) lets a cell part
  follow without the switch: `color: var(--dzg-row-state-fg, <its own>)`.
- The `theme` keys of these variables (`sortNoneFg`, `buttonFontWeight` … `buttonPrimaryActiveBg`, `setListMinWidth`,
  `setListMaxWidth`).
- `ColumnModel.floor()` and `ColumnModel.minOf()` in `@dzgrid/core` (optional in the type): the smallest width a
  column's header needs, and the minimum in force.
- Each feature's layout CSS is exported from its entry (`FILTERS_CSS`, `TREE_CSS`…), for `injectStyles: false`; the
  theme key `columnHoverBg`.

- (Review 1.12.0) A tooltip near the window's bottom edge now counts its arrow: it goes above its cell instead of
  overflowing the window by the arrow's size. Angular's `ctrl.reload()` is the grid's own `api.reload()` (as the
  element's).

### Changed (looks decided by the owner)
- Filter boxes: a discreet edge in light mode (`--tz-fg-muted` 75 % into the surface, 3:1 at least), drawn as an
  outline a page's reset cannot erase; `--dzg-input-border: none` takes it away; dark mode unchanged.
- The tooltip's text is the cells' size (was 0.875 em); with `variables.css` it sits 6 px further from its cell (its arrow).

## [1.11.0] - 2026-11-10

A minor (owner 2026-11-10: « il n'y a plus de 1.10.1, il y a que 1.11 »): seven defects found while writing the
documentation site (« A » for the first four, « C » for the last three), and what a check of the component against
the grid found missing — Angular's `[motion]` input, an output for every grid event, a warning for an edit option no
feature reads. Nothing of 1.10.0 is removed (`npm run check:api`, now over every published entry, and the
1.10.0 tarballs compared: only `LAYOUT_CSS`'s longer literal, accepted by the owner).

### Upgrading from 1.10.0
- **The grid's root now fills its container whatever its row count**: a grid with few rows in a host with a height (a
  fixed one, a flex column, a share of one) is as tall as the host, no longer as tall as its rows; a host with a height
  but no flex column is filled too (it used to make the grid grow with its rows and tell `unbounded-viewport`).
- **The root's border is inside its height** (`box-sizing: border-box`): an app that sizes `.dzg` itself
  (`dz-grid > .dzg { block-size: 360px }`) gets 360 px in all, 2 px less than before.
- **`<dz-grid>` (the Web Component) carries a `data-dzg-host` attribute** once connected, and is `display: contents`
  under any parent, a flex or grid one too (it stayed a block there): a page that wants the element as a box of its
  own styles its `display` (any page rule wins). Angular's host is unchanged (`display: contents` inline).
- **`LAYOUT_CSS` (`@dzgrid/dom`) is a longer literal**: its type is the string itself; code that typed a variable as
  `typeof LAYOUT_CSS` and assigned the 1.10.0 text to it must widen it to `string`.
- **A wrapped title cut at its `maxLines` cap sits at the start of its cell**, even in a number column (the titles that
  fit keep their alignment): see Fixed.

### Added
- **Angular: `[motion]`** (`false`: no motion, as `createGrid`'s `motion`; live). The only setting of `createGrid`
  without an input of its own (`onEvent` aside: the outputs are its place).
- **Angular: an output for every grid event**, of the event's name: `(sortChanged)`, `(filterChanged)`,
  `(quickChanged)`, `(pageChanged)`, `(columnsChanged)`, `(columnResized)`, `(pinnedChanged)`, `(focusChanged)`,
  `(modelUpdated)`, `(firstDataRendered)`, `(selectionRefused)`, `(editingStarted)`, `(editingStopped)`,
  `(editStates)`, `(stateRestored)`, `(groupByChanged)`, `(exportRequested)`, `(exportFinished)`, `(exportRefused)`
  (19; before, only `(gridEvent)` carried them). A test fails if a setting or an event is added to the grid without its
  input or output.
- **A column's `editable`, `validate` or `edit` with none of `edit()`, `fill()`, `range()`** is told: one
  `missing-feature` warning (detail `edit`) at the first such column. The column stayed read-only without a word.

### Fixed
- **A grid with few rows did not fill its flex-column host** (the guide said it did): the root had no `flex-grow`. The
  layout sheet now gives it `flex: 1 1 auto`, `block-size: 100%` and `box-sizing: border-box` (virtual-scroll.md « The
  grid's height comes from its container »). Checked in Chrome, Firefox and WebKit with 3 and 10 000 rows, a fixed
  height, a flex column and a share of one, through `createGrid`, Angular's host and the Web Component.
- **`<dz-grid>` (`@dzgrid/element`) placed directly in a flex host stayed a block** (a flex parent makes an unknown
  element a block, so the « still inline » check never gave it `display: contents`) and its grid did not fill the
  height. The element now marks itself `data-dzg-host` and the layout sheet's zero-specificity
  `:where([data-dzg-host]) { display: contents }` applies, under any parent; a page rule on the element still wins
  (web-component.md 13).
- **A build from the repo's sources dropped `import '@dzgrid/element/define'`**: the source manifest's `sideEffects`
  named `./define.js`, not `./src/define.ts`. The source now names its own file and the build writes the built one
  (`./define.js`, as published before); a published manifest whose `sideEffects` name `src/` is refused.
- **The guide said `@dzgrid/dom/filters-base` gives « the same functions »**: it gives a day or instant column no
  filter (no button) and one `missing-feature` warning. The guide and the site's getting-started page say so, and that
  day filters come from `@dzgrid/dom/filters` (or `filters-base` with `loadDates`).
- **Something not a feature in `features` made `createGrid` throw a TypeError** (JavaScript callers; typed code cannot
  write it): `pivot()` from `@dzgrid/dom/pivot` (grouping's companion, `grouping({ pivot })`), a factory not called,
  `null`, another export's result. Each is now one `invalid-setting` warning at `features[i]` (detail: the value's
  `typeof`, never its content) and is skipped; the real features beside it work. One feature given alone, not in a
  list, is taken as a list.
- **A wrapped title cut at its `maxLines` cap showed no « … » in Chrome** when the column's title sits at the end (a
  number column) or centred in right-to-left text: Chrome draws that line's « … » past the label's edge. A title cut at
  the cap now says `data-hclamp` on its header cell and its label is set at the start (inline, so a host loading
  `WRAPPED_HEADERS_CSS` itself gets it too); the « … » shows in Chrome, Firefox and WebKit, left to right and right to
  left. Known from the copies the row's height is already measured on: no layout added (header-wrap.md 11). The
  known limit `header-wrap.md` noted in 1.10.0 is gone.

### Tooling
- **`npm run check:types`** (in `gate:step` and `release:check`): the declarations npm receives compile, as an app's
  compiler reads them (`skipLibCheck` off, `@dzgrid/*` from the built packages). Found before publishing: the Angular
  package's `.d.ts` named a type parameter declared nowhere (`T_1`, the inferred type of `(modelUpdated)`), which would
  have failed every app's build; that output is now typed by hand.
- **`npm run check:api` guards every published entry.** The baselines (`api/*.api.txt`) had no section for entries
  published after they were written — 7 of `@dzgrid/core` (`grouping`, `pivot`, `dock`, `compare`, `totals`,
  `import`, `row-gaps`) and 36 of `@dzgrid/dom` (28 French and Arabic locale bundles, `statusbar`, `row-numbers`,
  `row-gaps`, `fresh-rows` and four English bundles) — and missed four inputs of the Angular component (`headers`,
  `headerHeight`, `theme`, `icons`), so nothing guarded them. The baselines now hold the whole published surface, and
  `@dzgrid/theme`'s stylesheet entries as sections without exports (`api/dzgrid-theme.api.txt`, new); a test fails when
  an entry of a package's exports map has no section, or an input, model or output of the component is not recorded
  (owner 2026-11-10: « baseline extended to every published entry »).

## [1.10.0] - 2026-11-10

A minor: nothing of 1.9.0 is removed (`npm run check:api`). The owner's answers of 2026-11-10 to the presentation review
(rows 1.4, 1.5, 1.8, 5.7, 6.5): group rows apart from the column headers, the filter row's own height, columns fitted
at load, titles on several lines, the column under the pointer.

### Upgrading from 1.9.0
- **A boolean column shows Yes / No in the grid's language** (Oui / Non, نعم / لا) instead of `true` / `false`: the
  cell, print, the set filter's labels, files written « as displayed », group rows; quick search now finds the word.
  The data paths keep `true` / `false` (default CSV, the clipboard, Excel's real boolean, default JSON). The words are
  `cell.yes` / `cell.no`, now in the base bundles too; an app's own bundle without them keeps `true` / `false`; a
  column's `codec: booleanCodecWith(labels)` still wins. Tests that read « true » in a boolean cell need the new word.
- **`EN`, `FR`, `AR` carry two more keys** (`cell.yes`, `cell.no`; optional in `GridMessages`): code that compares a
  bundle's keys with `MESSAGE_KEYS` sees them.
- **`GridSettings.headerHeight` is `number | HeaderHeights`** (and Angular's `[headerHeight]` input with it): code that
  only sets it has nothing to do; code that reads it back as a number (`settings.headerHeight + 8`) must narrow it first.
- **A column header stretched over empty group cells** (`spans()` with column groups) now reaches the bottom of the
  column headers' row when that row grew (vertical titles, wrapped titles); before, it stopped at `headerHeight`. The
  spans' sticky labels sit under the grown row too.
- Every new feature is off until the app asks for it (`headerHeight: { columns, groups }`, `filters({ rowHeight })`,
  `columns({ fitOnLoad })`, `wrappedHeaders()`, `columnHover()`).

### Added
- **Group rows apart from the column headers**: `headerHeight: { columns: 70, groups: 30 }` (a number keeps its meaning:
  every header row). Each member checked as `rowHeight` (24–1 000, text-zoom scaled), told at
  `settings.headerHeight.columns` / `.groups`; live. Angular `[headerHeight]` takes the object; the element's
  `header-height` attribute stays a number. New type `HeaderHeights` (`@dzgrid/dom`).
- **The filter row's own height**: `filters({ rowHeight })` (same rule; told at `features.filters.rowHeight`).
- **Columns fitted to their content at load**: `columns({ fitOnLoad: 'content' })` — once, at the first rows shown (the
  first page on a server); flexible columns, `resizable: false` ones and widths already set are left alone; not again on
  data changes. `ColumnsApi.fitContent()` again on the app's call, never over a width the user set.
- **Titles on several lines**: column `headerWrap: true` with `wrappedHeaders({ maxLines })` from
  `@dzgrid/dom/wrapped-headers`; the column headers' row grows to the tallest title (the taller of it and `headerHeight`,
  and of vertical titles). Fitting such a column takes its cells and the title's longest word.
- **Column under the pointer**: `columnHover()` from `@dzgrid/dom/column-hover` — `data-hover-col` on the root,
  `data-col-hover` on the column's cells, tinted by `--dzg-column-hover-bg` (unset: nothing drawn); mouse and pen only.

### Decided
- **K.8 line 90 000 → 91 000 B gz** (owner 2026-11-10, « augmente la limite »: the translated yes / no words in the base;
  measured 90 077). Every other size line still moves by +2 % at most (DOM base 24 550 → 24 750, core/detail 1 170,
  dom/columns 4 250).
- **The grid's height always comes from its container, never from its rows** (owner): no « as tall as its rows » mode
  (review row 1.6, won't do) — a page that jumps when a filter changes the count is worse. `virtual-scroll.md`, the guide.
- Multiple sheets in one grid: parked (owner: too heavy); the plan stays in `docs/phase-12-steps/sheets-plan.md`.

### Fixed (the 1.10.0 review, before release)
- **Boolean columns in the grid's language** (report 2026-11-10; `docs/behaviors/badge-boolean.md` « Yes / no … without
  a part »): `LocaleCtx.yesNo` (new, optional), set by the grid from `cell.yes` / `cell.no`; the type's
  `booleanCodec` shows it; `booleanCodecWith(labels?)` (labels now optional; given, they win). The language changing
  (`update({ messages })`) refreshes texts, search and lists.
- **Group rows with a grown header row** (`@dzgrid/dom/spans`): a column header with no group above it was drawn
  `headerHeight` tall over a row grown by vertical or wrapped titles (a gap under it), and the merged cells' sticky
  labels slid under the header; both now follow the row as drawn (`--dzg-header-row-h`).
- **`columnHover()` with a grid nested in a row** (a detail panel): the inner grid's cells no longer move the outer
  grid's hovered column nor take its mark.
- **A height setting that cannot be written as JSON** (`rowHeight: 10n`) or an object without a prototype as
  `headerHeight` threw from `update()` / `createGrid()`; now told (`invalid-setting`), as any bad height.

## [1.9.0] - 2026-11-10

A minor: nothing of 1.8.0 is removed (`npm run check:api`). Columns from the data, a totals row, JSON export, vertical
and hidden headers, columns that collapse under their rows, importing a CSV or Excel file, a taller header, and the
presentation settings (a `theme` object, `variables.css`, alternate rows, header alignment, the pinned shadow, icons).

### Upgrading from 1.8.0
- **A header title follows its column's alignment**: a number column's title now sits at the end, over its numbers
  (`align`, else `end` for a number column). To keep the old place: `headerAlign: 'start'` on the column.
- **Number cells' digits are of equal width** (`tabular-nums`); `.dzg { --dzg-num-figures: normal }` turns it off.
- **The density sets the cells' side padding too** (× 0.75 compact, × 1.25 spacious; comfortable unchanged). For fixed
  paddings: `.dzg { --dzg-density: 1 }`.
- **With `responsive()`, Enter and Space on a row's first cell open its collapsed lines** while columns are collapsed
  (Space there no longer ticks the row while columns are collapsed; it still does on the other cells; F2 still edits). Without `responsive()`, nothing changes.
- **`LAYOUT_CSS` (`@dzgrid/dom`) is a longer literal**: its type is the string itself, so `check:api` reports it as
  changed. An app that only injects it (or loads it with `injectStyles: false`) has nothing to do; code that typed a
  variable as `typeof LAYOUT_CSS` and assigned the 1.8.0 text to it must widen it to `string`.
- The pinned top band's offset is read from the header's height: nothing to change.
- Every new feature is off until the app asks for it (`autoColumns`, `totalsRow()`, `{ format: 'json' }`,
  `verticalHeaders()`, `headers: 'hidden'`, `responsive()`, `fileImport()`, `headerHeight`, `theming()`,
  `@dzgrid/theme/variables.css`).

### Fixed (the 1.9.0 review, before release)
- **Importing a hostile `.xlsx`** (`@dzgrid/dom/import`, `@dzgrid/core/import`): the entries inflate to 128 MiB at most
  together (a ZIP bomb is refused, `import-file` detail `size`); a row past 1 048 576 or a column past `XFD` is left
  out and a missing cell is a hole (a far reference no longer fills millions of blanks); the sheet's XML is read in one
  forward pass (elements never closed no longer took quadratic time); a character reference out of Unicode stays as
  written instead of throwing. `readSheet` now leaves a missing cell absent (read as blank) where it wrote `null`;
  `<si/>` keeps the shared strings' places.
- **Icons**: an attribute holding a CSS escape (`\`, which could spell `url(`) and an SVG with a DOCTYPE (entity
  expansion) are refused (`invalid-setting`, details `link`, `parse`).
- **`theme` values**: `image(`, `image-set(` (and `-webkit-image-set(`) and `src(` are refused like `url(`.
- **The totals row with `responsive()`**: a collapsed column's total was missing from CSV and Excel; totals are now
  computed for the collapsed columns too.

### Added (the release guard)
- `npm run release:check` now compiles one Angular component importing **every published entry** of the five packages
  (read from their installed `exports` maps, so a new entry is covered by itself) with ngc, strict templates and
  `skipLibCheck: false`, and checks every stylesheet / JSON entry's file exists (`node scripts/example.mjs entries`).
  The real Angular example installs `@dzgrid/element` for it.

Lot A (owner « ★ partout », 2026-11-09). Additions only: nothing of 1.8.0 is removed or narrowed.

### Added
- **Columns made from the data** (`docs/behaviors/auto-columns.md`): `autoColumns(rows, { override, merge, hide, add,
  order, header, sample })` from the new `@dzgrid/core/auto-columns` returns `{ columns, problems }` — one column per
  field, typed by its values (number, boolean, `YYYY-MM-DD` day, ISO date-time **with** an offset as an instant, else
  text; an offset-less date-time is never guessed). Pure; with server data, the guide shows the « first answer, then
  stable » pattern (TypeScript and Angular).
- **A totals row on a flat grid** (`docs/behaviors/totals-row.md`): `total: 'sum' | 'avg' | 'min' | 'max' | 'count' |
  'first' | 'last' | fn` on a column and `totalsRow()` from `@dzgrid/dom/totals-row` (with `pinnedRows()`): one row at
  the bottom, always in view, over the filtered rows and the edits, the group totals' rules (`columnTotals()`, new
  `@dzgrid/core/totals`); written last in CSV and Excel (`displayed`, `all`; not `selected`), printed; not in JSON. With
  server pages, the application gives the server's totals (`api.set`). Texts `locales/{en,fr,ar}-totals`.
- **JSON export** (`docs/behaviors/json-export.md`): `csvExport()`'s third format, `run(scope, { format: 'json' })` /
  `bind(button, { format: 'json' })` — raw values keyed by column id, its own lazy chunk; `request.format` and the
  events say `'json'`.
- **Vertical titles** (`docs/behaviors/vertical-headers.md`): `headerVertical: true` on a column with
  `verticalHeaders({ maxHeight })` from `@dzgrid/dom/vertical-headers` and `@dzgrid/theme/vertical-headers.css`: the
  title written upwards, the header row as tall as the longest one; keys and screen readers unchanged.
- **No header row on screen** (`docs/behaviors/hidden-headers.md`): the setting `headers: 'hidden'` (live; Angular
  `[headers]`, `<dz-grid headers="hidden">`): the header rows visually hidden, kept for screen readers, shown while the
  keyboard is in them. `print(grid, { header: false })` leaves a print's header out (CSV and Excel had `header: false`).
- A column's `total` or `headerVertical` without its feature is told once (`missing-feature`).

Lot B (owner « ★ partout », 2026-11-09). Additions only.
- **Columns that collapse under their rows** (`docs/behaviors/responsive-columns.md`): `responsive({ priority })` from
  `@dzgrid/dom/responsive` and `collapsePriority` on a column (higher first, `0` never, default 1, the last on screen
  first among equals): when the columns do not fit the view, centre columns leave the rows and a chevron on each row's
  first cell opens « Title: value » lines under it (detail rows: the `-detail` texts; Enter, Space and the arrows on
  that cell; `aria-expanded`; the panel named after the row). Decided in the paint that lays the columns out (no frame
  of sideways scroll); never the first column or a pinned one; nothing in the columns' state. The quick search, the
  filters, CSV / Excel / JSON and print still read every column. Core: `ColumnModel.collapse(rank)`, `collapsed`,
  `ColumnLookup.withCollapsed()`. Not with a tree, grouping, header groups or `detail()` (`unsupported-combination`).
- **Import a CSV or Excel file** (`docs/behaviors/file-import.md`): `fileImport({ accept, onRows, drop })` from
  `@dzgrid/dom/import` — a file dropped on the grid (a drop zone shown and said) or picked with the application's button
  (`api(grid).bind(button)`, `open()`, `read(file)`), read in the browser (CSV: `,` `;` or TAB, UTF-8 or Windows-1252;
  `.xlsx`: the first sheet, inflated by `DecompressionStream`), the header matched to the columns by title or id, each
  cell through its column's codec; `onRows(rows, problems, file)` — the grid never changes its rows. Refused cells are
  problems `import-cell` (path `rows[i].<column>`, the code, never the value); `import-header`, `import-file`. Pure
  reading in the new `@dzgrid/core/import` (`readCsv`, `zipEntries`, `sheetPath`, `sharedStrings`, `readSheet`,
  `importRows`), the reading in a lazy chunk; texts `locales/{en,fr,ar}-import`. `decodeTsv` takes a `sep`.
- `collapsePriority` without `responsive()` is told once (`missing-feature`).
- **A header taller than the rows** (owner, 2026-11-09; `docs/behaviors/density.md` « Header height »): the live setting
  `headerHeight` (px, 24 to 1 000, grown with the text size as `rowHeight`; else `invalid-setting`, ignored) sets the
  column headers' row and the column-group rows; a filter row keeps the row height; vertical titles take the taller of
  the two. Angular `[headerHeight]`, `<dz-grid header-height>`; the root's `--dzg-header-height` (read-only). Absent:
  the header rows are a row high, as before.
- **Presentation settings** (owner's answers to `docs/presentation-review.md`, 2026-11-09;
  `docs/behaviors/presentation-settings.md`; the full table in the guide « Theming and right to left »):
  - **Alternate rows**: each body row carries `data-odd` from its displayed place (right while scrolling, after a sort, a
    filter, a group opened); `--dzg-row-odd-bg` tints them — not set, nothing changes.
  - **A shadow at the pinned edge** only while content is under it: the root's `data-under-start` / `data-under-end`,
    `--dzg-pinned-shadow` (written for the start side, mirrored by the grid; none by default).
  - **Every look its own variable** in the new opt-in sheet `@dzgrid/theme/variables.css` (and its unlayered copy),
    loaded after `dzgrid.css`, defaults today's look: frame, frame radius, row line, header line, header separators,
    column lines (`--dzg-column-line`, none by default), pinned edge, detail rule; header weight, colour, font, case,
    vertical place, hover; cell font size, block padding and place; box, focus width, popup, tooltip, inputs, buttons;
    the spacing unit `--dzg-space`; `--dzg-icon-size` (the funnel drawn relative to it). In the feature sheets: menu item
    height, group rows, panels, the editor's frame, the comfort sheet's scrollbar thumb. Every new colour is in
    `contrast-pairs.json`.
  - **`theme` setting** (live; Angular `[theme]`, `<dz-grid>`'s `theme` property) with `theming()` from the new
    `@dzgrid/dom/theme`: typed keys (`accent`, `rowOddBg`, `headerWeight`…) written as the variables on the grid's
    root; a bad key or value is told (`invalid-setting`) and skipped.
  - **`icons` setting** (live; `[icons]`, `icons` property; same feature): `sortAsc`, `sortDesc`, `filter`,
    `filterActive`, `menu`, `chevron`, `submenu`, `grip`, each an SVG string or element, cleaned (no script, style,
    event attribute or outside link; else `invalid-setting` and the default kept), drawn as a mask in the mark's colour.
    The grid's own marks stay the defaults. A page whose CSP forbids `data:` images keeps them.
  - `headerAlign` (column): a header title's place over `align`.
  - `theme` or `icons` without `theming()`: told once (`missing-feature`).

### Changed
- **A header title follows its column's alignment** (owner, 2026-11-09): a number column's title now sits at the end, over
  its numbers (`align`, else `end` for numbers); `headerAlign: 'start'` keeps the old place.
- **Digits of equal width in number cells** (`font-variant-numeric: tabular-nums`); `--dzg-num-figures: normal` turns it
  off.
- **The density also sets the cells' side padding**: × 0.75 in `compact`, × 1.25 in `spacious` (`--dzg-density`, from
  `data-density`); `comfortable` unchanged. An app wanting fixed paddings sets `.dzg { --dzg-density: 1 }`.
- The pinned top band's offset is read from the header's height (a taller header, hidden headers), no longer a row per
  header row.

## [1.8.0] - 2026-11-09

A minor: nothing of 1.7.0 is removed or narrowed (`npm run check:api`), with one behaviour change for server groups.
Phase 11 (hardening and ecosystem) and the server pivot. Five packages now: `@dzgrid/element` joins the four.


### Fixed (found on 1.7.0)
- `@dzgrid/angular`'s typings imported `@dzgrid/core/kernel`, an entry `@dzgrid/core` does not publish: an app's
  Angular build stopped with « Cannot find module '@dzgrid/core/kernel' ». `SelectionReason` is now exported from
  `@dzgrid/core`, and a test checks that every built typing imports only published entries. Workaround on 1.7.0: in
  the app's tsconfig, `"paths": { "@dzgrid/core/kernel": ["./node_modules/@dzgrid/core/kernel.d.ts"] }`.
### Upgrading from 1.7.0
- **Server groups' values are checked against their column's type** (owner Q-SP5 A): a group whose value does not fit
  (a number in a text column, an instant in a day column, a text that is no day) is now left out and told
  `invalid-page-response` at `response.groups[j].value` (never with the value); 1.7.0 showed it, labelled by its text.
  A `custom` column takes any value. If your server sends ids as numbers for a text column, send texts, or type the
  column.
- **A host with a height but without the documented layout** (the host a flex column, or the grid's `.dzg` sized):
  1.7.0 drew every row there (no virtual scrolling: a sort of 100 000 rows took 37 s). The grid now holds its view
  to the window's height, scrolls inside it, and tells a `problems` event once: code `unbounded-viewport`, severity
  `warning`, path `host`. If you see it, give the host `display: flex; flex-direction: column` (getting started).
- **Narrow screens**: pinned columns that would leave the centre less room than its widest column scroll with the
  others until the view widens (the state still says pinned); the focus going into the rows collapses a dock side
  area that covered them. Nothing to change; a screen tested only wide may look different on a phone.
- The server pivot is off until the app passes `serverPivot()`; printing from the browser's own menu is off until the
  app calls `printOnMenu(grid)` (`@dzgrid/dom/print-menu`).
- **A new package**, `@dzgrid/element` (`<dz-grid>`): install it only for a page without Angular; its version follows
  the others (`@dzgrid/core` and `@dzgrid/dom` peers at `^1.8.0`). An Angular app keeps `@dzgrid/angular`.
- A part of slot `status` registered without `statusBar()` in `features` is now told once (`missing-feature`, path
  `parts.<name>`, detail `statusbar`), as every other slot's part without its feature; it was silently not drawn.

### Added
- **The pivot over a server's rows** (`docs/behaviors/server-pivot.md`): `serverSideRows(data, { pivot: serverPivot() })`
  with `serverPivot` from the new entry `@dzgrid/core/server-pivot`, and `grouping({ by, pivot: pivot({ … }) })` as in
  the browser (the bar, the switch, ↑/↓, the ⋮ « Total » radios unchanged). Each request carries
  `group.pivot { columns, desc?, subtotals?, limit, sort? }`; the first block of the first level answers
  `pivot { crossings | count, totals }`, each group its sparse `cells` by crossing index. Cells and totals are the
  server's; the list comes once per query; above the limit the server sends the count only (no created column, the
  note says how many); a sort on a created column is sent as `pivot.sort { crossing, column, dir }`, never with a
  created id; exports of « all » give the application's export function the pivot part and the crossings shown.
- Types: `PivotPart`, `PivotCells`, `PivotResponse`, `ServerPivotPlug` (`@dzgrid/core/server-side`); `GroupPart.pivot?`;
  `ServerSideOptions.pivot?`; `ServerSideModel.pivot?`, `wireSort?`; `PivotShape.serve?`, `PivotServe`, `PivotCrossings`
  (`@dzgrid/core/pivot`, internal seams).
- `perf/fake-pivot-server.ts`: a pivoting fake server (10⁶ rows computed from their index, the cube per query).
- Angular: the output `(rowMove)` (the `rowDrag()` feature's event, also in `(gridEvent)` as before) and
  `DzgController.rowDrag()`, its api typed (null without the grid), as `grouping()`.
- `printOnMenu(grid, options?)` in the new entry `@dzgrid/dom/print-menu` (`docs/behaviors/print.md` 10): the browser's own print (Ctrl+P,
  the File menu) prints the same table as `print()` — built at once on `beforeprint`, removed after. Opt-in; a table
  `print()` prepared is left as it is.

- **A new package, `@dzgrid/element`: `<dz-grid>` as a Web Component** (`docs/behaviors/web-component.md`), for plain
  HTML and any framework. `import '@dzgrid/element/define'` defines `<dz-grid>` (`@dzgrid/element` alone defines
  nothing: `DzGridElement`, `defineDzGrid(name = 'dz-grid')`, never throws on a server). Properties `rows`, `source`,
  `columns`, `getRowId`, `messages`, `features`, `parts`, `settings` (every other setting, compared key by key), `env`;
  live through `update`. Attributes `locale`, `time-zone`, `numerals`, `direction`, `density`, `row-height`, `label`,
  `overlay`, `busy`, `motion`, `multi-sort`. Every grid event as `dzg-<type in kebab case>` (`dzg-row-move`,
  `dzg-selection-changed`…), `detail` the event; `dzg-ready`, `ready`, `grid`, `problems`. Drawn in the page, not in a
  shadow root (the theme, the popups and the print table live in the document). Parts are `definePart` functions;
  `<template>` children are not read. Same tag as Angular's selector: an Angular app keeps `@dzgrid/angular`, a page
  with both calls `defineDzGrid('dz-grid-wc')`. `npm run test:element` checks it in Chrome.
- **A usage guide** in `docs/guide/` (Phase 11 L6): getting started in plain TypeScript, Angular and the Web Component,
  and one page per feature family (columns; sort, filter and search; selection and ranges; editing; tree; grouping;
  pivot; server data and infinite scroll; row moves; dock and panels; export and print; state; theming and right to
  left; accessibility, with the conformance report). Every sample is compiled by a test (`scripts/test/guide.test.ts`,
  ngc with strict templates) and every DzGrid name it uses is in `api/*.api.txt`.
- **`llms.txt` and `llms-full.txt`** at the repository's root (owner Q8 A), made from the guide by
  `node scripts/llms.mjs` (a test fails when they are out of date); `llms.txt` also ships in `@dzgrid/dom`.

### Changed
- `dom/grouping` sets the pivot up beside a `serverSideRows` model that has the plug; beside `sourceRows`,
  `infiniteRows` or `serverSideRows` without it, still refused (`unsupported-combination`, `source`, `pivot`).
- An export's `server.sort` is the sort the model sends (no change without a pivot).
- `npm run bench:browser -- --cpu 4`: the browser bench with Chrome's CPU slowed 4× (ARCHITECTURE §5.4), checked
  against `perf/browser-budgets-4x.json`; `-- --only features` runs the lines added in Phase 11 (grouping, a 10 000-row
  group opened, the pivot, typing in the floating row, a 20 000-value list, print of 5 000 rows, the infinite and
  server-side scrolls, a server page's answer to its rows, `<dz-grid>` with templated cells); `-- --json <file>` keeps
  the lines read.

### Fixed
- A viewport that grows with its rows (a host with a height but not the documented layout; found by the public
  benchmark, `docs/benchmark/README.md`) is held to the window's height and told once (`unbounded-viewport`,
  `virtual-scroll.md` « A host without the layout »): 100 000 rows in such a page draw 24 rows and sort in 32 ms in
  Chrome (1.7.0: every row, 37 s; a million rows took the tab to 16 GB). The `ViewportBox` read gains `room` (the
  window's height).
- `planPaste` (`@dzgrid/core/range`) called by an application on a list loaded in blocks walks the rows held only,
  never the rows not loaded (the same plan as before, without walking millions of rows).
- `*` in the group column (`dom/grouping`) beside a server's groups walks the rows held only: an open group of a million
  rows no longer makes the key walk every loading row. The same groups open as before.
- The dock's panels: when the grid goes, a panel cleanup that throws is reported and the next ones still run.
- `applyTransactionAsync` on a list loaded in blocks (`infiniteRows`, `serverSideRows`): when the delay came before the
  frame, that frame no longer lands a batch begun since, earlier than its own delay or frame.
- The column cache knows a column by its definition: new column definitions that keep a column's own (a pivot setting
  its created columns, `update({ columns })` with the same objects) no longer read its cells again to sort or search.
- Performance on a slow CPU (Phase 11 L3, measured with Chrome's CPU slowed 4×; `docs/phase-11-steps/decisions.md`
  « L3 »): the theme's rows contain their layout, not their paint (`contain: layout style` over the injected
  `contain: content`), so Chrome no longer composites every pinned segment apart — a 2 000 px scrollbar drag over
  dataset A: 71 → 41 ms a frame at 4×, 17.3 → 16.7 ms at 1×; a pivot grid sets its value columns again only when they
  changed, so its crossing pass runs twice at creation instead of three times and a change of pivot columns reads the
  value columns no more (pivot over dataset A at 4×: 501 → 436 ms); the floating row prepares the text filter in idle
  time the first time one of its boxes takes focus (`filter-ui.md`), so the first keystroke no longer folds the whole
  column in its frame (133 → 26 ms at 4×).
- Accessibility (Phase 11 L4a, found by the new `node scripts/browser-a11y.mjs`; `docs/a11y/acr-results.md`): at 400 %
  zoom a grid taller than the window moved its focus below the window's edge — the window now follows the focused cell
  (block axis only, never the grid's own scrollers; WCAG 2.4.11); on a narrow screen the focus going into the rows
  collapses an open side area of the dock that covered them (`dock.md` 14); in forced colours a selected row without a
  box column now shows the selected bar in `Highlight` (0.25rem at least); the columns panel's empty « no match »
  status stays in the accessibility tree (out of the flow instead of `display: none`, WCAG 4.1.3); the dock measures
  the grid on the next task after a resize (WebKit reported a « ResizeObserver loop »); pinned columns that would leave
  the centre less room than its widest column scroll with the others until the view widens (the state still says
  pinned; `pinned-columns.md`).
- Printing (Phase 11 L5, checked as PDF text in Chrome and Firefox, by print emulation in WebKit; `print.md` 11–13): the
  print container is black on white whatever the page's theme (a dark page's truncation line printed light grey); a
  grid printed as it is on screen, without a prepared table, is printed in the light scheme (`dzgrid.css`); a group's
  first row stays on the page of its group row and a totals row on the page of the row before it (`print.css`; a
  totals row also has the class `dzg-print-footer`).

## [1.7.0] - 2026-11-07

A minor: nothing of 1.6.0 is removed or narrowed (`npm run check:api`).

### Upgrading from 1.6.0
- Nothing to change. The pivot (`@dzgrid/core/pivot`, `@dzgrid/dom/pivot` handed to `grouping({ pivot })`,
  `@dzgrid/dom/pivot-bar`, `pivot.css`) is off until the app asks.
- The panels look more finished (buttons, chips, the columns list): an app that restyled `.dzg-cpanel-*`,
  `.dzg-zone-*` or the dock head may want to look again. New tokens `--dzg-chip-bg`, `--dzg-chip-hover-bg`,
  `--dzg-control-active-bg` come from the palette.

### Details
 Phase 10, the pivot: the core, then the screen. Sheets:
`docs/behaviors/pivot.md` (owner Q-SC, Q-P1…Q-P12 A, 2026-11-06), amendments to `aggregation.md` 16–18, `grid-state.md`
« Pivot », `group-drop-zone.md` 18–19, `find.md` 16, `quick-filter.md`, `row-grouping.md` 21.

### Added
- `@dzgrid/core/pivot` (pure): `pivotShape({ by, columns, values, on, subtotals, maxColumns, width, labels, … })` — a
  grouping with crossings: the deepest groups are the last rows, every crossing of every group totalled in one pass
  (compensated sums, exact means, `count` of the crossing's rows), the created columns and their bands (`generated()`,
  ids that hold their crossing, not their place), row totals, the grand total row, optional sub-totals, a limit of 200
  created columns (`pivot-too-many`, a count only), groups ordered by a created column's total when sorted on it;
  `setOn`, `setPivotBy`, `setValueFns`, `set`; `series()` for a chart; `checkPivot` and `pivotState` for a saved state.
- `GridState.pivot` (`StatePart` `'pivot'`, `StateEnv.pivot`, type `PivotState`): the mode, the pivot columns, the values'
  functions by name. The created columns, their sizes and a sort on one are never saved (their ids hold row values).
- `GroupProblemCode` gains `pivot-too-many`.
- `@dzgrid/dom/pivot`: `pivot({ columns, values, subtotals, maxColumns, width, toggle, labelWidth })`, handed to
  `grouping({ by, pivot })` — a label column at the start, the data columns folded away (never hidden), the created
  columns and their header bands (with `spans()`), the value columns under « Total », the grand total row; its api
  (`on / setOn`, `by / setBy`, `values / setValues`, `accepts`, `valueColumn`, `count`, `series`) through `p.api(grid)` or
  Angular's `ctrl.use(p)`; a « Tableau croisé » switch (`toggle`); above `maxColumns`, a note and one sentence (a count);
  refused beside any source (`unsupported-combination`, path `source`). Texts `locales/{en,fr,ar}-pivot`.
- `groupZone({ texts: 'pivot' })`: the « Colonnes » band over the pivot; each band ends with « + », a menu of the
  columns it accepts (the way without dragging); `GroupingApi.accepts?`.
- `columnMenu({ use: { pivot } })`: « Total » (Somme, Moyenne, Min, Max, Nombre) on a created column or a row total;
  « Mettre en colonnes » on a data column.
- In pivot mode the quick search still tests the data columns' values, and find searches the cells shown and the data
  of a last row's rows; CSV writes a created column's chain of headers (« 2025 › Janv. › Montant »).
- `PivotShape.valueColumn(id)`, `PivotShape.rows(key)`; a sort on the label column orders the groups by value.
- **The pivot bar** (owner feedback 2026-11-07, `pivot.md` 31–40): `@dzgrid/dom/pivot-bar`, `pivotBar({ use: { grouping,
  pivot, columns? }, panel? })` — one bar « Lignes │ Colonnes │ Valeurs » above the rows (each part a toolbar named by its
  visible name; stacked at 30 rem or less), replacing the two `groupZone()` bands beside a pivot (`groupZone()` alone is
  unchanged). « Valeurs »: chips « somme(Montant) », a click opens the « Total » radios, × removes, « + » adds a column
  that can be totalled. ↑ / ↓ on a « Colonnes » chip reverses that column's created columns. Ctrl+Shift+ArrowUp /
  ArrowDown (or a chip dropped there) moves a column to another part. With `columnsChooser()` (docked or dialog), the
  panel starts with a « Mode pivot » switch and the same three parts. Texts `locales/{en,fr,ar}-pivot-bar`; look
  `@dzgrid/theme/pivot.css` (the bar, the order button, the switch's track and knob).
- The reversed order is the pivot's: `pivot({ desc })`, `PivotShape.pivotDesc` / `set({ desc })`, `api.desc()` /
  `setDesc()`, saved as `GridState.pivot.desc` (written only when a column is reversed; `checkPivot` checks it).
- `pivot({ toggle })` takes `true` / `'inside'` (in the bar) or an element of the application's (its toolbar); the switch
  is drawn as one (track and knob).
- Readable created headers: `pivot({ valueHeaders: 'auto' | 'fn' | 'name' })` — with several values « somme(Montant) »
  under each crossing and under « Total »; `ColumnDef.headerShort` (a short header without unit, used by the pivot's
  headers and chips); without `width`, a created column as wide as its header needs (120–240 px); its full name as
  tooltip. `api.name(id)`; `pivot.valueChip` in `locales/<lang>-pivot`.
- Created header bands fold with `groups()` (Enter / Space, `aria-expanded`), keeping their first column; never saved.

### Changed
- With several values, the pivot's value headers read « sum(Amount) » (they read « Amount »): on screen, in CSV
  (« Jan › sum(Amount) ») and Excel.
- The state's `groups` part leaves out the pivot's folded bands (their ids hold row values).
- Pivot with no pivot column: the deepest groups are last rows again (never open); HEAD's seam change had left one call
  without its argument.
- The columns panel: a long description (« masquée par son groupe replié ») shrinks beside the column's name in a narrow
  panel instead of hiding it.
- Grouping: a column change that keeps the grouping columns' definitions no longer groups again, nor totals again when
  no totalled column changed (a filter's new list of the same rows is the same order).
- Grouping: `spans()` is told refused only when a column merges cells or rows are full width (header bands are drawn
  beside grouping); a group row without children has no `aria-expanded`.
- `groupZone()`: a band places itself just above the rows, so two bands stack in the order of `features`.
- Pivot mode with both bands emptied shows the table itself (the columns and the rows, the grand total kept) instead of a lone total row (owner, 2026-11-07).
- Visual polish (owner feedback 2026-11-07, « ça fonctionne mais on sent que ce n'est pas pro »; no new feature): one
  button look for the columns panel and the dock (`_controls.scss`: on the surface, outlined in the border colour, 24 px
  at least; the quiet one in the dock's head and tabs; hover, press — `--dzg-control-active-bg`, derived —, focus ring, disabled); chips are
  pills on a tint of the accent (tokens `--dzg-chip-bg`, `--dzg-chip-hover-bg`, derived from the palette, so the
  bridges follow), their ×, ↑ / ↓ and « + » round quiet buttons; the columns panel's rows airy, the name on its own line
  and the description one line under it (« … » and a tooltip), ▲ ▼ ⠿ smaller and muted, group names as section labels; the dock's head roomier, no second line at its edge; the pivot bar's part names as section labels, its rules inset. The base theme is unchanged.
- The columns panel in pivot mode (owner, 2026-11-07): it lists the application's own columns only, by their own
  headers (never a created column or band, never « somme(Montant) »), and a data column the pivot folds no longer says
  « masquée par son groupe replié ». With a hovering pointer ▲ ▼ ⠿ show on the row's hover or focus only (the name gets
  the row's width; touch: always). Docked, its footer has no « Fermer » (the area's × closes). The dock's edge grip
  shows only under the pointer and focused.

## [1.6.0] - 2026-11-06

A minor: nothing of 1.5.0 is removed or narrowed (`npm run check:api`). Row dragging and the dock (Phase 9).

### Upgrading from 1.5.0
- Nothing to change. Row dragging (`@dzgrid/dom/row-drag`, `row-drag.css`) and the dock (`@dzgrid/dom/dock`,
  `dock.css`) are off until the app asks; with a dock, the columns and filters panels stand in it, their options
  unchanged.
- `GridEvent` gains `rowMove`: a `switch` over every event type may need a case.
- Fixed before release (review): a grip press released outside the window no longer blocks the next one; a dock panel
  id every object already has (`constructor`…) is refused.

Sheets: `docs/behaviors/row-move.md` (owner Q-RD1…Q-RD12, 2026-11-05), `docs/behaviors/dock.md` (owner B, 2026-11-06).

### Added
- `@dzgrid/core/row-drag` (pure): `moveRows(rows, move, getRowId, { parentId, setParent })` — the reorder an application
  applies on `rowMove` (flat lists and `parentId` trees; never into itself); the shared rules `dropPlace`, `nextPlace`,
  `movingRows`, `placeOf`, `unchanged`, `parentAfter`, `siblings`, `within`.
- `GridEvent` `rowMove`: `{ source, via: 'pointer' | 'keys' | 'menu' | 'api', keys, rows, target: { key, where:
  'before' | 'after' | 'inside' }, parent, applied }` — keys and rows in display order, never a position.
- `@dzgrid/dom/row-drag` (opt-in, `rowDrag({ column, apply, whenSorted, canDrag, canDrop, maxRows, drag })`): a ⠿ grip
  (24 px, `aria-hidden`) at the start of a column's cells, dragged by a mouse, a pen or a finger (4 px threshold); a
  ghost, a line on the gap (a tree's middle: inside, outlined), auto-scroll on the block axis, a closed parent opened
  after 0.8 s; the selected rows move together; Escape cancels; Alt+Shift+↑ / ↓ / Home / End (Option+Shift on a Mac) and,
  in a tree, Alt+Shift+→ / ← (mirrored right to left); `aria-keyshortcuts` on the focused cell; the place said by
  position (« Ligne 4 sur 120 »), never by value; sorted or grouped rows refused with a sentence (`whenSorted: 'allow'`
  to let the app decide), filtered rows allowed; server sources: the event only; `apply: true` reorders flat browser
  rows itself (same objects: selection, edits, focus kept); `api(grid).move / step / dropTargets.add`;
  `menuItems(c)` for the cell menu (Monter, Descendre, En haut, En bas, Rentrer, Ressortir). Texts
  `locales/{en,fr,ar}-row-drag`; look `@dzgrid/theme/row-drag.css` (forced colours, contrast pairs).
- Angular: nothing new in the wrapper — `(gridEvent)` carries `rowMove`, `ctl.use(rowDragFeature)` gives its api.
- `@dzgrid/dom/dock` (opt-in, `dock({ open, panels, sizes, onChange })`): panels beside the rows (`start`, `end`) and under
  them (`bottom`), inside the grid's box (the rows take the room left); tabs when an area holds several (APG, manual
  activation, ← → the reading way); the edge a focusable `separator` (APG window splitter: drag, ← → / ↑ ↓ 16 px, Shift
  64, Home / End, Enter collapses), 24 px gutter; collapse to a 2 rem strip; « Placer » menu (Au début · À la fin · En
  bas); × closes, the focus back to what opened it; right to left by logical sides; 30 rem or less: an open side area
  covers the rows. `DockApi`: `show`, `hide`, `move`, `collapse`, `resize`, `layout`, `setLayout`. The columns panel
  (`columnsChooser()`) and the filters panel (`filtersPanel()`) stand in it when both are used, their options and api
  unchanged (the columns panel then not modal; the filters panel's strip its area collapsed). The floating window
  (`float`) is in the model but refused for now (`invalid-setting` / `state-field`). Texts `locales/{en,fr,ar}-dock`;
  look `@dzgrid/theme/dock.css` (forced colours, contrast pairs).
- `@dzgrid/core/dock` (pure): `checkDock(raw, { min, max })` and the types `DockArea`, `DockState`, `DockPanelState`,
  `DockAreaState`. `GridState.dock?` and `StatePart` `'dock'` (`StateEnv.dock?`): with `gridState()`, where the panels
  stand, saved and restored; a dock change is a gesture (`stateChanged`); `reset()` puts it back.
- Angular: nothing new in the wrapper — `dock()` in `[features]`, `ctl.use(dockFeature)` gives its api.

## [1.5.0] - 2026-11-05

A minor: nothing of 1.4.0 is removed or narrowed (`npm run check:api`). Phase 7 (row grouping and aggregation) and
Phase 8 (infinite scroll and the server-side row model).

### Upgrading from 1.4.0
- Nothing to change. Grouping (`@dzgrid/dom/grouping`, `@dzgrid/dom/group-zone`, `@dzgrid/theme/grouping.css`),
  infinite scroll (`infiniteRows`) and server-side groups (`serverSideRows`) are off until the app asks.
- `RowNode` gains `BlockLoadingNode` (a loading row with no parent, only on a block list): code that reads
  `node.parent` on a loading node may need a `kind` or `parent` check to compile.
- The range texts gain the optional `range.notLoaded`, find the optional `find.held`: an app's own bundle without them
  keeps working (built-in sentences are used).

### Added
- `@dzgrid/core/infinite` (Phase 8 steps 1–4): `infiniteRows(data, { blockSize, maxBlocks, ahead, concurrency, restMs,
  batchMs, params, abort })` — a server's list loaded in blocks of 100 as it scrolls, 20 blocks held at most (least
  recently seen let go), one list with no pager, the same `DataSource.fetch` as server pages (a block is a page by offset,
  `DataRequest.blocks: true`); a known total sizes the scrollbar, an unknown one grows; a sort, a filter or a search goes
  back to the top and asks again; refresh keeps the screen; one request channel per block, two at once, nothing asked
  while a jump has not rested 60 ms; `applyTransaction` / `applyTransactionAsync` (updates in place, adds and removes ask
  the window again, batched 50 ms); `diagnostics.blocks`.
- The DOM base draws a block list's rows not arrived (« Chargement… », `aria-busy`, muted) and a failed block's rows
  (« Les données n'ont pas pu être chargées » with one « Réessayer »; Enter on a failed row retries), tells the model its
  window after each paint, `aria-rowcount` -1 while the total is unknown, Shift+click across rows not loaded ticks the
  clicked row only. Find, print, the pager's counts and the CSV of `displayed` walk the rows held only.
- Phase 8 steps 5–7: `applyTransactionAsync` lands at the next frame or after 50 ms (`ModelEnv.frame`); edits on a block
  list (`orderStale`, « Réappliquer » asks the window again); a copy, cut, paste or Delete over rows not loaded is refused
  with « Certaines lignes ne sont pas encore chargées » (`range.notLoaded`, optional in an application's bundle; problem
  `rows-not-loaded`), the fill takes no such block; `@dzgrid/core/range` `boxHeld`, every block walk bounded by the rows
  held. CSV / Excel of « displayed » on a block list write the rows held.
- `@dzgrid/core/server-side` (Phase 8 step 6): `serverSideRows(data, { blockSize, maxBlocks, ahead, concurrency, restMs,
  by, aggFuncs, footers, grandTotal, params, abort })` — a server's list grouped on the server, each open group loaded in
  blocks under one cache, `DataRequest.group { by, path, aggs }` (typed values of the open groups), the answer
  `{ groups: [{ value, count, aggs }], total, hasNext, totals }`, totals never computed in the browser, open groups kept
  across a sort or a filter; `GroupPart`, `GroupResponse`, `GroupValue`, `GroupShape.options`.
- `@dzgrid/dom/grouping` on `serverSideRows` (Phase 8 step 7): the band, the menu, `setBy`, the state's `rowGroups`, the
  server's totals in group rows, footers and the grand total; an export's `server.group`.
- Phase 8 step 8: `serverSideRows` takes live updates and edits — `applyTransaction` / `applyTransactionAsync` /
  `batchMs` (rows held updated in place; grouped, an update also asks the window again so the server's totals follow),
  `orderStale` / `reapply` for edits of a column the server sorts, filters, searches, groups or totals by. The find bar on a
  list in blocks says « Lignes chargées seulement » (`find.held`, optional in a bundle). A paste running past the rows held
  is refused like one over them. Angular: `DzgController.refresh({ purge })`, `applyTransaction`, `applyTransactionAsync`.
- Core types (additions): `BlockLoadingNode` (in `RowNode`), `DisplayedRows.held?()`, `RowModel.want?()`,
  `ModelEnv.timer?`, `RequestGate.forget?()`, `RangeResult` reason `rows-not-loaded`.
- `@dzgrid/core/grouping`: `groupShape({ by, aggFuncs, expanded, footers, grandTotal })` — rows grouped by columns,
  totals (sum, mean, min, max, count, first, last, a function), group footers and the grand total; `setBy`, `totals()`,
  `off()`; `ColumnDef.aggFunc`, `ColumnDef.groupable`, `FooterNode`.
- `@dzgrid/dom/grouping`: `grouping(options)` — group rows « value (n) » with chevron and indent in the first column,
  totals in their columns, totals rows, Enter and the arrows (mirrored right to left) to open and close, group rows pinned
  under the header, a `treegrid` while grouped; `api(grid)`: `by`, `setBy`, `expandAll`, `collapseAll`, `totals`. Not
  beside a tree or a server source (told; Phase 8 brings server grouping).
- `@dzgrid/dom/group-zone`: `groupZone({ use: { grouping, columns } })` — the « Regrouper par » band: chips « Nom × »,
  a header dropped on it, chips moved by keys or the mouse, removed by × or Delete.
- `columnMenu({ use: { grouping } })`: « Regrouper par cette colonne » / « Ne plus regrouper par cette colonne ».
- Texts `@dzgrid/dom/locales/{en,fr,ar}-group`; look `@dzgrid/theme/grouping.css` (and `.unlayered.css`).
- The grid's state keeps the grouping columns: `rowGroups` (ids only, never the open groups); `StateEnv.rowGroups`,
  `checkRowGroups` in `@dzgrid/core/grouping`; a regroup is a gesture (`stateChanged`).
- A new event `groupByChanged { by, source }`.
- CSV and Excel exports of a grouped grid: group rows with the screen's labels, typed totals, footers and the grand
  total; Excel's outline; `groupRows: false` for the data rows only. Core inputs `groupLabel`, `aggFuncs`.
- Print of a grouped grid: group and totals rows as shown, set in bold (`.dzg-print-group` in `print.css`).
- Angular: `[(groupBy)]` and `DzgController.grouping()`.

## [1.4.0] - 2026-11-04

A minor: nothing of 1.3.0 is removed or narrowed (`npm run check:api`).

- The busy line and the busy part's host stay hidden even when an app's CSS gives them a `display` (inline `display: none` when hidden; dom line 23 260, +2 % rule).

### Upgrading from 1.3.0
- Nothing to change. Every addition is off until the app asks: the status bar, the Excel export (`csvExport({ xlsx })`),
  find (Ctrl+F), the filters panel, row numbers, the busy part — each its own entry and CSS.
- On by default where the feature is already on: the searched text is tinted by `quickSearch()` and `find()`
  (`highlight: false` turns it off, add `@dzgrid/theme/search.css`); the thin busy bar shows while a server reload
  keeps the rows (the base, no CSS to add).
- Angular: `ui.cell` / `ui.header` / `ui.tooltip` also take a component class; the name + `[parts]` way is unchanged.

A minor: nothing of 1.3.0 is removed or narrowed (`npm run check:api`).

### Added
- `@dzgrid/dom/statusbar` (Phase 9, the status bar): `statusBar({ items, maxCells })`. A strip under the rows, outside
  `role="grid"`: while a block is selected (`range()`), its count of filled cells, then from two numbers its sum
  (compensated: 0.1 ten times is 1), mean, smallest and largest, in the column's `numberFormat` when every number
  shares one (the plain number, two decimals at most, when formats differ; the mean two decimals more), in the grid's
  digits (Arabic-Indic in `ar`), each figure isolated in a `<bdi>`. Row counts on request (`status.rows`,
  `status.filtered`, `status.selected`); an app's own items as parts of the new slot `status` (context `stats`,
  `busy`, `counts`, `selection`, `figure(name)`, `format(n, column?)`). Past `maxCells` (200 000) a moving block shows
  « … » until the keys stop (150 ms) or the pointer is released. One strip with `pagination()`: the pager's parts, the
  figures, the pager last. Nothing is said on its own: `api(grid).announce()` and `stats()`. Texts
  `locales/{en,fr,ar}-status`; colours the footer's. Behaviour sheet `docs/behaviors/status-bar.md`.
- `@dzgrid/core/range`: `rangeStats(box, displayed, columns, { ctx, reader })` and `RangeStats` (pure).
- The cell menu: `contextMenu({ use: { status } })` adds « Read the totals » on a cell of the block (Shift+F10): one
  polite sentence of the strip's figures. Its label comes from the status texts (no new `-context-menu` key).

- **Find in the grid** (Phase 9, `docs/behaviors/find.md`): `@dzgrid/dom/find`, `find({ debounceMs })`. Opt-in:
  Ctrl+F (⌘F on a Mac) opens a bar above the headers only while the focus is in the grid (elsewhere, and without the
  feature, the browser's own). It searches the displayed text of the visible columns, case and accents ignored, and
  never hides a row; a tree's closed nodes are searched too, and going to a hit inside one opens it. Every hit is
  marked (`data-dzg-find`), the current one more (`="current"`), scrolled into view and made the grid's focused cell;
  « 3 / 12 », ↑ ↓, Enter / Shift+Enter, Escape (the focus back on the grid); kept up to date when the data, sort,
  filters or columns change; « 3 sur 12 » / « Aucun résultat » said politely once typing settles. On a server: the
  loaded page only, said in the bar. `api(grid)`: `open(text?)`, `close()`, `next()`, `previous()`, `state()`. Texts
  `locales/{en,fr,ar}-find`; look `@dzgrid/theme/find.css` (`--dzg-find-color`, a hue apart from the selection, the
  flash and the new rows).
- **Filters panel** (Phase 9, `docs/behaviors/filters-panel.md`, owner answers 2026-11-03): `@dzgrid/dom/filters-panel`,
  `filtersPanel({ side, open, button })` beside `filters()` (or `filters-base`: it names no date kit, so no
  `@tzslot/*`). A side panel inside the grid's box at the side the application chose (logical: `end` is the left in
  right to left), the rows, headers, find bar and footer taking the room left; a strip with a « Filtres » button and
  the count of active filters; on a narrow screen the open panel covers the rows. The panel (a `region`): ×,
  « Effacer tous les filtres » (the filters and the quick search, the sort kept; `aria-disabled` with nothing to
  clear), a column search (case and accents ignored), every filterable column (hidden ones too) unfolding to the
  popup's own form (conditions, match case, value list, dates), a dot on active filters heard in the button's name.
  Apply as `filters({ apply })`; folding applies what is pending. In step with the popup, the floating row, the API
  and a restored state. Keys: ↑ ↓ Home End between columns, ↓ from the search, Escape back to the column. `api(grid)`:
  `open(column?)`, `close()`, `toggle()`, `isOpen`. Texts `locales/{en,fr,ar}-filters-panel`; look
  `@dzgrid/theme/filters-panel.css` (`--dzg-fpanel-size`, `--dzg-fstrip-size`). Its body is apart from where it stands,
  ready for the dock.
- The column menu and the cell menu: « Effacer tous les filtres » while a column filter or the quick search is on; it
  does what `clearFilters()` does. Its keys `menu.clearFilters` and `cmenu.clearFilters` are in our bundles and
  optional in an application's own (missing: no item).

- **Excel export** (Phase 9, `docs/behaviors/xlsx-export.md`, owner Q-X1…Q-X5): `csvExport({ xlsx: true | { … } })`,
  then `run(scope, { format: 'xlsx' })`, `bind(button, { format: 'xlsx' })` or `exporter.xlsx.run()`. One `.xlsx`
  written by hand (no spreadsheet or zip library): typed cells (numbers, real dates in the reader's own format, an
  instant's wall time in the display zone with the zone in the header, booleans), never a formula (`=1+1` stays text,
  no guard character), `csv: 'text'` columns keep their zeros, Excel number formats from `numberFormat` (€, $, د.ج., %),
  the grid's widths, a bold frozen header with filter buttons, the start-pinned columns frozen, column groups as merged
  header rows, a tree as Excel's outline (7 levels), a right-to-left sheet in Arabic, merged values repeated (or
  `spans: 'merge'`), the application's colours through `xlsxStyle`. Deflated by the browser (`CompressionStream`),
  stored where it is missing. The same `canExport`, events, cancel and server path as CSV: `ExportRequest.format` and
  the events' `format` are `'xlsx'` (absent for CSV); past Excel's limits (1 048 576 rows, 16 384 columns) the export
  is refused before `canExport`. The Excel code is loaded at the first Excel export only.
- `@dzgrid/core/xlsx` (pure, also for a Node server): `xlsxParts`, `toXlsx(input, options, deflate?)`, `numFmtFor`,
  `sheetNameOf`, `serialOfDay`, `crc32`, `utf8`, `zipFile`, `XLSX_MIME`, `XLSX_ROWS`, `XLSX_COLUMNS`; problem codes
  `xlsx-early-day`, `xlsx-text-cut`, `xlsx-outline-depth`, `xlsx-style-limit`, `xlsx-too-large` (counts only).
- The cell menu: `contextMenu({ use: { xlsx: exporter.xlsx } })` adds « Export to Excel » after the CSV item. Its text
  `cmenu.exportXlsx` is optional in a bundle (`ContextMenuXlsxKey`): a 1.3.0 bundle keeps compiling; it is asked only
  with `use.xlsx`.

- **Row numbers** (1.4.0, `docs/behaviors/row-numbers.md`, owner 2026-11-03): `@dzgrid/dom/row-numbers`, `rowNumbers()`.
  A strip at the inline start of every row (before the selection boxes and the start-pinned columns, pinned with them),
  1, 2, 3… in display order (after a sort, a filter, the quick search, a tree's opening; a detail panel neither numbered
  nor counted; a paged grid going on from the pages before), in the grid's digits, as wide as its largest number. Never a
  column: no sort, filter, edit, move, export, print, copy, state or server request sees it. A click on a number takes
  the row as the block (`range()`), Shift+click the rows between (the focus kept), the corner every cell; without
  `range()` the row selection's click (Ctrl/⌘ toggles, Shift the rows between); with neither, nothing. On the keys:
  Shift+Space, Ctrl+A (the strip is not an arrow stop). Pinned rows keep an empty strip cell. The corner is a column
  header « Row number » (`aria-colindex` 1, every column after it). Texts `locales/{en,fr,ar}-row-numbers`; look
  `@dzgrid/theme/row-numbers.css`. The DOM base reserves the strip (`GridContext.lead`, `RowView.lead`,
  `HeaderRenderer.lead`, `.dzg-lead`).
- **The searched text tinted inside the cells** (1.4.0, `docs/behaviors/search-highlight.md`, owner 2026-11-03): the
  quick search's words (`quickSearch()`) and find's text (`find()`), folded as the search folds (case, accents, Arabic
  marks, digits), tinted over the original letters with the CSS Custom Highlight API — the cells' DOM never changed;
  nothing where the browser lacks it. Only the grid's own cells (never a part's, the editor's, a pinned row's); find's
  current hit stronger. On by default; `quickSearch({ highlight: false })`, `find({ highlight: false })`. The code is a
  lazy chunk shared by both, loaded at the first search. Look: `@dzgrid/theme/search.css` (new, `--dzg-search-mark`)
  and `find.css` (`--dzg-find-mark`, `--dzg-find-mark-current`), 4.5:1 checked light and dark, forced colours.
- A cell part's context: `search: { quick, find }`, the texts searched, so a part can tint itself (`parts.md`).
- `@dzgrid/angular`: a component class directly in a column, `{ id: 'label', ui: { cell: LabelCell } }` (also
  `ui.header`, `ui.tooltip`): the wrapper names it (`dzg-ng-<slot>-<n>`) and registers it; the grid sees strings only.
  Names and `[parts]` unchanged. Types `DzgColumnOrGroup`, `DzgColumnDef`, `DzgColumnGroup`, `DzgColumnUi`, `DzgColumns`
  (`[columns]` takes them besides the core's).
- **Busy bar** (`docs/behaviors/overlays.md` « Busy bar »): rows reloaded and kept on screen show a thin bar just under
  the header — a server's request with rows kept (the loading overlay still covers a grid with no row), or the host's
  new live setting `busy` (`update({ busy: true })`; Angular `[busy]="loading()"`). Shown after 200 ms (a fast answer
  never flashes), held 400 ms once shown, never with the loading overlay. `aria-busy="true"` on the grid at once;
  nothing announced (a poll would repeat it). In the base; look in `@dzgrid/theme` (`--dzg-busy-bar`, the accent by
  default, 3:1 light and dark): a segment slides toward the end side, still and full under reduced motion or
  `motion: false`, kept in forced colours.
- **Busy part** (`docs/behaviors/overlays.md` « The busy part »): with `slots()`, a part named `busy` (`definePart('busy', …)`,
  a feature's parts, Angular `componentPart('busy', Cmp)` or `<ng-template dzgPart="busy" slot="busy">`) draws the busy
  mark in place of the line, in its own `aria-hidden` host just under the header (its block size the part's, over the
  rows). The grid still decides when (200 ms, 400 ms, never with the loading overlay, `aria-busy`). Mounted at its first
  show, then kept: each show and hide is an `update` of `active`; context `reducedMotion` (reduced-motion preference,
  followed live, or `motion: false`). A part that throws: the line instead, reported once. `SlotContext` gains `busy`.

### Changed
- CSV and Excel read a cell through one rule (`readValue`) and one wall-time rule (`wallMs`).
- `pagination()` draws into the bottom strip shared with the status bar (`@dzgrid/dom/internal`); alone, unchanged.
- `npm run check:api` reads a union whose members the declaration printer lists in another order as the same type (a
  member added in front is a widening), as it always read one with members added at the end.

## [1.3.0] - 2026-11-02

A minor: nothing of 1.2.0 is removed or narrowed (`npm run check:api`).

### Upgrading from 1.2.0
- Nothing to change. The cell menu (`@dzgrid/dom/context-menu` + `@dzgrid/theme/menu.css`) and the extra filter
  conditions (`maxConditions`, match case, list + condition) are off until the app asks.
- `tree()` now returns `TreeFeature` (with an `api`), `MenuItem` / `MenuEntry` take an optional type parameter: code
  written for 1.2.0 compiles unchanged.

### Added
- `@dzgrid/dom/context-menu` (Phase 9, the cell menu): `contextMenu({ use, items, classes, onPin })`. A right-click
  on a body or pinned-band cell, Shift+F10 or the Menu key on a focused cell, a Mac's Ctrl+click opens a menu: Copy,
  Copy with headers, Cut, Paste (the system clipboard, asked inside the click; refused: « Use Ctrl+C to copy »), Fill
  down / right (by `fill({ along })`), Undo / Redo, Expand / Collapse (a tree's parent), Pin to the top / bottom and
  Unpin (the row copied into the band, `onPin` told), Export to CSV — each only when its feature is in `use` — then the
  application's `items(ctx, defaults)`. Inside the block it acts on the block; outside, the cell is focused first.
  Shift+right-click, a finger or a pen, an open editor's field, nothing to offer: the browser's own menu.
  `api(grid)`: `open({ row, column }, point?)`, `close()`, `current()`. Texts `locales/{en,fr,ar}-context-menu`; look
  `@dzgrid/theme/menu.css` (+ `menu.unlayered.css`, `menu.scss`). Behaviour sheet `docs/behaviors/context-menu.md`.
- Submenus in both menus: a `MenuItem` with `submenu` opens beside it toward the inline end (the forward arrow —
  ArrowLeft in Arabic —, Enter, Space, a click, a 300 ms hover); the back arrow or Escape closes it alone.
- `tree()` returns a `TreeFeature` with `api(grid)`: `state(key)` and `toggle(key, open?)` (as a click on the chevron).
- `FillApi.along` and `FillApi.can(end)` (optional members): the fill's one way, and whether Ctrl+D / Ctrl+R would act.
- `SlotContext['menuItem']` gains `row?` and `menu?` (`'column'` or `'cell'`).
- Several conditions in a column's filter popup (Phase 9 F1, owner Q-F2 A; `docs/behaviors/filter-combined.md`):
  `filters({ maxConditions, matchCase })` and `filter.maxConditions` / `filter.matchCase` on a column. Up to 5 rows
  (text, number, day, instant), « Add condition » / « Remove », one AND/OR join, stored as a flat `combined` (one row
  stays a plain filter); a « Match case » box per text row writes its `caseSensitive`. Off by default: today's popup
  exactly. The floating row says « 2 conditions » for a flat combined filter.
- A value list and a condition in one popup (Phase 9 F2, owner Q-F3 A; `docs/behaviors/filter-multi.md`):
  `filter: { kind: 'set', condition: true }` puts the condition above the list; both stored as a `combined` AND, the
  condition first (one part alone stays plain). No new filter type; nothing changes on the wire.
- `FilterRowsMessageKey`: the nine new texts, in `locales/{en,fr,ar}-filters`, optional for an application's own
  bundle; `filters()` requires them only when something asks for rows, match case or a condition.

### Changed
- The column menu's list moved into a shared module (`@dzgrid/dom/internal`, not public): one menu per grid across
  the column menu and the cell menu. The column menu's behaviour and `columns.css` are unchanged.
- A popup placed `inline-end` flips to the start side when there is no room (a submenu at the window's edge).
- A Mac's Ctrl+click on a cell no longer starts a block of cells (it is the right-click).

## [1.2.0] - 2026-11-02

A minor: nothing of 1.1.0 is removed or narrowed (`npm run check:api` against the published surface).

### Upgrading from 1.1.0
- Nothing to change. Merges in a tree keep the 1.1.0 rule unless you pass `spans({ acrossLevels: true })`.
- An app with no date column may import `@dzgrid/dom/editors-base` / `@dzgrid/dom/filters-base` instead of
  `/editors` / `/filters` and drop `@tzslot/*` from its dependencies.
- A column id holding « . » now reads the row's own property of that exact name first (before: the path only). A row
  holding both shows the exact name.
- `<dz-grid>` may be created before its data: groups given later now draw their header rows.

### Added
- `tree({ column })` also takes a function of the row, `(row) => columnId`: each row's chevron, indent and keys
  (← / → open and close a node in that column) go in that row's column. An answer that is not a visible column's id,
  or a throw, uses the default tree column (the first visible), with one `invalid-setting` warning (`tree.column`).
  No function: one column, as before.
- `tree({ indent })` also takes a function, `(row, level) => px`: the indent of that row's tree cell, for display
  only (`aria-level`, keys and folding unchanged; the edit field follows). A result that is not a number from 0 to
  1 000 uses `level × 16`, with one `invalid-setting` warning (`tree.indent`).
- `@dzgrid/core/spans`: `SpanInput.treeColumn` also takes a function of the row (each row's own tree column).
- `@dzgrid/dom/editors-base`: `editors()` without tzslot's calendar, for an application that has no `@tzslot/*`
  installed (its bundler finds no import of them). Day and instant fields are typed only, unless `loadCalendar`
  brings a calendar. `@dzgrid/dom/editors` is unchanged (`editors.md` « Without tzslot »).
- `@dzgrid/dom/filters-base`: `filters()` without tzslot's date forms (owner, 2026-11-02). Text, number, yes/no and
  the value list as with `filters()`; a day or instant column gets no date form (no popup, no button) and one
  `missing-feature` warning (`columns.<id>.filter`, detail `@dzgrid/dom/filters`), unless `loadDates` brings the
  kits. `@dzgrid/dom/filters` is unchanged (`filter-ui.md` « Without tzslot »).

- `spans({ acrossLevels: true })` (opt-in, owner 2026-11-01; `spans.md` « Across levels »): in a tree, a merge in a
  column that is not the row's tree column continues across a node and its children shown when the value is the
  same: two consecutive rows join when they are siblings or when neither is a top-level row, so a block never leaves
  one top-level row's subtree and never includes a top-level row. Folding the node shrinks the block. In a row's own
  tree column the 1.1.0 rule stays (one level, leaves only). Without the option nothing changes. `SpanInput`
  gains `acrossLevels` too.

### Fixed (found while running an Angular app, 2026-10-30)
- Column groups given after the grid was created (`grid.update({ columns })`, `<dz-grid [columns]>` bound to data
  that arrives later) now draw their group rows; groups taken away remove them; fewer or more levels give fewer or
  more rows. The header height, the sticky header, `aria-rowcount` and `aria-rowindex` follow (`spans.md`). Before,
  the number of group rows was set once, at creation.
- A column id holding « . » with no `field` and no `value` (an id built from an ISO instant) read `undefined`
  silently: it now reads the row's own property of that exact name first, then the path. An id that is a real path
  still reads it; an explicit `field` is a path only (`column-values.md`). A row holding both the exact name and the
  path now shows the exact name.

### Documented
- `@dzgrid/dom/editors` and `@dzgrid/dom/filters` need `@tzslot/core` and `@tzslot/dom` at build time, date column or
  not (READMEs): their date code is reached by `import()`, which bundlers resolve.

## [1.1.0] - 2026-10-29

The Phase 6 close (owner, « Back to Phase 6 »): a minor, additive over 1.0.0 — every 1.0.0 subpath and named export is
still there (655 named exports of the published 1.0.0 checked against this build), the `<dz-grid>` inputs, outputs and
controller methods of 1.0.0 too. `@dzgrid/*` peers on `^1.1.0`.

### Upgrade notes (from 1.0.0)

- **`spans()` beside `tree()` now merges.** An app that passed both and ignored the `unsupported-combination` warning
  now sees merged cells (siblings only); `settings.fullWidth` beside a tree is still refused.
- **Angular selection: `[(selected)]` or `(selectionChanged)`.** `[(selected)]` is the model (a `SelectionState`, keys
  and mode, written back as the user ticks); `(selectionChanged)` is the event (`{ selection, count, source }`), new in
  1.1.0: in 1.0.0 a `(selectionChanged)` binding compiled and never fired (Angular binds an unknown output as a DOM
  event). Use one or the other; both agree.
- **Keys are not ids.** The grid's selection holds row KEYS (`d:13:3017620422003`), not your `getRowId` ids. To send a
  selection to a server, use `selectedIds(controller)` (`{ mode, ids, query }`): the ids, and in `exclude` mode (after
  « Select all ») the query to replay « every row it matches but these ». Group, pinned and detail keys are left out.
- **Print**: import `@dzgrid/theme/print.css` (or `print.unlayered.css` under an unlayered reset such as Tailwind's
  preflight) next to the theme, then `print(grid, { title })` from `@dzgrid/dom/print` (`ctrl.grid()` in Angular).
- **Comfort sheet**: thin scroll bars and the default loading spinner left the base theme for the optional
  `@dzgrid/theme/dzgrid.comfort.css` (and `dzgrid.comfort.unlayered.css`); import it to keep them
  (`--dzg-scrollbar: auto` restores the system bars).

### Fixed (review of the Angular step)

- `[state]` given back equal to an older value after the user moved the grid (« reset to saved ») was ignored: it is
  compared with the grid's state now, so it is restored; the value applied last is skipped only while the grid has not
  moved (the effect run again, the `(stateChanged)` echo). A value then `null` restores nothing.
- `gridState({ persist })` with `[state]` on a server grid asked twice (the storage's restore ended the hold, then
  `[state]` asked again): the storage's restore now keeps the hold of another holder, one request in all.
- The release gates the real Angular example: `release.yml` builds and measures it (`example:build`,
  `example:bytes`) before `test:ci`, where its vitest measure now fails (not skips) on a missing, failed or stale
  build under CI or `DZG_RELEASE_CHECK=1`; `npm run release:check` builds it when stale, measures it, then checks the
  manifests.

### Fixed (review after step 11)

- `print()` twice in a row: the older build opened a dialog too; now only the newest prints (a cancelled
  `preparePrint` resolves null) and each cleanup removes its own table. Without `afterprint` (Safari's PDF path) the
  first `focus` or `pointerdown` after the dialog cleans up.
- `print.truncated` and `print.page` are grid keys in the types (`GridMessages.text`, `msg`): a literal bundle with them
  compiles, no cast (types only).
- Filters: destroying the grid during a `busyFlash` left `aria-busy` on its root; removed with the timer.
- Popups are kept inside the window less its scrollbars (`documentElement.clientWidth` / `clientHeight`, not
  `innerWidth`): right to left, a popup no longer slides under the left scrollbar.

### Added

- **Angular (`@dzgrid/angular`, Phase 6 step 12; all additive, every 1.0.0 binding unchanged):** inputs `[state]` (with
  `gridState()`: restored before the first request, one request on a server; a value equal to the grid's state or to the
  last one applied does nothing, so `[state]` + `(stateChanged)` never echoes) and `[pinnedRows]` (with `pinnedRows()`,
  live); outputs `(stateChanged)`, `(densityChanged)` and `(selectionChanged)` (before, `(selectionChanged)` bound
  silently as a DOM event that never fired); `DzgController.use(feature)` (a feature's api, typed, no cast) and
  `.grid()` (the instance, e.g. for `print`); functions `selectedIds(controller)` (`{ mode, ids, query }`: the row ids,
  not the grid's keys, and the query to replay « all but these ») and `uiData<D>(c)` (a column's `ui.data`, typed);
  `missing-feature` for `[state]` / `[pinnedRows]` without their feature. Templates for the new `menuItem` slot.
- **Include-only set filter** (owner, 2026-10-29): `ColumnDef.filter: { kind: 'set', exclude: false }` — the set
  filter's list only ever writes no filter or `{ type: 'set', include: [...] }` (never `exclude`, never `blanks`;
  everything ticked on a complete list is no filter; no blanks row). A set filter with `exclude` or `blanks` arriving
  on such a column is ignored with `invalid-filter` (`filter.<col>.exclude` / `.blanks`, detail `exclude: false`), in
  the browser and in the request to a server (docs/behaviors/filter-set.md « Include only »). Sizes (owner, 2026-10-29):
  the set chunk 4 339 / 4 350 (was 4 250), K.8 84 902 / 84 950 (was 84 900), `core/edit` 3 155 / 3 160 (was 3 150),
  `core/state` 1 506 / 1 510 (was 1 500); the core base 29 064 (its guard 29 070, `@dzgrid/core` 29 150 unchanged).
- **Fill in one direction** (owner, 2026-10-29, the owner's tree screen): `fill(blocks, { along: 'row' | 'column' })`
  — every way (the handle's drag, its no-drag click, the keyboard mode, `api.fill`) fills along that axis only; Ctrl/Cmd+D
  with `row` (Ctrl/Cmd+R with `column`) is not taken; another value fills both ways with one `invalid-setting` warning
  (`fill.along`). The rule is the core's: `fillTarget(src, to, along)` in `@dzgrid/core/range` (fill.md 26).
- **Flash duration** (owner, 2026-10-29): `motion({ effects: { flash: { hold, fade } } })` in ms (0–10 000; default
  `{ hold: 0, fade: 600 }`, today's): the mark held at full, then faded; the saved flash takes the same durations;
  reduced motion: a still mark for hold + fade. A bad field: its default and one `invalid-setting` warning per grid
  (`motion.effects.flash.hold` / `.fade`) (motion.md « Its duration »).
- **Tree rows always open** (owner, 2026-10-29): `tree({ fixedOpen: (row) => boolean })` — those rows are open whatever
  the expansion, never closed by the keys, `*`, collapse-all, `rows.expand(false)` or an expansion the host sets (the
  core refuses, no event), never listed by expand-all; no chevron and no 24 px slot, `aria-expanded="true"` kept; other
  parents unchanged. A throw counts as false; a value that is not a function is ignored with `invalid-setting`
  (`tree.fixedOpen`). Style them with `rowClass` and CSS (tree-view.md « rows always open »). `@dzgrid/theme/edit.css`:
  the editor's field in such a cell starts at the indent.
- Sizes of these three (owner, 2026-10-29): `dom/tree` 3 863 / 3 950 (was 3 850), `theme/edit.css` 2 236 / 2 250 (was
  2 200); within their lines: `dom/fill` 3 143 / 3 150, motion 648 / 700 and its chunk 3 479 / 3 500, `core/tree`
  3 490 / 3 500, `core/range` 2 904 / 3 200; K.8 unchanged (84 901 / 84 950; its granted 85 000 not needed).
- **Merged cells inside a tree** (owner, 2026-10-29, step 15; spans.md « In a tree »): `spans()` beside `tree()` is no
  longer refused. A merged or spanned cell joins **consecutive shown siblings only** (same parent, same level; never a
  parent and its children, never across a filler, a loading row or a gap); opening a parent inside a run splits it,
  closing joins it. The tree column merges **leaves only** (a parent keeps its cell, chevron and keys; a `rowSpan` over
  a parent there is cut, `span-clipped`). A column span starting on or covering the tree column is refused
  (`invalid-span`, detail `tree`) and drawn unmerged. A tree now also gets grouped headers and collapsible header
  groups. The travelling label of a long merge sticks under the pinned parents (`--dzg-inset`, written by the tree).
  Full-width rows stay refused beside a tree (`unsupported-combination`, path `settings.fullWidth`, detail `tree`).
  `@dzgrid/core/spans`: `SpanInput.apart?(row)` (a row that never continues a span from the row above) and
  `SpanInput.treeColumn?`; `treeConflicts()` ignores `spans` (still accepted by its type, deprecated).
- **A gap between two categories** (owner, 2026-10-29, step 15; row-gaps.md): new entries `@dzgrid/dom/row-gaps`
  (`rowGaps({ before, size })`, `roots`) and `@dzgrid/core/row-gaps` (`gapsOf`, `gapLayout`, `roots`; types `GapCtx`,
  `GapRule`). An empty space above the rows the rule names (`true`: `size`, 16 px by default; a number: that many
  pixels), scaled with the text, never above the first row, outside every row (no element, no focus, not counted in
  `aria-rowcount`, never selected, copied or exported; not printed in 1.1.0), kept by sort, filter and folding; it
  cuts merged runs. The row under a gap carries `data-gap` and `--dzg-gap`. Beside master/detail: refused
  (`unsupported-combination`, path `rowGaps`). Problems: `invalid-setting` (`rowGaps.before`, `rowGaps.size`),
  `invalid-gap` (a rule that threw or answered no size, once per kind). The DOM base gains one seam: `rowLayout()`
  wraps its layout with the gaps' (`gapsFor`), always the outermost.
- Sizes of step 15 (owner, 2026-10-29): new lines `@dzgrid/core/row-gaps` 409 / 450, `@dzgrid/dom/row-gaps` 575 / 900;
  `@dzgrid/core/spans` 3 914 / 3 950 (was 3 800, raised to the measure plus a small margin); `dom/tree` 3 839 / 3 950
  (down from 3 863: the refusal code went); `dom/spans` 4 733 / 5 050; the DOM base 22 347 / 22 400; K.8 84 912 /
  84 950; `@dzgrid/core` 29 064 unchanged. A new perf line: « tree open + span map rebuilt, one merge column in the
  tree column (100 000 rows) » 20.5 ms (median 18.4).
- **Step 16 — the owner-needs forecast's small options** (owner, 2026-10-29; the owner questions Q16-1…Q16-8 not
  answered yet: each built as its answer A, each choice in one place; sizes over their lines wait for the owner,
  docs/phase-6-steps/step16-plan.md « Sizes awaiting the owner »):
  - **One sort only** (16a): `GridSettings.multiSort: false` (Angular `[multiSort]`, fixed): Shift+click, Shift+Enter
    and a header part's `toggleSort(true)` act as a plain click; the rule is the kernel's (`createKernel({ multiSort })`),
    so every gesture reaches it; the app's own `sort.set` of several is kept (sort.md « One sort only »).
  - **A set list that starts empty** (16b): `filter: { kind: 'set', start: 'empty', selectAll: false }` — nothing
    ticked when no filter is in force, nothing ticked is no filter (Q16-1 A: never `include: []`), with
    `exclude: false` every value of a complete list ticked is no filter (Q16-2, the owner's Q1); no « Select all » box. Another value:
    the default and `invalid-setting` (`columns.<id>.filter.start` / `.selectAll`) (filter-set.md « Starting empty »).
  - **Details on some rows only** (16c): `detail({ isMaster: (row) => boolean })`; the core decides once per row and
    version of the rows (`DetailRows.isMaster?(key)`), the DOM reads it: no chevron, no `aria-expanded`, forward /
    back move columns, expand-all and `initial: 'all'` skip the row, an empty 24 px slot keeps the texts aligned
    (Q16-3 A); a throw: not a master. `nestedGrid` now rebuilds its settings on a new app `context` too (the « detail
    columns that follow the master's » recipe, Q16-4 A) (master-detail.md « Rows without a detail »).
  - **Docs and a column scroll** (16d): `GridApi.ensureColumnVisible?(column)` and `DzgController.ensureColumnVisible`
    (a column into view sideways, no row; `ensureVisible`'s 1.0.0 type kept); recipes: configuration problems logged
    through `(problems)` in dev mode (Q16-5 A), clear the selection after a bulk action, time-slot column groups
    (`docs/recipes/time-slots.md`), a language change.
  - **Rows compared by value** (16e): `GridSettings.sameRow` (Angular `[sameRow]`, fixed; Q16-7 A: opt-in) and
    `sameValues` in the new entry `@dzgrid/core/compare`: in a `rows` replacement or a server answer, a row equal to
    its old copy keeps its old object, only real changes count (a reload of the same data flashes only what changed;
    a server refresh is a delta with its added and removed rows); more than half changed is still a reset; a throw is
    a change and one `invalid-setting` warning (`sameRow`) per load (row-identity-transactions.md « Rows compared by
    value »).
  - **An initial state in plain DOM** (owner demo): `gridState({ initial: { v: 1, sort: [...] } })` applies it before
    the first request — a server grid is asked once (as Angular's `[state]`); a stored state (`persist`) applies over it
    (sort.md « An initial sort »). `@dzgrid/dom/state` 1 211 / 1 224 (owner's +2 % rule).
  - **`tree-column-not-first`** is told once per order of the visible columns, never again at a row update or a
    column hidden and shown back (tree-view.md).
  - **Open rows by id** (16f): `expandedIds(controller)` in `@dzgrid/angular`, the ids of the open data rows (fillers,
    details and pinned keys left out); restore with `[expanded]` (angular-parts.md).
  - **New rows after a refresh** (16h, owner Q16-9 A): `freshRows({ ms })` in the new entry `@dzgrid/dom/fresh-rows`
    (texts `locales/<lang>-fresh`, look `@dzgrid/theme/fresh-rows.css`): the rows a live change added (a transaction,
    or a reload / a server's answer for the same page and query with `sameRow`) and the query keeps carry
    `data-dzg-fresh` for 5 s (0–60 000 ms) wherever they are drawn — a tint and a bar at the inline start, still under
    reduced motion — and one polite sentence counts them (« 3 nouvelles lignes »); `freshRows({ rowsArrived: (keys, source) => … })` gives the keys. Never on
    a first load, a page, a sort or a filter, nor when more than half the rows changed. `--dzg-fresh-color`: the
    palette's success, a hue apart from the selection and the flash (Clinic and the high-contrast palette a violet,
    Bootstrap its warning). A server source without `sameRow` tells `missing-feature` (`freshRows`, `sameRow`); a bad
    `ms` `invalid-setting` (`freshRows.ms`) (fresh-rows.md). Sizes: new lines `dom/fresh-rows` 544 / 700, texts
    115 / 132 / 197 under 150 / 150 / 200, `fresh-rows.css` 308 / 350; 0 B elsewhere.
- **A documented hook for styling one header group** (owner, 1.1.0): every group header cell carries `.dzg-hgroup`,
  `data-g="<ColumnGroupDef.id>"` and `data-level`, now a stable public contract pinned by a test (left to right and
  right to left): `.dzg-hgroup[data-g="REAL_TIME"] { background: var(--app-…); }` from the app's sheet. An empty
  `header` shows the id: to hide a label keep a real `header` and hide it visually (theming.md, header-groups.md).
- **`DzgController.clearFilters()` and `.resetState()`** (owner, 1.1.0): every filter and the search emptied, the sort
  kept, one request; and, with `gridState()`, the grid as defined at creation (columns, groups, sort, filters, search,
  page, density) in one request, `(stateChanged)` following, no loop with `[state]`. In the DOM: `GridStateApi.reset()`.
- **A content part per column-menu item** (`@dzgrid/dom/column-menu`, owner Q12-2): `MenuItem.part` names a part of the
  new slot `menuItem` (`SlotContext['menuItem']`: `id`, `label`, `kind`, `checked`, `disabled`, `column`); it paints the
  item's content in an `inert`, `aria-hidden` host, the item keeping its role, state, keys and its `label` as its name.
  Unknown name: `unknown-part`.
- Docs: the outputs `<dz-grid>` has and the silent unknown-output trap (angular-parts.md); « Keys and ids » and how to
  replay an « all but these » selection (selection.md).
- Example: `?screen=audit-url`, the audit screen with its layout in the address, its chunk on demand (`example:bytes`
  (5), `example:ssr --screen audit-url`). Playground: `orders.html` (moving, ⋮ menu with an item drawn by a part,
  chooser, density, layout in the storage and the address), `hr.html` (collapsible groups, a wrapped column with
  automatic row height, an editable pinned totals row).

- **Printing** (`@dzgrid/dom/print`, Phase 6 step 11, docs/behaviors/print.md; owner Q-I, O9): `preparePrint(grid,
  { maxRows, title })` writes the rows the grid shows — filtered, sorted, searched; a tree's shown rows, indented; top
  pinned rows first and bottom ones last; a paged grid's shown page with « Page 2 of 5 » in the caption — as a real
  `<table>` beside the grid (`caption`, `th scope="col"`, header groups as `scope="colgroup"` rows with a `<colgroup>`
  each, `dir` and `lang` of the grid), the screen's text of each cell (formatter, parts' text, edits shown), merged
  cells written on every row, a full-width row as one cell; detail panels, loading and filler rows left out. Built in
  slices of about 8 ms, a second call cancels the first, the cleanup is idempotent; the screen grid is not touched.
  Above `maxRows` (5 000): the first ones, a line saying so (`print.truncated`) and one `print-too-many` problem
  (counts only). `print(grid, options)` adds the browser's dialog (the newest call's only) and the cleanup on `afterprint` (or the first
  `focus` / `pointerdown` after it, when none comes); a cancelled `preparePrint` resolves null. Texts in
  `locales/{en,fr,ar}-print`, spread into the grid's messages; `PrintMessageKey`, `PrintMessages`, the `print-too-many`
  problem code (types only).
- **`@dzgrid/theme/print.css`** and `print.unlayered.css` (and `print.scss`): the table's borders, header repeated on each
  page, no row cut, the page's own content hidden while printing — explicit enough to survive an unlayered reset such
  as Tailwind's preflight (use the unlayered twin there).
- The spans feature exposes its current span map (`SpanFeature.map`), read by the print table.
- Playground: `print.html` (1 200 patients × 12 columns, `?lang=ar`, `?rows=5001`, `?preflight=1`) and « Imprimer » on
  `orders.html`; `npm run test:browser -- --only print` reads Chrome's PDF back (`scripts/pdf-text.py`, pdfminer.six).

Sizes (gzip): `@dzgrid/dom/print` 1 580 / 1 600 over the DOM base; `print.css` 334 / 400, `print.unlayered.css`
292 / 400; texts 132 / 140 / 160 (150 / 150 / 200). The DOM base, core, K.8 profile and Angular unchanged.

### Changed

- `gridState()` without `persist` no longer ends a server model's hold it did not make (it never made one): the holder
  (the Angular wrapper's `[state]`) ends it, so the restored state is the first request. No change with `persist`.
- Sizes (owner Q12-1): the Angular wrapper's line 7 000 → 7 300, the K.8 audit profile's 84 450 → 84 800; the real
  Angular example's 92 500 → 95 000 (owner, measured 94 596).
- `npm run example:bytes` fails on a missing, failed or stale example build (a stamp written by a clean
  `example:build`), instead of measuring an old one: the example build had been broken since 1.0.0 unnoticed.
- Sizes at the close (`size-budget.json`, ROADMAP « Phase 6 — close »): every line the measure + 10 %, rounded up to
  50 B, capped by the owner's grants; a line without a grant is its own ceiling (`scripts/rebudget.mjs`). Lowered:
  pagination 3 550 → 3 450, editors-list 1 400 → 1 350, the pasted-HTML chunk 600 → 550, `print.unlayered.css` 400 →
  350; raised within their grants: `dom/spans` 4 950 → 5 050 (Q-B 5 300), `dom/range` 5 050 → 5 200, `dom/fill`
  3 100 → 3 150 (Q1), `dom/columns` 4 100 → 4 200, `columns.css` 1 150 → 1 200 (Q6-6), `dom/pinned-rows` 2 200 →
  2 300 (Q2). The DOM base 22 400, core 29 150, K.8 84 800, Angular 7 300 unchanged.

### Tests and tools

- The light « real app » page (`playground/real-app.html`) and `npm run test:real-app` (Chrome, phase closes only):
  Tailwind 3's preflight unlayered, a brand on the tokens, the unlayered theme, comfort and print sheets; row boxes,
  set-filter pills, the inline period with `apply: 'button'`, header search boxes, the pager and its selection buttons,
  the ⋮ menu, the chooser; light and dark at two sizes: no horizontal overflow, square pager buttons only, one box per
  set-filter row, popups inside the viewport, the focus in each popup on open (« Du » for the period); six screenshots
  compared with `docs/screenshots/real-app/`.
- `npm run pack:local` stamps `1.1.1-local.<time>`: above 1.1.0.

## [1.0.0] - 2026-10-28

The first release on npm: `@dzgrid/core`, `@dzgrid/dom`, `@dzgrid/theme` and `@dzgrid/angular`, all at 1.0.0
(0.1.0, 0.2.0 and 0.3.0 were prepared locally and never published; their entries below are part of this release).
From 1.0.0 on, a breaking change to the public API needs a major version; later phases add features in minors.

- **Phase 1, the core** (`@dzgrid/core`): typed row identities, calendar days kept apart from instants, columns,
  sorting and filtering that follow the language (Arabic folding, Arabic-Indic digits), quick search, selection,
  paging, the keyboard model, problems as values. No DOM, no `Date`, no dependency; conformance cases in JSON.
- **Phase 2, the DOM layer and the theme** (`@dzgrid/dom`, `@dzgrid/theme`): virtual rows and columns, pinned
  columns, right to left, the WAI-ARIA grid pattern, popups in the top layer; the theme in a cascade layer, light and
  dark, more contrast, forced colours, every pair checked for contrast.
- **Phase 3, server, filters, export, Angular**: server rows behind a request gate, filter UI (text, number, set,
  day, instant with tzslot), cells spanning rows and columns, the CSV export, English / French / Arabic
  messages, motion (optional GSAP peer); `@dzgrid/angular` (`<dz-grid>`, signals, zoneless first, parts as
  components or templates, Angular 19 to 22).
- **Phase 4, tree and master/detail**: a WAI-ARIA treegrid with lazy children, master/detail rows with nested grids,
  sticky parents, the filter row.
- **Phase 5, editing**: F2 / Enter / typing opens an editor; the application's `save` decides; refusals said and
  shown; undo and redo; blocks of cells, the clipboard in TSV, the fill handle, Ctrl+D / Ctrl+R, bulk edit; showcase
  themes and Tailwind CSS 3 / 4 and Bootstrap 5.3 bridges.
- **Phase 6 so far, advanced columns**: moving columns, the column menu, the column chooser, keyboard resize and
  autofit, `GridState` (save and restore, local or in the address), collapsible header groups, editable pinned rows,
  automatic row height, the optional comfort stylesheet; the owner's integration feedback (below).

### Release

- Every shipped manifest: built JavaScript and declarations only (`exports`, `types`), `sideEffects` (false; the
  theme's CSS kept), licence, repository with its folder, homepage, bugs, keywords, `engines` (Node ≥ 22),
  `publishConfig: { access: public, provenance: true }`, a short README and the licence. `publint` clean;
  `@arethetypeswrong/cli` clean under its `esm-only` profile (the packages are ESM only).
- `.github/workflows/release.yml`: on a `v*` tag, the gates, then npm trusted publishing (OIDC) with provenance, in
  dependency order (core, dom, theme, angular), skipping versions already on npm; `scripts/release.mjs` (`release:check`,
  `publish:release`, `publish:dry`, `publish:verify`). The owner's steps: `docs/release-1.0.0.md`.
- GSAP's licence re-read before publishing (`docs/phase-5-steps/gsap-license.md`): an optional peer, never bundled.
- `npm run pack:local` stamps `1.0.1-local.<time>`: above 1.0.0, never shadowed by the published version.

### Known limits

- Phase 6 is not closed: printing and the Angular inputs for the Phase 6 features (and their demos) are still to come.
- Still open by hand: input methods and phones (a11y 124a–b), real Excel / Google Sheets / Safari checks,
  screen-reader listening, the Arabic review.
- Phases 7 to 11 (row grouping, infinite server rows, xlsx / menus / status bar / advanced filter / row dragging,
  pivot, hardening) and the documentation website come later.

### Phase 6 and integration feedback in detail

### Fixed (the fourth look)

- **The footer's selection actions** (« Select all N rows », « Clear selection ») share the pager's class and were drawn
  in its 2rem squares since the second look: their words wrapped over each other and over the count. The square is the
  pager's nav buttons' alone (`[data-go]`); the footer's buttons keep one line (`white-space: nowrap`) and size to their
  words. Bytes found in the theme (the set list's focus offset joined the cells' rule, two focus rules merged). (app-feedback 38)

### Added

- The owner's third look (an app, 2026-10-27; `docs/phase-6-steps/app-feedback.md` 30–37, decisions
  « Feedback after a client filter », « Comfort stylesheet »):
  - **`filters({ busyFlash: ms })`** (opt-in): `aria-busy` on the grid's root for that long after each filter change,
    one timer, nothing blocked; the comfort sheet draws a spinner over the rows meanwhile. For a client grid, whose
    filtering is instant. (filter-ui.md)
  - **`@dzgrid/theme/dzgrid.comfort.css`** (and `dzgrid.comfort.unlayered.css`, `comfort.scss`): an optional sheet with a
    default spinner (over the loading overlay's words and during a busy flash; it turns only under
    `prefers-reduced-motion: no-preference` and not `motion: false`) and near-invisible scroll bars (thin, the thumb in
    `--tz-border`, `--tz-fg-muted` on hover or focus, Safari by `::-webkit-scrollbar`, the system's under forced colours;
    `--dzg-scrollbar: auto` restores the system's). Its own size line (650 B gz).
  - The theme: a line at the pinned columns' edge; the header search box's magnifier in the accent when its column is
    filtered.

### Fixed (the third look)

- **Flexible columns with the selection boxes**: they shared the whole view and the boxes' 40 px came on top, so a grid
  with `checkbox: true` and a `flex` column always scrolled 40 px sideways. (app-feedback 34)
- **The period form's FROM / TO**: the input fills its field (tzslot gives it 8.5rem: half the box, a box inside the
  box), one focus ring, the field's (tzslot request T12). (app-feedback 30)
- **The focus when a date popup opens the first time**: it waits on the form while the date kit loads, then goes to the
  field (it went to the hidden « Condition » of a single-operator column: nowhere). (app-feedback 31)

- The owner's look at the integrated screen (an app, 2026-10-27; `docs/phase-6-steps/app-feedback.md` 11–22,
  decisions « Owner's-look budgets »):
  - **`filters({ apply: 'button' })`**: the popup's fields are a draft in the browser too (set ticks, date picks, text),
    sent at Apply or Enter, dropped on closing. `'live'` stays the default. (filter-ui.md)
  - **`filters({ dateZone: false })`**: the instant form does not say its zone (an application with one zone).
  - ~~The period form's FROM and TO show the locale's date pattern, lower case (`dd/mm/yyyy`), as placeholder.~~ Removed
    by the second look (below): the pattern was English in a French grid.
  - Playground: `owner-look.html` (`?theme=dark|light`), a products screen set up as the app's, with its brand on the
    documented tokens.

### Changed

- **Breaking (unpublished): a `filterOption` part paints the label area only.** The grid keeps its own box before it and
  its count after it (the app had drawn a second box); the part's host is `inert` (no focus can land in it, review
  finding 4), no longer `aria-hidden`. (filter-set.md)
- **`header.filterBox` takes the title's place**: the box, the column's name as its placeholder, a magnifier (theme); the
  column has no filter button. The summary kinds keep the name beside it. (parts.md)
- **The set filter**: the search box has a placeholder and no label above it (`filter.set.search` is now « Search… » /
  « Rechercher… » / « بحث… »); rows 2.25rem; the list as high as its rows (at most 18rem), no empty area under a short
  list.
- **The filter popup**: Apply is the primary button (the accent), Clear the secondary one; native boxes in the accent
  (`accent-color`); more room (padding and gaps .75rem, fields 2rem high).
- **Every popup stays inside the window**: placed again whenever its size changes (`ResizeObserver`: a date kit
  arriving, a list filled), and, with room neither below nor above, its end at the window's (it was the menu's only).
- Budgets (owner): `@dzgrid/dom/filters` 10 100, the set chunk 4 250, the date adapters 2 800, the K.8 profile 84 300.

- The owner's second look (2026-10-27, light theme; `app-feedback.md` 23–28):
  - **The period form**: each end's label on its field's row (DU / AU one column, the fields the next), no placeholder,
    no « Période » heading over them (the group keeps the name), at least 18rem wide.
  - **Every popup ends 8 px inside the window** when it would reach the edge (it ended on it).
  - **The pager's buttons are square**, 2rem × 2rem, the glyph centred; the footer's items .5rem apart (« Page 1 sur 1 »
    with room).
  - **The set filter**: the search box, the count line and « Select all » .5rem apart (a host's reset of `p` margins
    had left the count squeezed between them).
  - Playground `owner-look.html`: the app's selection boxes and 15 px cell padding, `?preflight=1` (Tailwind 3's reset,
    the theme unlayered), `?loading=1` (the grid's loading state with the app's spinner).

### Fixed

- **The selection box became a 10 × 16 pill** in a cell whose padding leaves less than 1rem (an app's 15 px in the
  40 px column): the box no longer shrinks (`flex: none`).
- The date popup on the last column was cut by the window's edge (Sunday, Apply, the next-month arrow hidden): it was
  placed while its kit was still loading and never placed again.

### Added (feedback pass)

- The feedback pass (« retours d'usage », an app, 2026-10-27; `docs/phase-6-steps/feedback-plan.md`,
  decisions « Feedback pass »):
  - **The period form in the filter popup itself** (owner Q2): FROM and TO typed fields (tzslot's `createDateInput`),
    one month of tzslot's inline calendar (`createDateRange`; `dateCalendar.months` for more) and the shortcuts as
    buttons, composed by DzGrid in the column's popup: no second panel over the popup, nothing outside the window on the
    last column, one Escape closes. Between two moments: each end with its hour. (filter-date-picker.md)
  - **A part for the set filter's option row**: slot `filterOption`, named by `filter: { kind: 'set', optionPart }`; told
    `value`, `label`, `count`, `countText`, `selected`, `blank`, `column`, `toggle()`; the grid keeps the row, its name,
    keys and window. (filter-set.md)
  - **`ColumnDef.ui.data`**, the app's own data for the column's parts, delivered as is; another key of `ui` is a warning
    `unknown-ui-key`. (parts.md)
  - **`data-column` / `data-kind` on the filter popup's content**, for an app's global CSS (owner Q5). (theming.md)
  - A column naming a header or tooltip part without `slots()` (or `header.filterBox` without `filters()`) is a
    `missing-feature` warning at `columns[i].ui.header|tooltip`.
  - Docs: a header search (« filter as you type ») part over the column's filter, `dzgrid.unlayered.css` for an app with
    an unlayered reset, `--dzg-row-height` read-only (use `rowHeight`), Angular notes (`[slot]` a binding, CSS escapes).
  - Playground: « Retours d'usage » (`?filters=1&popup=1&dates=1&sets=1&pills=1&paging=client`): pills, one operator,
    the period form, the pager's arrows.

### Changed

- **tzslot 2.4.0**: the date kits and the editors' calendar import `@tzslot/dom/lazy` / `@tzslot/core/lazy` (T3): no
  Temporal polyfill bundled; a date kit's first use downloads 33 317 B gz instead of 66 962. The optional peers ask
  `>=2.4.0 <3` (was `>=2.2.0 <3`); a chunk exports `ready`, awaited by the loader.
- French `filter.clear`: « Effacer {column} » (was « Effacer le filtre {column} »); the popup's Clear button shows the
  text without the column and keeps it in its name.
- The tree, detail and group chevrons are a character (U+203A) turned by `rotate`, no longer borders: `--dzg-chevron`
  is `90deg` / `-90deg` open, unset closed; `--dzg-gch` `90deg` / `-90deg` / `0deg`.
- The theme draws the selection box's edge with an outline (dashed when refused, `CanvasText` in forced colours).
- The period form opens on one month (two before); a stored shortcut the form does not offer shows its days.
- Budgets (owner Q1, the lazy kits by the strict need): date adapters 2 600 → 2 745, set chunk 4 200 → 4 205, the
  editors' calendar 1 500 → 1 520.

### Fixed

- **The pager's arrows were empty buttons in an app with an unlayered reset** (Tailwind 3's preflight): they were
  layered CSS borders. They are now characters in the DOM (`aria-hidden`, mirrored right to left by the browser); the
  same fault removed from the tree, detail and group chevrons and the value list's box.
- **An unticked selection box was invisible in the light theme** under the same reset: its edge is an outline.
- « Condition » no longer shows for a column offering one operator (`ops: ['betweenDays']`).
- A long column name no longer wraps the filter popup's footer.
- The neighbouring month's days in the period form's calendar are unfaded in a popup (T11, `--tz-cal-outside-opacity`
  on `.dzg-popup`).

### Added (Phase 6)

- `@dzgrid/dom/auto-height` (Phase 6 step 9; docs/behaviors/auto-height.md, owner Q-R1, Q9-1..Q9-4): `autoHeight()` —
  rows as tall as their tallest wrapped cell (`ColumnDef.wrap: true`), never under the row height; measured after each
  paint in one read (hidden copies of the wrapped cells, written, read, removed) and painted again in the same frame
  (three passes at most), the row at the view's top held in place (S3: 0 px at 10 000 rows in Chrome, Firefox and
  WebKit, a million rows with scaled scrolling); measured again when the wrapped columns' widths, the row height, the
  direction, the language or a row's text change, and when late fonts load; not while an editor is open in the row;
  composed with `detail()` panels in either order; one `auto-height-large` warning above 10 000 rows. `wrap` without
  the feature wraps and clips, with a `missing-feature` warning; a fixed `rowHeight` wins (nothing measured); pinned
  rows keep one line (Q9-1). Base seams: `GridContext.again` (a measure after the paint), the cells' `data-wrap`, a
  row's height rewritten on a re-layout of the same data. Demo `playground/auto-height.html` (« Remarques », fr / ar,
  details, `?rows=1000000`).

- Pinned rows, part 2 (Phase 6 step 8b-2; pinned-rows.md 17–18, owner Q1, O8): blocks of cells, copy, cut, paste,
  Delete, Ctrl+D / Ctrl+R, the keyboard fill mode, the fill handle and bulk (Ctrl+Enter) inside one pinned band, by the
  keys and the mouse; never across a band's edge (Shift+keys stop there, a drag stays on its band's rows, a crossing
  Shift+click or API block is refused); a paste past a band's last row counted outside; Ctrl+A stays the body's; the
  column menu's « Fill down / right » on a focused pinned cell. DOM context seams `pinTop`, `pinAt`; `range/geom`'s
  `cellAt(g, p, dy, key?)` and `autoScroll(g, p, key?)`.

### Fixed

- Rows laid out again in the frame right after a scroll (a detail panel measured, a late measure) put the view back
  where the last paint left it; the anchor is now the row the user scrolled to, and a scroll written just before the
  frame is read by the paint (Phase 6 step 9, virtual-scroll.md).
- `detail()` taken away sets `layoutFor` back to none instead of deleting it (so a feature laying out around it keeps
  its own).
- A body drag (block or fill) under a top pinned band landed its rows too low: the body's rows are measured from the
  band's foot (8b-2).
- A pinned cell's overlay id is its key after a NUL (review R1): a body row whose id is the pinned key's text no longer
  shares its edits (`core/edit`, `dom/edit` marks, motion saves, a copy and a fill's source).
- `filters({ dateCalendar: { months } })` over 12: capped at 12, with an `invalid-setting` warning (review R2).
- Enter / Shift+Enter (`enterMoves: 'down'`) on the body's last / first row no longer goes into a pinned band (review
  R3); the arrows still cross.
- `restoreState`: the O1 rule counts the columns a closed group folds, so a state never leaves zero columns shown
  (review R4).

- `@dzgrid/dom/pinned-rows` (Phase 6 step 8b-1; docs/behaviors/pinned-rows.md, owner Q-P = C, Q2–Q5, O8, C6):
  `pinnedRows({ top, bottom })` — rows pinned under the header and at the grid's foot (a reference row, a totals row),
  each band a named `rowgroup` (`pinned.top` / `pinned.bottom`, texts `locales/{en,fr,ar}-pinned`), never sorted,
  filtered, paged or selected, counted in `aria-rowcount` and numbered header → top → body → bottom; the body's view
  shortened by them (WCAG 2.4.11), both together at most half the view (a taller band windowed, moved by the wheel and
  the focus); the bottom band at the foot when the body is short (Q3). Keys across the bands (Down / Up from the header
  through the top band, the body, the bottom band; PageUp / PageDown and Ctrl / Cmd edges into the body; Left / Right
  inside a row, mirrored right to left). Editable through `edit()` and `editors()` like body rows: same keys, saves,
  marks, refusals and undo; Tab and Enter's move stay inside the band; never order-stale. `api(grid)`: `set` (one side
  at a time, an id kept keeps its focus and open field), `get`, `rows(side)`. Problems: `duplicate-row-id` /
  `invalid-row-id` (path `pinnedRows.top[i]`), `too-many-pinned-rows` (warning, above 5 on a side). Its look in the new
  `@dzgrid/theme/pinned-rows.css` (raised background, a 2 px line, `CanvasText` in forced colours; `--dzg-pinned-bg`,
  `--dzg-pinned-line` in `check:contrast`). Blocks, paste and the fill inside a band: step 8b-2.
- Core: `GridKernel.rowOf(key)` (a body row, else a pinned one); `EditableRule`'s third argument `EditableInfo`
  (`{ pinned }`); `SaveChange.pinned`; `DataNode.pinned`; `RowClassContext.pinned`; the event `pinnedChanged`;
  `assignKeys(ids, path, make?)`; internal `setPinned`, `isCellKey`. DOM base: `RowRenderer.spawn(layer, peer?)`, the
  context's `pins`, `move`, `rowsOf` seams.
- **Breaking (unpublished):** `pinnedKey(side, id)` is keyed by the row's id (`p:t:1:a`), no longer by a position, and
  returns null for an unusable id instead of throwing.

- `filters({ dateCalendar: { months, presets } })` (docs/behaviors/filter-date-picker.md, Calendar options): the
  period field's months side by side (2 by default) and its shortcuts, a list of `RelativeRange` names in the host's
  order (the six by default, `[]` for none); still none between two moments. A value it cannot take is dropped with an
  `invalid-setting` warning, never thrown. Type `DateCalendarOptions` from `@dzgrid/dom/filters`.

- `@dzgrid/dom/groups` and collapsible header groups (Phase 6 step 7; docs/behaviors/header-groups.md, owner Q-GH,
  Q8-1–Q8-5): `ColumnGroupDef.collapsible` / `open`, `ColumnDef.groupShow: 'open' | 'closed'`; `groups()` (with
  `spans()`) draws a 24 px button at the group header's inline end (`aria-expanded`, named), Enter / Space on the group
  header, the focus moved off a column that goes, a polite sentence with the count shown; `groups().api(grid)`
  (`toggle`, `isOpen`, `reset`, `get`, `set`, `collapsible`). The open state is its own, never `hidden`; nested groups;
  a group split by a pin keeps one state. Core: `ColumnModel.folded` / `fold()` (+35 B), `@dzgrid/core/spans`
  `groupTable`, `foldedColumns`, `diffState`. `GridState.groups` saved and restored (`gridState()`), the menu's « Reset
  columns » brings the groups back, the chooser keeps a group-hidden column ticked (`chooser.inClosedGroup`). A fold
  clears the block of cells. Texts `group.*` in `-columns` (600 / 720 / 900).
- **Breaking (unpublished):** a `-columns` bundle must carry `chooser.inClosedGroup` (`columnsChooser()` throws without
  it) and the `group.*` keys when a tree has a collapsible group (`groups()` throws). A restore's `groups: {}` now brings
  every group back to its definition.

- `@dzgrid/dom/columns` part 2 (Phase 6 step 6; docs/behaviors/column-resize.md, owner Q-K3, Q6-1, Q6-2, Q6-6, O10): the
  keyboard resize mode — Alt+R on a focused column header (read by the key's place, then its letter), arrows ±10 px
  (Shift: 1) mirrored right to left, Home fits, Enter keeps, Escape restores the width and the flexibility, Tab / a
  press / the focus leaving / a sort keep it quietly; a dashed outline (`--dzg-resize-mode`, 3:1), the width said once
  after a pause. Auto-size: the real header and mounted cells measured (badges, Arabic shaping, tree indentation) plus
  the first 200 displayed rows' texts, in one read phase; one `column.state` patch. `ColumnsApi.autoSize(ids, { say })`,
  `autoSizeAll({ say })`, `resizeMode(id)`; a double-click on a header's edge fits the column (mouse, pen); the column
  menu's « Ajuster cette colonne / toutes les colonnes » and « Redimensionner au clavier » appear with `columns()`. No
  − / + / ✓ buttons: the single-pointer way is the menu's « Élargir / Rétrécir » (Q6-1).
- `fromSearchParams(params, { include? })` (review 2026-10-27): typed filters and the search are read from an address
  only when the application opts in, as when writing (O6); `toSearchParams` falls back to the sort alone when columns
  and sort are still over 4 KB (`sort-only`); a state's density must be one of the three strings.
- **Breaking (unpublished):** a `-columns` text bundle must carry the eight `size.*` keys; `columns()` throws at setup
  without them (the locales `en/fr/ar-columns` have them).

- `@dzgrid/core/state` and `@dzgrid/dom/state` (Phase 6 steps 5–6; docs/behaviors/grid-state.md, owner Q-S1, Q-S2, O1, O6,
  O7, E5-1–E5-8): the grid's state as a small versioned JSON — columns (order, width a user set, hidden, logical pin),
  header groups (step 8), sort, filters, search, page and size, density; never a row, a key or a cell value.
  `captureState` / `restoreState` / `checkState` / `stateText` (pure): older versions upgraded step by step, newer or
  odd ones refused (`state-version`, nothing applied), unknown columns and groups skipped (`state-column`,
  `state-group`), wrong fields skipped (`state-field`), never every column hidden, `hideable: false` never hidden,
  `movable: false` kept in its place; one server request per restore (the server model's `hold`). `gridState({ debounce?,
  persist? })`: `api(grid).state()` / `setState()`, `stateChanged` once per gesture (never the host's nor a restore's),
  `stateRestored`; `persist: { key, include? }` reads the browser storage before the grid's first request (one request
  at start), `persistLocal(grid, key)` later; blocked, full or bad storage: one `state-storage` warning. The address:
  `toSearchParams(state, { name?, include? })` → `{ params, problems }`, one `grid=1.` + base64url parameter, typed
  filters and the search left out unless `include` names them, over 4 KB only columns and sort (a warning);
  `fromSearchParams(params)` → `{ state, problems }`. Never a cookie, never the history. Demo `playground/state.html`.
- The column menu's density line says `densityChanged { density, source: 'user' }` (density.md 2); events
  `stateChanged`, `stateRestored` in `GridEvent`; `ProblemCode` gains the `state-*` codes (a type only).

- `@dzgrid/dom/columns-panel` (Phase 6 step 4; docs/behaviors/columns-chooser.md, owner Q-C1, Q-C2, Q-H, O1, O5, O12,
  Q4-1–Q4-4): « Choisir les colonnes ». `columnsChooser()` and `api(grid).open(anchor?) / close() / isOpen`, opened by
  the column menu's « Choose columns… » (`use: { chooser }`) or the application's own button: a modal dialog named by its
  title, focus in its search box (visible label), every listed column in the grid's full order (start-pinned, centre,
  end-pinned, hidden ones included) inside its header groups, a native checkbox each (changes apply at once, one patch,
  said; the last shown column and `hideable: false` disabled but reachable), a search folded as the quick search (accents,
  Arabic hamza forms and short vowels; a group's name shows its columns; the count said after a pause), reordering by
  Alt+ArrowUp / ArrowDown (Option on a Mac), ▲ ▼ (WCAG 2.5.7) and a handle the mouse, a pen or a finger drags (the place
  said among all listed columns, hidden ones counted; never across a pinned edge; groups kept whole; locked columns kept),
  « Show all », « Reset » (the menu's patch), live sync with focus kept. Texts: twenty `chooser.*` keys in
  `locales/{en,fr,ar}-columns`; look in the new `@dzgrid/theme/columns-panel.css` (contrast pairs added).
- `@dzgrid/core`: `ColumnDef.chooser?: false` (type only): a column left out of the chooser's list.

- `@dzgrid/dom/column-menu` (Phase 6 step 3; docs/behaviors/column-menu.md, owner Q-M1, Q-M2, Q-K1, Q3-1–Q3-4,
  S12-Q12): the column ⋮ menu. A ⋮ button on each column header of 96 px and more (out of the tab order, shown on hover,
  focus or touch), a right-click (Shift+right-click keeps the browser's), Shift+F10 and the Menu key, Alt+ArrowDown where
  the column has no filter popup, a Mac's Ctrl+click: an APG menu (arrows wrapping, Home / End, folded type-ahead, Enter /
  Space, Escape / Tab back) with sort, pin, widen / narrow (the menu stays open, the width said after a pause), move one
  place (with `columns()`), « Recopier vers le bas / la droite » on the current block (with `range()` and `fill()`: the
  fill's ≥ 24 px pointer way, WCAG 2.5.8), « Filtrer… », hide (never the last column), « Choisir les colonnes… » (step 4),
  reset to the definitions, an optional density line (`onDensity`), and the application's items (`items`, radio and
  check items, `keepOpen`, an icon class, host `classes`). Opened by a pointer it never moves the grid's focus: a block
  survives. Texts `locales/{en,fr,ar}-column-menu`, look in `@dzgrid/theme/columns.css` (contrast pairs added).
- `@dzgrid/core`: a `column.state` patch may give `width: null` to clear the user's width (the definition's again, a
  flexible column flexible again; owner Q3-3). `ColumnDef.hideable?: false` and `ColumnDef.menu?: false` (types only).
- `@dzgrid/dom/fill`: `down({ user: true })` / `end({ user: true })` write as the keys (source `user`); without it the
  API's own source, unchanged.
- `@dzgrid/dom/popup`: `from` (placed by another element or at a point), `align: 'end'` (end edges aligned) and `back`
  (where the focus goes on close).

- `@dzgrid/dom/columns` (Phase 6 step 2, part 1; docs/behaviors/column-move.md): moving columns. A header dragged with the
  mouse (never a finger; a pen clicks) past 4 px: a ghost, an insertion bar on the gap (logical, right to left mirrored),
  auto-scroll near the centre's edges; dropped among pinned columns it pins there, out of them it unpins; one
  `column.state` patch and one `columnsChanged` (source `user`), the new place said; Escape cancels. Ctrl+Shift+arrows,
  Home, End on a header (Cmd+Shift on macOS) move it within its segment, the place said after a 300 ms pause.
  `movable: false` columns keep their place. `api(grid).move()` for the column menu (step 3), `dropTargets` for the
  group zone (Phase 7). Texts `locales/{en,fr,ar}-columns`, styles `@dzgrid/theme/columns.css` (`--dzg-move-bar`,
  checked at 3:1). No drop animation (Q2-2). WCAG 2.5.7's single-pointer way comes with the menu (step 3); nothing is
  published before.

### Fixed

- **Accidental fills** (owner's report on `orders-edit.html?focus=range`, 2026-10-26: a block growing by one row
  written with its first row, a whole column written with one value). `@dzgrid/theme/fill.css`: the handle's hit box is
  its 8 px square and 2 px (10 × 10 px), no longer 24 × 24 px over the corner cell; a press near a cell's corner selects.
  `@dzgrid/dom/fill`: a drag of the handle starts after 4 px of movement. WCAG 2.5.8 through its equivalent controls
  (click-then-click, keyboard fill mode, Ctrl/Cmd+D/R; `fill.md` 21).
- `@dzgrid/dom/range`: the block's corner is taken at the release point too (a release with no move before it).
- `@dzgrid/dom/range`: an application's `clear()` during a drag stops the drag (the release no longer brings a block
  back). `@dzgrid/dom/fill`: a block change or `clear()` from the application cancels a fill under way; a row joins the
  fill's target only once the pointer is half a row inside it (an edge slip fills nothing).

### Changed

- `@dzgrid/dom/popup`: a modal popup's Tab trap skips controls taken out of the tab order (`tabindex="-1"`): Tab from
  its real last control wraps to the first, Shift+Tab from the first to the real last (before, a `tabindex="-1"` button
  or input still counted as the last, and Tab left the popup).

- The header's `aria-keyshortcuts` is written by the base once, joining the features' lists (`FeatureHandle.shortcuts`),
  deduplicated and sorted: the filters no longer write it alone (they wiped any other), `columns()` now declares its
  moves (`Control+Shift+ArrowLeft/Right`, `Meta+…` on macOS). A popup that fits neither below nor above its anchor is
  kept inside the window (its end at the window's end) instead of running off it. With `columns.css` loaded, the edit
  feature's reapply mark is drawn last among the header's buttons (`order: 3`), clear of the resize grip.

- `@dzgrid/dom/range` (owner S12-Q15, revises S11-Q1 for the pointer): after a mouse drag the focus stays on the START
  cell, the anchor, as in Excel (the release moves no focus, so an auto-scrolled drag keeps its view); the fill handle on
  the block's far corner. Shift+arrows after a drag
  move the far corner (the focus goes there with them: the keys keep QB2). A fill still leaves the focus where it is,
  the block source ∪ filled, the handle at its new corner. Shift+click unchanged (the focus to the clicked cell).
- `@dzgrid/dom` + `@dzgrid/theme` (owner S12-Q16): Escape on a cell, with `range()`, also puts the grid in a quiet state
  (`data-dzg-quiet` on the root): no ring, inner line or tint on the focused cell, no tint on its row, no fill handle.
  The focus stays (screen readers keep it); any key, a press in the grid, the focus coming back or a block set by the API
  ends it (WCAG 2.4.7: `range-selection.md` « Escape: the quiet state »). A second Escape changes nothing; an Escape
  another feature takes (a fill cancelled, an editor given up) or one with a modifier does not go quiet.
- `@dzgrid/dom/range`: in a closed shadow root, a press on the grid's own header no longer clears the block (the shadow
  root decides for the presses inside it). `@dzgrid/dom/fill`: one outside press with the click-then-click fill armed and
  a block says one sentence (the block's « cleared »; the fill's cancel silent).

- `@dzgrid/dom/range` (owner S12-Q13, replaces S12-Q11): a pointer press outside the grid clears the block
  (`rangeChanged` source `user`, said once as Escape). A press inside an element marked `data-dzg-keep-range` keeps it
  (an app's « Envoyer / Exporter » button), as does a press on the grid's own popups, a nested grid, or the page's
  scrollbar; shadow roots are followed. `range({ clearOnOutside: false })` keeps the old rule. The demo's « Envoyer la
  sélection (simulé) » is marked. Size: `@dzgrid/dom/range` ceiling 4 800 → 4 950 (S12-Q14, measured 4 873).
- `@dzgrid/dom/fill` (owner S12-Q12): a pen no longer drags the fill handle (as a finger, as for blocks). The fill is
  not WCAG 2.5.8-complete until the column menu's « Recopier vers le bas / la droite » (Phase 6 step 3).

### Added

- `orders-edit.html?focus=range`: « Envoyer la sélection (simulé) » — the block cleared by the application after a
  pretend server call (`range().api(grid).clear()`: `rangeChanged` source `api`, not said); documented in
  `range-selection.md`.

## [0.3.0] - never published (part of 1.0.0)

Prepared at the Phase 5 close (2026-10-26), **not published**: the four packages at 0.3.0, their `@dzgrid/*` peers on
`^0.3.0`. Phase 5, editing — Part A (cell editing, saves, undo) and Part B (blocks of cells, the clipboard, the fill
handle, bulk edit) — plus the showcase themes, the framework bridges and two demos. Published on the owner's word only,
under the same conditions as 0.1.0 and 0.2.0 (never published either). Sizes: ROADMAP « Final budgets (Phase 5) ».

By area (the detail, step by step, below):

- **Core** (`@dzgrid/core`): `ColumnDef.editable` / `validate` / `edit`, `editableAt`, the edit seams of the kernel
  (`edits.reader`, `rows.reapply`, `context.app`), the stale order; new entries **`@dzgrid/core/edit`** (saves, local
  and server refusals, undo / redo) and **`@dzgrid/core/range`** (blocks, TSV, copy values, paste and fill plans).
- **DOM** (`@dzgrid/dom`): new entries **`/edit`**, **`/editors`**, **`/editors-list`**, **`/range`**, **`/fill`**
  and their texts `locales/{en,fr,ar}-{edit,editors,range,fill}`; `settings.rowHeight`, `rowClass`, `headerClass`;
  `aria-multiselectable` with a block; the lazy loader in `@dzgrid/dom/internal`.
- **Theme** (`@dzgrid/theme`): `edit.css`, `range.css`, `fill.css` (each with a `.unlayered.css` copy), the showcase
  themes `midnight.css` and `clinic.css`, the bridges `tailwind.css` (revised), `tailwind3.css`, `bootstrap.css`; the
  cascade layer `dzgrid`; the visible keyboard position (S12-Q8 bis).
- **Angular** (`@dzgrid/angular`): `edit()`, `editors()`, `listEditor`, `range()`, `fill()` through `[features]`, a live
  `[save]`, `(cellEdited)`, `(saveFailed)`, `(orderStale)`, `(undoChanged)`, `(rangeChanged)`, `(rangeCopied)`,
  `controller.edit()`, `.range()`, `.fill()`, template and component editors, `[rowClass]`, `[rowHeight]`.

### Changed — breaking (against 0.2.0)

Checked at the close on `git diff v0.2.0..HEAD` of the packages' sources (public types, injected CSS, theme files),
not from memory:

- **The CSS sits in the cascade layer `dzgrid`** (T1): `dzgrid.css`, `contrast.css`, the bridges and the layout the DOM
  injects are layered (`dzgrid.layout < theme < skin < bridge < contrast`, T9). An application's unlayered rule now
  wins over the grid's whatever its specificity; an app whose reset (Tailwind 3 preflight, Bootstrap Reboot) would
  beat the grid imports the `.unlayered.css` copies.
- **`aria-readonly` is computed**: the viewport keeps `aria-readonly="true"` only while no shown column is editable;
  once one is, the viewport's attribute goes and each data cell that cannot be edited says `aria-readonly="true"`. A
  test or a tool reading only the viewport's attribute must read the cells on an editable grid.
- **`GridEvent` gains nine events** (`orderStale`, `cellEdited`, `saveFailed`, `editStates`, `editingStarted`,
  `editingStopped`, `rangeChanged`, `rangeCopied`, `undoChanged`) and **`GridCommand` three commands**
  (`edits.reader`, `rows.reapply`, `context.app`): a `switch` that claimed to be exhaustive must handle them.
- **`ProblemCode` gains `edit-structure` and `invalid-setting`** (exhaustive switches, translated messages).
- **`ClientModel.reapply()` is told with the source given, `api` by default** (it was always `user`).
- **The base theme's look**: the focused cell's ring is stronger, with a cell tint and an active-row tint (S12-Q8 bis);
  a visual change for every grid using `dzgrid.css`.
- **Row heights follow the browser's default text size** (`font-size: medium`), no longer the page's root font size.
- With `range()` on (opt-in, new in 0.3.0), Shift+click and Ctrl+A select a block of cells, not rows (QB1); rows are
  checked by their box.

Changed during Phase 5 but **not breaking against 0.2.0** (new in 0.3.0, so no 0.2.0 code depends on them):
`editors({ enterMoves })` defaults to `'stay'` (Q3 revised); `SaveOrigin` includes `cut`; Space on a yes/no cell toggles
it, not the row (O8); `FilterKind.test` / `wire` (and `FilterModel` kinds' `wire`) get the app context as an extra,
optional argument (an older kind still type-checks); the tzslot loader moved from the filters' private module into
`@dzgrid/dom/internal`.

### Changed

- `editors({ enterMoves })` (owner, Q3 revised, Phase 5 step 7): the default is now `'stay'` — Enter and
  Shift+Enter keep the value and the focus stays on the cell; `'down'` (down / up, as a spreadsheet) is the option.

### Added

- Phase 5 step 12: **`@dzgrid/dom/fill`**, the fill handle, Ctrl+D / Ctrl+R and bulk edit (docs/behaviors/fill.md 11–20;
  owner S12-Q1–Q9). `fill(range)`: a handle on the block's corner cell, or on the focused editable cell alone (S12-Q8),
  bottom-right (bottom-left right to left), a crosshair over it; dragged by the mouse or a pen (a target outlined, the
  view auto-scrolls, Ctrl / Cmd at the drop swaps copy and series, Escape cancels); a click on it then a click on a cell
  (WCAG 2.5.7); the keyboard fill mode (Ctrl/Cmd+Shift+Enter, the arrows, Enter / Ctrl+Enter / Escape); Ctrl/Cmd+D and
  Ctrl/Cmd+R (a copy; one row or column: the one before it); Ctrl/Cmd+Enter in an editor writes its value in every cell
  of the block. One gesture = one save, one undo, one sentence. API `fill(to)`, `down()`, `end()`, `apply(input)`. Texts
  `locales/{en,fr,ar}-fill`, styles `@dzgrid/theme/fill.css`. Angular: `controller.range()`, `controller.fill()`,
  `(rangeChanged)`, `(rangeCopied)`. Sizes: `dom/fill` 2 729 B gz (3 000, S12-Q9), `fill.css` 415 (460), texts 231 / 278 /
  299, `/editors` 6 669 (6 720, QB5), `dom/range` 4 768 (the pointer geometry shared).
- Phase 5 step 12, S12-Q8: **the keyboard position is obvious** in the base theme — the focused cell, reached by keys or
  by a click, has a 2 px ring with an inner line of the background and a light tint; its row a neutral tint (between
  hover and selection); forced colours: a Highlight ring. `contrast.css`'s dark refusal colour moves to `#ff6b9e` (60° from
  its yellow ring).

- Phase 5 step 11b: **the clipboard in `@dzgrid/dom/range`** (docs/behaviors/clipboard.md; owner S11b-Q1–Q5). Ctrl+C /
  Cmd+C on a block or a cell writes TSV (the export values: the locale's decimal mark, ISO days, wall-time instants,
  labels, the formula guard, `="0123"`) and an escaped `<table dir>`; Ctrl+X copies then clears in one save; Ctrl+V
  writes in one save and one undo (QB6 tiling, data rows only, outside / read-only / refused / too long counted,
  refused cells blinking, too big writes nothing, the block written selected); Delete / Backspace on a block clears it.
  The page's own copy pastes back its exact values. Pasted HTML (only without plain text) is read in an inert
  document, text only, by a chunk loaded on demand. `range({ canCopy, guard, raw, maxPaste })`; API `copy`, `cut`,
  `paste`, `erase`; event `rangeCopied` (counts only). Ten texts in `locales/{en,fr,ar}-range`. Sizes: `dom/range`
  4 787 B gz (budget 4 500 → 4 800, S11b-Q3), its HTML reader 422 (500), texts 319 / 366 / 500.
- Phase 5 step 11a: **`@dzgrid/dom/range`**, selecting a block of cells (docs/behaviors/range-selection.md; owner QB1,
  QB2, QB7, S11-Q1–Q6). `range({ drag })`: Shift+arrows, Shift+Home/End, Ctrl+Shift+arrows and edges, Shift+PageUp/Down
  (the grid's own moves, mirrored right to left; never into the header), Ctrl+A / Cmd+A (every cell shown, by the
  physical key), Shift+Space (the row), Escape; a press and a drag of the mouse or a pen (the focus to the moving corner
  at the release), Shift+click and Shift+drag, the view scrolling near the edges (logical, scaled scrolling included),
  the click after a drag swallowed. The tint and the logical edges `dzg-cell--range`, `--rs`, `--re`, `--rt`, `--rb` on
  the mounted cells at each paint (pinned segments, spans by their origin, details and fillers never, the tree's pinned
  parents tinted without `aria-selected`, the editor's cell left alone); `aria-selected="true"` on the block's data
  cells only; the size said after a 400 ms pause; the block dropped, said once, by a sort, filter or search (« the
  order changed »), a page, a column hidden, moved or pinned, rows that lose a corner, a plain move or press. API
  `get / set / clear / box`, event `rangeChanged`. Texts `locales/{en,fr,ar}-range`; theme
  **`@dzgrid/theme/range.css`** (inset box-shadow edges, `--dzg-range-bg`, `--dzg-range-edge`; forced colours). Base:
  `GridContext.multi` (`aria-multiselectable`; Shift+click on a cell left to the block), `RowRenderer.spawned`.
  The drag is the mouse's (a pen scrolls, like a finger); a cancelled drag gives back the block from before it.
  Sizes: `dom/range` 2 949 B gz over the DOM base (budget 4 500), base 21 566.
- Phase 5 step 10, Part B begins: blocks of cells, the clipboard and the fill handle, the pure half (sheets
  docs/behaviors/range-selection.md, clipboard.md with its table of Excel cases, fill.md; a11y protocol §20; owner
  decisions QB1–QB10). New entry **`@dzgrid/core/range`** (2 897 B gz over the core, grant 4 000; review: real currency codes only, bidi marks, a leading BOM, the `'=x` guard, midnight days, bulk clears): `rangeBox`,
  `boxRows`, `boxSize` (a block by row keys and column ids, dropped when a corner leaves; details, fillers and loading
  rows count for nothing); `encodeTsv` / `decodeTsv` (CRLF after every row, quotes only around TAB, CR, LF and `"`;
  lenient reading that never fails); `copyMatrix` (the CSV export values with a tab, through the edit overlay: the
  locale's decimal mark, ISO days, wall-time instants, labels, the formula guard, `="0123"`; headers on request);
  `planPaste` and `PASTE_MAX` (the spreadsheet's shape rule, data rows only, a detail never uses a line, outside
  counted, over 100 000 cells nothing); `pasteText` (a currency sign removed in a number column; our guard and
  identifier mark read back); `fillTarget` / `planFill` (number and day series with one step, rounded to the source's
  decimals; repeats otherwise; Ctrl swaps; backwards). Base `@dzgrid/core`: types only — `CellAddr`, `CellRange`,
  `SaveOrigin` gains `cut`, events `rangeChanged` and `rangeCopied` (counts, never values); 28 916 B gz, unchanged.

- Phase 5 step 9, editing from Angular (docs/behaviors/edit-angular.md, angular-parts.md « Editing »): `edit()`,
  `editors()` and `listEditor` go in `[features]`; a live `[save]` input (the grid's save from its first value;
  `missing-feature` at `save` without `edit`); outputs `(cellEdited)`, `(saveFailed)`, `(orderStale)`,
  `(undoChanged)`; `DzgController.edit()` (the grid's `EditApi`); editors as templates (`<ng-template dzgPart="x"
  slot="editor" let-c>`, `c.reads(() => input)` for what Enter, Tab and a click elsewhere keep) or components
  (`componentPart('editor', C)`, `DzgEditorComponent` with `read()` and `focus()`); `DzGridDefaults.features`. With
  zone.js, one gesture's events reach the outputs in one zone entry. A read-only app imports no editing code. The
  Angular example gains an editable « stock » screen loaded on demand (`?screen=stock`); its ceiling is 92 000
  (owner S9-Q7). `@dzgrid/angular` 6 743 B gz (budget 6 793). A `read()` that throws: reported, nothing kept, the editor closed.

- Phase 5 step 8, undo and redo in the DOM, trees, details and nested grids (docs/behaviors/edit-undo.md,
  editing.md « Built at step 8 », master-detail.md): Ctrl/Cmd+Z, Ctrl+Y, Ctrl/Cmd+Shift+Z (and Cmd+Y) on a cell or a
  header, matched on `key` first (AZERTY) and on `code` when the key is not a Latin letter (an Arabic layout); the
  focus to the first cell given back, revealed clear of pinned columns, sticky header rows and sticky parents; a
  cell not shown is given back where it is; one sentence (eight new required keys of `locales/<lang>-edit`:
  `edit.undone`, `edit.undoneMany`, `edit.redone`, `edit.redoneMany`, `edit.undoSkipped`, `edit.redoSkipped`,
  `edit.nothingToUndo`, `edit.nothingToRedo`). `tree({ structure })`: the columns that feed the tree read-only (a path
  tree's own column by default). The tree column's field starts after the indent and the chevron (`edit.css`,
  `--dzg-tree-pad`); the edited name is the one said. A nested grid whose panel goes while it saves stays alive off
  the page until the answer and comes back as it was (`EditSeam.busy`).

### Changed

- `api.undo()` / `api.redo()` of `@dzgrid/dom/edit` now do what the keys do: the focus moves to the cell given back
  (into the grid), it is revealed, and the sentence is said; the gesture's source is `api`.

- Phase 5 step 7, saves in the DOM end to end (docs/behaviors/edit-save.md « Built at step 7 »): a failed cell
  reopens with the refused value (F2, Enter, a double click); a row removed while edited is said once
  (`edit.rowRemoved`, now in `locales/<lang>-editors`), a hidden one is kept and saved; on server pages a page or a
  query asked while a field is open sends the typed text at once; the failed reason in a tooltip on hover and on
  focus (it replaces the column's own); a network cut says « serveur injoignable » (`edit.reasonNetwork`, a new
  required key of `locales/<lang>-edit`); on a server grid « remis en ordre » is said at the answer, never after a
  failure; `api.reapply()` scrolls the focused cell into view. `motion()`: `onCell` reasons `saving`, `saved`,
  `failed` and the saved flash. Base: `EditSeam.tip`, `TipFor.said`, the column tooltip reads the shown value.
  Theme: the saving border uses `--tz-warning` (not the focus ring's accent) and runs inside the focus ring;
  `contrast.css` gives it its own colour; `check:contrast` pairs may require a hue gap (`hue`).
- `@dzgrid/dom/editors` part 2 (Phase 5 step 6; editors.md 6–19): day and instant fields (opening text in the locale's
  order and the grid's digits, the written-value rule, `role="combobox"`), a tzslot calendar in a modal dialog loaded
  on its button only (Alt+ArrowDown; the hour/minute menus of the clock-change days; loading line, Retry;
  `editors({ calendar, loadCalendar, dateMessages })`); yes/no cells toggled by Space, Enter, a double click or tap;
  the list editor in its own entry **`@dzgrid/dom/editors-list`** (`editors({ list: listEditor })`: an APG combobox,
  folded type-ahead with Arabic, a value not in the list, 500 options at most); the application's editor, a part of
  the new slot **`editor`** (`keep`, `cancel`, `refuse`, `own`; `EditorHandle.read`); four texts (`edit.calendar`,
  `edit.calendarLoading`, `edit.calendarFailed`, `edit.optionNotInList`); `edit.css` rules for them.
- `@dzgrid/dom/internal` exports the lazy loader (`once`, `notice`), moved from the filters (not copied).

- `@dzgrid/dom/editors` (Phase 5 step 5; docs/behaviors/editing.md, editors.md, edit-validation.md):
  `editors({ enterMoves?: 'down' | 'stay', tab?: 'cell' | 'grid' })`, with `edit()`. Text and number fields
  over a cell (`.dzg-field`, named « column, row », `maxLength` 1 000 or `edit.maxLength`, numbers opened as
  typed: the locale's decimal sign and digits, no groups); opened by F2, Enter (after a part that takes the
  focus), a printable character (AltGr; Option on a Mac), an input method (opened empty, the composition lands
  in it), a double click or a double tap; kept by Enter / Shift+Enter (down / up as the arrows), Tab / Shift+Tab
  (the next editable cell in reading order, or `tab: 'grid'` leaves), a blur (one task later); Escape gives
  up; Delete and Backspace clear. A refused value keeps the field open: `aria-invalid`, a bubble below or above
  the cell (`.dzg-bubble`, top layer, never over the field), the cell's refusal, one assertive sentence; a blur
  drops it (O1). Events `editingStarted { key, column, start }`, `editingStopped { key, column, kept, via }`.
  Texts `@dzgrid/dom/locales/{en,fr,ar}-editors` (types `EditorsMessages`, `EditorsMessageKey`;
  `EDITORS_KEYS`). Missing `edit()`: one `missing-feature` warning, nothing taken. Budget 4 350 B gz.
- `@dzgrid/theme/edit.css`: the field (the cell's font and padding, opaque in the row's colour, a 2 px inset
  ring, numbers at the end, a dashed refused outline) and the bubble (a « ! » sign at its inline start); forced
  colours. Ceiling 1 350 → 1 700 (owner S5-O2).
- `ColumnDef.editable` (`true`, or a rule `(row, context)`: only `true` means yes) and
  `ColumnDef.validate(value, row, context)` (run by `@dzgrid/core/edit`); an `editable` of another type
  is a warning `invalid-column` at `columns[i].editable`, the column kept and read-only (a `validate`
  that is not a function is told by `@dzgrid/core/edit`, at `columns.<id>.validate`). Type `EditableRule`.
- `@dzgrid/core/edit` (Phase 5 step 3; docs/behaviors/edit-save.md, edit-validation.md, edit-undo.md):
  `createEdits(kernel, { ctx, save?, abort? })`, the edit controller of one grid: an overlay the rows
  read (`reader`, installed with `edits.reader`; the host's rows are never written), `check`, `commit`
  (one gesture: one generation, one request; refused cells returned, unchanged cells dropped), `state`
  (`pending`, `saving`, `saved`, `failed` with the refused value, reason and code), `dirty`, `undo` /
  `redo` (100 gestures; a cell changed since, no longer editable or gone is skipped and counted),
  `canUndo` / `canRedo`, `setSave`, `destroy`. Saves one at a time per cell, the newest waiting change
  replacing an older one; a refusal goes back to the last saved value, else the source; the app's
  `save` may refuse only some cells of a request by naming them (`error.cells`). Pure `parseInput` and
  `checkValue`. Column rules `ColumnDef.edit: { required, min, max, pattern, options, maxLength?,
  editor? }` (type `EditChecks`); refusal codes `parse`, `day`, `invalid-instant`, `wall-time-skipped`,
  `wall-time-ambiguous`, `options`, `invalid`, `required`, `min`, `max`, `pattern`, `read-only`, or
  `validate`'s own. Kernel events `cellEdited`, `editStates`, `saveFailed`, `undoChanged` (sent by the
  controller only); type `SaveOrigin`. Without an `abort` factory `save` gets a signal that never aborts. Budget 3 100 B gz over the core (owner S3-O4).
- `@dzgrid/dom/edit` (Phase 5 step 4; owner S4-O1): `edit({ save?, savingBorder? })`, editing wired to the
  grid: the controller of `@dzgrid/core/edit` on the grid's rows; the cells read through it; save marks
  written at each paint on the mounted cells (`dzg-cell--pending | saving | still | saved | refused |
  blink-a | blink-b | failed`), with the DOM's clocks (saved 1.5 s; refusal 0.5 s showing the refused value,
  blinking at most once a second; saving border still after 5 s); descriptions (`edit.saving`,
  `edit.failedMark`); rows that no longer pass the filters muted (`data-dzg-stale`, not on server pages,
  S4-O3); a reapply button on sorted or filtered headers (F2 reaches it, Enter on the header still sorts);
  sentences (`edit.saving` once per gesture, `edit.saveRefused` assertive, `edit.stale` once,
  `edit.reapplied`). `feature.api(grid)`: `commit`, `undo`, `redo`, `canUndo`, `canRedo`, `state`,
  `reapply`, `setSave`, `refuse`. Texts `@dzgrid/dom/locales/{en,fr,ar}-edit` (types `EditMessages`,
  `EditMessageKey`, `ValidationCode`).
- `@dzgrid/dom` seams for editing: `FeatureHandle.edit` (`EditSeam.read`, what a cell shows),
  `RowRenderer.touch(keys)`, `GridContext.openEditor` / `closeEditor` / `editor` (retained-row contract 5–6;
  `lost` when the cell leaves), `aria-readonly` per cell as soon as a visible column is editable (the grid
  keeps it otherwise), the tooltip's `aria-describedby` by token; the grid repaints on `orderStale`.
- `@dzgrid/theme/edit.css` (+ `edit.unlayered.css`, source `edit.scss`; owner S4-O2): the marks, the
  running border (CSS, `@property --dzg-turn`, reversed right to left), the refusal blink, the muted row's
  funnel, the reapply button, reduced motion, `data-motion="off"` and forced colours. New reserved colour
  `--dzg-saved-color` (falls back to `--tz-success`); 10 contrast pairs.
- `editableAt(node, column, context, locked?)`: data rows only (never a detail, filler or loading row).
- Kernel: commands `edits.reader` (refused `invalid-reader`), `rows.reapply` (`reapply-off`),
  `context.app`; event `orderStale { stale }` on each flip; `kernel.reader`, `kernel.app`,
  `kernel.orderStale`, `kernel.editable(key, column)` (a rule that throws says no, one warning
  `invalid-column` detail `threw` per column). New problem code `edit-structure` (a tree's structure
  column marked editable; `lockColumns` in `@dzgrid/core/internal`).
- `ClientOptions.app` / `ModelEnv.app`: the context at creation.
- `RowModel.setReader?(reader, changed?)`, `reapply?(source?)`, `orderStale?`, `setApp?(context, source?)`;
  on the client model and `sourceRows` (a server-run sort, filter or search marked stale, asked again once
  on reapply).
- Custom filter kinds: `test(state, ctx, context?)` and `wire(state, ctx, zone, context?)` receive the
  grid's `settings.context`; a new context runs only the custom filters again (a changed wire: one
  request). `settings.context` reaches the kernel at creation and on each change of identity.

- Theme (showcase themes, part 1; `docs/behaviors/theming.md`): two showcase themes,
  `@dzgrid/theme/midnight.css` (dark elegant, with a light twin) and `@dzgrid/theme/clinic.css` (light
  medical, with a dark twin), applied to the page on import or to one area with
  `data-dzg-skin="midnight|clinic"`; every colour given by hand, light and dark, contrast-checked.
  Unlayered copies `@dzgrid/theme/dzgrid.unlayered.css` and `contrast.unlayered.css` for apps whose
  reset is unlayered (Tailwind 3, Bootstrap). New knobs read at their point of use: `--dzg-line` (rule
  width), `--dzg-pill-radius` (badge corners), `--dzg-header-size`, `--dzg-header-tracking` (no
  spacing in Arabic), `--dzg-select-bar` (a selected row's bar at its inline start, `Highlight` in
  forced colours); `--dzg-saving-color` and `--dzg-refused-color` reserved for the save states (contrast
  pairs checked now). `check:contrast` reads `oklch()` and checks both showcase themes by default.
- Theme (showcase themes, part 2; `docs/theme-in-3-lines.md`): bridges `@dzgrid/theme/tailwind3.css`
  (Tailwind CSS 3, through `theme()`) and `@dzgrid/theme/bootstrap.css` (Bootstrap 5.3's `--bs-*`
  variables, following `data-bs-theme` on the root or any element), beside the revised `tailwind.css`
  (Tailwind CSS 4); each maps the ten colours, the font and the corners and passes every contrast pair
  with the framework's default colours, light and dark.
- `settings.rowClass({ row, key, context })`: classes for a data row from its data (live; Angular
  `[rowClass]`, owner T8: `@dzgrid/angular` budget 6 250 → 6 300); `columns[].ui.headerClass`: classes for a column's header cell; `badge({ classes })`: a
  class per tone. Type `RowClassContext`. Same rules as `ui.cellClass` (diffed, `dzg-` ignored).
- `settings.rowHeight` (owner D1, `docs/behaviors/virtual-scroll.md` « Row height »): the row height in px
  at 16 px text, over the density's; from 24 to 1 000, grown with the reader's default text size, header
  rows following; live. Anything else is a warning `invalid-setting` at `settings.rowHeight` (new problem
  code; the same value again is not told again) and the density's height is used; `null` is no value.
  Angular `[rowHeight]` and a `provideDzGrid` default (owner D3: `@dzgrid/angular` budget 6 300 → 6 350).
- Playground: two showcase demos, « Commandes et sous-commandes » (`orders.html`, owner D4: sub-orders as
  child rows of the same grid under one header, on a background the app sets with `--orders-child-bg`) and « Ressources humaines »
  (`hr.html`: an org tree with pinned managers, 52 px two-line rows, department pills, flags, contact
  links), each in French light Clinic and Arabic dark Midnight; checked by `npm run test:browser -- --only demos`.

### Changed
- The five reading codes' texts (`validation.parse`, `day`, `invalid-instant`, `wall-time-skipped`,
  `wall-time-ambiguous`) moved from `locales/*-edit` to `locales/*-editors`; `EDIT_KEYS` no longer asks for them
  (a server's reading code without them reads `validation.invalid`). `EditApi` gains `alert(text)` and
  `reason(column, code)`; `EditSeam.api` hands it to the editors.
- The editor host left the DOM base (`GridContext.openEditor` / `closeEditor` removed; `@dzgrid/dom/editors`
  holds it); the base gains `GridContext.step(intent)`; the tooltip is not shown on a cell being edited.
- The grid's CSS sits in the cascade layer `dzgrid` (owner T1): `dzgrid.css` in `dzgrid.theme`,
  `contrast.css` in `dzgrid.contrast`, `tailwind.css` in `dzgrid.bridge`, each file opening with
  `@layer dzgrid.layout, dzgrid.theme, dzgrid.skin, dzgrid.bridge, dzgrid.contrast;` (a bridge after
  a showcase theme, owner T9: an app using a bridge sees its framework's colours); the layout
  `@dzgrid/dom` injects (and the exported `LAYOUT_CSS`), and each feature's, in `dzgrid.layout`. An
  application's classes now win over the grid's look without `!important`, whatever their specificity.
  The two rules restyling tzslot's date panel stay unlayered (tzslot's sheets are). More contrast also
  applies inside a `[data-dzg-skin]` area. `npm run build:theme` builds the four CSS files from
  `dzgrid.scss` and the new `contrast.scss`.
- Budget ceilings (owner T7): `@dzgrid/theme` up to 3 050, `@dzgrid/dom` up to 21 980; new entries
  `@dzgrid/theme/midnight.css` and `clinic.css` at 650 B gz each, `tailwind.css`, `tailwind3.css` and
  `bootstrap.css` at 500 each.
- `@dzgrid/theme/tailwind.css`: `--dzg-font` is now a valid `font` shorthand (`400 0.875rem/1.45
  var(--font-sans)`; a family list alone was dropped by the browser, the grid inherited the page's font).
  It must be imported in the CSS Tailwind builds (Tailwind emits only the variables it sees used).
- Development: Tailwind CSS 4.3.3 (with `@tailwindcss/cli`), Tailwind CSS 3.4.19 (as `tailwindcss3`) and
  Bootstrap 5.3.8 are root devDependencies, only run by the browser suite; never shipped.
- Row heights follow the browser's default text size (`font-size: medium`, read off the live region), no
  longer the page's root font size; never under 24 px.
- A live change of the row height (density, `rowHeight`) keeps the focused row in view when it was in
  view (WCAG 2.4.11), under a tree's pinned parents; the row at the top of the view still keeps its place.
- `ClientModel.reapply()` is told with the source given, `api` by default (it was always `user`).
- While the order is stale after an edit, any rerun (a sort, a filter, the search typed on, the
  language, the columns) is a whole one with the edits; a host update that moves rows puts everything
  in order, the edited rows too.
- `@dzgrid/core/server` budget 6 000 → 6 100 B gz (owner decision S2-O4).

### Fixed
- An open field took Home, End, PageUp and PageDown only by the browser's default: in Chrome on macOS Home/End
  scrolled the grid instead of moving the caret (End ran to the last row, the edit kept out of sight); the field now
  moves the caret itself and the grid never scrolls under it.

## [0.2.0] - never published (part of 1.0.0)

Prepared at the Phase 4 close (2026-10-22), **not published**: the four packages at 0.2.0, their
`@dzgrid/*` peers on `^0.2.0`. Phase 4 Parts A–C: the tree view, master/detail, sticky parent rows
and the floating filter row shown and hidden live (Part D, editing, comes next — now Phase 5). New entries:
`@dzgrid/core/{tree,tree-lazy,detail}`, `@dzgrid/dom/{tree,tree-lazy,detail}`,
`@dzgrid/dom/locales/{en,fr,ar}-{tree,detail}`. Published on the owner's word only, under the same
conditions as 0.1.0.

### Added — core (`@dzgrid/core`)

- **Tree core (Phase 4, steps 2–3)**: row nodes as a union (`DataNode | GroupNode | DetailNode`), a
  row shape seam in the client model (`ClientOptions.shape`), expansion held by the model and
  commanded by the kernel (`kernel.expansion`, `rows.expand`, `rows.expandAll { expanded, depth? }`,
  event `rowExpanded` with keys only), `ModelChange.kind` `'expand'`.
- **`@dzgrid/core/tree`**: `treeShape({ parentId, filter, initial })` (parent ids; orphans and
  cycles become roots with `tree-orphan` / `tree-cycle`, named by row id; a filter keeps the
  ancestors of matches and opens them without touching the user's set), `treeConflicts`.
- **Tree shapes (Phase 4, step 5)**: `treeShape` / `tree()` take exactly one of `parentId`,
  `children: (row) => T[] | undefined` (nested rows made flat, ids unique over every level, parents
  kept by id through transactions) or `path: (row) => string[]` (a missing level becomes a filler
  row: `GroupNode` keyed `groupKey(path)`, its label in the tree column, never selected, counted or
  given to a cell part; it stands where its first nearest row underneath stands). None or several:
  new problem code `tree-shape`. `RowShape.load?` / `tx?` (the client model makes nested rows flat).
- **CSV of a tree**: `csv.tree: 'none' | 'level' | 'indent'` (default `'level'`, a first column
  `levelHeader`, default `Level`), `treeColumn`; fillers written as their label only; detail rows
  never written; `selected` never writes a filler.
- **Server children**: `sourceRows({ fetch, children })`, `ChildRequest` / `ChildResponse`; one gate
  channel per parent, the query epoch in each request; a new epoch closes every row. A server's rows
  can now be a tree: its pages count the roots, a parent's children come whole.
  `SourceModel.diagnostics.childFetches` (lazy trees only).
- **`@dzgrid/core/detail` (Phase 4, step 8)**: `detailShape({ height, initial, sizes })`, a row
  shape that puts one detail row (`DetailNode`, key `x:` + the master's key, the master's data)
  right after each open master, over the filtered, sorted and paged rows; opened and closed by
  `rows.expand` / `rowExpanded` like a tree row. `height`: a number (default 240), a function of the
  master's row, or `'auto'` (240 until the DOM measures it, `sizes`). The rows give the details'
  display indices and heights (`details`, `heights`) for `sparseRowLayout(rows, h, { at, heights })`:
  a row layout where every row is `h` tall but those few, found by binary search over running sums
  (O(D) memory, `setHeight` and a batched `setHeights` O(D)). `detailConflicts({ spans, tree,
  depth })`: spans and a tree are refused beside details, a nested grid deeper than 3 is told
  (`unsupported-combination`).

### Added — DOM (`@dzgrid/dom`)

- **`@dzgrid/dom/tree` (Phase 4, step 4)**: `tree({ parentId, column?, indent?, initial?, filter? })`,
  `TREE_KEYS`; role `treegrid`; rows carry `aria-level`, `aria-posinset`, `aria-setsize`,
  `aria-expanded`, `data-context-row` (a filtered tree's muted ancestor); the tree cell (an indent per
  level, a decorative 24 px toggle, the chevron mirrored in RTL); keys per `docs/behaviors/tree-keys.md`
  (forward opens, back closes or goes to the parent, `*` opens the siblings, all mirrored in RTL); the
  user's toggles said (`tree.expanded`, `tree.collapsed`, `tree.expandedSome`); a parent with no child
  left said by its own `tree.empty` (« {name}, aucune ligne »). New problem code
  `tree-column-not-first`. Bundles `locales/{en,fr,ar}-tree`. Base seams for features:
  `GridFeature.shape?()`, `FeatureHandle.keys?(e, at, owner)`, `g.layoutFor` / `g.layout`,
  `g.viewBlock`; a toggle anchors the top row.
- **DOM**: a row that is not a data row carries `data-kind` (`group`), no `aria-selected`, no box;
  a click on it only moves the focus. Theme: `.dzg-box[hidden]` not drawn. Playground « Arbre »:
  a shape switch (parent / nested / path).
- **Tree motion (Phase 4, step 6)**: `motion({ effects: { expand } })` (default on). Opening a tree
  row: the rows below glide down, the children shown fade in (at most 20); closing: the rows below
  glide up, nothing on the hidden rows. Skipped beyond 60 moving rows, for a row moving more than a
  screen, after a scroll between the change and the paint, under reduced motion and with
  `motion: false`. `onRow` is told `'moved'` / `'entered'` for a toggle too. Theme: the toggle's
  chevron turns (CSS, 120 ms) in a hovered or focused row, only where motion is welcome.
- **Lazy children (Phase 4, step 7)**: `tree({ parentId, lazy: lazyChildren({ has, load }) })` from
  the new entry `@dzgrid/dom/tree-lazy` (core: `@dzgrid/core/tree-lazy`, `lazyShape`). A row `has`
  declares shows a closed toggle; opening it shows a loading row (`LoadingNode`, `kind: 'loading'`,
  `aria-busy`, `aria-setsize="-1"`), then its children, or an error row with a Retry button (Enter on
  the row retries). Closing aborts the load (`AbortSignal`); loaded children are kept until
  `setRows` or a refresh; expand-all and `*` never load. Words from the base bundle; theme:
  `.dzg-retry`, the loading row's words muted.
- **Sticky parent rows** (`@dzgrid/dom/tree`, `docs/behaviors/tree-sticky.md`): while children
  scroll, their ancestors stay pinned under the header, outermost first, pushed up when their
  subtree ends. `tree({ sticky })`: how many (the nearest), `0` none, `3` by default, never more
  than half the view. Copies show text only, carry no row semantics (`aria-hidden` layer), are never
  focused; a click goes to the real row (focus, scroll, no selection), the chevron closes it, the box
  does nothing. Base seams: `RowRenderer.spawn(layer)`, `GridContext.inset` / `insetFor` — a row
  brought into view by the focus is placed under its own pinned parents (WCAG 2.4.11). Theme: the
  copies in the rows' weight, a 2 px line under the stack (forced colours too); not printed.
- **Variable row heights and the detail row in the DOM base (Phase 4 step 9)**: one row layout per
  set of rows shown (`g.layoutFor` from a feature, kept while the rows and the row height are the
  same), read by the paint, `ensureVisible` and the page keys; a height change on the same rows
  keeps the top row (the end stays the end); over variable rows PageUp/PageDown move by a distance.
  A `DetailNode` row is drawn as one cell, `.dzg-dcell` (`role="gridcell"`, `aria-colspan` over every
  column and the box, named after the master's row header), `RowView.slot`, as wide as the view and
  kept at its start under a horizontal scroll; `data-kind="detail"`. It is one focus stop
  (`MoveShape.whole`): Up/Down reach it, Left/Right/Home/End stay, the column is kept across it;
  Enter/F2 call its part's `focus()`, Escape from inside comes back. New part slot `'detail'`
  (`SlotContext['detail']`; core `PartSlot` gains `'detail'`; a `'detail'` part without the detail
  feature is told `missing-feature`); the base destroys the part when its row leaves the window.
  Theme: the focus ring on the detail cell (forced colours too). The feature itself is step 10.
- **`@dzgrid/dom/detail` (Phase 4 step 10)**: `detail({ part, height?, initial?, column?, nested? })`
  hands the detail rows to the grid and places them; a chevron in the masters' first column (click;
  forward opens, back closes, mirrored in RTL; `aria-expanded` on that cell), the user's openings said
  (`detail.expanded` / `detail.collapsed`); the part mounted in each panel when it is first shown and
  destroyed when it goes (context: the master row and keys, the height, `depth`, `leave()`); a part by
  name from `settings.parts`; the panel named « Details of {name} » (`detail.label`, through a named
  group); `height: 'auto'` measured by one `ResizeObserver`, a frame's changes in one `setHeights`, kept
  after a close and across a new row height; spans and a tree beside it told
  (`unsupported-combination`). `nestedGrid({ settings, keep?, onGrid? })`: a grid in each panel, its own
  keys, scroll and focus; Enter/F2 in, Escape out one level; each master's sort, filters and scroll
  remembered (LRU, 20); past 3 levels `unsupported-combination` (`detail.depth`); the wheel goes to the
  inner grid first, to the outer grid at its edge (also above the scroll cap). Bundles
  `locales/{en,fr,ar}-detail`. `SlotContext['detail']` gains `depth?` and `leave?()`. Theme: the panel's
  surface (`--dzg-detail-bg`), rules and padding, forced colours. Playground « Maître/détail ».
  Base: a column header's tooltip is no longer shown for a nested grid's header of the same id.
- **The floating filter row shown and hidden live (Phase 4 step 12)**: `filters().floating` with
  `get()`, `set(on)` and `bind(button)` (the host's button as a toggle: `aria-pressed`,
  `aria-controls`, the bundle's name on a button without words of its own; returns the unbind; before
  or after the grid). Hiding keeps the filters (the header's mark shows them), applies text still
  waiting for its pause and moves a focus in the row to the column's header; showing restores each
  field from the filters in force without an event. The user's toggle is said (« Ligne de filtres
  masquée / affichée »). New texts `filter.floatingToggle`, `announce.floatingHidden`,
  `announce.floatingShown` in `locales/{en,fr,ar}-filters`. Playground: a « Ligne de filtres » button
  on the filters demos and the tree demo. Angular: `<dz-grid [floatingFilters]>` (one-way, live; a
  user's toggle is never overwritten until the value changes).

### Added — Angular (`@dzgrid/angular`)

- **Angular, trees and master/detail (Phase 4 step 11)**: `<dz-grid [(expanded)]>` (the rows open,
  `ReadonlySet<RowKey>`, written as the host, the user's and the data's changes back, no echo) and
  `(rowExpanded)`; `tree()`, `lazyChildren()` and `detail()` through `[features]`; detail panels as
  `componentPart('detail', C)` or `<ng-template dzgPart slot="detail">` named by `detail({ part })`, their
  `emit` → `partAction { slot: 'detail' }`; `<dz-grid [dzgNested]="cell()">` for a grid inside a panel
  (Escape back to the panel's cell, one level; `detail.depth` past three levels).

### Added — theme, measures and tooling

- **Theme**: the tree's toggle and chevron (`--dzg-toggle-fg`, turning in 120 ms where motion is
  welcome), the muted ancestor (`--dzg-context-fg`), the sticky parents' line, the detail panel
  (`--dzg-detail-bg`, rules, padding) and its focus ring, `.dzg-retry`, the loading row; forced
  colours for each; 176 contrast pairs checked (156 at 0.1.0).
- **The million-row tree**: a seeded parent-id tree of ten levels (`perf/profiles/tree.ts`), bench
  lines in Node (build, expand all, filter) and Chrome (`npm run bench:browser -- --only tree`:
  first render, a wheel scroll over the open million, toggles, Ctrl+End); the playground's « Arbre »
  takes `?rows=1000000`; the « Animations » demo has an « Arbre » section.
- **Tooling (Phase 4 close, step 13)**: budgets reset by `scripts/rebudget.mjs` to the measure
  + 10 %, never above the owner's grants (decision Q17); the real Angular example's ceiling 90 000 B
  gz; `packages/dom/test/support/slow.ts` (`SLOW_TEST_MS`, `WALK_TEST_MS`) for tests that loop on
  purpose (never a skip); the release tests check every file a tarball's exports name.

### Changed

- **Breaking — `RowNode` is a union** (`DataNode | GroupNode | DetailNode | LoadingNode`): narrow
  by `kind` before reading `data`; click events carry a `RowNode`. `DisplayedRows.nodeAt` may give a
  filler, a detail or a loading row.
- **Breaking — `ModelChange.kind` gains `'expand'`**: a `switch` over model changes that claimed to
  be exhaustive must handle it (a toggle re-flattens only: no sort, filter or request).
- **Breaking — variable row heights**: the DOM base no longer assumes `index × rowHeight`. A feature
  may give the row layout through `g.layoutFor(d, h, was)` (`was`: the previous layout, to keep
  measured heights); the paint, `ensureVisible`, the wheel and the page keys read `g.layout`.
  Uniform rows behave as before.
- **Breaking — `canSelect` and `SelectionRule` receive a `DataNode`** (not a `RowNode`).
- **Breaking — `filters()` needs three more texts** (`filter.floatingToggle`,
  `announce.floatingHidden`, `announce.floatingShown`) and **`tree()` needs `tree.empty`**: a host
  with its own bundle must add them, or the feature throws a TypeError naming the missing keys. The
  floating row is no longer fixed when the grid is made.
- `npm run example:build` installs the tarballs just packed: the example's lock entries for the
  `@dzgrid` packs are dropped first (their pinned integrity made npm reinstall its cached old copy).
- `DisplayedRows` gains optional members: `parentOf`, `levelAt`, `dataCount` (the rows select-all
  takes), `matchedAt` (false for a filtered tree's muted ancestor).
- Select-all and the header box skip fillers, details and a filtered tree's muted ancestors.
- Browser pages with a row shape: the page is cut first, then shaped (details follow their masters
  on their page and are not page rows; a tree still refuses pages). The filter's layer of toggles is
  a tree's only: a detail opened under a filter stays open when the filter changes, and collapse-all
  closes every detail. `allRows` of a shape without its own is the filtered, sorted rows (no
  detail). `csvRows(…, 'displayed').count` leaves details out.
- `rows.expand` refuses only data keys that do not exist (`unknown-row`); another key the rows do
  not know (a filler) is a no-op, so a hidden filler can be opened by the application.
- `TreeOptions.parentId` is optional (one of the three shapes).
- `RowNode` gains `LoadingNode` (narrow by `kind`); `RowShape` gains `attach?` and `refresh?`;
  `ModelEnv` gains `shape?`; `TreeRows` gains `kidsOf`, and `childrenAt` says -1 for a lazy parent
  not loaded. `tree()` with a server's rows is no longer refused.

## [0.1.0] - never published (part of 1.0.0)

Prepared at the Phase 3 close (2026-10-21) and tagged `v0.1.0` locally, **never published** (0.2.0
follows it; no 0.1.0 exists on npm): the four packages `@dzgrid/core`,
`@dzgrid/dom`, `@dzgrid/angular` and `@dzgrid/theme` at 0.1.0, their `@dzgrid/*` peers on `^0.1.0`.
Published later on the owner's word only, after the GSAP licence is confirmed, the `@dzgrid` scope
reserved on npm and `@tzslot/core` / `@tzslot/dom` 2.2.0 published (GitHub Actions over OIDC with
provenance, `--tag next` first; never by an agent). The date is written on publication.

### Added (Phases 0 to 3, by area)

- **Groundwork (Phase 0)**: clean-room rules (`CLEANROOM.md`), the architecture and the owner's
  decisions K.1–K.14, conformance cases written by hand (`conformance/`), ten spikes in three
  browser engines (a million rows, right to left with pinned columns, auto height, screen readers,
  `Intl`, Angular cells, clipboard, XLSX, composition, focus), then S11 (before Phase 2) and S12
  (spans, Phase 3).
- **`@dzgrid/core` (Phase 1)**: typed row identities (`RowKey`, `DisplayIndex`), calendar days kept
  apart from instants (`day`, `instant`, `zoneDayBounds` on `Intl`, no `Date`), value codecs and
  parsing (`fr-FR`, `ar-DZ` digits), columns, the client row model (`clientRows`: sort, filters —
  text, number, day, instant, set, custom `FilterKind` — quick search by language, transactions,
  selection, paging in the browser, value lists), layout (prefix sums, scroll mapper), problems as
  values, messages with plural rules; no DOM, no dependency.
- **Server data (`@dzgrid/core/server`, Phase 3)**: the request gate (`createGate`: only the last
  request of the current query is applied), `sourceRows` (pages by offset or cursor, unknown totals,
  the fetched set, retry, values from the server), `toWire` (the filter as the server receives it,
  instant ranges half-open in UTC), selection across pages.
- **CSV (`@dzgrid/core/csv`)**: `toCsv`, `csvChunks`, `csvRows`, `csvColumns`, BOM, separator by
  language, formula guard, `csv: 'text'` columns.
- **Cell spans (`@dzgrid/core/spans`, `@dzgrid/dom/spans`)**: merged identical values, spans decided
  by the data, grouped headers, full-width rows, under sort, filter, paging and virtual scrolling.
- **Selection rules (`@dzgrid/core/rules`, `@dzgrid/dom/rules`)**: `canSelect`, refusals said and
  shown, the application's `context` everywhere.
- **`@dzgrid/dom` (Phase 2, then Phase 3)**: virtual rows and columns (a million rows), pinned
  columns, right to left, keyboard after the WAI-ARIA grid pattern, row selection, tooltips,
  overlays, live announcements, popups in the top layer, rows that follow text zoom; the features
  seam, parts and slots (`@dzgrid/dom/slots`, `@dzgrid/dom/parts`: `badge()`, `cellBoolean`),
  `ui.cellClass`, `settings.motion`.
- **Filters UI (`@dzgrid/dom/filters`)**: the floating row, the filter popup (text, number, yes/no),
  date filters on tzslot (an optional peer, loaded on first use) with six relative shortcuts, the
  value-list filter (a lazy chunk).
- **Search, paging, export, motion**: `@dzgrid/dom/search` (binds the host's input),
  `@dzgrid/dom/pagination` (footer, pager, unknown totals), `@dzgrid/dom/export` (`csvExport`,
  `canExport` required, a lazy run chunk, the server's own export), `@dzgrid/dom/motion-gsap`
  (`motion()`, GSAP an optional peer).
- **Messages**: `en`, `fr`, `ar` bundles per feature (`locales/{en,fr,ar}[-filters|-pagination|-export|-parts|-rules]`).
- **`@dzgrid/theme`**: CSS custom properties on tzslot's palette, light and dark, more contrast,
  forced colours, every pair checked (`npm run check:contrast`), Sass and Tailwind entries.
- **`@dzgrid/angular`**: `<dz-grid>` (signals, zoneless first, zone.js supported, nothing on a
  server), `DzgController`, `provideDzGrid`, parts as components or templates with `emit`,
  `dzgSearch`, `dzgExport`, `fromObservable`; Angular 19 to 22.
- **Tooling**: `npm run check:size` (every entry against `size-budget.json`, the K.8 audit-screen
  profile), `npm run bench` and `bench:browser` (Node and headless-Chrome budgets),
  `npm run test:perm` (1 000 permutations), `npm run test:audit`, the Angular example
  (`npm run example:*`), `scripts/rebudget.mjs` (budgets set from a measure, step 25).

### Changed (Phase 3 close, step 25)

- Every budget set again from the measure (owner decision 2026-10-21): sizes the measure + 10 %
  rounded up to 50 B under ARCHITECTURE §5.2's ceilings (the K.8 profile guard 83 500, the real
  example still held to 85 000); Node times max(m × 1.1, m + 0.5 ms) for lines of 5 ms and more;
  headless-Chrome times the measure + 35 %. Final numbers in ROADMAP.md (Phase 3).
- New bench lines: `gate begin/accepts x 100 000`, `setValues 100 000 x 1 column` (Node); `"next"`
  click to fetch, the CSV of A in the browser, `<dz-grid>` first render of A and 1 000
  create/destroy cycles (Chrome). `npm run bench:browser` runs again (its page lacked
  `@dzgrid/dom/internal` since step 17).

### Phase 0 to 2 in brief

Phase 0 laid the ground: clean-room rules, the architecture, the core's seed (row identities,
calendar days apart from instants, the bounds of a day in a zone), conformance cases written by
hand, and ten spikes in three browser engines. Phases 1 and 2 built the data core and the read-only
DOM layer with its theme (ROADMAP.md). The sections below detail Phase 3 step by step.

### Added (Phase 3, step 26: motion with GSAP, `ui.cellClass`, the host hook)

- **`@dzgrid/dom/motion-gsap`**: `motion({ preset, effects, gsap, onCell, onRow })`, a feature. Rows
  glide after a sort or a filter (y only, from the offsets the grid wrote: no layout read), entering
  rows fade in, a value a transaction changed flashes (a tint and a mark at the cell's start edge),
  a page change slides in the reading direction, the filter popup's content and the overlay fade in.
  Transform and opacity only; exactly `transform,opacity,--dzg-flash` cleared at the end; a pooled
  row or cell shown for another row has its effects finished first. Reduced motion followed live: no
  movement, a still mark 0.6 s. An eager shell (`load()`, `loaded`) and a lazy chunk with GSAP,
  loaded at idle after the first rows. `onCell`/`onRow` hand the element to the application's own
  GSAP code after the grid's guards (`false`: handled). One `motion()` serves several grids.
- **`gsap ^3.13.0`**, an optional peer of `@dzgrid/dom` (GSAP's own Standard License, not MIT;
  DzGrid stays MIT and ships none of it); a root devDependency.
- **`settings.motion`** (live): `false` stops every effect and sets `data-motion="off"` on the root.
- **`FeatureHandle.beforeRows()`**: once per paint, before the layer and the rows move.
- **`columns[].ui.cellClass(ctx)`**: classes for a body cell from its data (`value`, `text`, `row`,
  `key`, `column`, `context`), part cells too; diffed tokens, `dzg-` ones ignored; a throw is
  reported and its classes removed. Type `CellClassContext` in `@dzgrid/core`.
- **Theme**: `.dzg-cell.dzg-flash` (tint `--dzg-flash-color` × `--dzg-flash`, a 3 px start mark,
  `Highlight` in forced colours), five contrast pairs; CSS transitions only under
  `prefers-reduced-motion: no-preference` and `:not([data-motion=off])`.
- Playground « Animations » (`playground/motion.html`), the Angular example loads motion after the
  grid is made, outside the zone; browser checks `npm run test:browser -- --only motion`.
- Sizes: `@dzgrid/dom` 19 450, theme 2 350, `@dzgrid/dom/motion-gsap` 800 and its run chunk 3 700
  (over the shell); `gsap kit: core` and `profile: audit screen + motion` recorded.

### Added (Phase 3, step 23: the Angular example)

- **`examples/angular-audit`**: the audit screen as an Angular 21 application installed from the
  packed tarballs (not a workspace member): `<dz-grid>` over `sourceRows(fromObservable(…))`, filters,
  `dzgSearch`, pagination, `dzgExport`, an Angular cell that `emit`s; French, or Arabic right to left
  (`?lang=ar`). Three builds: zoneless (default), `zone` (zone.js), `baseline` (no DzGrid, for K.8).
  Server rendering through `renderApplication`: the host only, no rows, no kernel.
- **`scripts/example.mjs`** and `npm run example:build`, `example:csv`, `example:ssr`,
  `example:bytes`, `example:browser`, `example:smoke -- 19|22`.
- **The Arabic CSV sample** for the owner's Excel check (`examples/angular-audit/out/audit-ar.csv`,
  not tracked), written by the real export.
- Tests: `perf/test/example-csv.test.ts`, `example-ssr.test.ts`, `example-bytes.test.ts` (the last two
  skipped without the example's builds).

### Changed (step 23)

- The K.8 profile (`perf/profiles/audit.ts`) names the `@dzgrid/angular` values the example imports,
  measured from the wrapper's shipped fesm2022 with Angular and rxjs left out (`size-budget.json`:
  `external`, `alias`, `shipped`); 75 623 B gz (was 70 532), budget 85 000 unchanged.

### Added (Phase 3, step 22: `@dzgrid/angular`)

- **`<dz-grid>`** (standalone, OnPush, signal inputs, `exportAs: 'dzGrid'`): `createGrid`'s settings as
  inputs (live ones sent to `update()` when their identity changes; `operations`, `pagination`,
  `filterKinds`, `clock`, `injectStyles`, `nonce`, `getRowId`, `features` fixed), the row type
  inferred from `[rows]`; models `[(quick)]`, `[(filter)]`, `[(selected)]` (no echo); outputs
  `gridEvent`, `cellClicked`, `rowClicked`, `cellAction`, `partAction`, `fetchFailed`, `problems`,
  `gridReady`. Its host takes no box (`display: contents`). Zoneless first; with zone.js the grid runs
  outside Angular's zone and its outputs inside it. On a server it renders nothing.
- **Parts in Angular:** `componentPart(slot, Component)` and `<ng-template dzgPart="name" slot="…">`
  for every slot (cell, header with its filter, overlay, tooltip, floating, filter, footer); the
  component's one input is `cell` (`DzgPartComponent<S>`, `DzgCell`), the template's context is typed
  by its slot. Pooled as the spike S6 measured: created once per host, rebound in place.
- **`emit(name, detail)`** in every Angular part's context: grid events `cellAction { column, key, name,
  detail }` (the row the cell shows at the call) and `partAction { slot, column, name, detail }` (two
  type-only variants of `GridEvent`; nothing in the core or the DOM layer sends them).
- **`DzgController`** (injectable inside the grid): `ready()`, `kernel()`, `dispatch`, `focusCell`,
  `ensureVisible`, `refresh`, `announce`, `openFilter`, `closeFilter`.
- **`provideDzGrid({ messages, parts, defaults })`**, tokens `DZG_MESSAGES`, `DZG_PARTS`,
  `DZG_DEFAULTS`, `DZG_ENV`; directives `input[dzgSearch]` and `button[dzgExport]`; `fromObservable`
  (a `DataSource` from observables, an abort unsubscribes).
- A problem code `part-shadowed` (warning): a part name a later layer of an Angular grid's registry
  takes from an earlier one.

### Changed (step 22)

- `@dzgrid/angular` peers on Angular `^19 || ^20 || ^21 || ^22` (tested on 21) and declares its
  exports; the placeholder `DzgProbe` is gone.

### Added (Phase 3, step 21: selection rules, the application's context, header parts driving the filter)

- **Selection rules:** `settings.selection.canSelect(row, selection, context)` (live) returns true,
  false, or a reason string; with the new optional entry `@dzgrid/dom/rules` (`rules()`) every addition
  is vetted (click, Space, Shift, Ctrl+A, the header box, the footer, the API); unticking never is.
  A refused row keeps its state; a command adding nothing changes nothing; a new event
  `selectionRefused { source, rows, reason, cause }` follows `selectionChanged`. The refusal is said
  ("Not selectable", the rule's own sentence, "6 rows selected, 2 not selectable"), every time; the
  refused row's box is greyed (`data-dzg-refused` on `.dzg-check`), no `aria-disabled`. Texts in
  `@dzgrid/dom/locales/{en,fr,ar}-rules` (`RULES_KEYS`). The pure vetting: `@dzgrid/core/rules`
  (`vetSelection`). The kernel's gate seam through `@dzgrid/core/internal` (`setSelectionGate`).
- **The application's context:** `settings.context` (live) reaches every part (`context`), the selection
  rule, `canExport` / `exportAll` and the tooltip callback; a new identity updates each part once.
- **Header parts driving the column filter:** with `slots()` and `filters()`, the `header` context gains
  `filter` (`kind`, `state`, `where`, `debounceMs`, `set`, `canOpen`, `openFilter`), the same pending
  edit as the floating box and the popup; the header cell's keys follow the floating row's (one tab
  stop, Enter or F2 in, Escape out, applied on leaving), now shared in `@dzgrid/dom/internal`.
- A ready header part `header.filterBox` (with `filters()` and `slots()`): the column's name and its
  floating box in the header itself.
- A problem code `selection-refused` (a host's `selection.set` refused under a rule).

### Changed (step 21)

- **Fail closed:** `canSelect` without `rules()` is an error problem (`missing-feature`, path
  `settings.selection.canSelect`, detail `rules`) and the selection mode becomes `none`.
- Under a rule the header box and Ctrl+A act on the rows shown, server pages included; "Select all
  N rows" is not offered; an everything-except selection is refused (`needs-rows`).
- Enter on a column header whose part takes the focus goes into the part instead of sorting.

### Added (Phase 3, step 17: pagination)

- A new optional entry `@dzgrid/dom/pagination`: `pagination({ footer })`, a footer under the rows
  with three parts of the new `footer` slot: `footer.pager` (first, previous, "Page 3 of 20",
  next, last, rows per page, in a named `<nav>`; disabled buttons are `aria-disabled`, never
  `disabled`; no last button by cursor), `footer.count` ("51 to 100 of 1 234", "51 to 100" with an
  unknown total) and `footer.selected` ("12 rows selected (some not shown)", "Select all N rows",
  "Clear selection"). The page change is said once the rows are in (`announce.page`), the rows go
  back to the top, the focus stays on the button. Texts in their own bundles
  `@dzgrid/dom/locales/{en,fr,ar}-pagination` (16 keys, `PAGINATION_KEYS`); `pagination()` throws
  naming any missing key. A host's part of the same name replaces each.
- A new entry `@dzgrid/dom/internal`, shared by the feature entries (slots, filters, search,
  pagination): what more than one of them needs (`mounted`, `settled`, `composing`). Not a public
  API; the base never imports it.

### Changed (step 17)

- **The header box and Ctrl+A on browser pages act on the page shown only** (owner decision): ticking
  adds the page's rows to the selection, unticking a fully ticked page removes only its rows; rows of
  other pages stay. `selection.all` and `selection.allDisplayed` add the displayed rows to an include
  selection while the rows are paged (they replaced it before). Server pages are unchanged.
- Paging on (the `pagination` setting, or a source's pages) without `pagination()` is told:
  `missing-feature` (warning, `settings.pagination`, detail `pagination`). `pagination()` on rows
  that are not paged is dormant and told (`invalid-page`, warning, `features.pagination`).
- The overlay stops above the footer (`inset-block-end: var(--dzg-footer-size, 0px)`).

### Added (Phase 3, step 16: the quick search box)

- A new optional entry `@dzgrid/dom/search`: `quickSearch()`, a feature that binds the page's own
  search fields (`search.bind(input, { debounceMs })`, returning the unbind). A pause (150 ms in the
  browser, 300 ms on a server), the text trimmed, Enter applies, Escape empties, ArrowDown moves into
  the grid, input methods respected; the grid's search rewrites every bound field; "N rows" said after
  a pause (the existing `announce.rows`, no new text); the search prepared in idle time on the first
  focus of a bound field (browser only). Only absent attributes are set on the field, and given back
  at unbind (`aria-controls`, `dir="auto"`, `autocomplete`, `enterkeyhint`, `spellcheck`); its name
  stays the host's. No `bindQuickSearch` (the plan's name).

### Changed (step 16)

- The filter boxes (floating row, popup) ignore Enter and Escape inside an input method also when the
  browser reports it only as key code 229 (Safari).

### Changed — breaking (Phase 3, step 15: the value-list filter)

- `filters()` now needs 8 more texts, in the filter bundles `@dzgrid/dom/locales/{en,fr,ar}-filters`:
  `filter.set.search`, `filter.set.all`, `filter.set.allShown`, `filter.set.blanks`,
  `filter.set.option`, `filter.set.count`, `filter.set.truncated`, `filter.set.failed` (loading and
  Retry reuse the base's `grid.loading` and `grid.retry`). A host that spreads the shipped bundles
  has nothing to do; a host with its own filter texts must add them, or `filters()` throws a
  `TypeError` naming each missing key when the grid is made.

### Added (step 15)

- The value-list filter in the popup (`@dzgrid/dom/filters`, part `filter.set`): a search box, a
  status line, select all (shown), blanks, and an always windowed `listbox` of up to 2 000 values
  with their counts, keyboard and type-ahead; live with a pause in the browser, a draft sent at
  Apply on a server; the column's `enumOptions` when a source has no `values`. Only for a column
  that asks for it with `filter: { kind: 'set' }`: enum columns keep their behaviour (no button by
  default). Loaded on first use (a lazy chunk); option `filters({ loadSet })`.
- The `filter` part context gains `values(o?)`, the column's `kernel.values` handle.

### Changed — breaking (Phase 3, step 14: date filters on tzslot)

- `filters()` now needs 13 more texts, in the filter bundles `@dzgrid/dom/locales/{en,fr,ar}-filters`:
  `filter.op.onDay`, `filter.op.notOnDay`, `filter.op.betweenDays`, `filter.op.before`,
  `filter.op.after`, `filter.op.onOrBefore`, `filter.op.onOrAfter`, `filter.date`,
  `filter.dateTime`, `filter.period`, `filter.zone`, `filter.loadingDates`, `filter.loadFailed`
  (Retry reuses the base's `grid.retry`). A host that spreads the shipped bundles has nothing to do;
  a host with its own filter texts must add them, or `filters()` throws a `TypeError` naming each
  missing key when the grid is made.
- New **optional peer dependencies** of `@dzgrid/dom` and `@dzgrid/angular`: `@tzslot/dom` and
  `@tzslot/core` `>=2.2.0 <3` (`peerDependenciesMeta`: optional). An application with date filters
  installs them; without them a date filter's popup says the calendar could not be loaded. They are
  fetched with `import()` the first time a date filter opens, so a grid without one loads nothing.
- With `filters()` day and instant columns get a filter button in their header (and
  `aria-keyshortcuts`), and their floating summary becomes a button opening the popup.

### Added (step 14)

- Date filters in the popup (`@dzgrid/dom/filters`): parts `filter.day` and `filter.instant`, on
  tzslot 2.2.0's date, period and date-and-time fields, in the grid's zone, locale and digits; the
  six relative shortcuts (today, yesterday, last 7 days, last 30 days, this month, last month) in the
  whole-day period forms; loading, failure and Retry; the filters feature calls `kernel.tick()` at
  midnight in the grid's zone while a shortcut is in force. Options `filters({ loadDates, dateMessages })`.
- The `filter` part's context gains `today` (the grid's day by its clock and zone): an open popup
  follows midnight. A date kit's `DateAdapter` gains `grid` (the grid's root element).
- The core (part A): `RelativeRange`, `RELATIVE_RANGES`, `relativeDays`, `dayAt`, the `relative`
  operator for day and instant filters, the clock as numbers (`clientRows({ now })`, `ModelEnv.now`,
  `WireEnv.now`), `model.tick()` and `kernel.tick()`; the DOM setting `clock`.

### Changed — breaking (Phase 3, step 13: the filter popup)

- `filters()` now needs 22 more texts, in the filter bundles `@dzgrid/dom/locales/{en,fr,ar}-filters`:
  `filter.popupLabel`, `header.withFilter`, `filter.op`, `filter.value`, `filter.valueTo`,
  `filter.apply`, `filter.op.<op>` for the 13 operators (`contains`, `notContains`, `equals`,
  `notEqual`, `startsWith`, `endsWith`, `blank`, `notBlank`, `lt`, `lte`, `gt`, `gte`, `between`),
  `filter.all`, `filter.yes`, `filter.no`. A host that spreads the shipped bundles has nothing to
  do; a host with its own filter texts (written for step 12) must add them, or `filters()` throws a
  `TypeError` naming each missing key when the grid is made.
- With `filters()` every column with a `filter.text`, `filter.number` or `filter.boolean` part gets
  a filter button in its header, `aria-keyshortcuts="Alt+ArrowDown"`, and its own name as
  `aria-label`; `filters({ popup: false })` turns the button and the popup off.
- A floating row's summary ("Filter active") is a button opening the popup when the column has one;
  the custom `floating` part context gains `canOpen` and `openFilter()`.

### Added (step 13)

- The filter popup (`@dzgrid/dom/filters`): text and number with their operators (`filter.ops` on a
  column narrows them), between with two fields, boolean all / yes / no; live in the browser, a
  draft sent by Apply on a server; Alt+ArrowDown; the filtered mark (`data-dzg-filtered`, and
  "…, filtered" in the header's name); `openFilter(column)` / `closeFilter()` on the feature; the
  `filter` slot (`filter.<kind>` parts) and `FeatureHandle.decorateHeader`.
