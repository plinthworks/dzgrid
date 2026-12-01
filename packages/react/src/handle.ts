import { makeQuery, type GridCommand, type GridCommandResult, type GridKernel, type Problem, type RowKey, type RowModel, type RowTransaction, type TransactionResult } from '@dzgrid/core';
import type { GridFeature, GridInstance } from '@dzgrid/dom';
import type { EditApi } from '@dzgrid/dom/edit';
import type { EditBatchApi } from '@dzgrid/dom/edit-batch';
import type { RangeApi } from '@dzgrid/dom/range';
import type { FillApi } from '@dzgrid/dom/fill';
import type { GridStateApi } from '@dzgrid/dom/state';
import type { GroupingApi } from '@dzgrid/dom/grouping';
import type { RowDragApi } from '@dzgrid/dom/row-drag';

/** A model that takes a host's live changes: the client's, `infiniteRows`', `serverSideRows`'. */
type Live<T> = { applyTransaction?(tx: RowTransaction<T>, source?: 'api'): TransactionResult; applyTransactionAsync?(tx: RowTransaction<T>, done?: (r: TransactionResult) => void): void };
type FilterOpener = GridFeature & { openFilter(column: string): boolean; closeFilter(): void };

/**
 * One grid's handle (react.md 12): `ref`, `onGridReady(handle)`, or `useDzGrid()` inside a part. The same methods as
 * Angular's `DzgController`; null, false or nothing before the grid exists and after it is gone, and on a server.
 */
export class DzGridHandle<T = unknown> {
  #kernel: GridKernel<T, RowModel<T>> | null = null;
  #grid: GridInstance<T, RowModel<T>> | null = null;
  #features: readonly GridFeature[] = [];
  /** @internal Raised around the handle's calls (review 2026-12-01): parts they mount render with React's next pass, never by a flushSync React refuses inside an app's effect. */
  _hold: { busy: number } | null = null;

  /** @internal `<DzGrid>` sets it: the kernel before the first paint, the grid once made. */
  _attach(k: GridKernel<T, RowModel<T>> | null, g: GridInstance<T, RowModel<T>> | null = null, features: readonly GridFeature[] = []): void {
    this.#kernel = k;
    this.#grid = g;
    this.#features = features;
  }

  #run<R>(f: () => R): R {
    const h = this._hold;
    if (!h) return f();
    h.busy++;
    try {
      return f();
    } finally {
      h.busy--;
    }
  }

  /** True from the grid's first paint on (its parts included) until it is gone. */
  get ready(): boolean {
    return !!this.#kernel;
  }
  /** The grid's kernel (its rows, query, selection, focus); null outside the grid's life. */
  kernel(): GridKernel<T, RowModel<T>> | null {
    return this.#kernel;
  }
  /** The grid instance (`print(handle.grid()!, …)`): same lifetime as `kernel()`. */
  grid(): GridInstance<T, RowModel<T>> | null {
    return this.#grid;
  }
  /** A command, as the API (`source: 'api'`); refused when there is no grid. */
  dispatch(cmd: GridCommand): GridCommandResult {
    const k = this.#kernel;
    return k ? this.#run(() => k.dispatch(cmd, 'api')) : { ok: false, reason: 'no grid', problems: [] };
  }
  focusCell(row: RowKey, column: string): void {
    this.#run(() => this.#grid?.api.focusCell(row, column));
  }
  ensureVisible(row: RowKey, column?: string): void {
    this.#run(() => this.#grid?.api.ensureVisible(row, column));
  }
  /** A column into view sideways only. */
  ensureColumnVisible(column: string): void {
    this.#run(() => this.#grid?.api.ensureColumnVisible?.(column));
  }
  /** Paints again (no request). With an object, the rows are asked again first: `{}` the window behind, `{ purge: true }` from the top. */
  refresh(o?: { readonly purge?: boolean }): void {
    this.#run(() => {
      if (o) this.#kernel?.rows.invalidate(o);
      this.#grid?.api.refresh();
    });
  }
  /** Asks the data again, then paints (reload.md); the rows shown kept meanwhile. */
  reload(): void {
    this.#run(() => this.#grid?.api.reload?.());
  }
  /** A host's live change: the client's rows, or the rows held of a list in blocks. Null without a grid or on pages. */
  applyTransaction(tx: RowTransaction<T>): TransactionResult | null {
    return this.#run(() => (this.#kernel?.rows as Live<T> | undefined)?.applyTransaction?.(tx, 'api') ?? null);
  }
  /** The same, gathered by a list in blocks (50 ms or the next frame); elsewhere applied at once. */
  applyTransactionAsync(tx: RowTransaction<T>, done?: (r: TransactionResult) => void): void {
    const rows = this.#kernel?.rows as Live<T> | undefined;
    if (rows?.applyTransactionAsync) return rows.applyTransactionAsync(tx, done && ((r) => this.#run(() => done(r))));
    const r = this.applyTransaction(tx);
    if (r) done?.(r);
  }
  announce(text: string): void {
    this.#grid?.api.announce(text);
  }
  /** Opens a column's filter popup (`filters()` in `features`); false without it. */
  openFilter(column: string): boolean {
    return this.#run(() => !!this.#find<FilterOpener>('filters')?.openFilter(column));
  }
  closeFilter(): void {
    this.#run(() => this.#find<FilterOpener>('filters')?.closeFilter());
  }
  /** Empties every column filter and the quick search, keeps the sort. False before the grid. */
  clearFilters(): boolean {
    const sort = this.#kernel?.query.sort;
    return this.dispatch({ type: 'query.set', query: makeQuery(sort ? { sort } : {}) }).ok;
  }
  /** Back to the grid as defined at creation (`gridState()` in `features`); null without it, else the restore's problems. */
  resetState(): Problem[] | null {
    return this.#run(() => this._by<GridStateApi>('state')?.reset() ?? null);
  }
  /** `edit()`'s api for this grid; null before, without it, after. */
  edit(): EditApi<T> | null {
    return this._by<EditApi<T>>('edit');
  }
  /** `editBatch()`'s api: `pending()`, `count`, `saveAll()`, `discardAll()`. */
  batch(): EditBatchApi<T> | null {
    return this._by<EditBatchApi<T>>('edit-batch');
  }
  range(): RangeApi | null {
    return this._by<RangeApi>('range');
  }
  fill(): FillApi | null {
    return this._by<FillApi>('fill');
  }
  grouping(): GroupingApi | null {
    return this._by<GroupingApi>('grouping');
  }
  rowDrag(): RowDragApi | null {
    return this._by<RowDragApi>('row-drag');
  }
  /** A feature's api for this grid, typed from the feature object: `use(chooser)?.open(button)`. */
  use<A>(feature: { api(grid: GridInstance<T, RowModel<T>>): A | null }): A | null {
    return this.#grid && feature.api(this.#grid);
  }
  /** @internal The api of the feature given in `features` with this id; null without it or without the grid. */
  _by<A>(id: string): A | null {
    return this.#find<{ api(g: object): A | null }>(id)?.api(this.#grid!) || null;
  }
  #find<F>(id: string): F | undefined {
    return this.#grid ? (this.#features.find((f) => f.id === id) as F | undefined) : undefined;
  }
}
