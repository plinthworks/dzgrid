import { type DisplayIndex, isSelected, MAX_PHYSICAL, messageProblems, partNameFor, type ResolvedColumn, overscanRows, scrollMapper, uniformRowLayout, windowAt, type DisplayedRows, type RowKey, type RowLayout } from '@dzgrid/core';
import { emit, isDataKey, shownAncestor } from '@dzgrid/core/internal';
import type { PartBase, SlotPart } from '../part.js';
import type { GridContext } from '../context.js';
import type { GridSettings } from '../settings.js';
import { decorateHeader } from './header-decor.js';
import type { ViewportBox } from './measure.js';
import { overlayPainter, retryButton } from './overlay.js';
import { CHECK_WIDTH, setAttr, setPx, type Frame } from './rows.js';

const OVERSCAN_ROWS = 2;
const OVERSCAN_COLS = 1;

export interface Painter {
  paint(box: ViewportBox): void;
  /**
   * Rows came or went by a transaction: the next paint keeps the view's top row in place (S3).
   * `expand` (rows opened or closed): the top row only, even at the end (what opens below it stays below).
   */
  rowsChanged(kind?: 'rows' | 'expand'): void;
  readonly paints: number;
}

/**
 * The row layout of the rows shown now (D7): the last one made while the rows, the row height and the
 * feature's `layoutFor` are the same (heights a feature set on it live until the next build, and across a
 * new row height through `layoutFor`'s `was`), else a new one, a feature's or every row `h` tall, kept in `g.layout`. The paint, `ensureVisible` and the page
 * keys read it: never a layout of rows already gone.
 */
export function rowLayout<T>(g: GridContext<T>): RowLayout {
  const d = g.rows.displayed;
  const h = g.rowHeight();
  const by = g.layoutFor;
  const l = g.laid;
  if (!g.layout || !l || l[0] !== d || l[1] !== h || l[2] !== by) {
    // Only the row height changed: the heights set on the old layout go to the feature (a measure kept).
    const L = by?.(d, h, l?.[0] === d && l[2] === by ? g.layout : undefined) ?? uniformRowLayout(d, h);
    // A gap between categories (`@dzgrid/dom/row-gaps`): the outermost layout, whatever the features' order.
    g.layout = g.gapsFor?.(d, L) ?? L;
    g.laid = [d, h, by];
  }
  return g.layout;
}

/**
 * The paint: one per frame, reads already done (the box). Mapper and window,
 * grid attributes, header, rows, then the focus that waited for its cell,
 * and the overlay.
 */
/**
 * Focused without the browser's scroll (S10), then the window moved, on the block axis only, by what the window misses
 * of it: a grid taller than the window (400 % zoom) keeps its focused cell in sight (WCAG 2.4.11, L4a). The grid's own
 * scrollers are never touched: the grid scrolled to the cell already.
 */
export function focusShown(t: HTMLElement): void {
  t.focus({ preventScroll: true });
  const w = t.ownerDocument.defaultView!, r = t.getBoundingClientRect(), y = r.top < 0 ? r.top : Math.max(0, r.bottom - w.innerHeight);
  if (y) w.scrollBy({ top: y });
}

export function createPainter<T>(g: GridContext<T>, after: { rovingStop(d: DisplayedRows<T>, visible: readonly { id: string }[]): void }): Painter {
  const { el, columns, rows, kernel, scroll, headerRenderer, rowRenderer } = g;
  let epoch = 0;
  let epochKey = '';
  let mapperKey = '';
  let available = -1;
  let colIndexOf: { version: number; index: Map<string, number> } = { version: -1, index: new Map() };
  let shown: { displayed: DisplayedRows<T>; key: RowKey | null; index: number; offset: number; delta: number; atTop: boolean; atEnd: boolean; h: number; total: number; layout: RowLayout } | null = null;
  /** What a paint showed: the row at the view's top and the distance into it, the ends, the layout (what the next paint anchors on). */
  const see = (d: DisplayedRows<T>, h: number, layout: RowLayout): NonNullable<typeof shown> => {
    const top = scroll.logicalTop;
    const i = d.count ? layout.indexAt(top) : null;
    return {
      displayed: d,
      key: i !== null ? d.keyAt(i) : null,
      index: i ?? -1,
      offset: i !== null ? layout.offsetOf(i) : 0,
      delta: i !== null ? top - layout.offsetOf(i) : 0,
      atTop: scroll.atTop,
      atEnd: scroll.atEnd,
      h,
      total: layout.total,
      layout,
    };
  };
  let anchorNext: 'rows' | 'expand' | null = null;
  let retry: HTMLButtonElement | undefined;
  // The last frame's read (the frame's passes share it): a scroll it found is taken once.
  let seen: ViewportBox | null = null;
  let paints = 0;
  let firstData = false;
  // The cell part of each column: resolved again when the columns or the registry change.
  let parts: { version: number; registry: unknown; byColumn: Map<string, SlotPart<'cell'> | null>; rev: number } = { version: -1, registry: null, byColumn: new Map(), rev: 0 };
  // Problems already told for this registry: a resize must not tell them again.
  let told = new Set<string>();
  // The messages object: a part reading `msg` is rebound when it changes, as cells are.
  let messages: unknown = null;
  let messagesRev = 0;
  let search = { quick: '', find: '' };
  // The application's context: a new one rebinds the cell parts too (step 21), as new messages do.
  let context: unknown;
  let rowClass: GridSettings<any>['rowClass'];
  let lastH = 0;
  // The header rows' total at the last paint (-1: none yet).
  let lastHead = -1;
  // The window's height a grown view is held to (0: not held).
  let cap = 0;
  // A part's messages: the host's own `app.*` keys, a missing one told once per bundle.
  let toldMessages = new Set<string>();
  const partMsg: PartBase['msg'] = (key, params) => {
    if (key.startsWith('app.') && !toldMessages.has(key)) {
      toldMessages.add(key);
      const problems = messageProblems(key, new Set(Object.keys(g.settings.messages.text)));
      if (problems.length) emit(kernel, { type: 'problems', source: 'host', problems });
    }
    return g.msg(key as never, params);
  };
  // Stable, so a part's context compares equal from one paint to the next.
  const announce = (text: string): void => g.live.announce(text);
  const paintOverlay = overlayPainter(g);
  // Hidden headers are shown while the focus is in them (hidden-headers.md 4): a paint when it comes and goes.
  for (const t of ['focusin', 'focusout']) g.scope.on(el.header, t, () => g.settings.headers == 'hidden' && g.schedule());

  const partFor = (col: ResolvedColumn<any>): SlotPart<'cell'> | null => parts.byColumn.get(col.id) ?? null;
  function resolveParts(): void {
    const registry = g.parts();
    if (parts.version === columns.version && parts.registry === registry) return;
    const cellParts = new Map(Object.entries(registry).filter(([, p]) => p.slot === 'cell') as [string, SlotPart<'cell'>][]);
    const names = new Set(cellParts.keys());
    const byColumn = new Map<string, SlotPart<'cell'> | null>();
    // A new registry: problems told again; the tooltip hidden, its part may be gone or another
    // (header and overlay parts follow at this paint; a tooltip mounts afresh at its next show).
    if (parts.registry !== registry) (told = new Set()), g.tip.hide();
    const problems = [];
    for (const col of columns.visible()) {
      const r = partNameFor('cell', { id: col.id, type: col.type, ...(col.def.ui && { ui: col.def.ui }) }, names);
      for (const p of r.problems) {
        const id = `${p.code}|${p.path}`;
        if (told.has(id)) continue;
        told.add(id);
        problems.push(p);
      }
      byColumn.set(col.id, r.name ? cellParts.get(r.name)! : null);
    }
    parts = { version: columns.version, registry, byColumn, rev: parts.rev + 1 };
    if (problems.length) emit(kernel, { type: 'problems', source: 'host', problems });
  }

  function paint(box: ViewportBox): void {
    paints++;
    const root = el.root.getRootNode() as Document | ShadowRoot;
    const held = el.viewport.contains(root.activeElement);
    if (box.remPx && box.remPx !== g.remPx) g.remPx = box.remPx;
    const { settings, ctx, dir } = g;
    const check = settings.selection?.checkbox === true && (settings.selection.mode ?? 'none') !== 'none';
    const lead = g.lead ?? 0;
    const extra = (check ? CHECK_WIDTH : 0) + lead;
    // Flexible columns share what the view has, less the selection boxes' column (owner's third look, app-feedback 34:
    // it was counted twice, 40 px of horizontal scroll): follow it.
    if (box.inline - extra !== available && box.inline > 0) {
      available = box.inline - extra;
      columns.setAvailableInline(available);
    }
    const d = rows.displayed;
    // A scroll not seen yet (written just before this frame), then one since the last paint: the row at the view's top now, in
    // the layout it was seen with, is the one kept in place if the rows are laid out again (S3; auto height, step 9).
    if (box !== seen && Math.abs((seen = box).scrollTop - scroll.physicalTop) > 1) scroll.onScroll();
    if (shown && shown.offset + shown.delta !== scroll.logicalTop) shown = { ...see(shown.displayed, shown.h, shown.layout), total: shown.total };
    const h = g.rowHeight();
    // A view taller than the window that shows every row, with less than a row of room left past the body and the pinned
    // rows, grew with its rows (a host without the layout, virtual-scroll.md): held to the window from now on, told once.
    const room = box.room || 1 / 0, grown = box.block - (scroll.mapper?.physicalHeight ?? 1 / 0);
    if (!cap && box.block > room && grown >= 0 && grown < h * (1 + (g.pins?.[0] ?? 0) + (g.pins?.[1] ?? 0))) (cap = room), emit(kernel, { type: 'problems', source: 'host', problems: [{ code: 'unbounded-viewport', severity: 'warning', path: 'host' }] });
    if (cap) setPx(el.viewport, 'max-block-size', (cap = box.room || cap));
    const block = cap ? Math.min(box.block, cap) : box.block;
    // One row layout for these rows (D7): a feature's (variable heights), or every row `h` tall.
    const layout = rowLayout(g);
    g.viewBlock = block;
    const L = columns.layout;
    const visible = columns.visible();

    // Everything a cell's text depends on, but the row: when it changes, cells are rechecked.
    resolveParts();
    if (settings.messages !== messages) {
      messages = settings.messages;
      messagesRev++;
      toldMessages = new Set();
    }
    if (settings.context !== context) (context = settings.context), messagesRev++;
    // A new row rule binds every row again (its classes are asked on a bind only).
    if (settings.rowClass !== rowClass) (rowClass = settings.rowClass), messagesRev++;
    // The texts searched, one object while they are the same: a cell part is told when they change (search-highlight.md 6).
    const q = kernel.query.quick ?? '';
    const fx = g.findText ?? '';
    if (q !== search.quick || fx !== search.find) (search = { quick: q, find: fx }), messagesRev++;
    // Direction too: whether a value is isolated depends on it; and which parts draw cells.
    const ek = `${columns.version}|${ctx.locale}|${ctx.numerals}|${ctx.timeZone}|${h}|${check}|${dir}|${parts.rev}|${messagesRev}|${lead}`;
    if (ek !== epochKey) {
      epochKey = ek;
      epoch++;
    }
    const mk = `${layout.total}|${h}|${block}`;
    if (!scroll.mapper || mk !== mapperKey) {
      mapperKey = mk;
      const next = scrollMapper(layout.total, g.env.maxPhysical ?? MAX_PHYSICAL, block);
      // The body grows first: a scroll written before would be clamped to the old height.
      setPx(el.body, 'block-size', next.physicalHeight);
      // Taller or shorter rows (text zoom): the same row stays at the top, at the same fraction (rows of
      // their own heights: found in the last paint's layout, the same row by its index).
      const was = shown?.layout;
      const top = scroll.logicalTop;
      const at = was && !was.uniform && layout.count ? Math.min(was.indexAt(top), layout.count - 1) : -1;
      const keep = lastH > 0 && h !== lastH ? (at < 0 ? (top * h) / lastH : layout.offsetOf(at as never) + ((top - was!.offsetOf(at as never)) * layout.heightOf(at as never)) / (was!.heightOf(at as never) || 1)) : null;
      scroll.setMapper(next);
      if (keep !== null) {
        scroll.scrollTo(keep);
        // The focused row, in view before, stays in view (WCAG 2.4.11): under its pinned parents, its end inside.
        // The same rows only (a row height changed alone).
        const f = kernel.focus;
        const i = (f?.kind === 'cell' && shown?.displayed === d ? d.indexOf(f.row) : -1) as DisplayIndex;
        const o = i < 0 ? 0 : was!.offsetOf(i);
        if (i >= 0 && o + was!.heightOf(i) > top && o < top + block) g.reveal(i, block);
      }
    }
    lastH = h;
    const mapper = scroll.mapper!;
    // Rows added or removed by a transaction: the row at the top of the view stays where it was,
    // the top stays the top and the end stays the end. The same rows laid out again (a height set on
    // the layout, D7: another total, or the top row moved by heights above it, the total kept by others
    // below) are anchored as rows are.
    const relaid = !!shown && shown.displayed === d && shown.h === h && (shown.total !== layout.total || (shown.index >= 0 && layout.offsetOf(shown.index as never) !== shown.offset));
    if (relaid) anchorNext ??= 'rows';
    if (anchorNext && shown && (shown.displayed !== d || relaid)) {
      if (shown.atTop) scroll.scrollTo(0);
      // The end stays the end, never on a block list: its end grows as blocks arrive (infinite-scroll.md).
      else if (shown.atEnd && anchorNext === 'rows' && !rows.want) scroll.scrollTo(mapper.maxLogical);
      else if (shown.key !== null) {
        const at = d.indexOf(shown.key);
        // The distance into it, at most its new height (a top detail that shrank).
        if (at !== -1) scroll.scrollTo(layout.offsetOf(at) + Math.min(shown.delta, layout.heightOf(at)));
        // Hidden by a closing above the view: its nearest shown ancestor at the top, just under its own
        // pinned ancestors (tree-view.md, WCAG 2.4.11), as a scroll into view puts it.
        else if (anchorNext === 'expand') {
          const up = shownAncestor(shown.key, d);
          const ui = up === null ? -1 : d.indexOf(up);
          if (ui !== -1) scroll.scrollTo(Math.max(0, layout.offsetOf(ui) - (g.insetFor?.(ui) ?? 0)));
        }
      }
    }
    anchorNext = null;
    const centerView = Math.max(0, box.inline - L.start.width - extra - L.end.width);
    const w = windowAt(layout, L.center.widths, scroll.logicalTop, scroll.physicalTop, box.scrollInline, { block, inline: centerView }, {
      // At rest a couple of rows (the body's node budget); more while scrolling fast.
      overscanRows: settings.overscan?.rows ?? overscanRows(g.now() - g.scrolledAt < 150 ? g.speed : 0, h, { min: OVERSCAN_ROWS, max: 40 }),
      overscanCols: settings.overscan?.cols ?? OVERSCAN_COLS,
    });

    // Before anything of the rows moves (the layer included), and before the attributes count the header rows: what a feature reads of the old places.
    for (const f of g.features) f.beforeRows?.();

    // ---- grid attributes ----
    setAttr(el.root, 'data-density', settings.density ?? 'comfortable');
    setAttr(el.root, 'data-headers', (settings.headers != 'shown' && settings.headers) || null);
    // `focusVisible: 'keyboard'` (presentation-settings.md 48): the last gesture, noted by the keys' router; `keys` at first.
    setAttr(el.root, 'data-dzg-ring', settings.focusVisible == 'keyboard' ? el.root.getAttribute('data-dzg-ring') ?? 'keys' : null);
    const H = g.headerHeight();
    for (const [v, px] of [['--dzg-row-height', h], ['--dzg-header-height', H]] as const) if (el.root.style.getPropertyValue(v) !== `${px}px`) el.root.style.setProperty(v, `${px}px`);
    // Every header row counts: the group rows, the column headers and those the features add; the pinned rows too (step
    // 8b-1): the body's rows are numbered after the top ones.
    const pins = g.pins ?? [0, 0];
    const headerRows = g.bands.length + 1 + g.headerRows.length + pins[0];
    // A block list whose length is not known yet: -1 (ARIA 1.2, infinite-scroll.md).
    setAttr(el.viewport, 'aria-rowcount', String(rows.want && rows.counts.filtered === null ? -1 : d.count + headerRows + pins[1]));
    setAttr(el.viewport, 'aria-colcount', String(visible.length + (check ? 1 : 0) + (lead ? 1 : 0)));
    const mode = settings.selection?.mode ?? 'none';
    // Blocks of cells (`@dzgrid/dom/range`, `g.multi`) are a multiple selection whatever the rows' mode.
    setAttr(el.viewport, 'aria-multiselectable', mode === 'multi' || g.multi ? 'true' : null);
    setAttr(el.viewport, 'aria-label', settings.label ?? g.msg('grid.label'));
    const loading = settings.overlay === 'loading' || rows.status.phase === 'loading';
    setAttr(el.viewport, 'aria-busy', loading || settings.busy ? 'true' : null);
    // Rows kept while the next ones load: shown, marked stale.
    setAttr(el.root, 'data-stale', loading && d.count ? '' : null);
    setPx(el.body, 'block-size', mapper.physicalHeight);
    setPx(el.body, 'inline-size', L.totalWidth + extra);
    setAttr(el.root, 'data-motion', settings.motion === false ? 'off' : null);
    // Content scrolled under a pinned part (presentation-settings.md 6): the theme's shadow at its edge.
    setAttr(el.root, 'data-under-start', L.start.width + extra && box.scrollInline > 0 ? '' : null);
    setAttr(el.root, 'data-under-end', L.end.width && box.scrollInline + box.inline < L.totalWidth + extra - 1 ? '' : null);
    setPx(el.layer, 'inset-block-start', w.placement.layerTop);

    const ciKey = columns.version * 4 + (check ? 1 : 0) + (lead ? 2 : 0);
    if (colIndexOf.version !== ciKey) colIndexOf = { version: ciKey, index: new Map(visible.map((c, i) => [c.id, i + 1 + (check ? 1 : 0) + (lead ? 1 : 0)])) };
    const index = colIndexOf.index;
    const colIndex = (id: string) => index.get(id) ?? 0;
    const focus = kernel.focus;
    const focusCenter = focus ? L.center.columns.findIndex((c) => c.id === focus.column) : -1;
    const sort = kernel.query.sort;
    g.partBase = { ctx, dir, doc: g.doc, msg: partMsg, announce, context };
    const headerHeight = headerRenderer.render({
      layout: L, cols: w.cols, height: H, rowHeight: h, groupHeight: g.groupHeight(), colIndex,
      decorate: (col, cell) => {
        let label = decorateHeader(g, col, cell, sort);
        let keys = '';
        for (const f of g.features) (label = f.decorateHeader?.(col, cell, label) ?? label), (keys += ` ${f.shortcuts?.(col) ?? ''}`);
        setAttr(cell, 'aria-label', label);
        // Every feature's keys, once each, in one order whatever the features' (column-menu.md 5).
        setAttr(cell, 'aria-keyshortcuts', [...new Set(keys.split(' ').filter(Boolean))].sort().join(' ') || null);
      }, content: g.slots?.header,
      keep: focus?.kind === 'header' ? { center: focusCenter, level: focus.level ?? 0 } : null,
      check, lead, selectAll: mode === 'multi', extra: g.headerRows, bands: g.bands,
    });
    // A header of another height (`headerHeight` live, density.md « Header height » 6): this paint read the view and the
    // header's place before it changed; one more reads them after (the body's view, the pinned rows' offset).
    if (headerHeight !== lastHead) lastHead >= 0 && g.schedule(), (lastHead = headerHeight);
    // Hidden headers (hidden-headers.md 1–4): out of the flow and clipped to nothing, written on the rows (nothing for a CSP;
    // still read by screen readers), unless the focus is in them.
    // `'none'` (8): never shown, even focused.
    const hide = settings.headers == 'none' || (settings.headers == 'hidden' && !el.header.contains(root.activeElement));
    for (const r of el.header.children) if (r.classList.contains('dzg-hrow')) Object.assign((r as HTMLElement).style, { position: hide ? 'absolute' : '', clipPath: hide ? 'inset(50%)' : '' });
    if (headerRenderer.checkName) {
      const text = g.msg('selection.column');
      if (headerRenderer.checkName.textContent !== text) headerRenderer.checkName.textContent = text;
    }
    if (headerRenderer.checkBox) {
      const state = kernel.headerState;
      setAttr(headerRenderer.checkBox, 'aria-checked', state === 'all' ? 'true' : state === 'some' ? 'mixed' : 'false');
      setAttr(headerRenderer.checkBox, 'aria-label', g.msg('selection.all'));
    }

    const wanted: number[] = [];
    if (w.rows) for (let i = w.rows.first; i <= w.rows.last; i++) wanted.push(i);
    const base = w.placement.base;
    const spans = g.spans;
    // Some visible column editable (a locked one too: its cells say read-only): the cells say which are not (editing.md 3).
    const any = visible.some((c) => c.def.editable);
    setAttr(el.viewport, 'aria-readonly', any ? null : 'true');
    const frame: Frame<T> = {
      displayed: d, layout: L, cols: w.cols, ctx, epoch, spans,
      rowTop: (i) => layout.offsetOf(d.index(i)!) - base,
      rowHeight: (i) => layout.heightOf(d.index(i)!),
      rowHeader: visible[0]?.id ?? null, colIndex,
      rowAttrs: (key, row) => setAttr(row, 'aria-selected', mode === 'none' || !isDataKey(key) ? null : isSelected(kernel.selection, key) ? 'true' : 'false'),
      check, lead, search, dir, headerRows, partFor, report: g.report,
      partBase: g.partBase,
      focusRow: focus?.kind === 'cell' ? focus.row : null, focusCenter,
      focusColumn: focus?.kind === 'cell' ? focus.column : null, partRev: messagesRev, view: box.inline, rowClass,
      read: g.edit?.read, ro: any ? (key, c) => !kernel.editable(key, c) : null, active: g.editor,
    };
    // Kept mounted out of the window: the focused row first (never moved), then the anchors of tall cells.
    const retained: RowKey[] = focus?.kind === 'cell' ? [focus.row] : [];
    if (spans && w.rows) retained.push(...spans.anchors(w.rows.first, w.rows.last));
    rowRenderer.render(frame, wanted, retained);
    if (rows.want) {
      // A block list (infinite-scroll.md): a row not arrived says « Loading… », busy; a failed one the error, the first shown with Retry.
      let first = -1;
      retry ??= retryButton(g, 'dzg-retry');
      retry.textContent = g.msg('grid.retry');
      for (const [k, v] of rowRenderer.mounted) {
        const i = d.indexOf(k);
        const n = i < 0 ? null : d.nodeAt(i as DisplayIndex);
        const l = n?.kind === 'loading' ? n : null;
        const c = l && frame.rowHeader ? v.cells.get(frame.rowHeader) : null;
        setAttr(v.el, 'aria-busy', l && !l.failed ? 'true' : null);
        if (c) c.text.data = g.msg(l!.failed ? 'grid.error' : 'grid.loading');
        if (c && l!.failed && (first < 0 || i < first)) (first = i), c.el.append(retry);
      }
      if (first < 0) retry.remove();
      if (w.rows) rows.want(w.rows.first, w.rows.last, focus?.kind === 'cell' && d.indexOf(focus.row) >= 0 ? [d.indexOf(focus.row)] : []);
    }
    // A tooltip whose anchor left the page (its column hidden), or whose pooled cell now shows
    // another row or new data (a sort, a filter, an update): hidden, its text would be stale.
    const tipAt = g.tip.anchor;
    const tipRow = tipAt?.closest('.dzg-row');
    const wt = g.tip.waiting;
    const wr = wt?.anchor.closest('.dzg-row');
    const wk = wr && rowRenderer.keyOf(wr);
    // One waiting for its delay on a cell that now shows another row: dropped too (audit L2).
    if (wt && (!wt.anchor.isConnected || wt.row !== (wk ? rows.row(wk)?.data : null))) g.tip.drop();
    // A failed save's reason once the cell is no longer failed (saved, undone, its source changed: step 7) too.
    const tipKey = tipRow && rowRenderer.keyOf(tipRow);
    if (tipAt && (!tipAt.isConnected || g.tip.row !== (tipKey ? rows.row(tipKey)?.data : null))) g.tip.hide();
    // A cell that became failed, or stopped being (step 7, review 1): its tooltip asked again (the reason or the column's).
    else if (tipKey && !!g.edit?.tip?.(tipKey, tipAt!.dataset['col']!) !== g.tip.said) g.retip(tipAt!);
    for (const h of g.features) h.afterRows?.(frame as Frame<unknown>);
    after.rovingStop(d, visible);
    shown = see(d, h, layout);
    // The focused cell or header moved to another pinned segment (a move blurs, unseen): given back.
    if (held && focus && !g.pendingFocus && !el.viewport.contains(root.activeElement)) g.pendingFocus = focus.kind === 'cell' ? focus : { header: focus.column, level: focus.level ?? 0 };
    const pending = g.pendingFocus;
    if (pending) {
      const target = 'header' in pending ? headerRenderer.cell(pending.header, pending.level ?? 0) : rowRenderer.cell(pending.row, pending.column);
      if (target) {
        g.pendingFocus = null;
        focusShown(target);
      }
    }
    paintOverlay(d.count, headerHeight);
    // Once, the first time rows are on screen (a host waiting to measure or to focus).
    if (!firstData && d.count > 0) {
      firstData = true;
      emit(kernel, { type: 'firstDataRendered', source: 'data' });
    }
  }

  return {
    paint,
    rowsChanged: (kind = 'rows') => { if (anchorNext !== 'rows') anchorNext = kind; },
    get paints() { return paints; },
  };
}
