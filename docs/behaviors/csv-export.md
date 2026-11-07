# Exporting to CSV

## What the user does
Presses the host's "Export" button (the grid has none of its own), after filtering and sorting; or exports only the ticked rows; or, on a server-paged grid, asks for everything.

## What they observe
- A file downloads, holding the rows they see, in the order they see them, with a header line.
- It opens in Excel with columns split correctly, accents and Arabic intact, numbers that add up and dates in their own local time.
- A cell typed as `=SUM(A1)` or `+213…` shows as text in Excel; nothing runs.
- If the host refuses the export, they hear why; nothing downloads.

## What DzGrid does
- **Scope:** `displayed` (the rows shown now), `selected`, or `all` (every row the query matches, every page). What the browser holds it writes; on a server-paged grid, `all` and `selected` go through the host's `exportAll`: the grid never fetches page after page, and 10⁷ rows never pass through the browser.
- **Columns:** the request carries the list of column ids (`columns`); by default the visible ones in screen order (see the decisions).
- **Values, not the screen:** numbers in the locale's decimal mark when the separator is `;` (`numbers: 'excel'`, the default), machine form with `numbers: 'raw'`. Days are ISO `YYYY-MM-DD`. Instants are wall time in the display zone, `YYYY-MM-DD HH:mm:ss`, the zone named in the header (`Date (Africa/Algiers)`); `instants: 'iso'` gives UTC with `Z`. Enums give their translated label, or the code with `enums: 'code'`.
- **Quoting (RFC 4180):** a field holding the separator, a quote, CR or LF is quoted, its quotes doubled. Lines end in CRLF.
- **Separator by locale:** `;` when the locale writes decimals with a comma (French, `ar-DZ` with Latin digits), `,` otherwise. `separator` overrides it, a tab included.
- **BOM** on by default, so Excel reads UTF-8 and Arabic text; `bom: false` removes it.
- **Formula guard:** a text cell starting with `=`, `+`, `-`, `@`, a tab or a CR gets a leading `'`. A typed number such as `-5` never does. `sanitizeFormulas` turns it off; it is never cut from the phase.
- **File name:** `fileName({ scope, ctx, now })`, from the host, or a default (step 19, below).
- **Refusal and audit:** `canExport(request)` may return false (or a promise of it): no file, the event `exportRefused`, an announcement. `exportRequested` and `exportFinished` tell the host what happened, as data only: no row ever goes into an event or a problem.
- **Server export:** `exportAll(request)` receives the current query (filter, quick search, sort, params) without the page, and returns `{ url }`, `{ blob }` or nothing.
- **No frozen page:** the file is built in chunks that yield about every 16 ms, then downloaded through `<a download>`. `run(scope)` resolves to `done`, `refused`, `failed`, `cancelled` or `busy` (step 19).

- **Gaps and trees** (1.1.0): a gap between categories (`row-gaps.md`) is no row and writes no line; merged cells in a
  tree are written on every row they cover, as on a flat grid.

## Tests
- Hand-written text: guard on `=1+1`, `+33…`, `@SUM(`, not on the number `-5`; doubled quotes; CR and LF quoted; Arabic; `;` and `1,5` in French, `,` and `1.5` in English; an Algiers instant written `2026-03-05 23:59:00`; ISO days; enum label or code; BOM; chunks joined equal the whole — `conformance/cases/csv/*` (15 cases) and `packages/core/test/csv/` (unit, scopes, spans, an RFC 4180 round trip), step 10.
- `canExport` false gives no Blob, `exportRefused` and an announcement; paged `all` calls `exportAll` and fetches no page; the Blob starts with a BOM and matches step 10's text — step 19, `packages/dom/test/export.test.ts`.
- Sample Arabic file (step 23): `npm run example:csv` writes `examples/angular-audit/out/audit-ar.csv` (not tracked) through the real export, checked by `perf/test/example-csv.test.ts` (BOM, first header first, no direction marks, CRLF, RFC 4180, Latin digits, the first row by hand). To be opened in Excel by the owner.

## Decisions (step 1, 2026-10-17)
- **Value, not display, by default:** `CsvOptions.text: 'value' | 'display'`, default `value` — the rules above (numbers for Excel or raw, ISO days, instants in wall time, enum label or code), never `format`. `display` writes the cell's text. This is owner decision 8's "raw value" and D7 together; B2.4's `csv: { text: 'display' }` is this option.
- **Scopes:** `displayed` is the rows shown now (the current page when paged, the whole list when `page` is off); `all` is every row the query matches, on every page; `selected` the selected rows. `all` never ignores the filters.
- **Who builds the file:** what the browser holds, it writes (`page` off or client, fetched set included: `all` is the fetched set after the browser's stages). What it does not hold goes to `exportAll` — with server pages, `all` and `selected`. Without `exportAll` there, `exportCsv` resolves `failed` with the warning `missing-feature` at `export.exportAll`.
- **One request type** for `canExport` and `exportAll`: `ExportRequest { scope, columns, query, count: number | null, selection?, server? }`; `server` is the `DataRequest` without `page` and `signal`, present with a source; `selection` is present for `selected`. It replaces the plan's `PageRequest` argument. With a server pivot (`server-pivot.md` 10), `server.group.pivot` carries the pivot request and the `crossings` known.
- **Default columns:** the visible ones in screen order (pinned start, centre, pinned end), the checkbox column never; `columns` names others, hidden ones included.
- **Order:** logical, first column first, in both directions.
- **Guard:** every field that is not a typed number — headers, enum labels, display text included — by its first character after leading spaces.
- **Numbers:** no thousands separators, Latin digits always, whatever the grid shows.
- **`{ url }`** is downloaded through `<a download>` like a Blob; nothing returned means the host did it (`done`).
- **Messages:** `export.fileName` (default name, `.csv` added), `announce.exportDone`, `announce.exportFailed`, `announce.exportRefused`. Step 19.

## Owner questions
- Does an Arabic reader expect the file in logical order (first column in column A)? Checked on the sample file at step 23.
- Must an export of health data always pass `canExport` (no default allow), and what may `exportRequested` / `exportFinished` carry for a health app's audit log? Answered at step 19 (owner Q1, Q2): required, fail closed; the trace below.

## Decisions (step 10, 2026-10-19; plan `docs/phase-3-steps/step10-csv-blueprint.md`, decisions `step10-decisions.md`)
- **Where:** the writer lives in the optional entry `@dzgrid/core/csv` (pure, runs in Node); the base carries only `ClientModel.allRows` (every row the query matches, all pages, in screen order) and the `ColumnDef.csv` type. The download button, `canExport`, the events and the file name are the DOM feature's (step 19).
- **Formula guard, precisely:** a field gets a leading `'` when its first character is a tab, a CR or a LF, or when its first character after any spaces, no-break spaces and invisible direction marks (U+200E, U+200F, U+061C) is `=`, `+`, `-` or `@`. That covers a cell an attacker pads with spaces or a right-to-left mark to slip past a check of the first character. It applies to every field that is not a typed number: text, headers, enum labels, custom codecs, display text. A number column's values never get it, in value or display mode (`-5` stays `-5`). The `'` shows in Excel: accepted, it is the price of opening the file safely. `sanitizeFormulas: false` removes it.
- **Identifiers kept as text (`csv: 'text'`, owner Q4):** a column defined with `csv: 'text'` writes a value made only of the digits 0–9 as `="0123"`, so Excel keeps the leading zeros and does not turn a long number into `1.23E+15`. Only digits-only values: such a formula cannot run anything. Any other value of the column is written as usual, guard included.
- **Excel mapping:** numbers with no grouping and Latin digits; with `numbers: 'excel'` the decimal point becomes the locale's mark unless the separator is `,` (`1,5` with `;` in French, `1.5` with an explicit `,`, the locale's mark with a tab); `numbers: 'raw'` leaves the machine form. NaN is a blank and an infinity an unreadable value: both are written empty, and counted. Days `YYYY-MM-DD`. Instants `YYYY-MM-DD HH:mm:ss` in the display zone, seconds kept and milliseconds dropped, the header ending ` (Zone)`; inside a repeated hour of a clock change two instants can read the same: `instants: 'iso'` gives UTC with `Z`, exact, header unchanged. Booleans `true` / `false`. Enums their label, or the code with `enums: 'code'`. `text: 'display'` writes each cell as the grid formats it, for every type.
- **Excel's SYLK trap:** a file whose first field starts with `ID` is taken by Excel for another format and refused. That first field is always quoted.
- **Quoting:** RFC 4180. A field holding the separator, `"`, CR or LF is quoted and its quotes doubled; line breaks inside a field are kept byte for byte (a lone CR stays a CR). Every line ends in CRLF, the last one included. A row of one empty field is written `""`, so the line is not empty.
- **Header:** one line of the columns' labels (`header`, else the id), as the host translated them; group headers are not written (one line, so Excel's filters and sums work on it); two equal labels stay equal. The guard applies to them.
- **Selected rows (owner Q2):** `selected` writes the selected rows that the current filters and search show, in screen order, on every page held. A selected row hidden by a filter (the selection kept on a filter change) is not written; the count given before the export says so. On server pages, `all` and `selected` are `exportAll`'s (the browser does not hold the rows).
- **Spans:** a tall or wide cell repeats its value in every slot it covers (the default, O5), so each line of the file stands on its own when sorted or filtered in Excel; `spans: 'first'` writes it in its first slot only and leaves the others empty (not for `selected`, where the first slot may not be written: it repeats). A full-width row is written as an ordinary row, each column its own value.
- **Columns:** the visible ones by default, start-pinned, centre, end-pinned; naming a hidden column writes it; an unknown id is skipped and told (`unknown-column`).
- **Not in the file:** no `sep=` line (it breaks the BOM in Excel), no choice of line ending, no direction marks added around Arabic text.
- **Large exports:** the text is made in chunks of about 500 rows, each a string, so the page can yield between them and hand the parts to a Blob. 100 000 rows of 30 columns take well under a second; beyond a few hundred thousand rows, the host's `exportAll` is the way.

## Step 10 review (2026-10-19)
- The formula guard skips any white space (tabs and no-break spaces included), zero-width characters (U+200B, U+FEFF) and every invisible direction control (U+200E, U+200F, U+061C, the embeddings and overrides U+202A–U+202E, the isolates U+2066–U+2069) before looking for `=`, `+`, `-` or `@`.
- A typed number skips the guard only when the text written looks like a number (digits of any script, grouping and decimal signs, a sign, an exponent): a custom codec that says `number` but writes text is guarded like any text.
- The caller passes a span map built for the same rows as `rows` (for scope `all`, built over `allRows`); a map built for another set of rows misplaces merged values. The DOM export feature (step 19) builds it.
- Wall times rely on a zone's clock changes being more than six hours apart: true for every zone in the engine's data from 1900 to 2040 (the closest are 167 h apart, Brazil 2000), checked by the step 10 test analysis.

## Decisions (step 19, 2026-10-20; plan `docs/phase-3-steps/step19-export-blueprint.md`, owner decisions `step19-decisions.md`)
- **Where:** `@dzgrid/dom/export`, a feature (`csvExport(options)`), small and eager; the code that builds the file, asks `canExport`, calls `exportAll`, names and downloads the file is a lazy chunk, loaded at the first `run` (or `prefetch`, or a hover or focus on a bound button). One feature object per grid: set up in a second live grid it throws a `TypeError` (a grid made again after the first is destroyed is fine).
- **No button of the grid's own:** the host's button, `feature.bind(button, { scope })` — a click runs the export, `aria-busy="true"` while it runs (never `disabled`: the button stays reachable and is named the same), a click while busy does nothing, hover and focus fetch the code. `feature.run(scope, { columns })` does the same from code; it resolves `done`, `refused`, `failed`, `cancelled` or `busy` (one export at a time; `busy` sends no event). `feature.cancel()` stops it.
- **`canExport` is required** (owner Q1): the type does not compile without it. `true` allows every export, explicitly. A function receives the `ExportRequest` and returns (or resolves) `true` to allow; `false` or `{ ok: false, reason }` refuses; a throw or a rejection refuses too (fail closed: the error is reported). A refusal downloads nothing and says "Export not allowed" (`announce.exportRefused`) or the host's `reason`, already translated; no dialog. It is the user's comfort, not security: the server checks again. A host writes its audit line there before allowing.
- **Events (data only, owner Q2):** `exportRequested` (before `canExport`), then `exportRefused` or `exportFinished`. Each carries the run's `id`, its time `at` (ISO UTC) and `source` (`user` from a bound button, `api` otherwise).
  - `exportRequested`: `scope`, `columns` (ids), `query` (filters, sort, quick search text), `queryKey`, `server` (with a source: what the server is asked, without the page), `count` (null when only the server knows), `selection` as `{ mode, count }` only (never the keys), `zone`, `locale`.
  - `exportRefused`: `scope`, `refusal` (`host`, `too-large`, `error`), the host's `reason` if it gave one.
  - `exportFinished`: `outcome` (`done`, `failed`, `cancelled`), `scope`, `via` (`browser`, `server`), `rows`, `columns`, `bytes`, `fileName`, `hidden` (selected rows the filters hide), `durationMs`, `blank`, `invalid`, and on a failure `failure: { stage, name }` — the stage (`load`: the code did not load; `rows`: the rows did not load; `canExport`, `exportAll`, `build`, `download`) and the error's `name` only, never its message.
  - Never a cell value nor a row key in an event, a problem or an announcement. The quick search text is in `query` (the owner keeps it; a host may strip it in its handler). "Who" is the host's to add; for a server export the server writes the authoritative trace. A host's `onEvent` that throws is reported and does not stop the export.
  - A failure before the request is built (the code or the rows did not load) sends `exportFinished` alone, with `failure.stage` `load` or `rows`.
- **The rows:** the export waits for rows still loading (at most 30 s, cancellable), so it never writes a stale page; a load that fails fails the export. Columns and rows are taken when the file starts: a column change during the build does not change the file.
- **Server pages:** `all` and `selected` go to the host's `exportAll(request, { signal, progress })`. Its answer `{ url }` (http, https or blob only; anything else fails with `invalid-url`) or `{ blob }` is downloaded; nothing means the host did it. A `fileName` in the answer wins (sanitised). Without `exportAll` the export fails with the warning `missing-feature` at `export.exportAll`. The grid never pages through the server. A URL that needs a header (a bearer token) cannot be downloaded by `<a download>`: return a blob.
- **Size cap (owner Q4):** a browser export of more than `maxCells` cells (rows × columns, 10 000 000 by default) is refused before building (`refusal: 'too-large'`): the host offers its server export.
- **File name:** the host's `fileName({ scope, ctx, now })`, else `${export.fileName}-YYYY-MM-DD-HHmm.csv` in the display zone, Latin digits. Every name is cleaned (`safeFileName`): control characters, `\ / : * ? " < > |`, direction controls and zero-width characters removed; spaces collapsed; dots and spaces trimmed at the ends; a Windows reserved name (`CON`, `NUL`, `COM1`…) prefixed with `_`; at most 120 characters; `.csv` once at the end; `export.csv` when nothing is left. Arabic is kept.
- **No frozen page:** the file is built in slices of at most about 16 ms, the main thread given back between them; the text is gathered in Blobs of about 4 MB. A background tab builds slowly (the browser slows its timers). `onProgress({ phase, rows, total })` (`preparing`, `building`, `waiting` for `exportAll`, `saving`) is for a host's progress bar; the grid says no progress sentences.
- **Busy and cancelled:** `cancel()` (or a `canExport` or `exportAll` that never settles, cancelled) downloads nothing, sends `exportFinished { outcome: 'cancelled' }` and says "Export cancelled". A grid destroyed during an export stops it silently (no event, no sentence).
- **What is said** (polite live region): "Exporting…" only if the export still runs a second after the user asked; then always the end — "Exported. N rows" (the count in the base bundle's words, `announce.rows`, so its plural forms), "Exported. N rows. Selected, hidden by filters: M", "Exported" when the count is unknown, "Export failed", "Export not allowed" (or the host's reason), "Export cancelled". Nothing visible is added.
- **The bundles:** `@dzgrid/dom/locales/{en,fr,ar}-export` (eight keys, `EXPORT_KEYS`), spread into the host's messages, required by `csvExport()` at setup (a missing key throws, naming it).
- **The order of the checks:** the rows awaited, `exportRequested`, the browser cap (before `canExport`: a host does not write an audit line for an export that cannot happen), `canExport`, then the file.
- **Slices:** the main thread is given back with a message between slices, not `scheduler.yield()` (in Chrome its continuations kept frames from painting for ~110 ms; with a message no frame passed 50 ms, for the same total time).
- **Tests:** `packages/dom/test/export.test.ts` (the feature: options, events and their exact fields, the sentinel, canExport, busy, cancel, destroy, the chunk, bind, server pages, the download), `export-pure.test.ts` (the file name, the slices), `export-permutations.test.ts` with `perf/export-permutation.ts` (the oracle: 200 seeds per configuration in `test:ci`, 1 000 in `test:perm`), `scripts/audit-browser.mjs --only export` (real downloads in Chrome, axe with the busy button, French and Arabic, the lazy chunk, the 100 000 × 30 bench).
- **Arabic:** BOM, logical order, Latin digits, no direction marks added; an Arabic export button in `playground/rtl.html` for the owner's Excel check (step 23).

## Step 19 review (2026-10-20)
- **Cancel is checked before every host call and every side effect**, not only while waiting: before `exportRequested` is told (after the request is built), before `canExport`, before `exportAll`, and at saving after `onProgress('saving')` and before `deliver` or the `<a download>`. A cancel made anywhere — from an `exportRequested` listener, from `onProgress` — downloads nothing and ends `cancelled`. The code that builds the file is awaited against the cancel too: a chunk that never loads no longer keeps the export busy; cancelled there, `exportFinished { outcome: 'cancelled' }` alone is sent and "Export cancelled" said.
- **`run()` never rejects.** Whatever throws unforeseen — a `problems` listener at an unknown column or at the missing `exportAll`, the request's own building, a host's `exportAll` resolving something that is not a result (a string, a number, `{ blob: null }`) — fails the export at the stage reached (`build` for the request, `exportAll` for the host's answer, with the name `invalid-result`), reported, said, busy cleared. A bound button's click never leaves an unhandled rejection.
- **`hidden`** is counted from the selection taken with the request, not from one changed during the build.
- **`maxCells`** that is not a positive finite number (NaN, ±Infinity, 0, negative, not a number) is the default 10 000 000: a bad configuration never means "no cap".
- **`failure.name`** is the error's name only when it is a short identifier (a letter, then up to 39 letters, digits or `_`: a class name such as `TypeError`), else `Error`: a host's error class cannot carry data into the trace. The export's own names (`invalid-url`, `invalid-result`, `missing-feature`) are kept.
- **`exportAll`'s answer:** a `progress` the host hands after the export ended is ignored. `{ url: '' }` (or blank) fails `invalid-url`: it would otherwise resolve to the page itself. An http(s) URL on another origin is the host's choice and is kept; `<a download>` ignores the `download` name across origins, so that server must send `Content-Disposition: attachment` (with the file name) or the browser may open the file instead of saving it.
- **A model already in error** when the export starts (a page that failed before) fails the export at stage `rows`, nothing built: kept on purpose (the rows shown are not the query's).
- **File name, further:** every invisible format character (`\p{Cf}`: the soft hyphen U+00AD, U+180E, U+206A–U+206F, the tags U+E0000–U+E007F, besides the direction and zero-width ones) is removed, except the Arabic number signs, which show (U+0600–U+0605, U+06DD, U+0890–U+0891, U+08E2). Reserved names also cover `COM¹ COM² COM³ LPT¹ LPT² LPT³ CONIN$ CONOUT$`. The `.csv` strip and the cut to 120 run again until nothing changes: a cut that lands on `.csv` never gives `.csv.csv`, and cleaning a cleaned name gives it back (idempotent).
- **Tests:** `packages/dom/test/export-gaps.test.ts` (51: the review's repros, 12 of them written as `it.fails` and failing before the fixes, and 14 more that failed before them).

## The Arabic sample (step 23, 2026-10-20; `docs/behaviors/angular-example.md`)
- **The file:** `examples/angular-audit/out/audit-ar.csv`, written by `npm run example:csv` (not tracked; written again on demand). The audit screen's seven columns in Arabic plus a note column (`ملاحظة`), 120 rows, locale `ar-DZ`, right to left, zone Africa/Algiers: separator `;`, BOM, CRLF, logical order (column A is « التاريخ والوقت (Africa/Algiers) »), Latin digits, no direction marks. Some notes hold a comma and double quotes (written `"تمت المراجعة, ""عاجل"""`), some a semicolon (quoted): each must stay in one cell.
- **For the owner:** open it in Excel (double-click, not Import), on Windows and on a Mac if possible: columns split, Arabic readable, column A the first logical column, the notes in one cell each. This answers the owner question above on logical order.

## Trees and details (Phase 4, plan D11; to be built at step 5)
- **What the user does:** exports a grid that shows a tree (some parents closed), or a grid with open details.
- **What they observe:** the file lists the tree's rows in tree order — each parent followed by its children, at every depth — including the children of closed parents for `all`; for `displayed`, the rows shown only. A level column (or an indent) tells the depth, so the hierarchy survives in Excel. Detail panels are never in the file.
- **What DzGrid does:**
  - `all` comes from `allRows` in tree order (filtered and sorted per level, collapsed descendants included); `displayed` is the rows shown (closed parents' children left out); `selected` the selected rows in tree order, hidden ones included (collapsing keeps a selection, `tree-selection.md`).
  - `csv.tree: 'none' | 'level' | 'indent'`, default `'level'`: `level` adds a first column "Level" (1 for the roots, Latin digits); `indent` prefixes the tree column's text with two spaces per level (spaces only: they never trigger the formula guard, which skips leading spaces anyway); `none` writes flat rows.
  - Filler rows (missing path levels) are written with their label in the tree column and every other field empty (the level column filled).
  - Built at step 5: roots get no indent (two spaces per level below them); the level column's header is `levelHeader` (default `Level`); the tree column is `treeColumn` (default the first column written; a `treeColumn` that is not among the written columns falls back to the first written, so fillers keep their label and rows their indent); the indent comes before the formula guard and the quotes, and an identifier column (`csv: 'text'`) indented is written as text; `selected` never writes a filler, even under everything-except. With `indent`, a blank (or unreadable) tree cell is written as its indent alone: the row keeps its level. Arabic: spaces only, no direction marks.
  - Under a filter in `ancestors` mode, the muted ancestors are written (the file keeps each match in its place), as the screen shows.
  - Detail rows are never exported, in any scope; a nested grid exports itself through its own feature.
  - Server trees (lazy children) go through the host's `exportAll`, as server pages do: the browser does not hold the unopened children.
- **Tests:** `conformance/cases/csv/tree-*` (the three modes, fillers, `displayed` vs `all` with closed parents, `selected` with hidden rows, no detail rows), `packages/core/test/csv/tree.test.ts`.

## Grouped rows (Phase 7, owner Q-EX A; built at step 7)
A grouped grid's CSV writes its group rows (the label in the group column, the level column as for a tree) **with their
totals** under the aggregated columns, and its footer and grand total rows, as shown; `all` writes every group open.
`groupRows: false` writes the data rows only, flat. Totals are written through the column's own writer (raw, never
the display). The same for the Excel export (`xlsx-export.md`).

Numbered (step 7, 2026-11-05; each one a test, `conformance/cases/csv/group-*`, `packages/core/test/grouping-export.test.ts`):
1. **Lines in screen order**: a group row, then (open) its children, its footer (`footers: 'group' | 'both'`), and the
   grand total where the screen has it (first or last). `displayed` writes what is shown (a closed group: its line
   only); `all` writes every group open, every row of the query; `selected` the selected data rows only, never a group
   or totals line.
2. **The group column** (the grouping's label column; `treeColumn` names it, else the first written) holds the group's
   label as the screen writes it — « Alger (3) », « Total Alger », « Total » — when the export is the grid's (the DOM
   passes its texts, `groupLabel`); written alone by `@dzgrid/core/csv`, the group's value as the column formats it,
   the footer the same, the grand total empty. A label is text: guarded and quoted like any text, never typed.
3. **Totals** go under their columns, written as a data cell of that column is (numbers with the file's decimal mark,
   days `YYYY-MM-DD`, instants in wall time, enums by label…), never the screen's text. A **count** is a plain number
   whatever the column's type. An application's function's result is read by the column (its codec); one it cannot read
   is left empty in the file (the screen shows it as its text). A column without a total, or an empty total, is an empty field (not counted
   `blank`: only data cells are). The group column holds the label, never its own total (as on screen).
4. **Levels** (`tree: 'level'`, the default): the level column says 1 for the first grouping level, `by.length + 1` for
   the data rows, a footer the level of the rows it closes, the grand total 1. `indent`: two spaces per level before the
   group column's text; `none`: no level.
5. **`groupRows: false`**: the data rows only (no group, footer or grand total line), without level or indent: the flat
   list for a spreadsheet's own pivot. `displayed` then writes the rows of the open groups only (what is shown).
6. A grid grouped by no column but with a grand total writes its rows then the « Total » line.
7. The summary's `rows` counts every line written, group and totals lines included. No group key, no total, no value in
   a problem or an event.

## A list loaded in blocks (Phase 8, `infinite-scroll.md`, plan D15–D16; owner Q-EX A)
`displayed` writes the rows held, in order (what the user has scrolled through, at most `maxBlocks × blockSize`): the
walk reads `DisplayedRows.held`, never ten million positions, and loading rows are never written. `all` and `selected`
go to the host's `exportAll` with the server's part of the query, as server pages (no page, no `blocks`; `count` the
query's). The request's and the event's `count` for `displayed` is the number of rows held written. The same for Excel
(the same request). Built: the bounded walk (step 4), the rest checked at step 5.

## Pivot (Phase 10, `pivot.md` 27; plan D18 A; built 2026-11-07)
What the screen shows: the label column, the created columns with their **full chain** as header (« 2025 › Janv. ›
Montant »), the row totals, the grand total row. One header line, as always.
