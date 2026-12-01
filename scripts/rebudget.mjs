/**
 * The Phase 3 close (step 25): every budget set again from a measure, by the owner's rule
 * (docs/phase-3-steps/step25-decisions.md, Q2 and Q3).
 *
 *   node scripts/rebudget.mjs sizes [--from check-size.txt] [--file size-budget.json] [--write]
 *   node scripts/rebudget.mjs node bench1.txt bench2.txt bench3.txt [--file perf/budgets.json] [--write]
 *   node scripts/rebudget.mjs browser browser1.txt browser2.txt browser3.txt [--file perf/browser-budgets.json] [--write]
 *
 * Dry by default: prints old / measure / new and changes nothing; `--write` saves the file.
 * - Sizes: measure + 10 %, rounded up to 50 B, never above the owner's grants (Phase 6 close: an entry without one keeps
 *   its line as its ceiling; Phase 4 close,
 *   docs/phase-4-steps/decisions.md Q17b; Phase 5 close, docs/phase-5-steps/decisions.md Q16, Q-C2, Q-C3) or the plan's ceilings (ARCHITECTURE §5.2, K.8), never below
 *   the measure. Measured by size.mjs's own `measureEntries`, or read from a saved
 *   `npm run check:size` output (`--from`). Entries without a budget (maxGzip null) are kept.
 * - Node times (`npm run bench`, several runs: the median per line): max(m × 1.1, m + 0.5 ms) rounded
 *   up to the half-ms, for lines of 5 ms and more; the lines under 5 ms keep their ceiling (noise);
 *   memory lines are kept. A budgeted line must be read in every run, or nothing is written.
 * - Headless-Chrome times (`npm run bench:browser`, several runs: the median per line): ms lines at measure + 35 % to the half-ms,
 *   capped by the plan (§5.3, phase-3-plan §4); sub-ms lines, counts, percentages and megabytes keep
 *   their budget.
 * A measure above its ceiling is refused (exit 1), and so is a below-threshold line (Node < 5 ms,
 * Chrome sub-ms) measured above the budget it keeps: a budget never hides a breach.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// ---------------------------------------------------------------- sizes

/**
 * The ceilings a size budget never goes above. Phase 4 close (owner decision 2026-10-22,
 * docs/phase-4-steps/decisions.md Q17b): the owner's grants for the entries he named; the plan's ceilings
 * (ARCHITECTURE §5.2) for the others. Phase 5 close (owner 2026-10-26, docs/phase-5-steps/decisions.md Q16,
 * Q-C2, Q-C3): the measure + 10 % everywhere, capped at the Phase 5 grants named below. K.8 (Q17a): the audit profile's guard stays 83 500; the real Angular
 * example's 92 500 (S12-Q10; S9-Q7 92 000) is guarded by `npm run example:bytes` (scripts/example.mjs), not here.
 */
const SIZE_CEILINGS = {
  '@dzgrid/core': 30500, // audit 2026-11-29 fixes (+2 % rule, measured 30480): 30300 → 30500; 1.17.0 review (+2 % rule over 29 800, measured 30 289: the advanced filter's shortcuts seen by hasRelative): core 30 240 → 30 300; 1.17.0 advanced filter (+2 % rule, measured 30 228): core 29 800 → 30 240; 1.16.0 sparklines (+2 % rule; measured 29 772: the 'sparkline' type's codec): core 29 590 → 29 800; owner 2026-11-12 (« oui, relève »): 29 550 → 29 590, the header floor in the column model (measured 29 584); before: 1.9.0 lot B (+2 % rule, measured 29 507: columns that collapse in the column model, the search and a file's columns reading them); before: 29300, Phase 8 steps 2–3 (owner Q-B 2026-11-05, +2 % rule; plan §4 29 300): walks bounded by the rows held, `rows-not-loaded`, the shared server helpers (measured 29 258); before: 29250; Phase 7 step 2 (owner Q-B 2026-11-04, +2 % rule): 29 150 → 29 250, the grouping seams; Phase 6 (owner Q-B, Q2 of step 8b, 2026-10-27): 29 000 → 29 150 for the pinned rows' seams
  '@dzgrid/core/server': 6320, // 1.17.0 (+2 % rule, measured 6 311: the advanced filter's wire form): 6 200 → 6 320; owner Q8-5 (2026-10-27): 6 200, pushed by compression with the base's fold seam; Phase 5 S2-O4: 6 000 → 6 100 (app context in a kind's wire, the server's stale order); owner E5-1 / E5-8 (2026-10-26): 6 150 for the hold seam (`rows.hold`, one request per restore; measured +56)
  '@dzgrid/core/csv': 2110, // 1.9.0 lot B (+2 % rule, measured 2 107: a file's columns with the collapsed ones); before: 2085, Phase 11 L4a (+2 % rule, measured 2 084: gzip over the base's pinned-release line); before: 2080, Phase 8 step 4 (+2 % rule, plan ≤ 2 080): a block list's CSV of `displayed` walks the rows held (measured 2 072); before: 2040; Phase 7 close (+2 % rule): grouped files, measured 2 038; Q7: « core/csv up to 2 000 »
  '@dzgrid/core/xlsx': 7700, // audit 2026-11-29 fixes (+2 % rule, measured 7654): 7650 → 7700; owner 2026-11-21 (« A pour Excel », beyond +2 %): 1.16.0 master / detail in Excel, the details' seam in the writer, measured 7 616; before 7 350: owner « AA » 2026-11-19 (1.14.0 title / subtitle / footer rows, measured 7 328); before 7 150: Phase 7 close (+2 % rule): grouped files, measured 7 130; owner A (2026-11-03, decisions.md « Excel export »): 5 000 asked, measured 6 898, every feature kept; lazy, the first Excel export only
  '@dzgrid/dom/export: xlsx (lazy)': 1130, // audit 2026-11-29 fixes (+2 % rule, measured 1128): 1122 → 1130; 1.14.0 (+2 % rule, measured 1 120: the title, subtitle and footer functions asked); before 1 100: owner (2026-11-03, Excel export): the Excel DOM chunk
  '@dzgrid/core/tree': 3510, // 1.17.1 audit fixes (+2 % rule, measured 3502): 3500 → 3510;
  '@dzgrid/core/tree-lazy': 1530, // 1.17.0 review (+2 % rule, measured 1 502 over the core: the same 3 254 B min, the core under it grew with the advanced filter's shortcuts): 1 500 → 1 530
  '@dzgrid/core/server-side': 12160, // Phase 8 close (owner Q-B, new entry at its measure + 10 %): measured 11 056 with transactions and edits (server/tx.ts); before: Phase 8 step 6 (owner Q-B: a new entry at its measure + 10 %): measured 10 241 (plan §4 estimated 3 800–5 000 with the block store: the wire form, the gate, the value lists and the block store come with it)
  '@dzgrid/core/infinite': 8990, // Phase 8 close (owner Q-B, new entry at its measure + 10 %): measured 8 173 (the shared server/tx.ts); before 8 580: Phase 8 steps 3–4 (owner Q-B 2026-11-05: a new entry at its measure + 10 %): measured 7 867 (plan §4 estimated 2 600–3 400: the wire form, the gate and the value lists come with it; 4 273 over @dzgrid/core/server)
  '@dzgrid/core/grouping': 4950, // Phase 7 close (a new entry at its measure + 10 %: 4 468, checkRowGroups); steps 3–4 (owner Q-B 2026-11-04: a new entry at its measure + 10 %): measured 4 285; ARCH §5.2 5 000
  // Phase 7 steps 5–6 (owner Q-B: a new entry at its measure + 10 %): the grouping painter, the band, their texts and CSS.
  '@dzgrid/dom/grouping': 5100, // Phase 7 close (measure + 10 %): 4 612; step 5: 4 434
  '@dzgrid/dom/group-zone': 2930, // 1.17.1 audit fixes (+2 % rule, measured 2921): 2890 → 2930; Phase 10 DOM batch (+2 % rule, measured 2 883): the texts option and the « + » list; before 2 834, measured 2 576
  '@dzgrid/dom/locales/en-group': 350,
  '@dzgrid/dom/locales/fr-group': 404,
  '@dzgrid/dom/locales/ar-group': 558,
  '@dzgrid/theme/grouping.css': 650, // owner « ok taille » 2026-11-07 (visual polish, measured 628); before 587 (measured 533)
  '@dzgrid/core/detail': 1170, // 1.10.0 release (+2 % rule, measured 1 153: its code unchanged, gzip over the grown core); before: 1150, owner step 16 (2026-10-29, « ok pour les hausses »): 1 050 → 1 150 (`isMaster`, measured 1 132); Phase 5 S2-O5: 1 000 → 1 050 (gzip noise over the grown core; its code unchanged)
  '@dzgrid/core/edit': 3270, // 1.17.0 (+2 % rule, measured 3 259: its code unchanged, the grown base's gzip): 3 238 → 3 270; 1.15.0 (+2 % rule, measured 3 232: the batch's hold and the controller's insides for `@dzgrid/dom/edit-batch`, `search` skips the options check); before 3175: 1.9.0 lot B (+2 % rule, measured 3 174: its code unchanged, the base's gzip around it moved with the collapse code; 3 151 before); before: 3170, owner « set include only » (2026-10-29): 3 150 → 3 160 (`exclude: false` refused in compile); owner Q8-5 (2026-10-27): 3 150, compression with the fold seam; Phase 5 Q16: 3 000; owner S3-O4 (2026-10-23): 3 100 (the global refusal system)
  '@dzgrid/core/rules': 600, // Phase 5 close Q-C3 (2026-10-26): 550 → 600 by the close rule (the measure 512 + 10 %), accepted
  '@dzgrid/core/range': 4000, // Phase 5 Q16 (Part B): blocks of cells, TSV, the paste and fill plans; the line at the measure + 10 % at the close
  '@dzgrid/core/spans': 4150, // 1.17.0 fix (+2 % rule, measured 4 132: the part a full-width row names, kept by the map); before 4 100: 1.17.0 (+2 % rule, measured 4 077: its code unchanged, the grown base's gzip): 4 075 → 4 100; 1.9.0 lot B (+2 % rule, measured 4 066: its code unchanged, the base's gzip around it moved with the collapse code); before: 4065, Phase 11 L4a (+2 % rule, measured 4 062: the column model's pinned release); before: 4050, Phase 8 (+2 % rule, 2026-11-05): gzip noise over the grown base, its code unchanged (measured 4 030); before: 4029; « étape 7 » (2026-11-01, +2 % rule over 3 950, measured 4 024: the tree column per row, the opt-in merge across levels); before: owner step 15 (2026-10-29, Q15-9: « only if the measure needs it »): 3 800 → 3 950 (measured 3 914: `apart` for gaps, the tree column's leaves-only rule, a column span over it refused)
  '@dzgrid/core/compare': 300, // owner step 16 (2026-10-29, « ok pour les hausses »): a new line for `sameValues` (measured 273)
  '@dzgrid/core/row-gaps': 450, // owner step 15 (2026-10-29, Q15-9): a new line for the gaps between categories (measured 409)
  '@dzgrid/core/state': 1660, // audit 2026-11-29 fixes (+2 % rule, measured 1655): 1640 → 1660; 1.16.0 (+2 % rule, measured 1 625: the state code unchanged, the base's gzip moved by the sparkline codec): 1 615 → 1 640; Phase 11 L2 (+2 % rule, measured 1 612): the state code unchanged, the base 34 B smaller (its share of the gzip moved); Phase 10 follow-up (+2 % rule, measured 1 607): a pivot's folded bands left out of `groups`; Phase 10 pivot (+2 % rule, measured 1 587): the `pivot` part, created columns skipped; Phase 9 dock (+2 % rule, measured 1 546): the `dock` part read and handed to the dock; Phase 7 close (+2 % rule): rowGroups, measured 1 537; owner « set include only » (2026-10-29): 1 500 → 1 510; Phase 6 (owner Q-B, 2026-10-26): GridState, pure (step 5)
  '@dzgrid/dom': 26400, // audit 2026-11-29 fixes (+2 % rule, measured 26378): 26300 → 26400; 1.17.0 fix (+2 % rule, measured 26 256: a full-width row's named part read in the base's cell); before 26 250: 1.15.0 (+2 % rule, measured 26 229: sortMark's button); before 26 120: 1.14.0 (+2 % rule, measured 26 115: rowHeight a function's missing-feature and its refresh, showAs's missing-feature): DOM 26 120; before: 1.13.0 (+2 % rule, measured 25 977: the focus ring for the keyboard only, headers: 'none', a column the keys skip); before 25 700: owner 2026-11-14 (rich tooltips moved to @dztooltip): DOM 25 800 → 25 700 (measured 25 653: the simple tooltip, a column's one-line options, the tooltip seam); owner 2026-11-14 (« ok », +2 % rule, measured 25 784: a column's one-line tooltip, a headerTooltip spec): DOM 25 800; owner 2026-11-14 (« oui », +2 % rule, measured 25 724: a waiting tooltip dropped): DOM 25 730; owner Q-T1 B 2026-11-14 (+2 % rule, measured 25 686: the shared bubble, tooltips and popovers): 25 200 → 25 704; owner 2026-11-13 (« A partout »): 24 950 → 25 200 (measured 25 155 with `reload()`: 1.12.0's data-last-row / data-last-col, data-side and reload); before: 1.11.0 (+2 % rule, measured 24 921: features told and skipped, an edit option without a feature that edits told): DOM 24 950; 1.11.0 (+2 % rule, measured 24 819): something not a feature in `features` told, not thrown; before: 24 750, 1.10.0 release (+2 % rule over 24 550, measured 24 721): the yes / no words in the base bundles and the values' context; before: 24 700, 1.10.0 release review (measured 24 665): a height setting no JSON can write, or an object without a prototype, told instead of thrown; before: 24 650, 1.10.0 (+2 % rule, measured 24 630): group-row heights, headerHeight's object checked, headerWrap's missing-feature; before: 24 550, 1.9.0 presentation settings (+2 % rule, measured 24 498): data-odd, header data-align, data-num, data-under-*, the layout's alignment, digits, odd, density and shadow variables; before: 24 200, headerHeight (its line moved in size-budget.json only); before:  1.9.0 lot A: 24 050 (+2 % rule, measured 24 013: hidden headers written on the header rows, missing-feature for total and headerVertical); before: 23850, Phase 11 L9 (+2 % rule, measured 23 830: a viewport grown with its rows held to the window, `unbounded-viewport`); before: 23690, Phase 11 L4a (+2 % rule, measured 23 684: the window follows the focused cell at 400 % zoom); before: 23660, Phase 8 step 4 (owner Q-B 2026-11-05, +2 % rule; plan §4 asked 23 500): the window told to the model, loading and failed rows drawn with Retry, Enter retries, aria-rowcount -1, the end not held, back to the top on a new query, Shift+click over rows not loaded (measured 23 637); before: 23290; Phase 7 follow-up (+2 % rule, 2026-11-05, measured 23 282: `shapeAfter`, a tree wins over grouping): 23 260; before: 1.4.0 busy part (+2 % rule, 2026-11-04, measured 23 246: the part's host and reduced motion in the base): 23 070; before: 1.4.0 busy bar (+2 % rule, 2026-11-03, measured 23 050 → 23 070 with the layout's lines): 22 880; before: 1.4.0 (+2 % rule, 2026-11-03, measured 22 853: the lead strip of row numbers and the texts searched in a cell part's context); before: 22 440, 1.2.0 (+2 % rule, 2026-11-02, measured 22 432: the group rows follow a columns update); before: Phase 6 (owner Q-B, Q2 of step 8b): 21 980 → 22 400 (the pinned rows' base seams); before: showcase themes T7 (2026-10-23): 21 800 (Phase 5 Q16) → 21 980 (class hooks, the layer's wrapper)
  '@dzgrid/dom/filters': 12350, // 1.13.0 (+2 % rule, measured 12 317; filters-base 12 300, measured 12 266): a narrow header's title, the cell a size container; before: 1.12.0 five corrections (+2 % rule, measured 12 217): the header's growing item before the filter button; before: owner 2026-11-13 (« A partout »): 12 180 → 12 200 (measured 12 181; filters-base, no ceiling of its own, 12 125 → 12 150, measured 12 129); before: owner 2026-11-12 (« oui, relève »): 12 150 → 12 180, the header floor (measured 12 174); before: 1.10.0 (+2 % rule, measured 12 101): the filter row's own height; before: 12 050, 1.9.0 presentation settings (+2 % rule, measured 12 009): the funnel's gap at any density; before:  Phase 9 (owner B after F1–F2, 2026-11-02; Q-F6 had 11 400): rows, join, match case, a condition over a list; before: 10210, // 1.2.0 (+2 % rule, 2026-11-02, measured 10 207: the kits' import() in the entry, filters-base's warning); before: the owner's-look budgets (2026-10-27, decisions.md): 10 000 → 10 100 (apply, the header box, the zone option)
  // The owner's look (2026-10-27): the set chunk 4 205 → 4 250 (one box, the search placeholder, the inert host), the
  // date adapters 2 745 → 2 800 (the FROM / TO placeholder); written grants, no longer the measure + 10 %.
  // Owner « set include only » (2026-10-29): the set chunk 4 250 → 4 350 (`exclude: false`: the list without its exclude mode).
  '@dzgrid/dom/filters: set (lazy)': 4850, // Phase 9 (owner Q-F6, 2026-11-02); before: 4500, // owner step 16 (2026-10-29, « ok pour les hausses »): 4 350 → 4 500 (`start: 'empty'`, `selectAll: false`; measured 4 467)
  '@dzgrid/dom/filters: date adapters (lazy)': 2850, // the owner's third look (2026-10-27, « Comfort stylesheet »): 2 800 → 2 850 (the FROM / TO input fills its field)
  '@dzgrid/dom/tree': 4250, // 1.9.0 presentation settings (+2 % rule, measured 4 212): the icon size, the density's padding; before:  Phase 9 cell menu (owner Q-CM4, 2026-11-02): 4 150 granted, 4 200 by the +2 % rule (the tree's `api`: state and toggle, measured 4 194); « étape 7 » (owner 2026-11-01, measured 4 069: the tree column and indent per row); owner step 14/15 (2026-10-29): 3 850 → 3 950 (tree({ fixedOpen }), then step 15's spans and gaps); owner S8-O1 (2026-10-24): 3 700 → 3 800 (tree({ structure }), the field after the chevron, the edited name said); Q9-5 (2026-10-27): 3 850 (the sticky copies capped in pixels)
  '@dzgrid/dom/tree-lazy': 1000,
  '@dzgrid/dom/parts': 800, // Phase 5 close Q-C3 (2026-10-26): 700 → 800 by the close rule (the measure 689 + 10 %), accepted
  '@dzgrid/dom/detail': 4440, // 1.16.0 (+2 % rule, measured 4 419: the masters seam for the Excel details): detail 4 360 → 4 440; 1.13.0 Angular detail options (+2 % rule, measured 4 349: the panel's adopt, hold.ts); before 4 284: 1.13.0 (+2 % rule, measured 4 277: nestedGrid's arrows and sideways follow, their chunk's import()); before 4 200: 1.9.0 presentation settings (+2 % rule, measured 4 156): the icon size; before:  owner S8-O3 (2026-10-24): 3 900 → 4 000 (a nested grid kept alive while it saves); S8-O7: → 4 150 (kept while refused, let go with its master or the grid around)
  // Phase 5 Q16: /editors 8 000; owner S4-O1 (2026-10-23): @dzgrid/dom/edit taken out of it, the two together ≤ 8 000.
  // Split at the step-4 measure: dom/edit 3 311 + 10 % → 3 650, /editors the rest.
  '@dzgrid/dom/edit': 4190, // 1.15.0 (+2 % rule, measured 4 183: held with `editBatch()`, the controller on the seam); before 4150: owner S7-O1 (2026-10-24): 3 650 → 3 750 (saves end to end: tooltip, network reason, server reapply); S8-O1: → 4 000 (undo keys, focus, sentences); S8-O6: → 4 150 (measured 4 085)
  // Owner S6-O1 (2026-10-24): /editors 4 350 → 6 500 (dates, yes/no, list, the app's editors; DOM editing ~10 150, a
  // new grant over Q16's 8 000), measured over @dzgrid/dom/popup. S6-O5/O6: the lazy calendar 1 500 (inside Q16 d's
  // 2 600), @dzgrid/dom/internal at its measure + 50 up to 1 250 (the filters' loader moved in, not copied).
  '@dzgrid/dom/editors': 6910, // audit 2026-11-29 fixes (+2 % rule, measured 6902): 6900 → 6910; 1.15.0 (+2 % rule, measured 6 898: the searching list's kind, the row editor's hooks, the field helpers shared with it); before 6765: 1.14.0 (+2 % rule, measured 6 760: the textarea kind and its missing-feature); before 6 720: owner S7-O1 (2026-10-24): 6 500 → 6 650 (retry, a row gone while edited); QB5 (Part B, step 12): → 6 720 (bulk edit by Ctrl+Enter)
  '@dzgrid/dom/editors: calendar (lazy)': 1520, // feedback pass Q1 (owner, 2026-10-27): the lazy kits by the strict need (tzslot's lazy entry: the chunk's `ready`, measured 1 519)
  '@dzgrid/dom/internal': 3890, // audit 2026-11-29 fixes (+2 % rule, measured 3882): 3876 → 3890; 1.13.0 (+2 % rule, measured 3 871): Enter after an arrow key read on the header reached (presentation-settings.md 47); before: Phase 9 status bar (owner 2026-11-03): 3 700 → 3 750 asked, measured 3 799: 3 800 under the 2 % rule (the shared bottom strip); Phase 9 cell menu (owner Q-CM4, 2026-11-02): 1 250 → 3 700, the menus' shared list moved in (the popup host outside it)
  // Owner S6-O7 (2026-10-24): the list in its own entry, over the popup: its measure (1 254) + 10 %.
  '@dzgrid/dom/editors-list': 1400,
  // Phase 5 Q16 (written grant): the motion run chunk up to 3 500 (step 7: the saves' reasons, the saved flash).
  '@dzgrid/dom/motion-gsap: run (lazy)': 3500,
  // Phase 5 Q16: the editing texts 350 / 400 / 450; owner S4-O4 (2026-10-23): 560 / 630 / 810 (the step-4 measure + 10 %).
  '@dzgrid/dom/locales/en-edit': 560,
  '@dzgrid/dom/locales/fr-edit': 630,
  '@dzgrid/dom/locales/ar-edit': 900, // owner S8-O1 (2026-10-24): 810 → 900 only if the measure needs it (the undo sentences' five plural forms: 895)
  // Owner S4-O4: edit.css 1 350 (measured 1 231 at step 4), taken from the theme grants' unused part (S4-O2);
  // owner S5-O2 (2026-10-23): 1 700 with the field and the bubble of step 5; owner S6-O6 (2026-10-24): 2 100 (dates, list).
  // Owner S7-O1 (2026-10-24): a reserve up to 2 200, used for the owner's step-7 request (the saving border inside
  // the focus ring, measured 2 101). Owner step 14 (2026-10-29): 2 250 (the field of a row always open starts at the indent).
  '@dzgrid/theme/edit.css': 2280, // 1.9.0 presentation settings (+2 % rule, measured 2 266): the editor border, the density's padding; before 2 250
  // Owner S5-O3 (2026-10-23): the editors' texts (the 5 parse codes moved there from -edit), room for step 6.
  '@dzgrid/dom/locales/en-editors': 450,
  '@dzgrid/dom/locales/fr-editors': 500,
  '@dzgrid/dom/locales/ar-editors': 620,
  // Phase 5 Q16 (Part B): @dzgrid/dom/range 4 500 over the DOM base (selection 11a, clipboard 11b, fill 12; QB8: the fill
  // handle to its own entry if the three go over); the -range texts 350 / 400 / 500 and range.css 500 (Part B budgets, 2026-10-25).
  '@dzgrid/dom/range': 5220, // audit 2026-11-29 fixes (+2 % rule, measured 5214): 5200 → 5220; owner S11b-Q3 (2026-10-25): at most 4 800 with the clipboard (step 11b, measured 4 765); S12-Q14 (2026-10-26): 4 950 for the outside-press clear (measured 4 873); Phase 6 step 8b-2 (owner Q1, 2026-10-27): up to ~5 200 for blocks in the pinned bands (measured 5 002, line 5 050)
  // Owner S11b-Q5 (2026-10-25): the pasted-HTML reader a chunk loaded on demand, its line the measure + 10 % (422 → 500;
  // the step-11b review moved the long-text count there: 517 → 600).
  '@dzgrid/dom/range: html (lazy)': 600,
  '@dzgrid/dom/detail: through (lazy)': 1400, // 1.13.0, a new line at its measure + 10 % (1 239): nestedGrid's arrows through the rows and sideways follow (master-detail.md)
  '@dzgrid/dom/locales/en-range': 350,
  '@dzgrid/dom/locales/fr-range': 400,
  '@dzgrid/dom/locales/ar-range': 535, // Phase 8 step 5: « بعض الصفوف لم تُحمَّل بعد » (range.notLoaded), measured 535 — +7 %, beyond the +2 % rule: the owner decides (decisions.md); before: 500
  '@dzgrid/theme/range.css': 500,
  // Owner S12-Q1, S12-Q4 (2026-10-25): the fill handle, Ctrl+D / R, the fill mode and bulk's seam in their own entry over
  // dom/range; their texts and styles apart (the -range texts and range.css are full).
  '@dzgrid/dom/fill': 3264, // Phase 8 step 5 (+2 %): no fill over rows not loaded, the bounded walks of core/range (measured 3 226); before 3 200; Phase 9 cell menu (owner Q-CM4, 2026-11-02): 3 150 → 3 200 (`along`, `can`); owner S12-Q9 (2026-10-25): 1 600 → 3 000 (measured 2 729); Phase 6 step 8b-2 (owner Q1, 2026-10-27): up to ~3 150 for the fill in the pinned bands (measured 3 042, line 3 100)
  '@dzgrid/dom/locales/en-fill': 250,
  '@dzgrid/dom/locales/fr-fill': 300,
  '@dzgrid/dom/locales/ar-fill': 380,
  '@dzgrid/theme/fill.css': 460, // owner S12-Q9: 300 → 460 (measured 415)
  // Phase 6 (owner Q-B, 2026-10-26): moving columns, keyboard resize, auto-size in their own entry over the DOM base
  // (part 1, step 2, stops at 2 300: step02-plan §4); its texts and styles apart, shared with the menu, chooser and groups.
  '@dzgrid/dom/columns': 4500, // 1.14.0 (+2 % rule, measured 4 457: gzip over the grown DOM base); 4 450 owner « A » 2026-11-18 (1.14.0 drag out to hide, measured 4 409); before 4 250: 1.10.0 release (+2 % rule, measured 4 207: gzip over the grown DOM base); before: 4200, owner Q6-6 (2026-10-27): 3 500 → 4 200 (step 6: the resize mode and auto-size, measured 3 996)
  '@dzgrid/dom/locales/en-columns': 600, // Q6-6: 500 → 550; Q8-1: 600 (the group texts)
  '@dzgrid/dom/locales/fr-columns': 720, // Q6-6: 600 → 650; Q8-1: 720
  '@dzgrid/dom/locales/ar-columns': 900, // Q6-6: 800 → 850; Q8-1: 900
  '@dzgrid/theme/columns.css': 1290, // 1.14.0 (+2 % rule, measured 1 262 with the five additions); before 1 260 (measured 1 255): dragOutHides' hide state (column-move.md 23); before 1 240: 1.13.0 (+2 % rule, measured 1 232): no spacer beside a header part's label (46); before 1 224: 1.12.0 (owner 2026-11-13 « oui lance les 5 corrections », +2 % rule, measured 1 215): the header's buttons pushed by a growing item, not a margin a reset takes; before: Q6-6: 1 100 → 1 200 (the mode's outline)
  // Phase 6 step 3 (owner Q-B, Q3-2): the column menu over the popup host; its texts in their own bundles.
  '@dzgrid/dom/column-menu': 4300, // owner Q3-5 (2026-10-26): 3 000 → 4 300 (measured 3 951, the full menu kept)
  '@dzgrid/dom/locales/en-column-menu': 510, // Phase 9 « Clear all filters » (2 % rule, measured 505); Q3-5: 450 → 500
  '@dzgrid/dom/locales/fr-column-menu': 610, // Phase 9 « Clear all filters » (2 % rule, measured 603); Q3-5: 550 → 600
  '@dzgrid/dom/locales/ar-column-menu': 710, // Phase 9 « Clear all filters » (2 % rule, measured 709); Q3-5: 650 → 700
  // Phase 9, the cell menu (owner Q-CM4, 2026-11-02): over the popup host, the shared list in the internal entry; its texts in their own bundles; its look in menu.css.
  '@dzgrid/dom/context-menu': 2610, // 1.17.0 (+2 % rule, measured 2 591: `use.pdf` and its key); before 2 560: Phase 9 « Clear all filters » (2026-11-03): 2 500 → 2 560 (measured 2 560, +2.4 %: TO CONFIRM by the owner, above the 2 % rule); owner 2026-11-03 (Excel export): 2 450 → 2 500 (« Export to Excel »); owner 2026-11-03: 2 400 → 2 450 (« Read the totals »); owner 2026-11-02: 2 100 → 2 400 (measured 2 325; the default items ≈ 650 B)
  // Phase 9 status bar (owner 2026-11-03, status-dock-plan.md §5): the strip over the DOM base, its -status texts.
  '@dzgrid/dom/statusbar': 2300,
  '@dzgrid/dom/locales/en-status': 250,
  '@dzgrid/dom/locales/fr-status': 300,
  '@dzgrid/dom/locales/ar-status': 350,
  '@dzgrid/dom/locales/en-context-menu': 350,
  '@dzgrid/dom/locales/fr-context-menu': 420, // Phase 9 « Effacer tous les filtres »: 400 → 420 (measured 413, +3.3 %: TO CONFIRM by the owner)
  '@dzgrid/dom/locales/ar-context-menu': 510, // Phase 9 « Clear all filters » (2 % rule, measured 508)
  // Phase 9 find in the grid (find.md): the bar over the DOM base, its -find texts, find.css; new lines at their measure + 10 %.
  '@dzgrid/dom/find': 2740, // 1.17.1 audit fixes (+2 % rule, measured 2737): 2700 → 2740; audit 2026-11-29 fixes (+2 % rule, measured 2698): 2690 → 2700; 1.14.0 (+2 % rule, measured 2 685: a cell shown as a share searched as shown); before 2 660: Phase 10 DOM batch (+2 % rule, measured 2 653): a pivot's rows searched; before 2 650
  '@dzgrid/dom/locales/en-find': 250,
  '@dzgrid/dom/locales/fr-find': 250,
  '@dzgrid/dom/locales/ar-find': 300,
  '@dzgrid/theme/find.css': 561, // 1.4.0 (+2 % rule, measured 559): the letters tinted inside the hits (search-highlight.md)
  // Phase 9 moving rows (owner Q-RD11 A, 2026-11-05: new entries at their measure + 10 %): the rules over the core, the
  // gestures over the DOM base (the block's geometry inside), the -row-drag texts, row-drag.css.
  '@dzgrid/core/row-drag': 1550, // measured 1 377
  '@dzgrid/dom/row-drag': 5350, // measured 4 848 (plan §5 estimated 3 000–3 600: the tree, several rows, the menu, the managed mode, drop targets)
  '@dzgrid/dom/locales/en-row-drag': 350, // measured 318
  '@dzgrid/dom/locales/fr-row-drag': 450, // measured 367
  '@dzgrid/dom/locales/ar-row-drag': 550, // measured 485
  '@dzgrid/theme/row-drag.css': 450, // measured 391
  // Phase 9 dock V1 + V2 (owner B, 2026-11-06: new entries at their measure + 10 %): the layout's check over the core, the
  // areas, tabs, edge and place menu over the DOM base, the -dock texts, dock.css.
  '@dzgrid/core/dock': 500, // measured 451
  '@dzgrid/dom/dock': 4600, // measured 4 174 (plan §5: V1 3 000 + V2 1 200)
  '@dzgrid/dom/locales/en-dock': 250, // measured 209
  '@dzgrid/dom/locales/fr-dock': 300, // measured 233
  '@dzgrid/dom/locales/ar-dock': 350, // measured 276
  // Phase 10 pivot, core batch (owner « ★ partout, tailles OK », 2026-11-06: new entries at their measure + 10 %): the
  // crossings, created columns, series and state adapter over core/grouping.
  '@dzgrid/core/pivot': 3825, // 1.8.0 server pivot (+2 % rule, measured 3 810): the `serve` seam; before 3 750, measured 3 409 over @dzgrid/core/grouping
  // 1.8.0 server pivot (owner A to Q-SP8, 2026-11-07: a new entry at its measure + 10 %): the plug over core/server-side.
  '@dzgrid/core/server-pivot': 1950, // measured 1 740 over @dzgrid/core/server-side
  '@dzgrid/theme/dock.css': 880, // owner « ok » 2026-11-15 (1.13.0 panel look, measured 860); before 800: owner « ok taille » 2026-11-07 (visual polish, measured 759); before 650 (measured 546)
  // Phase 9 filters panel (filters-panel.md): the side panel over the DOM base, its -filters-panel texts, filters-panel.css; new lines at their measure + 10 %.
  '@dzgrid/dom/filters-panel': 3250,
  '@dzgrid/dom/locales/en-filters-panel': 250,
  '@dzgrid/dom/locales/fr-filters-panel': 250,
  '@dzgrid/dom/locales/ar-filters-panel': 300,
  '@dzgrid/theme/filters-panel.css': 700,
  // 1.4.0 row numbers (row-numbers.md) and the searched text tinted (search-highlight.md): new lines at their measure + 10 %.
  '@dzgrid/dom/search': 1479, // 1.4.0 (+2 % rule over 1 450, measured 1 475): the highlight's loader (its code a lazy chunk)
  '@dzgrid/dom/row-numbers': 1428,
  '@dzgrid/dom/locales/en-row-numbers': 116,
  '@dzgrid/dom/locales/fr-row-numbers': 120,
  '@dzgrid/dom/locales/ar-row-numbers': 132,
  '@dzgrid/theme/row-numbers.css': 353,
  '@dzgrid/theme/search.css': 249,
  '@dzgrid/dom/search: highlight (lazy)': 1051,
  '@dzgrid/theme/menu.css': 800, // owner 2026-11-13 (« A partout »): 750 → 800, beyond the +2 % rule (measured 775: 1.12.0's icons kept whole); before: owner 2026-11-02: 500 → 750 (measured 716; the list's rules whole)
  // Phase 6 step 4 (owner Q-B, Q4-1, Q4-2, Q4-4): the column chooser over the popup host (4 000, up to 4 400 if needed);
  // its texts in the -columns bundles (500 / 600 / 800 kept), its look in its own columns-panel.css (measure + 10 %, ≤ 1 000).
  '@dzgrid/dom/columns-panel': 4600, // owner « ok taille » 2026-11-07 (pivot-mode list, measured 4 569); before 4520, Phase 10 follow-up (+2 % rule, measured 4 510): the panel's top for a pivot; Phase 9 dock (+2 % rule, measured 4 475): the panel `columns` in the dock, not modal; Q4-4: up to 4 400 used at the review of steps 3–4 (its own live status, auto-scroll loop: measured 4 282)
  '@dzgrid/theme/columns-panel.css': 1720, // owner « ok » 2026-11-15 (1.13.0 panel look, measured 1 686); before 1 400: owner « ok taille » 2026-11-07 (visual polish, measured 1 359); before 1 000
  // Phase 6 step 5 (owner Q-B): the GridState feature, its storage and address helpers, over the DOM base (core/state outside it).
  '@dzgrid/dom/state': 1300, // Phase 10 DOM batch (+2 % rule, measured 1 292): the pivot's part and its reset; Phase 9 dock (+2 % rule, measured 1 273): the dock's part, a dock change is a gesture, reset puts it back; Phase 8 step 7 (+2 %): restored rowGroups handed to a server-side model inside the hold (measured 1 244); before 1 240; Phase 7 close (+2 %): rowGroups and a state restored before the grouping, measured 1 233; owner +2 % rule (step 16, 2026-10-29): 1 200 → 1 224 (`gridState({ initial })`, measured 1 211); owner « clearFilters/resetState » (2026-10-28): 1 150 → 1 200; before: owner E5-8 (2026-10-26): 800 → 1 150 (measured 1 058, one entry kept)
  '@dzgrid/theme': 3170, // 1.15.0 (+2 % rule, measured 3 167: sortMark's arrow and button); before 3 110: 1.13.0 (+2 % rule, measured 3 093: the keyboard-only ring, the detail's inset); before 3 050: owner 2026-11-13 (« A partout »): 2 990 → 3 050 (measured 3 043: 1.12.0's icons and edges; variables.css, no ceiling of its own, 1 250 → 1 900 beyond the +2 % rule, measured 1 853: the tooltip's arrow and 38 variables); before: 1.9.0 presentation settings (+2 % rule, measured 2 963): the odd tint and the density factor read; before:  Phase 8 step 4 (+2 % rule, plan §4 2 960): a block list's loading rows muted, their words over the empty cells (measured 2 913); before: 2907; 1.4.0 busy bar (+2 % rule, 2026-11-03, measured 2 907): 2 850; before: the owner's third look (2026-10-27, « Comfort stylesheet »): 2 750 → 2 850 (the pinned edge, the field's ring, the magnifier); T7: inside Q16's 2 900, up to 3 050 if needed; Phase 5 close Q-C2 (2026-10-26): up to 2 750 (the measure 2 494 + 10 %)
  '@dzgrid/theme/midnight.css': 650, // T7
  '@dzgrid/theme/clinic.css': 650, // T7
  '@dzgrid/theme/tailwind.css': 500, // T7: each framework bridge
  '@dzgrid/theme/tailwind3.css': 500, // T7
  '@dzgrid/theme/bootstrap.css': 500, // T7
  '@dzgrid/angular': 9300, // audit 2026-11-29 fixes (owner 2026-11-29 (« A relève tout »), measured 9279): 8960 → 9300; 1.17.0 (+2 % rule, measured 8 949: [(advancedFilter)]): 8 830 → 8 960; 1.15.0 (+2 % rule, measured 8 826: (pendingChange), controller.batch()); before 8800: 1.13.0 Angular detail options (+2 % rule, measured 8 790: [dzgNestedArrows], [dzgNestedInlineScroll]); before 8 650: owner 2026-11-11 (« Monter à 8 650 »): Angular 8 650, measured 8 590 ([motion], 19 outputs); 1.9.0 presentation settings (+2 % rule, measured 8 069): the [theme] and [icons] inputs; before: 8 000, 1.9.0 headerHeight (+2 % rule): the [headerHeight] input (its line moved in size-budget.json only); 1.9.0 lot A (+2 % rule, measured 7 962): the [headers] input; before: 7950, Phase 11 L2 (+2 % rule, measured 7 925): `(rowMove)` and `ctl.rowDrag()` (R9); Phase 8 close (+2 % rule): the controller's refresh({ purge }), applyTransaction, applyTransactionAsync, measured 7 884; Phase 7 close (+2 % rule): [(groupBy)], grouping(), measured 7 803; 1.4.0 [busy] (+2 % rule, 2026-11-03, measured 7 665); owner 2026-11-03: 7 450 → 7 650 (component classes in ui.cell; measured 7 627); owner step 16 (2026-10-29, « ok pour les hausses »): 7 350 → 7 450 ([multiSort], [sameRow], expandedIds; measured 7 438); owner « clearFilters/resetState » (2026-10-28): 7 300 → 7 350; before: Phase 6 step 12 (owner Q12-1, the Q-B grant): 7 300; before: owner T8 (2026-10-23): +50 for [rowClass]; D3 (2026-10-23): +50 for [rowHeight]; S9-Q6 (2026-10-25): editing, at most 7 000 = 6 250 + 650 (Q16) + 50 (T8) + 50 (D3); the budget line the measure + 50
  'profile: audit screen (K.8)': 94500, // audit 2026-11-29 fixes (owner 2026-11-29 (« A relève tout »), measured 94435): 94000 → 94500; owner 2026-11-21 (« tu peux augmenter la taille s'il le faut »): K.8 93 000 → 94 000 (measured 93 063: the 'sparkline' type in the core); owner 2026-11-16 (« A, monte à 93 000 »): K.8 93 000 (the owner's app's patches as options, measured 92 378); before: owner 2026-11-13 (« tu peux augmenter »): K.8 92 000 (the header fix of the five corrections in the base, measured 91 037); before: owner 2026-11-10 (« augmente la limite », 1.10.0: the yes / no words in the base, measured 90 077): 90 000 → 91 000; before: owner step 16 (2026-10-29, « ok pour les hausses »): 84 950 → 90 000 (measured 85 133; ARCHITECTURE K.8 ≤ 90 kB); owner « set include only » (2026-10-29): 84 900 → 84 950; before: owner « clearFilters/resetState » (2026-10-28): 84 800 → 84 900; before: Phase 6 step 12 (owner Q12-1): 84 800; before: the owner's third look (2026-10-27, « Comfort stylesheet »): 84 450; Q17a 83 500; Q-B / Q8-5 (2026-10-27): 84 000; Q9-3 (2026-10-27): 84 150 (auto height's base seam); the owner's look (2026-10-27): 84 300
  // `@dzgrid/dom/groups` (owner Q8-4, 2026-10-27): its measure + 10 %, no ceiling of its own (measured 1 893 → 2 100).
  // Phase 6 step 8b-1 (owner Q2, 2026-10-27): pinned rows over the DOM base, 2 000 (up to 2 300 only if editing needs
  // it: asked again); their own -pinned texts 120 / 140 / 170; pinned-rows.css about 450 (the line at its measure + 10 %).
  '@dzgrid/dom/pinned-rows': 2300, // Q2: 2 000, up to 2 300 for editing (8b-1 measured 2 080: the edit glue — the kernel's store, the band-bound Enter, `pinnedChanged`, the focus kept — weighs ~180 B of it)
  '@dzgrid/dom/locales/en-pinned': 120,
  '@dzgrid/dom/locales/fr-pinned': 140,
  '@dzgrid/dom/locales/ar-pinned': 170,
  '@dzgrid/theme/pinned-rows.css': 450, // its line the measure + 10 % (301 → 350)
  '@dzgrid/theme/dzgrid.comfort.css': 650, // the owner's third look (2026-10-27, « Comfort stylesheet »): the spinner and thin scroll bars, its line the measure + 10 % (551 → 650)
  // Phase 6 step 9 (owner Q-B, Q9-3): automatic row height over the DOM base, @dzgrid/core/detail's sparse layout outside it.
  '@dzgrid/dom/auto-height': 1400,
  // 1.1.0 step 15 (owner Q15-9, 2026-10-29): the gaps between categories over the DOM base, core/row-gaps outside it.
  '@dzgrid/dom/row-gaps': 900,
  // Phase 6 step 11 (owner Q-B): print over the DOM base; its -print texts; print.css and its unlayered twin, 400 each.
  '@dzgrid/dom/print': 1750, // 1.16.0 (+2 % rule, measured 1 727: its code unchanged, the grown core's gzip): print 1 720 → 1 750; 1.13.0 (+2 % rule, measured 1 712: gzip over the grown base); before 1 710: 1.9.0 lot A (+2 % rule, measured 1 699): print(grid, { header: false }), the totals row's cells; before: 1697, Phase 11 L5 (+2 % rule, the plan's cap): the totals rows' class and the at-once build, measured 1 675 (`printOnMenu` in its own entry); before: 1664, Phase 8 step 4 (+2 % rule, plan §4): a block list's rows held printed (measured 1 642); before: 1632; Phase 7 close (+2 % rule): group and totals rows printed, measured 1 632
  '@dzgrid/dom/print-menu': 100, // Phase 11 L5, a new entry over @dzgrid/dom/print: measured 75, + 10 % rounded up to 50
  '@dzgrid/dom/locales/en-print': 150,
  '@dzgrid/dom/locales/fr-print': 150,
  '@dzgrid/dom/locales/ar-print': 200,
  '@dzgrid/theme/print.css': 400,
  '@dzgrid/theme/print.unlayered.css': 400,
  // 1.1.0 step 16h (owner Q16-15, 2026-10-29: « nouvelles lignes 700 »): the new rows' mark over the DOM base; its -fresh
  // texts 150 / 150 / 200 (the plan's lines); fresh-rows.css a new line at its measure + 10 % (no grant asked: a new file).
  '@dzgrid/dom/fresh-rows': 700,
  '@dzgrid/dom/locales/en-fresh': 150,
  '@dzgrid/dom/locales/fr-fresh': 150,
  '@dzgrid/dom/locales/ar-fresh': 200,
  '@dzgrid/theme/fresh-rows.css': 350,
  '@dzgrid/dom/spans': 5300, // Q-B: 4 950 → 5 300 for the phase; Q8-4: the fold UI moved out, measured 4 567
};

/** The plan's ceiling for an entry, or null. Every message bundle (locales/*) is ≤ 2 kB. */
export function ceilingFor(name) {
  if (name in SIZE_CEILINGS) return SIZE_CEILINGS[name];
  if (name.startsWith('@dzgrid/dom/locales/')) return 2000;
  return null;
}

/** measure + 10 % rounded up to 50 B, at most `ceiling`; a measure above the ceiling throws. */
export function sizeBudget(measure, ceiling = null) {
  if (ceiling !== null && measure > ceiling) throw new Error(`measure ${measure} B is above its ceiling ${ceiling} B`);
  // Integer math: measure × 1.1 in floating point overshoots (1500 × 1.1 = 1650.0000000000002 → 1700).
  const next = Math.ceil((measure * 11) / 500) * 50;
  return ceiling === null ? next : Math.max(measure, Math.min(next, ceiling));
}

const SIZE_COMMENT = (date) =>
  `Gzipped, minified bytes per entry, the whole entry bundled (external: what a consumer already has). Set by scripts/rebudget.mjs on ${date} (Phase 6 close): each budget is the measure + 10 %, rounded up to 50 B, never above the owner's grants (docs/phase-6-steps/decisions.md Q-B and the steps' grants; an entry without a grant keeps its line as its ceiling) or the plan's ceilings (ARCHITECTURE §5.2); the K.8 profile guard 90 000. A budget is raised only by a written decision; the history is in ROADMAP.md, « Phase 6 — close ».`;

/**
 * A new size-budget.json from `measures` (name → gz bytes). Returns the new document (the given one
 * untouched), the rows old / measure / new, and the budgeted entries without a measure (kept).
 */
export function rebudgetSizes(budget, measures, { date }) {
  const rows = [];
  const missing = [];
  const entries = {};
  for (const [name, entry] of Object.entries(budget.entries)) {
    if (entry.maxGzip === null || entry.maxGzip === undefined) {
      entries[name] = structuredClone(entry);
      continue;
    }
    const m = measures[name];
    if (typeof m !== 'number') {
      missing.push(name);
      entries[name] = structuredClone(entry);
      continue;
    }
    // Phase 6 close (owner Q-B: « reset to measure + 10 % at the close, never above »): an entry without a written grant
    // has its line as its ceiling — a close lowers lines, it never raises one nobody granted.
    const next = sizeBudget(m, ceilingFor(name) ?? entry.maxGzip);
    rows.push({ name, old: entry.maxGzip, measure: m, next });
    entries[name] = { ...structuredClone(entry), maxGzip: next };
  }
  const { $comment, entries: _, ...rest } = budget;
  return { budget: { ...('$comment' in budget ? { $comment: SIZE_COMMENT(date) } : {}), ...structuredClone(rest), entries }, rows, missing };
}

/** check:size's output → name → measured gz bytes (the initial load for a split entry). */
export function parseSizeOutput(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = /^(?:ok {2}|OVER) (.+?): (?:initial (\d+) B gz|\d+ B min, (\d+) B gz)/.exec(line);
    if (m) out[m[1]] = Number(m[2] ?? m[3]);
  }
  return out;
}

// ---------------------------------------------------------------- times

const half = (x) => Math.ceil(x * 2 - 1e-9) / 2;

/**
 * Node: max(m × 1.1, m + 0.5) to the half-ms for lines of 5 ms and more; under 5 ms, the ceiling
 * stays, and a measure above it throws.
 */
export function nodeTimeBudget(m, old) {
  if (m < 5) {
    if (m > old) throw new Error(`measure ${m} ms is above its kept budget ${old} ms`);
    return old;
  }
  return half(Math.max(m * 1.1, m + 0.5));
}

/**
 * The plan's targets for the headless-Chrome lines (ARCHITECTURE §5.3, phase-3-plan §4): a budget
 * never goes above them. 17.2 ms is 58 fps.
 */
export const BROWSER_CEILINGS = {
  'first render of A': 120,
  'first render of 1 000 000 rows': 1200,
  'sort click on 100 000 (numeric, warm): sort and events': 40,
  'set filter: open with 2 000 values to the next frame': 50,
  '"next" click to fetch called (server, C)': 17,
  'CSV export of A in the browser: wall': 700,
  'CSV export of A in the browser: longest task': 50,
  '<dz-grid> first render of A': 130,
  ...Object.fromEntries(['wheel scroll 50 px a frame', 'scrollbar drag 2 000 px a frame', 'horizontal scroll 50 px a frame', '1 000 000 rows (scaled), wheel-like scroll'].flatMap((s) => [
    [`${s}: median frame`, 17.2],
    [`${s}: p95 frame`, 25],
    ...(s.startsWith('1 000 000') ? [] : [[`${s}: script per frame`, 6]]),
  ])),
};

/**
 * Chrome: an ms line at measure + 35 % to the half-ms, at most its plan ceiling. Sub-ms lines keep
 * their ceiling, as in Node (a synchronous call; 0 for "no task over 50 ms"), and a sub-ms measure
 * above it throws; any other unit keeps its budget.
 */
export function browserBudget(name, m, unit, old) {
  if (unit !== 'ms') return old;
  if (m < 1) {
    if (m > old) throw new Error(`${name}: measure ${m} ms is above its kept budget ${old} ms`);
    return old;
  }
  const ceiling = BROWSER_CEILINGS[name] ?? null;
  if (ceiling !== null && m > ceiling) throw new Error(`${name}: measure ${m} ms is above its ceiling ${ceiling} ms`);
  const next = half(m * 1.35);
  return ceiling === null ? next : Math.max(m, Math.min(next, ceiling));
}

/** bench / bench:browser output → name → { value, unit } ('' for a line without a unit, as memory lines). */
export function parseBenchOutput(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = /^(?:ok {2}|OVER) (.+): (-?[\d.]+)(?: (\S+))? \(budget [^)]*\)$/.exec(line);
    if (m) out[m[1]] = { value: Number(m[2]), unit: m[3] ?? '' };
  }
  return out;
}

/** Several parsed runs → the median per line (the middle value; the lower middle for an even count). */
export function medianOfRuns(runs) {
  const names = new Set(runs.flatMap((r) => Object.keys(r)));
  const out = {};
  for (const name of names) {
    const seen = runs.map((r) => r[name]).filter(Boolean);
    const values = seen.map((s) => s.value).sort((a, b) => a - b);
    out[name] = { value: values[Math.floor((values.length - 1) / 2)], unit: seen[0].unit, runs: values.length };
  }
  return out;
}

const TIME_COMMENT = {
  node: (date) =>
    `Milliseconds, median of the runs, measured on a MINIFIED bundle in node (scripts/bench.mjs). Phase 3 close (${date}, owner decision step25-decisions.md Q2): each line of 5 ms and more is max(m × 1.1, m + 0.5 ms) rounded up to the half-ms, m the median of three npm run bench; the lines under 5 ms keep their ceiling (noise); memory lines kept. Set by scripts/rebudget.mjs; history and earlier decisions in ROADMAP.md.`,
  browser: (date) =>
    `Chrome, headless, dataset A at 1 280 × 720 (scripts/perf-browser.mjs). Phase 3 close (${date}, owner decision step25-decisions.md Q2): each ms line is the median of three runs + 35 % rounded up to the half-ms, never above the targets of ARCHITECTURE §5.3 and phase-3-plan §4 (17.2 ms a frame is 58 fps); sub-ms lines (and 0 for no task over 50 ms), counts, percentages and megabytes keep their budget. Set by scripts/rebudget.mjs; history in ROADMAP.md.`,
};

/** A new perf/budgets.json ('node') or perf/browser-budgets.json ('browser') from the measured lines. */
export function rebudgetTimes(kind, doc, measured, { date }) {
  const rows = [];
  const missing = [];
  const budgets = {};
  for (const [name, old] of Object.entries(doc.budgets)) {
    const m = measured[name];
    if (!m) {
      missing.push(name);
      budgets[name] = old;
      continue;
    }
    const next = kind === 'node' ? nodeTimeBudget(m.value, old) : browserBudget(name, m.value, m.unit, old);
    rows.push({ name, old, measure: m.value, unit: m.unit, next });
    budgets[name] = next;
  }
  const { $comment, budgets: _, ...rest } = doc;
  return { budget: { ...('$comment' in doc ? { $comment: TIME_COMMENT[kind](date) } : {}), ...structuredClone(rest), budgets }, rows, missing };
}

// ---------------------------------------------------------------- the command

const today = () => new Date().toISOString().slice(0, 10);

async function main(argv) {
  const [kind, ...rest] = argv;
  const flag = (n) => rest.includes(n);
  const opt = (n) => (rest.includes(n) ? rest[rest.indexOf(n) + 1] : null);
  const positional = rest.filter((a, i) => !a.startsWith('--') && !['--from', '--file', '--date'].includes(rest[i - 1]));
  const write = flag('--write');
  const date = opt('--date') ?? today();
  let result;
  let file;
  try {
    if (kind === 'sizes') {
      file = opt('--file') ?? `${ROOT}size-budget.json`;
      const budget = JSON.parse(readFileSync(file, 'utf8'));
      let measures;
      if (opt('--from')) measures = parseSizeOutput(readFileSync(opt('--from'), 'utf8'));
      else {
        const { measureEntries } = await import('./size.mjs');
        measures = {};
        for await (const r of measureEntries(budget)) if (r.gz !== null) measures[r.name] = r.gz;
      }
      result = rebudgetSizes(budget, measures, { date });
    } else if (kind === 'node' || kind === 'browser') {
      file = opt('--file') ?? `${ROOT}perf/${kind === 'node' ? 'budgets' : 'browser-budgets'}.json`;
      if (!positional.length) throw new Error(`rebudget ${kind}: give the saved bench output(s)`);
      const doc = JSON.parse(readFileSync(file, 'utf8'));
      const measured = medianOfRuns(positional.map((f) => parseBenchOutput(readFileSync(f, 'utf8'))));
      // A median of fewer runs than given is not the median asked for: a line one run printed in a
      // changed format (or not at all) is refused, not budgeted from the runs that remain.
      const partial = Object.keys(doc.budgets).filter((n) => measured[n] && measured[n].runs !== positional.length);
      if (partial.length) throw new Error(`budgeted line(s) read in fewer than ${positional.length} runs: ${partial.map((n) => `${n} (${measured[n].runs})`).join(', ')}; nothing written`);
      result = rebudgetTimes(kind, doc, measured, { date });
    } else throw new Error('usage: rebudget.mjs sizes|node|browser [...] [--write]');
  } catch (e) {
    console.error(`rebudget: ${e.message}`);
    return 1;
  }
  for (const r of result.rows) console.log(`${r.next > r.old ? 'raise' : r.next < r.old ? 'lower' : 'same '} ${r.name}: ${r.old} → measure ${r.measure}${r.unit ? ` ${r.unit}` : ''} → ${r.next}`);
  for (const n of result.missing) console.log(`kept  ${n}: no measure`);
  if (result.missing.length) {
    console.error(`rebudget: ${result.missing.length} budgeted line(s) without a measure: nothing written`);
    return 1;
  }
  if (write) {
    writeFileSync(file, `${JSON.stringify(result.budget, null, 2)}\n`);
    console.log(`written: ${file}`);
  } else console.log(`dry run: nothing written (--write saves ${file})`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
