import { Component, createElement, type ComponentType, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { ColumnDef, ColumnGroupDef, ColumnOrGroup, GridKernel } from '@dzgrid/core';
import { emit } from '@dzgrid/core/internal';
import type { SlotContext, SlotPart } from '@dzgrid/dom';
import type { CellInput } from '@dzgrid/dom/editors';

export type WiredSlot = keyof SlotContext;

/** What a React part receives in its one prop, `cell` (react.md 16): its slot's context, and the wrapper's three hooks. */
export type DzPartContext<S extends WiredSlot = 'cell'> = SlotContext[S] & {
  /** Sends a grid event as the user: `cellAction { column, key, name, detail }` from a cell, `partAction` from any other slot. */
  emit(name: string, detail?: unknown): void;
  /** What the grid's « take the focus » runs (Enter, F2 on an editor); without it, the first tabbable element inside. */
  focuses(fn: () => boolean): void;
} & (S extends 'editor'
    ? {
        /** What Enter, Tab and a click elsewhere keep: the latest function given wins; none, a blur keeps nothing. */
        reads(fn: () => CellInput | undefined): void;
      }
    : unknown);

/** A React part's props: the context in `cell` (not spread: the context has a `key`, a name React keeps). */
export interface DzPartProps<S extends WiredSlot = 'cell'> {
  readonly cell: DzPartContext<S>;
}

/** A React component drawing a slot. */
export type DzPartComponent<S extends WiredSlot = 'cell'> = ComponentType<DzPartProps<S>>;

/** A registry entry made by `reactPart`: what `<DzGrid>` binds to itself. */
export const MARKS = new WeakMap<object, ComponentType<any>>();

/**
 * A React component as a part, registered by name like `definePart`'s (react.md 15):
 * `parts={{ status: reactPart('cell', Status) }}` and `ui: { cell: 'status' }`. Only `<DzGrid>` mounts it: in a plain
 * `createGrid` its mount throws (the grid reports it). Import-safe on a server.
 */
export function reactPart<S extends WiredSlot>(slot: S, component: DzPartComponent<S>): SlotPart<S> {
  const entry: SlotPart<S> = {
    slot,
    part: {
      mount() {
        throw new Error('reactPart: needs <DzGrid>');
      },
    },
  };
  MARKS.set(entry, component);
  return entry;
}

/** A column's `ui` in `<DzGrid columns>`: a part's name, or the React component itself. */
export type DzColumnUi<T, V = unknown> = Omit<NonNullable<ColumnDef<T, V>['ui']>, 'cell' | 'header' | 'tooltip'> & {
  readonly cell?: string | DzPartComponent<'cell'>;
  readonly header?: string | DzPartComponent<'header'>;
  readonly tooltip?: string | DzPartComponent<'tooltip'>;
};
/** A column of `<DzGrid columns>`: the core's, its `ui` slots taking a component too. */
export type DzColumnDef<T, V = unknown> = Omit<ColumnDef<T, V>, 'ui'> & { readonly ui?: DzColumnUi<T, V> };
/** A group of `<DzGrid columns>`, its children the wrapper's columns. */
export type DzColumnGroup<T> = Omit<ColumnGroupDef<T>, 'children'> & { readonly children: readonly DzColumnOrGroup<T>[] };
export type DzColumnOrGroup<T> = DzColumnDef<T, any> | DzColumnGroup<T>;
/** What `<DzGrid columns>` takes: every `ColumnOrGroup<T>` is one. */
export type DzColumns<T> = readonly DzColumnOrGroup<T>[];

/** A function or a `memo` / `forwardRef` / `lazy` object: a component, not a part's name. */
const isComponent = (x: unknown): x is ComponentType<any> => typeof x === 'function' || (typeof x === 'object' && x !== null && '$$typeof' in x);

let made = 0;
const ids = new WeakMap<object, number>();
/** One registry entry per component and slot, made once: a grid binds it once (second review: no module-wide list). */
const entries = new WeakMap<object, Partial<Record<WiredSlot, SlotPart>>>();
const entryOf = (s: WiredSlot, x: ComponentType<any>): SlotPart => {
  let m = entries.get(x);
  if (!m) entries.set(x, (m = {}));
  return (m[s] ??= reactPart(s, x) as SlotPart);
};
/** The columns with names, and the parts those names stand for: this grid's own, released with its columns. */
export interface Named<T> {
  readonly cols: readonly ColumnOrGroup<T>[] | undefined;
  readonly own: Readonly<Record<string, SlotPart>>;
}
const NONE_OWN: Readonly<Record<string, SlotPart>> = Object.freeze({});
const memo = new WeakMap<object, Named<any>>();

const walk = (list: readonly any[], own: Record<string, SlotPart>): any[] =>
  list.map((c) => {
    if (c?.children) return { ...c, children: walk(c.children, own) };
    let ui: any;
    for (const s of ['cell', 'header', 'tooltip'] as const) {
      const x = c?.ui?.[s];
      if (!isComponent(x)) continue;
      if (!ids.has(x)) ids.set(x, ++made);
      const n = `dzg-react-${s}-${ids.get(x)}`;
      own[n] = entryOf(s, x);
      (ui ??= { ...c.ui })[s] = n;
    }
    return ui ? { ...c, ui } : c;
  });

/** The columns with a name in place of each component (the grid takes strings); the same answer for the same array. */
export const named = <T>(cols: readonly DzColumnOrGroup<T>[] | undefined): Named<T> => {
  if (!Array.isArray(cols)) return { cols: cols as undefined, own: NONE_OWN };
  let m = memo.get(cols);
  if (!m) {
    const own: Record<string, SlotPart> = {};
    const out = walk(cols, own);
    memo.set(cols, (m = { cols: out, own: Object.keys(own).length ? own : NONE_OWN }));
  }
  return m;
};

/** One mounted part: where it draws, what, with which context. */
interface Item {
  readonly box: HTMLElement;
  readonly component: ComponentType<any>;
  cell: object;
  /** Its portal, made again only when its context changes: React skips the parts a pass did not touch (second review). */
  node: ReactNode;
}

/**
 * One grid's portals (react.md 17–18): the parts mounted, rendered by `<DzGrid>` as portals. A change made outside
 * React's own work is rendered at once (`flushSync`); during the wrapper's own commit (`busy`), in that commit.
 */
export class Portals {
  readonly items = new Map<number, Item>();
  #next = 0;
  /** > 0 while `<DzGrid>` makes or updates its grid inside React's commit. */
  busy = 0;
  /** Set by the rendering component while it is mounted. */
  render: (() => void) | null = null;
  /** Components already reported as throwing (once each). */
  readonly failed = new WeakSet<object>();

  add(box: HTMLElement, component: ComponentType<any>, cell: object): number {
    const id = ++this.#next;
    const it: Item = { box, component, cell, node: null };
    it.node = this.#node(id, it);
    this.items.set(id, it);
    this.#changed();
    return id;
  }
  set(id: number, cell: object): void {
    const it = this.items.get(id);
    if (!it) return;
    it.cell = cell;
    it.node = this.#node(id, it);
    this.#changed();
  }
  #node(id: number, it: Item): ReactNode {
    return createPortal(createElement(Fence, { portals: this, component: it.component, cell: it.cell }, createElement(it.component, { cell: it.cell })), it.box, String(id));
  }
  drop(id: number): void {
    if (this.items.delete(id)) this.#changed();
  }
  #changed(): void {
    const r = this.render;
    if (!r) return;
    if (this.busy) return r();
    try {
      flushSync(r);
    } catch {
      // Inside someone else's render or commit: React refuses to flush; rendered with that work instead.
      r();
    }
  }
}

/** The first tabbable element, as Angular's fallback. */
const TABBABLE = 'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"]),[contenteditable="true"]'
  .split(',')
  .map((q) => `${q}:not(:disabled):not([type=hidden])`)
  .join();

/** A part's component as a part of one grid: a box in the slot's element, a portal into it, rebound in place. */
export function boundPart<S extends WiredSlot>(portals: Portals, slot: S, component: ComponentType<any>, kernel: () => GridKernel<any, any> | null): SlotPart<S> {
  return {
    slot,
    part: {
      mount(host, c) {
        let cur: SlotContext[WiredSlot] = c;
        let read: (() => CellInput | undefined) | undefined;
        let focus: (() => boolean) | undefined;
        const send = (name: string, detail?: unknown): void => {
          const k = kernel();
          const column = (cur as { column?: { id: string } }).column?.id ?? null;
          if (k) emit(k, slot === 'cell' ? { type: 'cellAction', source: 'user', column: column!, key: (cur as SlotContext['cell']).key, name, detail } : { type: 'partAction', source: 'user', slot, column, name, detail });
        };
        const reads = (f: typeof read): void => void (read = f);
        const focuses = (f: typeof focus): void => void (focus = f);
        const ctx = (x: SlotContext[WiredSlot]): object => ({ ...x, emit: send, reads, focuses });
        const box = host.ownerDocument.createElement('div');
        box.style.display = 'contents';
        host.append(box);
        const id = portals.add(box, component, ctx(c));
        return {
          update(n: SlotContext[S]) {
            cur = n;
            portals.set(id, ctx(n));
          },
          destroy() {
            portals.drop(id);
            box.remove();
          },
          read: () => read?.(),
          focus: () => {
            if (focus) return focus();
            const t = box.querySelector<HTMLElement>(TABBABLE);
            return t ? (t.focus(), true) : false;
          },
        };
      },
    },
  };
}

/** One part's error boundary (react.md 20): the part alone empties, reported once per component as the grid reports a part's. */
class Fence extends Component<{ readonly portals: Portals; readonly component: object; readonly cell: object; readonly children?: ReactNode }, { failed: boolean; cell: object | null }> {
  override state: { failed: boolean; cell: object | null } = { failed: false, cell: null };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  /** A pooled cell rebound (a new context): tried again — a throw on one row never empties the rows after it (review 2026-12-01). */
  static getDerivedStateFromProps(p: { readonly cell: object }, s: { cell: object | null }): { failed: boolean; cell: object } | null {
    return p.cell === s.cell ? null : { failed: false, cell: p.cell };
  }
  override componentDidCatch(err: unknown): void {
    const p = this.props.portals;
    if (p.failed.has(this.props.component)) return;
    p.failed.add(this.props.component);
    const w = globalThis as { reportError?: (e: unknown) => void };
    if (w.reportError) w.reportError(err);
    else setTimeout(() => { throw err; }, 0);
  }
  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/** The portals of one grid, as React children of `<DzGrid>` (so the app's contexts reach them). */
export function portalsOf(p: Portals): ReactNode[] {
  const out: ReactNode[] = [];
  for (const it of p.items.values()) out.push(it.node);
  return out;
}
