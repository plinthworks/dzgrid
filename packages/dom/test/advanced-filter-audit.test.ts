// Audit M2 and N3: two conditions of the advanced filter on the same value-list column each keep a list that answers its own
// search (the kernel keeps one value handle per column); a bound button after destroy. Expectations by hand.
import { describe, it, expect, afterEach, vi } from 'vitest';
import type { ColumnOrGroup } from '@dzgrid/core';
import { filters } from '../src/filters.js';
import { advancedFilter } from '../src/advanced-filter.js';
import { EN } from '../src/locales/en.js';
import { EN_FILTERS } from '../src/locales/en-filters.js';
import { EN_ADVANCED_FILTER } from '../src/locales/en-advanced-filter.js';
import { cleanup, make, type R } from './support-filters.js';
import { kit } from './support-set.js';

afterEach(cleanup);

const STATUS = ['Error', 'Warning', 'OK'];
const ROWS = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, name: `n${i}`, n: i, s: STATUS[i % 3]! }));
const COLS: ColumnOrGroup<R & { s: string }>[] = [
  { id: 'name', header: 'Name' },
  { id: 's', header: 'Status', type: 'enum', enumOptions: STATUS.map((v) => ({ value: v, label: v })) },
];

describe('advanced filter: two conditions on one enum column', () => {
  it('each list answers its own search; removing one leaves the other alive', async () => {
    vi.useFakeTimers();
    const a = advancedFilter();
    const t = make({
      columns: COLS as never, // the support's row type has no `s`
      rows: ROWS,
      features: [filters({ floating: false, loadSet: (() => Promise.resolve(kit)) as never }), a], // the chunk's module type
      settings: { messages: { locale: 'en', text: { ...EN.text, ...EN_FILTERS.text, ...EN_ADVANCED_FILTER.text } } as never }, // the bundles joined
    });
    a.api(t.g)!.open();
    const dlg = document.querySelector<HTMLElement>('.dzg-adv-pop')!;
    const conds = () => [...dlg.querySelectorAll<HTMLElement>('.dzg-adv-c')];
    const pick = (i: number) => {
      const s = conds()[i]!.querySelector<HTMLSelectElement>('.dzg-adv-col select')!;
      s.value = 's';
      s.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const add = [...dlg.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === '+ Condition')!;
    pick(0);
    add.click();
    pick(1);
    await vi.runAllTimersAsync();
    const search = (i: number, text: string) => {
      const f = conds()[i]!.querySelector<HTMLInputElement>('.dzg-fsearch')!;
      f.value = text;
      f.dispatchEvent(new InputEvent('input', { bubbles: true }));
    };
    const shown = (i: number) => [...conds()[i]!.querySelectorAll<HTMLElement>('[role=option] .dzg-fname')].map((o) => o.textContent).sort();
    expect(shown(0)).toEqual(['Error', 'OK', 'Warning']);
    search(0, 'err');
    await vi.runAllTimersAsync();
    expect(shown(0)).toEqual(['Error']);
    expect(shown(1)).toEqual(['Error', 'OK', 'Warning']);
    search(1, 'ok');
    await vi.runAllTimersAsync();
    expect(shown(1)).toEqual(['OK']);
    expect(shown(0)).toEqual(['Error']);
    // The second condition removed: the first still searches.
    [...conds()[1]!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Remove the condition')!.click();
    search(0, 'warn');
    await vi.runAllTimersAsync();
    expect(shown(0)).toEqual(['Warning']);
  });
});

describe('audit N3: a bound button after the grid is destroyed', () => {
  it('its click opens nothing and throws nothing', () => {
    const a = advancedFilter();
    const t = make({
      columns: COLS as never, // the support's row type has no `s`
      rows: ROWS,
      features: [filters({ floating: false }), a],
      settings: { messages: { locale: 'en', text: { ...EN.text, ...EN_FILTERS.text, ...EN_ADVANCED_FILTER.text } } as never }, // the bundles joined
    });
    const api = a.api(t.g)!;
    const b = document.body.appendChild(document.createElement('button'));
    api.bind(b);
    t.g.destroy();
    const seen: unknown[] = [];
    const hear = (e: ErrorEvent) => void seen.push(e.error);
    window.addEventListener('error', hear);
    try {
      expect(() => b.click()).not.toThrow();
      expect(api.open()).toBe(false);
    } finally {
      window.removeEventListener('error', hear);
    }
    expect(seen).toEqual([]);
    expect(document.querySelector('.dzg-adv-pop')).toBeNull();
  });
});
