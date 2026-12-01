import { idOfDataKey, type GridKernel, type Query, type ResolvedColumn } from '@dzgrid/core';

/** Anything holding a grid's kernel: the handle from `ref`, `onGridReady` or `useDzGrid()`. */
type HasKernel<T> = { kernel(): GridKernel<T, any> | null };

/** A column's own bag, `ui.data`, typed by the caller: `uiData<{ colours: Record<string, string> }>(cell)`; undefined when none. */
export function uiData<D = Readonly<Record<string, unknown>>>(c: { readonly column: ResolvedColumn<any> }): D | undefined {
  return c.column.def.ui?.data as D | undefined;
}

/**
 * The selection as a server understands it: the row ids (`getRowId`'s, as strings), never the grid's keys; the mode
 * (`exclude` after « Select all »); the grid's query to replay that set. Null without a grid.
 */
export function selectedIds<T>(handle: HasKernel<T>): { readonly mode: 'include' | 'exclude'; readonly ids: string[]; readonly query: Query } | null {
  const k = handle.kernel();
  return k && { mode: k.selection.mode, ids: [...k.selection.keys].map(idOfDataKey).filter((x) => x !== null), query: k.query };
}

/** The open rows by the app's own ids (restore with `expanded` and `dataKey(id)`). Null without a grid. */
export function expandedIds<T>(handle: HasKernel<T>): string[] | null {
  const k = handle.kernel();
  return k && [...k.expansion].map(idOfDataKey).filter((x) => x !== null);
}
