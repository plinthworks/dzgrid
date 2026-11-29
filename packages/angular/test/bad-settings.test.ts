// Audit 2026-11-29 (M3, L1, M7): bad input never throws out of change detection. A locale or a time zone `Intl` refuses
// is dropped and told (`invalid-setting`), as `<dz-grid>` the element does; `messages` missing at first is waited for;
// `(gridReady)` comes after the host's view was checked, so a plain property written there is no NG0100.
// Expectations by hand.
import { describe, it, expect, afterEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { GridMessages } from '@dzgrid/dom';
import type { Problem } from '@dzgrid/core';
import { DzGrid, DzgController } from '@dzgrid/angular';
import { COLUMNS, MESSAGES, ROWS, fakeEnv, rowId, type R } from './support';

afterEach(() => {
  document.body.innerHTML = '';
});

@Component({
  selector: 't-bad',
  imports: [DzGrid],
  template: `<p>{{ ctrl ? 'ready' : 'waiting' }}</p>
    <dz-grid [rows]="rows" [columns]="columns" [getRowId]="id" [messages]="messages()" [locale]="locale()" [timeZone]="zone()"
      (problems)="told.push(...$event)" (gridReady)="ctrl = $event; readies = readies + 1" />`,
})
class Bad {
  readonly rows = ROWS;
  readonly columns = COLUMNS;
  readonly id = rowId;
  readonly messages = signal<GridMessages | undefined>(MESSAGES);
  readonly locale = signal<string | undefined>(undefined);
  readonly zone = signal<string | undefined>(undefined);
  readonly told: Problem[] = [];
  ctrl: DzgController<R> | null = null;
  readies = 0;
}

function mount(set: (h: Bad) => void = () => {}) {
  TestBed.configureTestingModule({ providers: [fakeEnv().provider] });
  const fixture = TestBed.createComponent(Bad);
  document.body.appendChild(fixture.nativeElement);
  set(fixture.componentInstance);
  fixture.detectChanges();
  const el = fixture.nativeElement.querySelector('dz-grid') as HTMLElement;
  const ctl = fixture.debugElement.children[1]!.injector.get(DzgController) as DzgController<R>;
  return { fixture, host: fixture.componentInstance, el, ctl };
}
const invalid = (ps: Problem[]) => ps.filter((p) => p.code === 'invalid-setting').map((p) => `${p.path}=${p.detail}`);

describe('a time zone or a locale Intl refuses (M3)', () => {
  it('at creation: no throw, the grid made with the value dropped, told once', () => {
    let t!: ReturnType<typeof mount>;
    expect(() => (t = mount((h) => (h.zone.set('Mars/Phobos'), h.locale.set('not a locale!!'))))).not.toThrow();
    expect(t.ctl.kernel()!.rows.displayed.count).toBe(300);
    expect(t.el.querySelectorAll(':scope > .dzg').length).toBe(1);
    expect(invalid(t.host.told).sort()).toEqual(['locale=not a locale!!', 'timeZone=Mars/Phobos']);
  });

  it('set live: no throw, told; the same bad value again is not told twice; a good one is taken', () => {
    const t = mount();
    t.host.zone.set('Mars/Phobos');
    expect(() => t.fixture.detectChanges()).not.toThrow();
    t.fixture.detectChanges();
    expect(invalid(t.host.told)).toEqual(['timeZone=Mars/Phobos']);
    t.host.locale.set('fr');
    t.fixture.detectChanges();
    t.fixture.detectChanges();
    expect(invalid(t.host.told)).toEqual(['timeZone=Mars/Phobos']);
    t.host.zone.set('Africa/Algiers');
    t.fixture.detectChanges();
    expect(t.el.querySelectorAll(':scope > .dzg').length).toBe(1);
  });
});

describe('messages missing at first (L1)', () => {
  it('waited for: no throw, no grid; the grid made when they come, gridReady then', () => {
    let t!: ReturnType<typeof mount>;
    expect(() => (t = mount((h) => h.messages.set(undefined)))).not.toThrow();
    expect(t.el.querySelector('.dzg')).toBeNull();
    expect(t.ctl.kernel()).toBeNull();
    expect(t.host.readies).toBe(0);
    t.host.messages.set(MESSAGES);
    t.fixture.detectChanges();
    t.fixture.detectChanges();
    expect(t.ctl.kernel()!.rows.displayed.count).toBe(300);
    expect(t.el.querySelectorAll(':scope > .dzg').length).toBe(1);
    expect(t.host.readies).toBe(1);
  });
});

/** Plain fields only, no signal read in the template: a write during the check is NG0100 in dev mode. */
@Component({
  selector: 't-plain',
  imports: [DzGrid],
  template: `<p>{{ ctrl ? 'ready' : 'waiting' }}</p><dz-grid [rows]="rows" [columns]="columns" [getRowId]="id" [messages]="messages" (gridReady)="ctrl = $event; readies = readies + 1" />`,
})
class Plain {
  readonly rows = ROWS;
  readonly columns = COLUMNS;
  readonly id = rowId;
  readonly messages = MESSAGES;
  ctrl: DzgController<R> | null = null;
  readies = 0;
}

describe('(gridReady) into a plain property (M7)', () => {
  it('no NG0100: emitted after the first check, once; the binding above the grid reads ready on the next check', () => {
    TestBed.configureTestingModule({ providers: [fakeEnv().provider] });
    const fixture = TestBed.createComponent(Plain);
    document.body.appendChild(fixture.nativeElement);
    expect(() => fixture.detectChanges()).not.toThrow();
    const host = fixture.componentInstance;
    expect(host.ctrl).toBe(fixture.debugElement.children[1]!.injector.get(DzgController));
    expect(host.readies).toBe(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('p').textContent).toBe('ready');
    expect(host.readies).toBe(1);
  });
});
