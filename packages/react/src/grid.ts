import { Fragment, createElement, forwardRef, useContext, useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, type CSSProperties, type ReactNode, type Ref } from 'react';
import type { FilterExpression, FilterModel, GridEvent, GridKernel, Problem, Query, RowIdInput, RowKey, RowModel, SelectionState } from '@dzgrid/core';
import { advancedOf, problem, setAdvanced, withAdvanced } from '@dzgrid/core';
import { canonical, emit, isDataKey } from '@dzgrid/core/internal';
import type { SaveHandler } from '@dzgrid/core/edit';
import type { GridState } from '@dzgrid/core/state';
import { detailConflicts } from '@dzgrid/core/detail';
import { UPDATE_POLICY, createGrid, type GridFeature, type GridInstance, type GridMessages, type GridSettings, type SlotContext, type SlotPart } from '@dzgrid/dom';
import { DzGridHandle } from './handle.js';
import { MARKS, Portals, boundPart, named, portalsOf, type DzColumns } from './parts.js';
import { ConfigContext, HandleContext, type DzGridConfig } from './provider.js';
import { shadowedParts } from './shadow.js';

type S<T> = GridSettings<T>;
type Ev<T, K extends GridEvent<T>['type']> = Extract<GridEvent<T>, { type: K }>;

/** Each key optional and taking `undefined` (an app under `exactOptionalPropertyTypes` passes a value it may not have). */
type Opt<X> = { [K in keyof X]?: X[K] | undefined };

/** Every grid event as a prop `on` + its type (react.md 9): `onCellClicked`, `onSelectionChanged`… (`problems`: `onProblems`). */
export type DzGridEventProps<T> = {
  readonly [K in Exclude<GridEvent<T>['type'], 'problems'> as `on${Capitalize<K>}`]?: ((e: Ev<T, K>) => void) | undefined;
};

/** The settings as props: `createGrid`'s, `columns` taking components too (react.md 1). */
export type DzGridSettingsProps<T> = Readonly<Opt<Omit<S<T>, 'onEvent' | 'columns' | 'getRowId' | 'messages'>>> & {
  readonly columns: S<T>['columns'] | DzColumns<T>;
  /** Read when the grid is made (react.md 3): an arrow written inline is fine. */
  readonly getRowId: (row: T) => RowIdInput;
  /** Here or from `<DzGridProvider messages>`; until there are some, no grid (made when they come). */
  readonly messages?: GridMessages | undefined;
};

export type DzGridProps<T> = DzGridSettingsProps<T> &
  DzGridEventProps<T> & {
    /** Unset, the grid owns them; set, written as the host; the user's changes come back by their events (react.md 13). */
    readonly quick?: string | undefined;
    readonly filter?: FilterModel | undefined;
    /** The advanced filter's expression: the filter model's `''` entry; null removes it. */
    readonly advancedFilter?: FilterExpression | null | undefined;
    readonly selected?: SelectionState | undefined;
    /** The rows open (a tree's parents, details' masters). */
    readonly expanded?: ReadonlySet<RowKey> | undefined;
    /** The grouping columns (`grouping()` in `features`). */
    readonly groupBy?: readonly string[] | undefined;
    /** The layout to apply (`gridState()` in `features`); never applied when it equals the grid's own state. */
    readonly state?: GridState | null | undefined;
    /** The pinned rows (`pinnedRows()` in `features`): `[]` empties a side, an omitted side stays. */
    readonly pinnedRows?: { readonly top?: readonly T[]; readonly bottom?: readonly T[] } | undefined;
    /** The app's save (`edit()` in `features`): once set, each value is the grid's save. */
    readonly save?: SaveHandler<T> | undefined;
    /** The floating filter row (`filters()`), written only when this prop changes. */
    readonly floatingFilters?: boolean | undefined;
    /** In a detail panel's part, the panel's context: Escape goes back to its cell (react.md 21). */
    readonly nested?: SlotContext['detail'] | undefined;
    readonly nestedArrows?: 'rows' | undefined;
    readonly nestedInlineScroll?: 'master' | undefined;
    readonly onAdvancedFilterChange?: ((expr: FilterExpression | null) => void) | undefined;
    readonly onExpandedChange?: ((open: ReadonlySet<RowKey>) => void) | undefined;
    readonly onProblems?: ((problems: readonly Problem[]) => void) | undefined;
    readonly onGridEvent?: ((e: GridEvent<T>) => void) | undefined;
    /** The handle, once the grid is made, before the events of its making. */
    readonly onGridReady?: ((handle: DzGridHandle<T>) => void) | undefined;
    readonly id?: string | undefined;
    readonly className?: string | undefined;
    readonly style?: CSSProperties | undefined;
  };

/** Every setting but `onEvent`, from the DOM layer's own list: a new setting reaches the wrapper by itself. */
const KEYS = Object.keys(UPDATE_POLICY).filter((k) => k !== 'onEvent') as (keyof S<unknown>)[];
const LIVE = new Set(KEYS.filter((k) => UPDATE_POLICY[k] === 'live'));
const INTL = ['locale', 'timeZone'] as const;
const fits = (k: (typeof INTL)[number], v: unknown): boolean => {
  if (v == null) return true;
  if (typeof v !== 'string') return false;
  try {
    return k === 'locale' ? (Intl.getCanonicalLocales(v), true) : (new Intl.DateTimeFormat('en', { timeZone: v }), true);
  } catch {
    return false;
  }
};
const NONE = { filter: {}, quick: '' } as Query;
const sameSet = (a: ReadonlySet<unknown>, b: ReadonlySet<unknown>): boolean => a.size === b.size && [...a].every((k) => b.has(k));
const sameSelection = (a: SelectionState, b: SelectionState): boolean => a.mode === b.mode && sameSet(a.keys, b.keys);
const handlerOf = (type: string): string => 'on' + type[0]!.toUpperCase() + type.slice(1);
/** The props written as the host when one of them changes (Angular's models' effect). */
const MODELS = ['quick', 'filter', 'advancedFilter', 'selected', 'expanded'] as const;

/** One `<DzGrid>`'s life, apart from React so the rules read as Angular's (`grid.ts` of `@dzgrid/angular`). */
class Life<T> {
  props!: DzGridProps<T>;
  config: DzGridConfig = {};
  readonly handle = new DzGridHandle<T>();
  readonly portals = new Portals();
  constructor() {
    this.handle._hold = this.portals;
  }
  grid: GridInstance<T, RowModel<T>> | null = null;
  k: GridKernel<T, RowModel<T>> | null = null;
  #el: HTMLElement | null = null;
  #cfg: DzGridConfig | null = null;
  #last: Record<string, unknown> = {};
  /** The props seen at the last commit: a model, `state`, `save`… written only when its own prop changed. */
  #prev: Partial<DzGridProps<T>> = {};
  #early: GridEvent<T>[] | null = null;
  #bound = new WeakMap<object, SlotPart>();
  #reg?: { key: readonly unknown[]; parts: Record<string, SlotPart> };
  #told = new Set<string>();
  #bad: Partial<Record<(typeof INTL)[number], unknown>> = {};
  #saves = false;
  #st: string | undefined;
  #sn: string | undefined;
  /** The `expanded` model's value (the host's last, or the one told): Angular's model signal. */
  #model: ReadonlySet<RowKey> | undefined;
  #seen: ReadonlySet<RowKey> | undefined;
  #pend = new Set<RowKey>();
  #closed = new Set<RowKey>();
  #unnest?: (() => void) | undefined;

  /** The registry: the components named in `columns`, the provider's, `parts`; React entries bound to this grid. */
  #registry(own: Readonly<Record<string, SlotPart>>): Record<string, SlotPart> {
    const key = [this.config.parts, this.props.parts, own];
    if (this.#reg && key.every((x, i) => Object.is(x, this.#reg!.key[i]))) return this.#reg.parts;
    const all: Record<string, SlotPart> = {};
    for (const r of [own, this.config.parts ?? {}, this.props.parts ?? {}]) {
      for (const n in r) {
        const e = r[n]!;
        const m = MARKS.get(e);
        let b = m && this.#bound.get(e);
        if (m && !b) this.#bound.set(e, (b = boundPart(this.portals, e.slot, m, () => this.k)));
        all[n] = b ?? e;
      }
    }
    this.#reg = { key, parts: all };
    return all;
  }

  #settings(): Record<string, unknown> {
    const p = this.props as Record<string, unknown>;
    const d = (this.config.defaults ?? {}) as Record<string, unknown>;
    const s: Record<string, unknown> = {};
    for (const k of KEYS) s[k] = p[k] ?? d[k];
    // The columns first: the components they name join the registry read just after.
    const { cols: columns, own } = named(this.props.columns as DzColumns<T>);
    for (const k of INTL) if (!fits(k, s[k])) s[k] = undefined;
    s['messages'] = this.props.messages ?? this.config.messages ?? this.#last['messages'];
    s['parts'] = this.#registry(own);
    s['columns'] = columns;
    // `rows` back to undefined (a refetch) shows no rows; the grid would keep the old ones (second review).
    if (s['rows'] === undefined && this.#last['rows'] !== undefined && s['source'] === undefined) s['rows'] = [];
    return s;
  }

  /** After each commit: the grid made (once there are messages), else the live settings that changed sent, then the models. */
  commit(el: HTMLElement): void {
    // A pass of the portals alone (a part mounted or rebound): nothing of the grid's changed (second review).
    if (this.grid && this.props === this.#prev && this.config === this.#cfg && el === this.#el) return;
    this.#cfg = this.config;
    this.#el = el;
    const p = this.props;
    const prev = this.#prev;
    this.#prev = p;
    this.portals.busy++;
    try {
      if (!this.grid) return this.#create(el);
      const s = this.#settings();
      const patch: Record<string, unknown> = {};
      let any = false;
      for (const k in s) if (LIVE.has(k as keyof S<T>) && !Object.is(s[k], this.#last[k])) (patch[k] = s[k]), (any = true);
      this.#last = { ...this.#last, ...patch };
      if (any) {
        try {
          this.grid.update(patch as Partial<S<T>>);
        } catch {
          emit(this.grid.kernel, { type: 'problems', source: 'host', problems: [problem('invalid-setting', 'error', 'update', 'refused')] });
        }
      }
      this.#intl();
      this.#tell();
      const k = this.k!;
      if (!Object.is(p.expanded, prev.expanded) && p.expanded) this.#model = p.expanded;
      // Each model written when its own prop changed (review 2026-12-01: a new `quick` never puts back a stale `selected`).
      const changed = new Set(MODELS.filter((m) => !Object.is(p[m], prev[m])));
      if (changed.size) this.#write(k, changed);
      if (!Object.is(p.save, prev.save)) this.#save();
      if (!Object.is(p.state, prev.state)) this.#state();
      if (!Object.is(p.groupBy, prev.groupBy)) this.#group();
      if (!Object.is(p.pinnedRows, prev.pinnedRows)) this.#pinned();
      if (p.floatingFilters !== undefined && p.floatingFilters !== prev.floatingFilters) this.#floating(p.floatingFilters);
    } finally {
      this.portals.busy--;
    }
  }

  #create(el: HTMLElement): void {
    const s = this.#settings();
    if (!s['messages']) return;
    this.#last = s;
    const p = this.props;
    if (p.expanded) this.#model = p.expanded;
    const held = p.state != null;
    const early: GridFeature = { id: 'dzg-kernel', held, setup: (c) => (this.handle._attach((this.k = c.kernel as never)), { destroy() {} }) };
    const features = (s['features'] ?? []) as readonly GridFeature[];
    this.#early = [];
    const g = createGrid<T, RowModel<T>>(el, { ...(s as unknown as S<T>), features: [early, ...features], onEvent: (e) => this.#hear(e) }, this.config.env ?? {});
    this.grid = g;
    if (p.nested) this.#nest(g, el);
    this.handle._attach(g.kernel, g, features);
    if (held) this.#state(), g.kernel.rows.hold?.(() => {});
    this.#save();
    this.#write(g.kernel);
    this.#group();
    this.#pinned();
    if (p.floatingFilters !== undefined) this.#floating(p.floatingFilters);
    this.#intl();
    this.#tell();
    // The handle first, then the events of the making, in order; then, with no model, what the grid opened itself.
    this.props.onGridReady?.(this.handle);
    const told = this.#early;
    this.#early = null;
    for (const e of told) this.#hear(e);
    if (this.k && !this.#model) this.#open(this.k);
  }

  destroy(): void {
    this.#unnest?.();
    this.#unnest = undefined;
    // Nulled first: nothing the grid tells while it goes reaches the app (review 2026-12-01).
    const g = this.grid;
    this.grid = null;
    this.#early = null;
    g?.destroy();
    this.k = null;
    this.#model = this.#seen = undefined;
    this.#pend = new Set();
    this.#closed.clear();
    this.#bad = {};
    this.handle._attach(null);
    this.#last = {};
    this.#prev = {};
    this.#cfg = null;
    this.#early = null;
    this.#told.clear();
    this.#saves = false;
    this.#st = this.#sn = undefined;
  }

  #intl(): void {
    const k = this.k;
    if (!k) return;
    const told: Problem[] = [];
    const d = (this.config.defaults ?? {}) as Record<string, unknown>;
    for (const n of INTL) {
      const v = this.props[n] ?? d[n];
      if (fits(n, v)) delete this.#bad[n];
      else if (!Object.is(this.#bad[n], v)) (this.#bad[n] = v), told.push(problem('invalid-setting', 'warning', n, String(v)));
    }
    if (told.length) emit(k, { type: 'problems', source: 'host', problems: told });
  }

  /** The models written as the host (all at creation, else those whose prop changed), unless the grid holds them. */
  #write(k: GridKernel<T, RowModel<T>>, only?: ReadonlySet<string>): void {
    const p = this.props;
    const has = (m: string): boolean => !only || only.has(m);
    if (has('quick') && p.quick !== undefined && p.quick !== k.query.quick) k.dispatch({ type: 'quick.set', text: p.quick }, 'host');
    // `filter` and `advancedFilter` live in one model: either changed, both written in one go (Angular's rule).
    if (has('filter') || has('advancedFilter')) {
      const filter = p.filter;
      const adv = p.advancedFilter;
      const want = filter && adv !== undefined ? withAdvanced(filter, adv) : filter;
      if (want && canonical(want) !== canonical(k.query.filter)) k.dispatch({ type: 'filter.set', filter: want }, 'host');
      if (adv !== undefined && canonical(adv) !== canonical(advancedOf(k.query.filter))) setAdvanced(k, adv, 'host');
    }
    const selected = p.selected;
    if (has('selected') && selected && !sameSelection(selected, k.selection)) k.dispatch({ type: 'selection.set', selection: selected }, 'host');
    if (has('expanded')) this.#shut(k);
  }

  /** The `expanded` model written (Angular's `_shut`): what it lacks closed, what it adds and the pending keys opened. */
  #shut(k: GridKernel<T, RowModel<T>>): void {
    const open = this.#model;
    const now = k.expansion;
    if (!open) return;
    if (open !== this.#seen) (this.#seen = open), (this.#pend = new Set(open)), this.#closed.clear();
    const up = (x: RowKey | null | undefined): boolean => !!x && (this.#closed.has(x) || up(k.rows.displayed.parentOf?.(x)));
    const add = [...open, ...this.#pend].filter((x) => (!isDataKey(x) || k.rows.keeps(x)) && (!this.#pend.delete(x) || !up(x)) && !now.has(x));
    for (const [rows, expanded] of [[[...now].filter((x) => !open.has(x)), false], [add, true]] as const) if (rows.length) k.dispatch({ type: 'rows.expand', rows, expanded }, 'host');
  }

  /** The `expanded` model follows the grid's open rows (a copy), not under a tree's filter (Angular's `_open`). */
  #open(k: GridKernel<T, RowModel<T>>): void {
    const r = k.rows;
    if (!(r.displayed.levelAt && r.membershipOf(k.query) !== r.membershipOf(NONE)) && !sameSet(this.#model ?? new Set(), k.expansion)) {
      const set = new Set(k.expansion);
      this.#model = this.#seen = set;
      this.props.onExpandedChange?.(set);
    }
  }

  #miss(path: string, feature: string): void {
    if (this.k && !this.#told.has('\0' + path)) this.#told.add('\0' + path), emit(this.k, { type: 'problems', source: 'host', problems: [problem('missing-feature', 'warning', path, feature)] });
  }

  #save(): void {
    const v = this.props.save;
    if (!(this.#saves ||= v !== undefined)) return;
    const api = this.handle.edit();
    if (api) api.setSave(v);
    else this.#miss('save', 'edit');
  }

  #state(): void {
    const v = this.props.state;
    if (v == null) return;
    const api = this.handle._by<{ state(): GridState; setState(s: unknown): unknown }>('state');
    if (!api) return this.#miss('state', 'state');
    const c = canonical(v);
    const n = canonical(api.state());
    if (c !== n && (c !== this.#st || n !== this.#sn)) api.setState(v), (this.#st = c), (this.#sn = canonical(api.state()));
  }

  #group(): void {
    const by = this.props.groupBy;
    if (!by) return;
    const api = this.handle.grouping();
    if (!api) return this.#miss('groupBy', 'grouping');
    if (by.join('\0') !== api.by().join('\0')) api.setBy(by, { host: true });
  }

  #pinned(): void {
    const v = this.props.pinnedRows;
    if (!v) return;
    const api = this.handle._by<{ set(p: object): void }>('pinned-rows');
    if (api) api.set(v);
    else this.#miss('pinnedRows', 'pinned-rows');
  }

  #floating(on: boolean): void {
    for (const f of ((this.#last['features'] ?? []) as { floating?: { set(on: boolean): void } }[])) f.floating?.set(on);
  }

  #tell(): void {
    const k = this.k;
    const names = (r?: Readonly<Record<string, unknown>>) => Object.keys(r ?? {});
    const problems = shadowedParts(
      [
        { from: 'feature', names: ((this.#last['features'] ?? []) as GridFeature[]).flatMap((f) => names(f.parts)) },
        { from: 'provider', names: names(this.config.parts) },
        { from: 'parts', names: names(this.props.parts) },
      ],
      this.#told,
    );
    if (k && problems.length) emit(k, { type: 'problems', source: 'host', problems });
  }

  /** Inside a detail panel (`nested`): the depth told, Escape back to the panel, `adopt` (Angular's `_nest`). */
  #nest(g: GridInstance<T, RowModel<T>>, el: HTMLElement): void {
    const c = this.props.nested!;
    const told = detailConflicts(c.depth === undefined ? {} : { depth: c.depth });
    if (told.length) emit(g.kernel, { type: 'problems', source: 'host', problems: told });
    const arrows = this.props.nestedArrows;
    const inlineScroll = this.props.nestedInlineScroll;
    if (arrows || inlineScroll) this.#unnest = c.adopt?.(g, { ...(arrows && { arrows }), ...(inlineScroll && { inlineScroll }) });
    let tip = false;
    const peek = (): void => void (tip = el.querySelector<HTMLElement>(':scope > .dzg > .dzg-tooltip')?.hidden === false);
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !tip && (e.target as Element).closest('.dzg')?.parentElement === el) e.preventDefault(), this.props.nested?.leave?.();
    };
    el.addEventListener('keydown', peek, true);
    el.addEventListener('keydown', esc);
    const adopted = this.#unnest;
    // Taken off with the grid: a grid made again (strict mode) adds them once more (second review).
    this.#unnest = () => {
      adopted?.();
      el.removeEventListener('keydown', peek, true);
      el.removeEventListener('keydown', esc);
    };
  }

  #hear(e: GridEvent<T>): void {
    if (!this.grid && !this.#early) return;
    if (this.#early) return void this.#early.push(e);
    const p = this.props as Record<string, unknown>;
    this.props.onGridEvent?.(e);
    if (e.type === 'problems') this.props.onProblems?.(e.problems);
    else (p[handlerOf(e.type)] as ((e: GridEvent<T>) => void) | undefined)?.(e);
    const k = this.k;
    if (k && e.type === 'modelUpdated' && e.kind !== 'expand') this.#shut(k), this.#open(k);
    if (e.source === 'host') return;
    if (k && e.type === 'rowExpanded') {
      if (!e.expanded) for (const x of e.rows) this.#closed.add(x);
      this.#open(k);
    }
    if (e.type === 'filterChanged') {
      const adv = advancedOf(e.filter);
      if (canonical(adv) !== canonical(this.props.advancedFilter ?? null)) this.props.onAdvancedFilterChange?.(adv);
    }
  }

  /** The element the grid draws in, while drawn. */
  get el(): HTMLElement | null {
    return this.#el;
  }
}

/** `useLayoutEffect` in a browser; on a server React 18 warns about it, and nothing runs there anyway. */
const useCommit = typeof document === 'undefined' ? useEffect : useLayoutEffect;

function DzGridInner<T>(props: DzGridProps<T>, ref: Ref<DzGridHandle<T>>): ReactNode {
  const config = useContext(ConfigContext);
  const el = useRef<HTMLDivElement>(null);
  const [, render] = useReducer((x: number) => x + 1, 0);
  const life = useRef<Life<T> | null>(null);
  const m = (life.current ??= new Life<T>());
  useImperativeHandle(ref, () => m.handle, [m]);
  useCommit(() => {
    m.props = props;
    m.config = config;
    m.portals.render = render;
    if (el.current) m.commit(el.current);
  });
  // The grid goes in a passive cleanup: a sibling that suspends (or an `<Activity>` hidden) runs the layout cleanups
  // only, and the grid stays with its query, scroll and selection for when it shows again (second review).
  useEffect(
    () => () => {
      m.portals.render = null;
      m.destroy();
    },
    [m],
  );
  const { id, className, style } = props;
  return createElement(
    Fragment,
    null,
    createElement('div', { ref: el, id, className, style: { display: 'contents', ...style }, 'data-dzg-react': '' }),
    createElement(HandleContext.Provider, { value: m.handle }, ...portalsOf(m.portals)),
  );
}

/**
 * `<DzGrid>`: the grid of `@dzgrid/dom` in a React tree (docs/behaviors/react.md). Settings as props (the live ones
 * through `update()`, by identity), every event as `on<Type>`, parts as React components; `ref` gives the handle.
 * On a server it renders an empty `<div>`.
 */
export const DzGrid = forwardRef(DzGridInner) as <T>(props: DzGridProps<T> & { readonly ref?: Ref<DzGridHandle<T>> }) => ReactNode;
