import type { CellFocus, DisplayIndex, DisplayedRows, FocusPos, RowKey } from '@dzgrid/core';
import { sameFocus } from '@dzgrid/core/internal';
import type { GridContext } from '../context.js';
import { focusLost } from '../active.js';
import { CHECK_WIDTH } from '../render/rows.js';
import { focusShown, rowLayout } from '../render/viewport.js';

export interface FocusControl<T> {
  focusCellAs(row: RowKey, column: string, source: 'api' | 'user'): void;
  focusTo(to: FocusPos): void;
  /** `row` null: the column only, sideways (column-layout.md); the block scroll and the focus unchanged. */
  ensureVisible(row: RowKey | null, column?: string): void;
  scrollInlineTo(column: string): void;
  /** Where the keys start from: the focus, or the first cell. */
  current(): FocusPos | null;
  positionOf(el: HTMLElement): FocusPos | null;
  rovingStop(d: DisplayedRows<T>, visible: readonly { id: string }[]): void;
}

/**
 * Focus: one tab stop, focus by identity, scrolled to logically then focused
 * without the browser's scroll (S10); the user's focus taken from the DOM;
 * a focused row removed by a filter hands the DOM focus to the row now at its
 * place.
 */
export function installFocus<T>(g: GridContext<T>): FocusControl<T> {
  const { el, kernel, rows, columns, rowRenderer, headerRenderer, scope } = g;

  function positionOf(target: HTMLElement): FocusPos | null {
    // In one of our detail cells (D8; a nested grid's are not ours): the detail, at the focus's column
    // when it is already there, else the first.
    for (let dc = target.closest('.dzg-dcell'); dc; dc = dc.parentElement!.closest('.dzg-dcell')) {
      const key = rowRenderer.keyOf(dc.parentElement!);
      if (!key) continue;
      const f = kernel.focus;
      const column = f?.kind === 'cell' && f.row === key ? f.column : columns.visible()[0]?.id;
      return column ? { kind: 'cell', row: key, column } : null;
    }
    // A row's selection box stands for its row: focus goes to the row's first cell.
    const check = target.closest<HTMLElement>('.dzg-row .dzg-check');
    if (check) {
      const key = rowRenderer.keyOf(check.closest('.dzg-row')!);
      const first = columns.visible()[0];
      return key && first ? { kind: 'cell', row: key, column: first.id } : null;
    }
    const hcell = target.closest<HTMLElement>('.dzg-hcell');
    if (hcell?.dataset['col']) {
      const level = Number(hcell.dataset['level'] ?? 0);
      return level ? { kind: 'header', column: hcell.dataset['col'], level } : { kind: 'header', column: hcell.dataset['col'] };
    }
    const cell = target.closest<HTMLElement>('.dzg-cell');
    const row = cell?.closest('.dzg-row');
    const key = row ? rowRenderer.keyOf(row) : undefined;
    return cell?.dataset['col'] && key ? { kind: 'cell', row: key, column: cell.dataset['col'] } : null;
  }

  /** The first column the keys take (`keyboard: false` skipped, reading-keyboard.md), else the first. */
  const firstCol = () => columns.visible().find((c) => c.def.keyboard !== false) ?? columns.visible()[0];

  function current(): FocusPos | null {
    const f = kernel.focus;
    if (f) return f;
    const first = firstCol();
    if (!first) return null;
    const d = rows.displayed;
    return d.count ? { kind: 'cell', row: d.keyAt(d.index(0)!), column: first.id } : { kind: 'header', column: first.id };
  }

  /** A centre column comes clear of the pinned segments. */
  function scrollInlineTo(column: string): void {
    const box = g.geometry.read();
    const L = columns.layout;
    const c = L.center.columns.findIndex((x) => x.id === column);
    if (c === -1) return;
    const s = g.settings.selection;
    const extra = (s?.checkbox && (s.mode ?? 'none') !== 'none' ? CHECK_WIDTH : 0) + (g.lead ?? 0);
    const view = Math.max(0, box.inline - L.start.width - extra - L.end.width);
    const start = L.center.widths.offsetOf(c);
    const end = start + L.center.widths.sizeAt(c);
    let x = box.scrollInline;
    if (start < x) x = start;
    else if (end > x + view) x = end - view;
    if (x !== box.scrollInline) {
      g.geometry.writeScrollInline(x);
      g.schedule();
    }
  }

  function ensureVisible(row: RowKey | null, column?: string): void {
    // A cell spanning rows shows the row aimed at (the spans feature knows it), not only its first; no row: none.
    const i = row ? rows.displayed.indexOf(g.spans?.at(row) ?? row) : -1;
    // Sideways first: a pinned row (step 8b-1), not a body row, still brings its column into view.
    if (column !== undefined) scrollInlineTo(column);
    if (i === -1) return;
    if (g.reveal(i, g.geometry.read().block)) g.schedule();
  }

  g.ensureVisible = ensureVisible;
  g.reveal = (i, block) => {
    // The layout of the rows shown now (D7), even before their paint.
    const L = rowLayout(g);
    const h = L.heightOf(i as DisplayIndex);
    const top = g.scroll.logicalTop;
    const off = L.offsetOf(i as DisplayIndex);
    const room = g.insetFor?.(i) ?? 0;
    // Under rows drawn over the body's top (a tree's pinned parents, WCAG 2.4.11): just below its own.
    // A row taller than the view shows its top (a detail's name and its panel's start).
    const next = off < top + Math.max(g.inset ?? 0, room) ? off - room : off + h > top + block ? Math.min(off - room, off + h - block) : top;
    if (next !== top) g.scroll.scrollTo(next);
    return next !== top;
  };

  function focusCellAs(row: RowKey, column: string, source: 'api' | 'user'): void {
    if (!kernel.dispatch({ type: 'focus.set', focus: { kind: 'cell', row, column } }, source).ok) return;
    ensureVisible(row, column);
    // A place a span covers: the kernel focused the cell owning it (shown where asked).
    const f = kernel.focus as CellFocus;
    // Mounted now, or at the next paint: the grid scrolls, then focuses without scrolling (S10).
    const cell = rowRenderer.cell(f.row, f.column);
    if (cell && !g.queued) focusShown(cell);
    else {
      g.pendingFocus = f;
      g.schedule();
    }
  }

  function focusTo(to: FocusPos): void {
    if (to.kind === 'cell') return focusCellAs(to.row, to.column, 'user');
    if (!kernel.dispatch({ type: 'focus.set', focus: to }, 'user').ok) return;
    scrollInlineTo(to.column);
    g.schedule();
    const level = to.level ?? 0;
    const cell = headerRenderer.cell(to.column, level);
    if (cell && !g.queued) focusShown(cell);
    else g.pendingFocus = { header: to.column, level };
  }

  /**
   * One tab stop (roving tabindex): the focused cell or header, or the first
   * cell (the first header when there are no rows) before anything is focused.
   */
  let stop: HTMLElement | null = null;
  function rovingStop(d: DisplayedRows<T>, visible: readonly { id: string }[]): void {
    const f = kernel.focus;
    let target: HTMLElement | null = null;
    if (f?.kind === 'cell') target = rowRenderer.cell(f.row, f.column);
    else if (f?.kind === 'header') target = headerRenderer.cell(f.column, f.level ?? 0);
    else if (visible[0]) target = d.count ? rowRenderer.cell(d.keyAt(d.index(0)!), firstCol()!.id) : g.settings.headers == 'none' ? null : headerRenderer.cell(visible[0].id);
    // The first cell scrolled out with nothing focused: the first cell in view takes the stop,
    // so Tab still enters the grid (and the keys start from the first cell, `current()`). Never a header that does not
    // show (`headers: 'none'`, hidden-headers.md 8).
    target ??= el.layer.querySelector<HTMLElement>('.dzg-cell') ?? (g.settings.headers == 'none' ? null : el.header.querySelector<HTMLElement>('.dzg-hcell[data-col]'));
    if (target === stop) return;
    if (stop) stop.tabIndex = -1;
    stop = target;
    if (stop) stop.tabIndex = 0;
  }

  scope.on(el.viewport, 'focusout', (e: FocusEvent) => {
    const to = e.relatedTarget as Node | null;
    if (to) {
      if (!el.viewport.contains(to)) g.hasFocus = false;
      return;
    }
    // No related target: the focused element was removed (keep the focus to hand it on),
    // or the user went elsewhere — a click on the page, another window (let it go).
    const from = e.target as Node;
    if (from.isConnected && el.viewport.contains(from)) g.hasFocus = false;
  });
  scope.on(el.viewport, 'focusin', (e: FocusEvent) => {
    g.hasFocus = true;
    // The user's own choice wins over a focus still waiting for its cell.
    g.pendingFocus = null;
    g.intentAt = g.now();
    const target = e.target as HTMLElement;
    const pos = positionOf(target);
    if (!pos) return;
    kernel.dispatch({ type: 'focus.set', focus: pos }, 'user');
    if (target.closest('.dzg-row .dzg-check') && pos.kind === 'cell') rowRenderer.cell(pos.row, pos.column)?.focus({ preventScroll: true });
  });
  scope.add(kernel.subscribe((e) => {
    if (e.type !== 'focusChanged') return;
    const p = g.pendingFocus;
    if (e.source !== 'data' && p) {
      const same = e.focus && ('header' in p ? e.focus.kind === 'header' && e.focus.column === p.header && (e.focus.level ?? 0) === (p.level ?? 0) : e.focus.kind === 'cell' && e.focus.row === p.row && e.focus.column === p.column);
      if (!same) g.pendingFocus = null;
    }
    // Moved by the data (a row hidden or removed): the DOM follows, also when the old cell is still
    // there until the next paint takes it away (a collapse on the next frame). Only from a grid
    // position, or from a focus really lost (the body): never from an outside input (`hasFocus` may
    // be stale) nor from the grid's own controls that are no position (the select-all box).
    const a = (el.root.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
    const at = a && el.viewport.contains(a) ? positionOf(a) : undefined;
    if (e.source === 'data' && e.focus && g.hasFocus && (at === undefined ? focusLost(el.root) : at !== null && !sameFocus(at, e.focus))) {
      g.pendingFocus = e.focus.kind === 'cell' ? e.focus : { header: e.focus.column, level: e.focus.level ?? 0 };
    }
  }));

  return { focusCellAs, focusTo, ensureVisible, scrollInlineTo, current, positionOf, rovingStop };
}
