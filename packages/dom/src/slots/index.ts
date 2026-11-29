import { makeQuery } from '@dzgrid/core';
import { cellKeys, mounted, type Mounted } from '@dzgrid/dom/internal';
import type { GridContext } from '../context.js';
import type { FeatureHandle, GridFeature, SlotDrivers } from '../features.js';
import type { Part, SlotContext } from '../part.js';
import { resolver } from './resolve.js';

/**
 * `slots()`: a host's parts draw the column headers' labels, the overlay, the busy mark (1.4.0) and the tooltip in
 * place of the grid's own (docs/behaviors/parts.md, step 11). The grid keeps the rest: the
 * header's role, sort state, mark, grip and click; the overlay's place and retry button; the
 * tooltip's element, timing, Escape and placement.
 *
 * ```ts
 * import { slots } from '@dzgrid/dom/slots';
 * createGrid(host, { parts: { header: definePart('header', myHeader) }, features: [slots()], … });
 * ```
 */
export function slots(): GridFeature {
  return { id: 'slots', setup };
}

function setup(g: GridContext<unknown>): FeatureHandle {
  const partFor = resolver(g);
  const heads = new Map<string, Mounted<SlotContext['header']>>();
  const overlay = mounted<SlotContext['overlay']>(g);
  const tip = mounted<SlotContext['tooltip']>(g);
  // The busy mark (1.4.0, overlays.md « The busy part »): in the base's host, mounted at the first show, then kept; a part
  // that threw is not tried again until the registry gives another (a poll would report it every cycle).
  const busy = mounted<SlotContext['busy']>(g);
  let cur: unknown = null, broken: unknown = null;
  const send = (cmd: Parameters<typeof g.kernel.dispatch>[0]) => g.kernel.dispatch(cmd, 'user');
  // What the retry button does (render/overlay.ts).
  const retry = (): void => {
    send({ type: 'rows.refresh' });
    g.restoreFocus();
    g.live.announce(g.msg('announce.loading'));
  };
  // One command, so a server is asked once; the sort is kept.
  const clearFilters = (): void => void send({ type: 'query.set', query: makeQuery({ sort: g.kernel.query.sort }) });
  // The column filter a header part drives (step 21): the filters feature's, when it is there.
  const seam = () => g.features.find((h) => h.filter)?.filter;
  // A header holding a control (step 21): one tab stop for the grid (the part's controls only while
  // the focus is in them), Enter or F2 in (Enter sorts when the part takes no focus), Escape out.
  // The grid's sort button beside the part (`sortMark: 'always'`, presentation-settings.md 49) goes with them.
  const tab = (cell: HTMLElement, i: number): void => {
    for (const c of cell.querySelectorAll<HTMLElement>('.dzg-hlabel :is(input,button,select,textarea,a[href],[tabindex]),:scope>button.dzg-sort')) c.tabIndex = i;
  };
  cellKeys(g, '.dzg-hcell:not(.dzg-hextra):not(.dzg-hgroup)', (cell) => {
    const id = cell.dataset['col']!;
    const m = heads.get(id);
    return m?.host && cell.contains(m.host) ? { focus: m.focus, flush: () => seam()?.flush(id) } : null;
  }, tab, true);

  const drivers: SlotDrivers = {
    header(col, label) {
      const part = partFor('header', col) as Part<SlotContext['header']> | null;
      let m = heads.get(col.id);
      if (!m) {
        if (!part) return false;
        heads.set(col.id, (m = mounted(g)));
      }
      const sort = g.kernel.query.sort;
      const at = sort.findIndex((s) => s.column === col.id);
      const drew = m.set(label, part, {
        column: col, label: col.def.header ?? col.id, sort: sort[at] ?? null, sortIndex: at < 0 ? null : at,
        toggleSort: (multi) => void send({ type: 'sort.toggle', column: col.id, multi }),
        filter: seam()?.edits(col, label) ?? null,
      });
      // A part's label takes the cell's room, whatever the alignment (presentation-settings.md 46): grown by its own
      // style (with or without a sheet); the layouts' spacer before the buttons stays out beside it (`[style*=flex-grow]`).
      label.style.flexGrow = drew ? '1' : '';
      const cell = label.closest<HTMLElement>('.dzg-hcell');
      const now = (label.getRootNode() as Document).activeElement;
      if (cell && (now === cell || !cell.contains(now))) tab(cell, -1);
      return drew;
    },
    overlay(state) {
      if (!state) {
        overlay.clear();
        return false;
      }
      const p = g.parts()['overlay'];
      return overlay.set(g.el.overlay, p?.slot === 'overlay' ? (p.part as Part<SlotContext['overlay']>) : null, {
        phase: state === 'noRows' ? 'empty' : state === 'noMatches' ? 'no-match' : state,
        // A server's failure, under the error overlay only (a host's overlay may have none).
        failure: state === 'error' ? (g.rows.status as { failure?: unknown }).failure ?? null : null,
        retry, clearFilters,
      });
    },
    busy(active, host, still) {
      const p = g.parts()['busy'];
      const part = p?.slot === 'busy' && p.part !== broken ? (p.part as Part<SlotContext['busy']>) : null;
      // Another part, or none: the one mounted goes; the next show mounts the new one.
      if (part !== cur) busy.clear(), (cur = null);
      if (!part || (!cur && !active)) return false;
      return busy.set(host(), part, { active, reducedMotion: still() }) ? !!(cur = part) : !(broken = part);
    },
    tooltip(t) {
      // Mounted at show, destroyed at hide: a hidden tooltip keeps no row; another anchor mounts afresh.
      tip.clear();
      // A feature's own tooltip (no column: a header button's name) and cleaned HTML stay the grid's words or nodes.
      return !!t?.col && !t.node && tip.set(g.el.tooltip, partFor('tooltip', t.col) as Part<SlotContext['tooltip']> | null, { text: t.text, value: t.value, row: t.row ?? null, column: t.col });
    },
  };

  return {
    slots: drivers,
    // A header that left the column window (or the page) takes its part with it.
    afterRows() {
      for (const [id, m] of heads) {
        if (m.host && g.el.header.contains(m.host)) continue;
        // Its pending filter edit applied first (step 21).
        seam()?.flush(id);
        m.clear();
        heads.delete(id);
      }
    },
    destroy() {
      for (const m of heads.values()) m.clear();
      heads.clear();
      overlay.clear();
      busy.clear();
      tip.clear();
    },
  };
}
