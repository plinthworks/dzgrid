import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  afterNextRender,
  Injector,
  NgZone,
  PLATFORM_ID,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  type AfterContentInit,
  type OutputEmitterRef,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { ColumnOrGroup, FilterExpression, FilterModel, Query, GridEvent, GridKernel, Problem, RowIdInput, RowKey, RowModel, SelectionState } from '@dzgrid/core';
import { advancedOf, problem, setAdvanced, withAdvanced } from '@dzgrid/core';
import { canonical, emit, isDataKey } from '@dzgrid/core/internal';
import type { SaveHandler } from '@dzgrid/core/edit';
import type { GridState } from '@dzgrid/core/state';
import { detailConflicts } from '@dzgrid/core/detail';
import { createGrid, type GridFeature, type GridInstance, type GridMessages, type GridSettings, type SlotContext, type SlotPart } from '@dzgrid/dom';
import type { DzgColumnOrGroup, DzgColumns } from './columns';
import { DzgController } from './controller';
import { DzgPart } from './dzg-part';
import { MARKS, boundPart, type Bindings } from './part-bind';
import { DZG_DEFAULTS, DZG_ENV, DZG_MESSAGES, DZG_PARTS } from './providers';
import { shadowedParts } from './shadow';
import { componentPart } from './component-part';

type S<T> = GridSettings<T>;
type Ev<T, K extends GridEvent<T>['type']> = Extract<GridEvent<T>, { type: K }>;

/** The settings read from the inputs, in this order; the defaults' keys fall back to `provideDzGrid`. */
const KEYS = [
  'rows', 'source', 'columns', 'getRowId', 'locale', 'timeZone', 'numerals', 'direction', 'density', 'headers', 'focusVisible', 'rowHeight', 'headerHeight', 'theme', 'icons', 'overlay', 'busy', 'label', 'tooltips', 'overscan',
  'searchWarmup', 'selection', 'context', 'rowClass', 'fullWidth', 'operations', 'pagination', 'filterKinds', 'clock', 'injectStyles', 'nonce', 'features', 'multiSort', 'sameRow', 'motion',
] as const;
/** Events with an output of their own name. */
const OUTS = [
  'cellClicked', 'rowClicked', 'cellAction', 'partAction', 'fetchFailed', 'rowExpanded', 'cellEdited', 'saveFailed', 'orderStale', 'undoChanged', 'rangeChanged', 'rangeCopied', 'stateChanged', 'densityChanged', 'selectionChanged', 'rowMove',
  // 1.11.0: every other event too (test/parity.test.ts).
  'modelUpdated', 'sortChanged', 'filterChanged', 'quickChanged', 'pageChanged', 'columnsChanged', 'columnResized', 'pinnedChanged', 'focusChanged', 'firstDataRendered', 'selectionRefused',
  'editingStarted', 'editingStopped', 'editStates', 'stateRestored', 'groupByChanged', 'exportRequested', 'exportFinished', 'exportRefused',
  // 1.15.0: `editBatch()`'s count (edit-batch.md 12).
  'pendingChange',
];
/** The inputs `Intl` must take: a value it refuses never reaches the grid (whose formatters would throw). */
const INTL = ['locale', 'timeZone'] as const;
/** Whether `Intl` takes the value (unset: yes), as `<dz-grid>` the element checks its attributes. */
const fits = (k: (typeof INTL)[number], v: unknown): boolean => {
  if (v == null) return true;
  if (typeof v !== 'string') return false;
  try {
    return k === 'locale' ? (Intl.getCanonicalLocales(v), true) : (new Intl.DateTimeFormat('en', { timeZone: v }), true);
  } catch {
    return false;
  }
};

/** What `membershipOf` reads of a query with no filter and no search. */
const NONE = { filter: {}, quick: '' } as Query;
const sameSet = (a: ReadonlySet<unknown>, b: ReadonlySet<unknown>): boolean => a.size === b.size && [...a].every((k) => b.has(k));
const sameSelection = (a: SelectionState, b: SelectionState): boolean => a.mode === b.mode && sameSet(a.keys, b.keys);

let made = 0;
/** A number per component class named in `[columns]`, for the page. */
const ids = new WeakMap<object, number>();
/** Every part made for a class named in `[columns]` (angular-parts.md, 1.4.0), by its name `dzg-ng-<slot>-<n>`. */
const own: Record<string, SlotPart> = {};
/** Per `[columns]` array, the columns the grid takes: the same answer for the same array (the grid sees no change). */
const memo = new WeakMap<object, readonly ColumnOrGroup<any>[]>();

/** The columns with a name in place of each component class (strings only for the grid); a column without one kept. */
const walk = (list: readonly any[]): any[] =>
  list.map((c) => {
    if (c.children) return { ...c, children: walk(c.children) };
    let ui: any;
    for (const s of ['cell', 'header', 'tooltip'] as const) {
      const x = c.ui?.[s];
      if (typeof x !== 'function') continue;
      if (!ids.has(x)) ids.set(x, ++made);
      const n = `dzg-ng-${s}-${ids.get(x)}`;
      own[n] ??= componentPart(s, x) as SlotPart;
      (ui ??= { ...c.ui })[s] = n;
    }
    return ui ? { ...c, ui } : c;
  });
const named = <T>(cols: readonly DzgColumnOrGroup<T>[]): readonly ColumnOrGroup<T>[] => {
  let m = memo.get(cols);
  if (!m) memo.set(cols, (m = walk(cols)));
  return m;
};

/**
 * `<dz-grid>`: the grid of `@dzgrid/dom` in an Angular template (docs/behaviors/angular-parts.md).
 * Inputs map to `createGrid`'s settings (live ones through `update()`, by identity), events to
 * outputs, parts to components and templates. Zoneless first; with zone.js the grid runs outside
 * Angular's zone and its outputs inside it. On a server it renders nothing.
 */
@Component({
  selector: 'dz-grid',
  exportAs: 'dzGrid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DzgController],
  template: '',
})
export class DzGrid<T> implements AfterContentInit {
  readonly rows = input<Iterable<T>>();
  readonly source = input<S<T>['source']>();
  /** The columns; a `ui` slot takes a part's name or the component class itself (angular-parts.md, 1.4.0). */
  readonly columns = input.required<readonly ColumnOrGroup<T>[] | DzgColumns<T>>();
  readonly getRowId = input.required<(row: T) => RowIdInput>();
  /** Required here or through `provideDzGrid({ messages })`; until there are some, no grid (it is made when they come). */
  readonly messages = input<GridMessages>();
  readonly locale = input<string>();
  readonly timeZone = input<string>();
  readonly numerals = input<S<T>['numerals']>();
  readonly direction = input<S<T>['direction']>();
  readonly density = input<S<T>['density']>();
  /** `'hidden'`: no header row on screen, kept for screen readers (hidden-headers.md, 1.9.0); `'none'`: never shown nor reached by the keys (8, 1.13.0); live. */
  readonly headers = input<S<T>['headers']>();
  /** `'keyboard'`: no focus ring after a click, until the next key (presentation-settings.md 48, 1.13.0); live. */
  readonly focusVisible = input<S<T>['focusVisible']>();
  /** Row height in px over the density's (owner D1, D3, virtual-scroll.md « Row height »); 1.14.0 a function of the row, with `rowHeights()` in `features`; live. */
  readonly rowHeight = input<S<T>['rowHeight']>();
  /** The header rows' height in px, over the row height (density.md « Header height », 1.9.0); `{ columns, groups }` apart (1.10.0); live. */
  readonly headerHeight = input<S<T>['headerHeight']>();
  /** CSS variables on the grid's root by typed keys, and the app's own icons (presentation-settings.md, 1.9.0; need `theming()`); live. */
  readonly theme = input<S<T>['theme']>();
  readonly icons = input<S<T>['icons']>();
  readonly overlay = input<S<T>['overlay']>();
  /** Rows reloaded and kept on screen (1.4.0, overlays.md « Busy bar »): `[busy]="loading()"`; live. */
  readonly busy = input<boolean>();
  readonly label = input<string>();
  readonly tooltips = input<S<T>['tooltips']>();
  readonly overscan = input<S<T>['overscan']>();
  readonly searchWarmup = input<S<T>['searchWarmup']>();
  readonly selection = input<S<T>['selection']>();
  readonly context = input<unknown>();
  /** A data row's classes from its data (showcase themes step 6, cell-class.md); live. Keep the same function: a new one rebinds every row. */
  readonly rowClass = input<S<T>['rowClass']>();
  readonly fullWidth = input<S<T>['fullWidth']>();
  readonly parts = input<Readonly<Record<string, SlotPart>>>();
  /**
   * In a detail panel's component or template, the panel's context (`[dzgNested]="cell()"`, read when
   * the grid is made): Escape this grid leaves unused goes back to the panel's cell, one level only (not
   * while composing, nor when it only hid this grid's tooltip); past three levels, `detail.depth` told.
   */
  readonly dzgNested = input<SlotContext['detail']>();
  /**
   * With `[dzgNested]` (1.13.0, master-detail.md): `'rows'`, the arrows go through this grid's rows as rows of the outer
   * list (`nestedGrid({ arrows: 'rows' })`'s). Read when the grid is made.
   */
  readonly dzgNestedArrows = input<'rows'>();
  /**
   * With `[dzgNested]` (1.13.0, master-detail.md): `'master'`, no sideways scrollbar of its own, moved with the outer
   * grid's horizontal scroll (`nestedGrid({ inlineScroll: 'master' })`'s). Read when the grid is made.
   */
  readonly dzgNestedInlineScroll = input<'master'>();
  /** Fixed: taken when the grid is made; a later change is `unsupported-live-change`. */
  readonly operations = input<S<T>['operations']>();
  readonly pagination = input<S<T>['pagination']>();
  readonly filterKinds = input<S<T>['filterKinds']>();
  readonly clock = input<S<T>['clock']>();
  readonly injectStyles = input<boolean>();
  readonly nonce = input<string>();
  readonly features = input<S<T>['features']>();
  /** False: one sort only, Shift+click acts as a click (sort.md « One sort only »). Fixed. */
  readonly multiSort = input<boolean>();
  /** A full reload compares rows by value: only real changes flash (`sameValues` from `@dzgrid/core/compare`). Fixed. */
  readonly sameRow = input<S<T>['sameRow']>();
  /** False: no motion (`data-motion="off"` on the root, `@dzgrid/dom/motion-gsap` stops); live. 1.11.0. */
  readonly motion = input<boolean>();
  /**
   * The floating filter row shown or hidden live (`filters().floating`, Phase 4 step 12): unset, the feature's
   * own state; each new value set, never written back over a user's toggle made since (no echo). One-way: the
   * state comes back through `filters().floating.get()`.
   */
  readonly floatingFilters = input<boolean>();
  /**
   * The app's save (Phase 5 step 9, edit-angular.md 2): once set, each value goes to the grid's edits (`setSave`; a
   * save in flight keeps its own); never set, `edit({ save })` stays. Without the `edit` feature, `missing-feature`.
   */
  readonly save = input<SaveHandler<T>>();
  /**
   * The grid's layout to apply (Phase 6 step 12; `gridState()` in `features`, docs/behaviors/angular-parts.md « State »):
   * set when the grid is made, restored before its first request (a server asks once); each later value restored,
   * unless it equals the grid's state (so `[state]="s()" (stateChanged)="s.set($event.state)"` never echoes). Problems
   * come back in `stateRestored` (`gridEvent`). Without the feature, `missing-feature`. Null or unset: untouched.
   */
  readonly state = input<GridState | null>();
  /** The pinned rows, live (Phase 6 step 12; `pinnedRows()` in `features`): each new value set; `[]` empties a side, an omitted side stays. */
  readonly pinnedRows = input<{ readonly top?: readonly T[]; readonly bottom?: readonly T[] }>();

  /** Unset, the grid owns them; set, written as the host; the user's changes come back. */
  readonly quick = model<string>();
  readonly filter = model<FilterModel>();
  /** The advanced filter's expression (1.17.0, advanced-filter.md 19): the filter model's `''` entry; null removes it. */
  readonly advancedFilter = model<FilterExpression | null>();
  readonly selected = model<SelectionState>();
  /** The rows open (a tree's parents, details' masters): the host's set written, the user's and the data's changes back. */
  readonly expanded = model<ReadonlySet<RowKey>>();
  /**
   * The grouping columns (Phase 7, `grouping()` in `features`; angular-parts.md « Row grouping »): the host's value
   * regroups as the host (an equal one writes nothing), a user's or the API's regroup comes back.
   */
  readonly groupBy = model<readonly string[]>();

  readonly gridEvent = output<GridEvent<T>>();
  readonly cellClicked = output<Ev<T, 'cellClicked'>>();
  readonly rowClicked = output<Ev<T, 'rowClicked'>>();
  readonly cellAction = output<Ev<T, 'cellAction'>>();
  readonly partAction = output<Ev<T, 'partAction'>>();
  readonly fetchFailed = output<Ev<T, 'fetchFailed'>>();
  readonly rowExpanded = output<Ev<T, 'rowExpanded'>>();
  readonly cellEdited = output<Ev<T, 'cellEdited'>>();
  readonly saveFailed = output<Ev<T, 'saveFailed'>>();
  readonly orderStale = output<Ev<T, 'orderStale'>>();
  readonly undoChanged = output<Ev<T, 'undoChanged'>>();
  /** A block of cells set or dropped (`range()`, Phase 5 step 11a), and a copy or a cut of one (11b). */
  readonly rangeChanged = output<Ev<T, 'rangeChanged'>>();
  readonly rangeCopied = output<Ev<T, 'rangeCopied'>>();
  /** Once per gesture after the pause (`gridState()`), never for `[state]`: what to keep (Phase 6 step 12). */
  readonly stateChanged = output<Ev<T, 'stateChanged'>>();
  /** The user's density (the ⋮ menu), a restore, the api; the `density` input is not written back (Phase 6 step 12). */
  readonly densityChanged = output<Ev<T, 'densityChanged'>>();
  /** `{ selection: { mode, keys }, count, source }` (Phase 6 step 12); the `selected` model follows as before. */
  readonly selectionChanged = output<Ev<T, 'selectionChanged'>>();
  /** Rows moved (`rowDrag()`, Phase 9): give `[rows]` back in the new order (`moveRows`), unless the feature applied it. */
  readonly rowMove = output<Ev<T, 'rowMove'>>();
  /** 1.11.0: an output for every other grid event too, each its own events only (`(gridEvent)` still has them all). */
  // Typed by hand: inferred, its event's `ModelChange<T>['kind']` reached the published .d.ts as `T_1` (scripts/check-types.mjs).
  readonly modelUpdated: OutputEmitterRef<Ev<T, 'modelUpdated'>> = output<Ev<T, 'modelUpdated'>>();
  readonly sortChanged = output<Ev<T, 'sortChanged'>>();
  readonly filterChanged = output<Ev<T, 'filterChanged'>>();
  readonly quickChanged = output<Ev<T, 'quickChanged'>>();
  readonly pageChanged = output<Ev<T, 'pageChanged'>>();
  readonly columnsChanged = output<Ev<T, 'columnsChanged'>>();
  readonly columnResized = output<Ev<T, 'columnResized'>>();
  readonly pinnedChanged = output<Ev<T, 'pinnedChanged'>>();
  readonly focusChanged = output<Ev<T, 'focusChanged'>>();
  readonly firstDataRendered = output<Ev<T, 'firstDataRendered'>>();
  readonly selectionRefused = output<Ev<T, 'selectionRefused'>>();
  readonly editingStarted = output<Ev<T, 'editingStarted'>>();
  readonly editingStopped = output<Ev<T, 'editingStopped'>>();
  readonly editStates = output<Ev<T, 'editStates'>>();
  readonly stateRestored = output<Ev<T, 'stateRestored'>>();
  readonly groupByChanged = output<Ev<T, 'groupByChanged'>>();
  readonly exportRequested = output<Ev<T, 'exportRequested'>>();
  readonly exportFinished = output<Ev<T, 'exportFinished'>>();
  readonly exportRefused = output<Ev<T, 'exportRefused'>>();
  /** How many cells wait for `saveAll()` (`editBatch()`, 1.15.0, edit-batch.md 12), each time it changes: warn before leaving. */
  readonly pendingChange = output<Ev<T, 'pendingChange'>>();
  readonly problems = output<readonly Problem[]>();
  /** The controller, once the grid is made: after the host's first check (a plain property may take it), before its first events. */
  readonly gridReady = output<DzgController<T>>();

  readonly controller: DzgController<T> = inject(DzgController);
  private readonly _defaults = inject(DZG_DEFAULTS) as Record<string, unknown>;
  private readonly _provided = inject(DZG_PARTS);
  private readonly _messages = inject(DZG_MESSAGES);
  private readonly _env = inject(DZG_ENV);
  private readonly _zone = inject(NgZone);
  private readonly _el: HTMLElement = inject(ElementRef).nativeElement;
  private readonly _browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly _templates = contentChildren(DzgPart);
  /** `dzgNestedArrows`, `dzgNestedInlineScroll`: their end (the panel's `adopt`). */
  private _unnest?: () => void;
  private readonly _grid = signal<GridInstance<T, RowModel<T>> | null>(null);
  /** The kernel, from its creation (before the first paint) until the grid is gone. */
  private _k: GridKernel<T, RowModel<T>> | null = null;
  private readonly _b: Bindings = { env: inject(EnvironmentInjector), app: inject(ApplicationRef), injector: inject(Injector), kernel: () => this._k };
  /** Each marker or template bound to this grid once: the same part while it stays. */
  private readonly _bound = new WeakMap<object, SlotPart>();
  private readonly _told = new Set<string>();
  /** The refused locale or time zone told last, by input: the same one again is not told twice. */
  private readonly _bad: Partial<Record<(typeof INTL)[number], unknown>> = {};
  /** `messages` missing when the grid was to be made: made once they come (audit 2026-11-29 L1). */
  private readonly _waiting = signal(false);
  private _last: Record<string, unknown> = {};
  private _gone = false;
  /** `[save]` was given a value once: from then on each value is the grid's save (`undefined`: the local save). */
  private _saves = false;
  /** The `[state]` value applied last and the grid's state right after it, canonical. */
  private _st?: string;
  private _sn?: string;
  /** The events of the grid's making, told after the first render: written during the host's check, NG0100. */
  private _early: GridEvent<T>[] | null = [];
  /** The model's last set, the host's or the grid's copy: another one is a host write. */
  private _seen?: ReadonlySet<RowKey>;
  /** Keys the host named whose rows the grid did not hold: they open when their rows arrive, until its next write. */
  private _pend = new Set<RowKey>();
  /** Rows closed by the user or the API since the host's write: a pending key below one is dropped. */
  private _closed = new Set<RowKey>();

  /** The registry: the classes named in `[columns]`, the provider's, `[parts]`, then the templates; Angular entries bound to this grid. */
  private readonly _registry = computed(() => {
    const all: Record<string, SlotPart> = {};
    const put = (n: string, e: SlotPart, key: object = e): void => {
      const m = MARKS.get(e);
      let b = m && this._bound.get(key);
      if (m && (!b || b.slot !== e.slot)) this._bound.set(key, (b = boundPart(this._b, e.slot, m)));
      all[n] = b ?? e;
    };
    // The classes named in `[columns]` (angular-parts.md, 1.4.0): their own names, never an application's; a new
    // `[columns]` array rebinds every row anyway, and their bound entries are kept by `_bound`.
    for (const r of [(named(this.columns()), own), this._provided, this.parts() ?? {}]) for (const n in r) put(n, r[n]!);
    for (const t of this._templates()) {
      const e = { slot: t.slot(), part: null! } as SlotPart;
      MARKS.set(e, t.template);
      put(t.dzgPart(), e, t);
    }
    return all;
  });

  private readonly _settings = computed(() => {
    const s: Record<string, unknown> = {};
    for (const k of KEYS) s[k] = this[k]() ?? this._defaults[k];
    // A locale or a time zone `Intl` refuses: dropped (the grid's own default), told by `_intl` (audit 2026-11-29 M3).
    for (const k of INTL) if (!fits(k, s[k])) s[k] = undefined;
    // Unset after creation with no provider: the bundle in force stays (the grid needs one).
    s['messages'] = this.messages() ?? this._messages ?? this._last['messages'];
    s['parts'] = this._registry();
    s['columns'] = named(this.columns());
    return s as unknown as S<T>;
  });

  constructor() {
    if (this._browser) this._el.style.display = 'contents';
    effect(() => {
      const g = this._grid();
      if (!g) return;
      const s = this._settings() as unknown as Record<string, unknown>;
      untracked(() => {
        const patch: Record<string, unknown> = {};
        let any = false;
        for (const k in s) if (!Object.is(s[k], this._last[k])) (patch[k] = s[k]), (any = true);
        this._last = s;
        if (any) this._zone.runOutsideAngular(() => {
          try {
            g.update(patch as Partial<S<T>>);
          } catch {
            // A patch the grid refuses: told, never thrown out of change detection (as the element's `update`).
            emit(g.kernel, { type: 'problems', source: 'host', problems: [problem('invalid-setting', 'error', 'update', 'refused')] });
          }
        });
        this._intl();
        this._tell();
      });
    });
    effect(() => (this.quick(), this.filter(), this.advancedFilter(), this.selected(), this.expanded(), this._write(this.controller.kernel())));
    effect(() => (this.save(), this._grid() && untracked(() => this._save())));
    effect(() => (this.state(), this._grid() && untracked(() => this._state())));
    effect(() => (this.groupBy(), this._grid() && untracked(() => this._group())));
    effect(() => {
      const p = this.pinnedRows();
      if (p && this._grid()) untracked(() => {
        const api = this.controller._by<{ set(p: object): void }>('pinned-rows');
        api ? this._zone.runOutsideAngular(() => api.set(p)) : this._miss('pinnedRows', 'pinned-rows');
      });
    });
    effect(() => {
      const on = this.floatingFilters();
      // Only the input's own changes write (a new [features] array must not echo it over the user's toggle).
      if (on !== undefined) for (const f of untracked(() => this.features() ?? this._defaults['features'] ?? []) as { floating?: { set(on: boolean): void } }[]) f.floating?.set(on);
    });
    effect(() => {
      if (this._waiting() && this._settings().messages) untracked(() => this._create());
    });
    afterNextRender(() => this._flush());
    inject(DestroyRef).onDestroy(() => {
      this._gone = true;
      this._unnest?.();
      untracked(this._grid)?.destroy();
      this._grid.set(null);
      this._k = null;
      this.controller._attach(null);
    });
  }

  /** After the content: the `dzgPart` templates are known, the first paint already uses them. */
  ngAfterContentInit(): void {
    if (this._browser) this._create();
  }

  /**
   * The grid made. Without `messages` (the input's nor the provider's): nothing, made when they come, as the element
   * waits for them. A refused locale or time zone never reaches `createGrid` (`_settings` drops it).
   */
  private _create(): void {
    const s = this._settings();
    const late = untracked(this._waiting);
    if (!s.messages) return void (late || this._waiting.set(true));
    this._waiting.set(false);
    // Made after the first render (the messages came later): its events held until the next one, as at first.
    if (late) (this._early = []), afterNextRender(() => this._flush(), { injector: this._b.injector });
    this._last = s as unknown as Record<string, unknown>;
    // A feature first, set up before the first paint: the parts that paint mounts can emit, and
    // see the controller ready (its kernel; the API calls wait for createGrid to return).
    // A state to restore: a server's model made held, its first request the restored state's (`_state`, then released).
    const held = this.state() != null;
    const early: GridFeature = { id: 'dzg-kernel', held, setup: (c) => (this.controller._attach((this._k = c.kernel as never)), { destroy() {} }) };
    const g = this._zone.runOutsideAngular(() =>
      createGrid<T, RowModel<T>>(this._el, { ...s, features: [early, ...(s.features ?? [])], onEvent: (e) => this._hear(e) }, this._env),
    );
    if (this.dzgNested()) this._nest(g);
    this.controller._attach(g.kernel, g, s.features);
    this._grid.set(g);
    if (held) this._state(), this._zone.runOutsideAngular(() => g.kernel.rows.hold?.(() => {}));
    this._save();
    this._write(g.kernel);
    this._intl();
    this._tell();
  }

  /**
   * After the first render (never on a server): `(gridReady)`, then the grid's events heard so far, then, with no
   * model, what it opened by itself at creation (a tree's `initial`). `(gridReady)` is emitted here, not while the
   * host is checked (audit 2026-11-29 M7: a plain property written by its handler was NG0100); its handler's own
   * events (a commit) are still held behind the creation's, in order, as before. Nothing while `messages` are awaited.
   */
  private _flush(): void {
    const early = this._early;
    if (!early || this._gone || untracked(this._waiting)) return;
    if (untracked(this._grid)) this._zone.run(() => this.gridReady.emit(this.controller));
    this._early = null;
    for (const e of early) this._hear(e);
    if (this._k && !this.expanded()) this._open(this._k);
  }

  /** A locale or a time zone `Intl` refuses (dropped by `_settings`): `invalid-setting` at its input, once per value. */
  private _intl(): void {
    const k = this._k;
    if (!k) return;
    const told: Problem[] = [];
    for (const n of INTL) {
      const v = untracked(this[n]) ?? this._defaults[n];
      if (fits(n, v)) delete this._bad[n];
      else if (!Object.is(this._bad[n], v)) (this._bad[n] = v), told.push(problem('invalid-setting', 'warning', n, String(v)));
    }
    if (told.length) emit(k, { type: 'problems', source: 'host', problems: told });
  }

  /**
   * The host's models written to the grid as the host, unless the grid already holds them (no
   * echo). Each read after the write before it: a filter that clears the selection has set the
   * model by then, so the selection held before is not written back.
   */
  private _write(k: GridKernel<T, RowModel<T>> | null): void {
    if (!k) return;
    untracked(() =>
      this._zone.runOutsideAngular(() => {
        const quick = this.quick();
        if (quick !== undefined && quick !== k.query.quick) k.dispatch({ type: 'quick.set', text: quick }, 'host');
        // Both models bound: one write, the column filters from `filter` and the expression from `advancedFilter`
        // (audit 2026-11-29 M2: two writes removed and re-added the expression on every model write).
        const filter = this.filter();
        const adv = this.advancedFilter();
        const want = filter && adv !== undefined ? withAdvanced(filter, adv) : filter;
        if (want && canonical(want) !== canonical(k.query.filter)) k.dispatch({ type: 'filter.set', filter: want }, 'host');
        if (adv !== undefined && canonical(adv) !== canonical(advancedOf(k.query.filter))) setAdvanced(k, adv, 'host');
        const selected = this.selected();
        if (selected && !sameSelection(selected, k.selection)) k.dispatch({ type: 'selection.set', selection: selected }, 'host');
        this._shut(k);
      }),
    );
  }

  /**
   * The `expanded` model written: what the grid holds open and the set does not, closed; then what it
   * adds and the pending keys, opened, but for rows the grid does not hold (refused, they would stop the
   * rest: pending, a data change writes again) and those below a row closed since the host's write. An
   * equal set has nothing to close or open: nothing is written (the echo guard). Read untracked (from
   * `_write`, or an event).
   */
  private _shut(k: GridKernel<T, RowModel<T>>): void {
    const open = this.expanded();
    const now = k.expansion;
    if (!open) return;
    // A host write: each key pending until the grid holds its row.
    if (open !== this._seen) (this._seen = open), (this._pend = new Set(open)), this._closed.clear();
    // A pending key whose row the grid holds: applied, unless a row above it was closed since the write.
    const up = (x: RowKey | null | undefined): boolean => !!x && (this._closed.has(x) || up(k.rows.displayed.parentOf?.(x)));
    const add = [...open, ...this._pend].filter((x) => (!isDataKey(x) || k.rows.keeps(x)) && (!this._pend.delete(x) || !up(x)) && !now.has(x));
    for (const [rows, expanded] of [[[...now].filter((x) => !open.has(x)), false], [add, true]] as const) if (rows.length) k.dispatch({ type: 'rows.expand', rows, expanded }, 'host');
  }

  /** `[save]` to the grid's edits, from its first value on; without `edit`, one warning per grid. */
  private _save(): void {
    const v = this.save();
    if (!(this._saves ||= v !== undefined)) return;
    const api = this.controller.edit();
    if (api) api.setSave(v);
    else this._miss('save', 'edit');
  }

  /** A binding whose feature is not in `features`: one warning per grid and binding. */
  private _miss(path: string, feature: string): void {
    if (this._k && !this._told.has('\0' + path)) this._told.add('\0' + path), emit(this._k, { type: 'problems', source: 'host', problems: [problem('missing-feature', 'warning', path, feature)] });
  }

  /**
   * `[state]` to the grid, outside the zone. Null or unset: nothing. Not applied when it equals the grid's own state (the
   * echo), nor when it is the value applied last and the grid has not moved since (the effect run again); otherwise
   * applied, an equal but new value too once the grid moved (« reset to saved », Phase 6 close review).
   */
  private _state(): void {
    const v = this.state();
    if (v == null) return;
    const api = this.controller._by<{ state(): GridState; setState(s: unknown): unknown }>('state');
    if (!api) return this._miss('state', 'state');
    const c = canonical(v);
    const n = canonical(api.state());
    if (c !== n && (c !== this._st || n !== this._sn)) this._zone.runOutsideAngular(() => api.setState(v)), (this._st = c), (this._sn = canonical(api.state()));
  }

  /** `[groupBy]` to the grid as the host, outside the zone, unless it equals the grid's grouping; without `grouping`, one warning. */
  private _group(): void {
    const by = this.groupBy();
    if (!by) return;
    const api = this.controller.grouping();
    if (!api) return this._miss('groupBy', 'grouping');
    if (by.join('\0') !== api.by().join('\0')) this._zone.runOutsideAngular(() => api.setBy(by, { host: true }));
  }

  /**
   * Inside a detail panel (`dzgNested`): the depth told, Escape back to the panel, the arrows and the sideways scroll
   * given to the panel (`adopt`, until this grid goes); on the host element, outside the zone.
   */
  private _nest(g: GridInstance<T, RowModel<T>>): void {
    const el = this._el;
    const c = this.dzgNested()!;
    const told = detailConflicts({ depth: c.depth });
    if (told.length) emit(g.kernel, { type: 'problems', source: 'host', problems: told });
    const arrows = this.dzgNestedArrows();
    const inlineScroll = this.dzgNestedInlineScroll();
    if (arrows || inlineScroll) {
      this._unnest = this._zone.runOutsideAngular(() => c.adopt?.(g, { arrows, inlineScroll }));
    }
    // The tooltip's state before the grid's own keydown (which hides it, and leaves the key unused).
    let tip = false;
    this._zone.runOutsideAngular(() => {
      el.addEventListener('keydown', () => void (tip = el.querySelector<HTMLElement>(':scope > .dzg > .dzg-tooltip')?.hidden === false), true);
      el.addEventListener('keydown', (e) => {
        // On this grid's own cells (a grid deeper inside took its own Escape first).
        if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !tip && (e.target as Element).closest('.dzg')?.parentElement === el) e.preventDefault(), this.dzgNested()?.leave?.();
      });
    });
  }

  /**
   * The `expanded` model follows the grid's open rows (a copy: the grid changes its own in place); not
   * under a tree's filter, whose layer takes every toggle, the host's too (tree-filter.md): the model
   * stays the set outside it, written again when the query changes.
   */
  private _open(k: GridKernel<T, RowModel<T>>): void {
    const r = k.rows;
    if (!(r.displayed.levelAt && r.membershipOf(k.query) !== r.membershipOf(NONE)) && !sameSet(this.expanded() ?? new Set(), k.expansion))
      this.expanded.set((this._seen = new Set(k.expansion)));
  }

  /** `part-shadowed` for the names a later layer took, once per name for this grid. */
  private _tell(): void {
    const k = this._k;
    const names = (r?: Readonly<Record<string, unknown>>) => Object.keys(r ?? {});
    const problems = shadowedParts(
      [
        { from: 'feature', names: ((this.features() ?? this._defaults['features'] ?? []) as GridFeature[]).flatMap((f) => names(f.parts)) },
        { from: 'provider', names: names(this._provided) },
        { from: 'parts', names: names(this.parts()) },
        { from: 'template', names: this._templates().map((t) => t.dzgPart()) },
      ],
      this._told,
    );
    if (k && problems.length) emit(k, { type: 'problems', source: 'host', problems });
  }

  /**
   * The events told outside a real zone in one task (a key, a save's answer: `cellEdited`, `undoChanged`,
   * `editingStopped`…), told together in one zone entry a microtask later: one change detection, not one each
   * (Phase 5 step 9 T7). Zoneless, or inside the zone, at once.
   */
  private _q: GridEvent<T>[] | null = null;
  private readonly _real = this._zone.run(() => NgZone.isInAngularZone());

  private _hear(e: GridEvent<T>): void {
    if (this._gone) return;
    if (this._early) return void this._early.push(e);
    // Events waiting (or a flush under way): every later one behind them, in order (review of step 9, 1).
    if (this._q) return void this._q.push(e);
    if (!this._real || NgZone.isInAngularZone()) return this._zone.run(() => this._one(e));
    const q = (this._q = [e]);
    queueMicrotask(() =>
      this._zone.run(() => {
        try {
          for (let i = 0; i < q.length; i++) this._gone || this._one(q[i]!);
        } finally {
          this._q = null;
        }
      }),
    );
  }

  private _one(e: GridEvent<T>): void {
    this.gridEvent.emit(e);
    if (e.type === 'problems') this.problems.emit(e.problems);
    else if (OUTS.includes(e.type)) (this[e.type as 'cellClicked'] as OutputEmitterRef<unknown>).emit(e);
    if (e.type === 'selectionChanged') {
      // A host-caused clear (a narrower [selection] mode, a filter written by the host) too, when the
      // model holds something else; never an echo of the host's own write.
      const m = this.selected();
      if (e.source !== 'host' || (m && !sameSelection(m, e.selection))) this.selected.set(e.selection);
    }
    // Rows opened or closed by anyone but the host; a data change (rows arrived or gone, a tree's
    // `initial`): the model written again first (rows it names that just arrived), then followed.
    // A query, an order, a page: written again too (a filter's layer gone, the host's set held there).
    const k = this._k;
    if (k && e.type === 'modelUpdated' && e.kind !== 'expand') this._zone.runOutsideAngular(() => this._shut(k)), this._open(k);
    if (e.source === 'host') return;
    if (k && e.type === 'rowExpanded') {
      if (!e.expanded) for (const x of e.rows) this._closed.add(x);
      this._open(k);
    }
    if (e.type === 'quickChanged') this.quick.set(e.text);
    if (e.type === 'groupByChanged') this.groupBy.set(e.by);
    if (e.type === 'filterChanged') {
      this.filter.set(e.filter);
      const adv = advancedOf(e.filter);
      if (canonical(adv) !== canonical(this.advancedFilter() ?? null)) this.advancedFilter.set(adv);
    }
  }
}
