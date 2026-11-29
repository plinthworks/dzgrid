import type { InstantFormatSpec, NumberFormatSpec } from '../i18n/format.js';
import type { RowKey } from '../ids.js';
import type { AbortSignalLike } from '../abort.js';
import { problem, type Problem } from '../problems.js';
import type { ColumnType, ValueCodec } from '../value/codec.js';
import { booleanCodec } from '../value/codecs/boolean.js';
import { dayCodec } from '../value/codecs/day.js';
import { enumCodec, type EnumOption } from '../value/codecs/enum.js';
import { instantCodec } from '../value/codecs/instant.js';
import { numberCodecWith } from '../value/codecs/number.js';
import { sparklineCodec } from '../value/codecs/sparkline.js';
import { textCodec } from '../value/codecs/text.js';
import { isKnownZone } from '../value/zone-day.js';

/** A side of the grid, logically: in right-to-left the start is on the right. Never left or right. */
export type Side = 'start' | 'end';

/** A built-in total (aggregation.md 2): `count` counts the group's rows; the others skip empty values. Phase 7. */
export type AggFuncName = 'sum' | 'avg' | 'min' | 'max' | 'count' | 'first' | 'last';

/** What an application's total function is told besides the values: its column, and the group's level (null: the grand total). */
export interface AggCtx {
  readonly column: string;
  readonly level: number | null;
}

/**
 * An application's total: the group's values in its order (empty ones as null); pure; what it returns is shown. Phase 7.
 * Written as a method's type so a column of numbers still passes where any column is asked (as `ValueCodec` does).
 */
export type AggFn<V = unknown> = { agg(values: readonly (V | null)[], ctx: AggCtx): unknown }['agg'];

/**
 * A cell's or a header's tooltip beyond plain words (tooltips.md 11): its `text`, and a look that only a feature drawing
 * the tooltips honours (`@dztooltip/dzgrid`; the grid's own bubble shows the words): a `tone`, a `placement`, an
 * `animation`, a `shape`, variables, a width, or `html` — cleaned and shown only through that feature's cleaner;
 * otherwise its `text`, or nothing. Without such a feature, a look is told once (`missing-feature`).
 */
export interface TooltipSpec {
  /** Left out in a column's options: the cell's text as displayed. */
  readonly text?: string;
  readonly html?: string;
  readonly tone?: 'info' | 'neutral' | 'success' | 'warning' | 'danger';
  /** Where it opens (a tooltip feature's, as every option below but `delayMs`). */
  readonly placement?: TooltipPlacement;
  /** Its opening and closing: a preset of the tooltip feature's theme. */
  readonly animation?: 'fade' | 'scale' | 'slide' | 'pop' | 'rise' | 'morph' | 'none';
  /** A ready-made shape (`bubble`, `ticket`, `pill`) or an app's SVG path data. */
  readonly shape?: 'bubble' | 'ticket' | 'pill' | (string & {});
  /** Before it shows on hover, ms (a keyboard focus: at once); the grid's own bubble honours it too. */
  readonly delayMs?: number;
  /** Its widest: px, or a CSS length. */
  readonly maxWidth?: number | string;
  /** Its look through variables only: custom properties written on the bubble while it shows. */
  readonly style?: Readonly<Record<`--${string}`, string>>;
}

/**
 * A column's tooltip in one line (tooltips.md 10): fixed options, `text` left out meaning the cell's text as displayed;
 * `when: 'truncated'` only on a cell whose text is cut; `content`, the cell's own answer, laid over these options.
 */
export interface ColumnTooltip<T, V = unknown> extends TooltipSpec {
  /** @default 'always' */
  readonly when?: 'always' | 'truncated';
  readonly content?: (value: V | null, row: Readonly<T>, context: unknown) => string | TooltipSpec | null;
}

/**
 * Where a tooltip opens (a tooltip feature's, tooltips.md 11): a side — `top`, `bottom`, `start`, `end` (the line's
 * start and end: mirrored in right to left), or `left`, `right` (the screen's, whatever the direction) — and an
 * alignment along it (`-start`, `-end`; none: centred). `auto`: the default (below; the grid's at its cell's start).
 */
export type TooltipPlacement = 'auto' | `${'top' | 'bottom' | 'start' | 'end' | 'left' | 'right'}${'' | '-start' | '-end'}`;

/** A sparkline's drawing (1.16.0, docs/behaviors/sparklines.md 3–8): a column's `sparkline`, or `sparklines(options)`'s defaults. */
export interface SparklineOptions {
  /** @default 'line' */
  readonly kind?: 'line' | 'area' | 'bar' | 'winloss';
  /** The range's bottom and top, the same for every row (default: each row's own smallest and largest). */
  readonly min?: number;
  readonly max?: number;
  /** @default 'last' */
  readonly markers?: 'last' | 'minmax' | 'none';
  /** `false`: no point tooltip on hover (the column's own tooltip, as before). */
  readonly tooltip?: false;
}

export interface ColumnDef<T, V = unknown> {
  /** Required and stable: the key of the column's state. */
  readonly id: string;
  /**
   * A path into the row (`a.b.c`); defaults to the id when no `value` is given.
   * @default {idPath}
   */
  readonly field?: string;
  readonly value?: (row: Readonly<T>) => V;
  /**
   * Already translated by the host.
   * @default {columnId}
   */
  readonly header?: string;
  /**
   * A shorter header, without unit, where room is short (the pivot's created headers and chips, pivot.md 38); absent: `header`.
   * @default {header}
   */
  readonly headerShort?: string;
  /** @default 'text' */
  readonly type?: ColumnType;
  readonly codec?: ValueCodec<V>;
  readonly enumOptions?: readonly EnumOption[];
  readonly assumeZone?: string;
  readonly numberFormat?: NumberFormatSpec;
  readonly instantFormat?: InstantFormatSpec;
  /** @default 150 */
  readonly width?: number;
  /** @default 40 */
  readonly minWidth?: number;
  readonly maxWidth?: number;
  readonly flex?: number;
  /** @default true */
  readonly resizable?: boolean;
  /** @default true */
  readonly movable?: boolean;
  /** `false`: the column menu's « Hide » is disabled for it (Phase 6 step 3, column-menu.md 13). */
  readonly hideable?: false;
  /** `false`: no column menu (no ⋮, no right-click menu; its keys left to the page). Phase 6 step 3. */
  readonly menu?: false;
  /**
   * `false`: no filter button (funnel) in its header, and no room kept for it (1.13.0, presentation-settings.md 45) — for
   * a header part that offers the filter itself (its `filter` context: `set`, `openFilter()`). The filter stays reachable
   * (Alt+ArrowDown on the header, the column menu, the floating row); the header still says when it is filtered.
   */
  readonly filterButton?: false;
  /**
   * `'always'`: its sort mark shows unsorted too, not only once sorted, and is a button (1.15.0, presentation-settings.md
   * 49) — for a header part that took the title's place (`@dzgrid/dom/slots`): « Sort by {column} », a click sorts and
   * Shift adds, reached by Tab once the focus is in the part. Nothing on a column that does not sort.
   */
  readonly sortMark?: 'always';
  /**
   * `false`: the arrow keys, Home and End jump over it, in the header as in the body, and Tab enters the grid past it
   * (1.13.0, reading-keyboard.md « A column the keyboard skips »): a column empty on purpose (the space under a master's
   * chevron in a detail's grid). Still drawn, named for screen readers, and reached by a click.
   */
  readonly keyboard?: false;
  /** `false`: left out of the column chooser's list (still hideable by the menu). Phase 6 step 4, columns-chooser.md 6. */
  readonly chooser?: false;
  /** @default true */
  readonly sortable?: boolean;
  /**
   * `false`: rows are never grouped by it (`@dzgrid/core/grouping`, row-grouping.md 14; the zone and the menu refuse it). Phase 7.
   * @default true
   */
  readonly groupable?: boolean;
  /**
   * Its total on group rows, footers and the grand total (`@dzgrid/core/grouping`, aggregation.md 2–3): a built-in, or a
   * function of the group's values. The grouping's own `aggFuncs` win over it. Phase 7.
   */
  readonly aggFunc?: AggFuncName | AggFn<V>;
  /**
   * Its total in the totals row of a flat grid (`@dzgrid/dom/totals-row`, docs/behaviors/totals-row.md; 1.9.0): the same
   * built-ins and rules as `aggFunc`, or a function of the column's values (`level` null). Needs that feature.
   */
  readonly total?: AggFuncName | AggFn<V>;
  /**
   * Its header's title written upwards (`@dzgrid/dom/vertical-headers`, docs/behaviors/vertical-headers.md; 1.9.0): the
   * header row grows to the longest such title. Needs that feature; keys and screen readers unchanged.
   * @default false
   */
  readonly headerVertical?: boolean;
  /**
   * Its header's title on several lines (`@dzgrid/dom/wrapped-headers`, docs/behaviors/header-wrap.md; 1.10.0): the
   * column headers' row grows to the tallest wrapped title, at most `maxLines`. Needs that feature.
   * @default false
   */
  readonly headerWrap?: boolean;
  /**
   * With `@dzgrid/dom/responsive` (docs/behaviors/responsive-columns.md; 1.9.0): when the columns do not fit the view, which
   * collapse under their rows first — the highest first, the last on screen among equals; 0 never. Default 1.
   * @default 1
   */
  readonly collapsePriority?: number;
  /**
   * `false`: not filterable. `kind`: the filter kind whose UI the column shows (a built-in or a
   * custom kind's name). `floating`: a box in the floating filter row (`@dzgrid/dom/filters`; the
   * grid's `filters({ floating })` otherwise, `false` keeps this column out). `debounceMs`: the
   * pause before what is typed there applies (150 in the browser, 300 on a server by default).
   * `ops`: the operators its popup offers, in this order (the kind's own list when absent). `optionPart`: the
   * `filterOption` part painting each row of a set filter's list (feedback pass C). `exclude: false`: its set
   * filter never writes an `exclude` filter, nor `blanks` (docs/behaviors/filter-set.md « Include only »).
   * `start: 'empty'`: its set list opens with nothing ticked when no filter is in force, and nothing ticked is no
   * filter (default `'all'`); `selectAll: false`: no « Select all » box (filter-set.md « Starting empty »).
   * Phase 9 (docs/behaviors/filter-combined.md, filter-multi.md): `maxConditions` 1 to 5, the rows its popup offers
   * (over `filters({ maxConditions })`); `matchCase`: a « Match case » box on each text row; `condition` (a set
   * column): a condition above the list, both stored as a `combined` AND.
   * @default {filterByType}
   */
  readonly filter?: false | { readonly kind?: string; readonly floating?: boolean; readonly debounceMs?: number; readonly ops?: readonly string[]; readonly optionPart?: string; readonly exclude?: false; readonly start?: 'all' | 'empty'; readonly selectAll?: boolean; readonly maxConditions?: number; readonly matchCase?: boolean; readonly condition?: boolean };
  /** @default null */
  readonly pinned?: Side | null;
  /** @default false */
  readonly hidden?: boolean;
  /** @default {alignByType} */
  readonly align?: 'start' | 'center' | 'end';
  /**
   * The header title's place (presentation-settings.md 3, 1.9.0): over `align`, which the title follows by default
   * (a number column's title at the end, as its cells).
   * @default {align}
   */
  readonly headerAlign?: 'start' | 'center' | 'end';
  /**
   * The cells' text wraps on several lines (Phase 6 step 9, docs/behaviors/auto-height.md 1): with `@dzgrid/dom/auto-height`
   * the row grows to its tallest wrapped cell; without it, or under a fixed `rowHeight`, the text wraps and is clipped.
   * @default false
   */
  readonly wrap?: boolean;
  /**
   * Parts by name for this column (a cell renderer, a header, a tooltip): plain names, resolved by the grid's registry.
   * `cellClass` (step 26, docs/behaviors/cell-class.md): classes for a body cell from its data, space-separated (null: none).
   * `headerClass` (showcase themes step 6): classes for the column's header cell, space-separated.
   * `data` (feedback pass D): the app's own plain data for its parts, delivered as is (`c.column.def.ui.data`, same
   * reference) to every part of the column. Any other key is a warning `unknown-ui-key` from the DOM layer.
   */
  readonly ui?: { readonly cell?: string; readonly header?: string; readonly tooltip?: string; readonly cellClass?: (c: CellClassContext<T, V>) => string | null | undefined; readonly headerClass?: string; readonly data?: Readonly<Record<string, unknown>> };
  /** Shown over the header, already translated by the host; or a `TooltipSpec` (its words; its look with a tooltip feature). */
  readonly headerTooltip?: string | TooltipSpec;
  /**
   * Shown over a cell, already translated; null for none. The grid never guesses one from the content, except when told:
   * `true` (the cell's text as displayed), or `ColumnTooltip` options (1.12.0, tooltips.md 10); `false`: none, whatever
   * the grid's `tooltips.cells`. A function: `context` is the grid's `settings.context` (step 21); words, or a
   * `TooltipSpec` (its look, or HTML, shown through a tooltip feature).
   */
  readonly tooltip?: ((value: V | null, row: Readonly<T>, context: unknown) => string | TooltipSpec | null) | boolean | ColumnTooltip<T, V>;
  /**
   * Consecutive rows with the same value show one tall cell (docs/behaviors/spans.md).
   * `true` compares the values' stable text; a function decides; `within` cuts a run
   * where the listed columns change. Needs the spans feature; the base ignores it.
   */
  readonly merge?: true | ((a: SpanCtx<T>, b: SpanCtx<T>) => boolean) | { readonly same?: (a: SpanCtx<T>, b: SpanCtx<T>) => boolean; readonly within?: readonly string[] };
  /** How many rows this cell covers, from the data (1 when absent). Needs the spans feature. */
  readonly rowSpan?: (ctx: SpanCtx<T>) => number;
  /** How many columns this cell covers, from the data (1 when absent). Needs the spans feature. */
  readonly colSpan?: (ctx: SpanCtx<T>) => number;
  /**
   * Under a collapsible group (header-groups.md 1): shown only while it is open (`'open'`) or closed (`'closed'`);
   * absent, in both. Ignored under a group that does not open and close.
   */
  readonly groupShow?: 'open' | 'closed';
  /** `'text'`: in a CSV file, a digits-only value is written `="0123"` so Excel keeps it as text (csv-export.md). */
  readonly csv?: 'text';
  /**
   * 1.14.0, with `showAs()` of `@dzgrid/dom/show-as` (aggregation.md 19–24): a number column shown as its share of the
   * total of the filtered rows (`percentOfTotal`) or of its group's sum (`percentOfGroup`). The value stays the data:
   * sort, filters, edits, the clipboard and the files read it.
   */
  readonly showAs?: 'percentOfTotal' | 'percentOfGroup';
  /**
   * 1.16.0, a `type: 'sparkline'` column drawn by `sparklines()` of `@dzgrid/dom/sparkline` (sparklines.md 6): its
   * drawing's options, key by key over the feature's. Without the feature: told once (`missing-feature`), the numbers shown.
   */
  readonly sparkline?: SparklineOptions;
  /**
   * Whether a data row's cell can be edited (editing.md 1): `true`, or a rule told the row and the
   * grid's `settings.context`; only `true` means yes. Never a detail, filler or loading row.
   * @default false
   */
  readonly editable?: EditableRule<T>;
  /**
   * A refusal code (`validation.<code>` in the DOM's messages) or null: run by `@dzgrid/core/edit`
   * after the column's `edit` checks (edit-validation.md 1). Synchronous only (owner S3-O1).
   */
  readonly validate?: (value: V | null, row: Readonly<T>, context: unknown) => string | null | undefined;
  /** The simple checks of a kept value (owner S3-O3), run by `@dzgrid/core/edit`; the base reads none of it. */
  readonly edit?: EditChecks<T, V>;
}

/**
 * A column's edit rules (edit-validation.md 1, owner S3-O3), checked in this order after the codec:
 * `required` (an empty value), `min` / `max` (compared by the column's codec: a number, a `Day`, an
 * instant), `pattern` (string values, the whole value; `g`, `y` and `m` dropped, `i`, `u`, `s` kept;
 * developer config: a regex that backtracks badly is the app's to avoid), `options` (a list,
 * or one told the row and the app's context; the cell's current value always passes). `maxLength` and
 * `editor` are the DOM's (steps 5–6). A bad rule is a warning `invalid-column` at
 * `columns.<id>.edit.<key>`, and that rule is ignored.
 */
export interface EditChecks<T, V = unknown> {
  readonly required?: boolean;
  readonly min?: V;
  readonly max?: V;
  readonly pattern?: string | RegExp;
  readonly options?: readonly EnumOption[] | ((row: Readonly<T>, context: unknown) => readonly EnumOption[]);
  readonly maxLength?: number;
  readonly editor?: string;
  /**
   * A list searched on the server while the user types (1.15.0, editors.md 23–29; `editors({ search: searchEditor })`
   * of `@dzgrid/dom/editors-search`): the options for a text, as a promise, a list or an observable (its first value);
   * `signal` aborts when a newer text is asked or the field closes. With it, `options` is not checked.
   */
  readonly search?: OptionSearch<T>;
}

/** What a searching list asks (1.15.0): the options for `text`, by a promise, a list, or anything with `subscribe`. */
export type OptionSearch<T> = (
  text: string,
  o: { readonly signal: AbortSignalLike; readonly row: Readonly<T>; readonly context: unknown },
) => PromiseLike<readonly EnumOption[]> | readonly EnumOption[] | { subscribe(o: { next(v: readonly EnumOption[]): void; error(e: unknown): void }): { unsubscribe(): void } };

/**
 * A column's `editable`: yes, no, or a rule over the row and the application's context; `info.pinned` says a pinned row's
 * side (`@dzgrid/dom/pinned-rows`, step 8b-1, Q4: a totals row says false there), undefined on a body row.
 */
export type EditableRule<T> = boolean | ((row: Readonly<T>, context: unknown, info: EditableInfo) => boolean);
/** What an `editable` rule is told of the row besides its data (step 8b-1). */
export interface EditableInfo {
  /** The pinned row's side; undefined on a body row. */
  readonly pinned?: 'top' | 'bottom' | undefined;
}

/** What `ui.cellClass` is told about one body cell: its coerced value, displayed text, row, key, column id, `settings.context`. */
export interface CellClassContext<T, V = unknown> {
  readonly value: V | null;
  readonly text: string;
  readonly row: Readonly<T>;
  readonly key: RowKey;
  readonly column: string;
  readonly context: unknown;
}

/**
 * What a span rule is told about one cell. One object reused from call to
 * call: valid during the call only.
 */
export interface SpanCtx<T> {
  readonly row: Readonly<T>;
  /** The cell's raw value. */
  readonly value: unknown;
  readonly key: RowKey;
  /** The row's position in the displayed rows. */
  readonly index: number;
  readonly column: string;
  /** The rows displayed before and after it (null at the ends). */
  readonly prev: Readonly<T> | null;
  readonly next: Readonly<T> | null;
}

/** Columns under one header (docs/behaviors/spans.md): the base keeps only its leaves. */
export interface ColumnGroupDef<T> {
  readonly id: string;
  /** Already translated by the host. */
  readonly header?: string;
  readonly children: readonly ColumnOrGroup<T>[];
  /** Opens and closes (header-groups.md 1; needs the spans feature): a button in its header, Enter or Space on it. */
  readonly collapsible?: boolean;
  /** A collapsible group's state when the grid starts (default true: open). */
  readonly open?: boolean;
}

export type ColumnOrGroup<T> = ColumnDef<T, any> | ColumnGroupDef<T>;

/**
 * The columns of a tree of groups, in order: a group (anything with a
 * `children` array) gives its leaves, and nothing else of it is kept.
 */
export function leaves<T>(defs: readonly ColumnOrGroup<T>[]): ColumnDef<T, any>[] {
  return defs.flatMap((d) => (d && Array.isArray((d as ColumnGroupDef<T>).children) ? leaves((d as ColumnGroupDef<T>).children) : [d as ColumnDef<T, any>]));
}

export interface ResolvedColumn<T> {
  readonly id: string;
  readonly def: ColumnDef<T, any>;
  readonly type: ColumnType;
  readonly codec: ValueCodec<any>;
  /** The raw cell value from the host's row; the codec reads it with `coerce`. */
  readonly read: (row: Readonly<T>) => unknown;
  readonly sortable: boolean;
  readonly filterable: boolean;
}

/**
 * The seam where the edit overlay plugs in (Phase 4): sorting, filtering and
 * display read cell values through it, so an edit shows everywhere before the
 * host saves it. Phase 1 has none.
 */
export interface ValueReader<T> {
  readonly version: number;
  readonly overlay: boolean;
  value(col: ResolvedColumn<T>, row: Readonly<T>, id: string): unknown;
}

export const NO_OVERLAY: ValueReader<never> = {
  version: 0,
  overlay: false,
  value: (col, row) => col.read(row),
};

const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
const COLUMN_TYPES: ReadonlySet<string> = new Set(['text', 'number', 'day', 'instant', 'boolean', 'enum', 'custom', 'sparkline']);

/**
 * A reader for `a.b.c`, or null for an empty path, an empty segment or a
 * prototype key. Own properties only: a row that is a class instance with
 * getters needs a `value` function instead.
 */
export function compilePath(path: string): ((row: unknown) => unknown) | null {
  if (typeof path !== 'string' || path === '') return null;
  const segs = path.split('.');
  if (segs.some((s) => s === '' || FORBIDDEN_SEGMENTS.has(s))) return null;
  if (segs.length === 1) {
    const k = segs[0]!;
    return (row) => (row == null ? undefined : Object.hasOwn(row as object, k) ? (row as Record<string, unknown>)[k] : undefined);
  }
  return (row) => {
    let v: unknown = row;
    for (const k of segs) {
      if (v == null || typeof v !== 'object' || !Object.hasOwn(v, k)) return undefined;
      v = (v as Record<string, unknown>)[k];
    }
    return v;
  };
}

function codecFor<T>(def: ColumnDef<T, any>, type: ColumnType): ValueCodec<any> | 'needs-codec' | 'needs-options' {
  if (def.codec) return def.codec;
  switch (type) {
    case 'text': return textCodec;
    case 'number': return numberCodecWith(def.numberFormat ?? {});
    case 'boolean': return booleanCodec;
    case 'day': return dayCodec;
    case 'instant': return instantCodec({ ...(def.assumeZone !== undefined && { assumeZone: def.assumeZone }), ...(def.instantFormat && { format: def.instantFormat }) });
    case 'enum': return def.enumOptions ? enumCodec(def.enumOptions) : 'needs-options';
    case 'custom': return 'needs-codec';
    case 'sparkline': return sparklineCodec;
  }
}

/**
 * Checks the host's definitions. A column that cannot work is refused with a
 * problem, the others go on: a duplicate id keeps the first column, a bad path
 * or a missing codec drops the column. Groups give their leaves (`leaves`);
 * a problem's path counts the leaves.
 */
export function resolveColumns<T>(tree: readonly ColumnOrGroup<T>[]): {
  readonly columns: readonly ResolvedColumn<T>[];
  readonly problems: readonly Problem[];
} {
  const columns: ResolvedColumn<T>[] = [];
  const problems: Problem[] = [];
  const seen = new Set<string>();
  const defs = leaves(tree);
  defs.forEach((def, i) => {
    const at = `columns[${i}]`;
    if (!def || typeof def.id !== 'string' || def.id === '') return void problems.push(problem('invalid-column', 'error', at, 'id'));
    if (seen.has(def.id)) return void problems.push(problem('duplicate-column-id', 'error', at));
    const badSize = (['width', 'minWidth', 'maxWidth', 'flex'] as const).find((k) => def[k] !== undefined && !(typeof def[k] === 'number' && Number.isFinite(def[k]) && def[k]! >= 0));
    if (badSize) return void problems.push(problem('invalid-column', 'error', `${at}.${badSize}`));
    if (def.pinned !== undefined && def.pinned !== null && def.pinned !== 'start' && def.pinned !== 'end') {
      return void problems.push(problem('invalid-column', 'error', `${at}.pinned`));
    }
    if (def.type !== undefined && !COLUMN_TYPES.has(def.type)) return void problems.push(problem('invalid-column', 'error', `${at}.type`));
    if (def.assumeZone !== undefined && !isKnownZone(def.assumeZone)) return void problems.push(problem('unknown-zone', 'error', `${at}.assumeZone`));
    // A prototype key in the field path: refused even with a value function, an import writes there (an id alone is not imported: import/rows.ts).
    if ((def.field !== undefined || def.id === "__proto__") && String(def.field ?? def.id).split('.').some((s) => FORBIDDEN_SEGMENTS.has(s))) return void problems.push(problem('invalid-field-path', 'error', `${at}.field`));
    const type = def.type ?? 'text';
    // A format Intl refuses: told, the column kept; its numbers written as with none (`formattersFor` falls back).
    try {
      new Intl.NumberFormat('en', def.numberFormat ?? {});
    } catch {
      problems.push(problem('invalid-column', 'warning', `${at}.numberFormat`));
    }
    const codec = codecFor(def, type);
    if (typeof codec === 'string') return void problems.push(problem('invalid-column', 'error', at, codec));
    let read: (row: Readonly<T>) => unknown;
    if (def.value) read = def.value;
    else {
      const id = def.id;
      const path = compilePath(def.field ?? id);
      if (!path) return void problems.push(problem('invalid-field-path', 'error', `${at}.field`));
      // An id with a dot and no field (column-values.md, 1.2.0): the row's own property of that exact
      // name first (an id built from an ISO instant), then the path.
      read = (def.field == null && id.includes('.') ? (row: unknown) => (row != null && Object.hasOwn(row as object, id) ? (row as Record<string, unknown>)[id] : path(row)) : path) as (row: Readonly<T>) => unknown;
    }
    // A wrong `editable`: told, the column kept, read-only (editableAt wants `true`). A wrong `validate` is
    // told by `@dzgrid/core/edit`, which runs it (Phase 5 step 3).
    if (def.editable !== undefined && typeof def.editable !== 'boolean' && typeof def.editable !== 'function') problems.push(problem('invalid-column', 'warning', `${at}.editable`));
    seen.add(def.id);
    columns.push({ id: def.id, def, type, codec, read, sortable: def.sortable !== false, filterable: def.filter !== false });
  });
  // More than six pinned on a side leave little room to scroll the rest: accepted, with a warning (D14).
  for (const side of ['start', 'end'] as const) {
    const n = defs.filter((d) => d?.pinned === side).length;
    if (n > 6) problems.push(problem('too-many-pinned', 'warning', 'columns', `${side}:${n}`));
  }
  return { columns, problems };
}
