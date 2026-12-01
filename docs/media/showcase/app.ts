// The README's animated demo (docs/media/dzgrid-demo.gif, scripts/record-showcase.mjs): made-up shipments, 200 000
// rows. `window.demo` holds the steps the recorder plays: sort, search, scroll, group, Arabic and dark.
import type { ColumnOrGroup } from '@dzgrid/core';
import { createGrid, type GridMessages } from '@dzgrid/dom';
import { grouping } from '@dzgrid/dom/grouping';
import { sparklines } from '@dzgrid/dom/sparkline';
import { EN } from '@dzgrid/dom/locales/en';
import { AR } from '@dzgrid/dom/locales/ar';
import { EN_GROUP } from '@dzgrid/dom/locales/en-group';
import { AR_GROUP } from '@dzgrid/dom/locales/ar-group';
import { EN_SPARKLINE } from '@dzgrid/dom/locales/en-sparkline';
import { AR_SPARKLINE } from '@dzgrid/dom/locales/ar-sparkline';

type Row = { id: string; product: string; region: string; qty: number; price: number; trend: number[]; shipped: string };
const PRODUCTS = ['Desk lamp', 'Kettle', 'Bookshelf', 'Rug', 'Armchair', 'Mirror', 'Clock', 'Vase', 'Stool', 'Blanket'];
const REGIONS = ['North', 'South', 'East', 'West', 'Coast'];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rows: Row[] = Array.from({ length: 200_000 }, (_, i) => ({
  id: `s${i}`,
  product: PRODUCTS[i % PRODUCTS.length]!,
  region: REGIONS[Math.floor(rnd() * REGIONS.length)]!,
  qty: Math.floor(rnd() * 400),
  price: Math.round(rnd() * 50000) / 100,
  trend: Array.from({ length: 12 }, () => Math.round(rnd() * 100)),
  shipped: `2026-${String(1 + Math.floor(rnd() * 11)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}`,
}));
const en: GridMessages = { ...EN, text: { ...EN.text, ...EN_GROUP.text, ...EN_SPARKLINE.text } };
const ar: GridMessages = { ...AR, text: { ...AR.text, ...AR_GROUP.text, ...AR_SPARKLINE.text } };
const H = { id: ['Order', 'الطلب'], product: ['Product', 'المنتج'], region: ['Region', 'المنطقة'], qty: ['Quantity', 'الكمية'], price: ['Price', 'السعر'], trend: ['Last 12 months', 'آخر ١٢ شهرًا'], shipped: ['Shipped', 'الشحن'] } as const;
const AR_NAMES: Record<string, string> = { 'Desk lamp': 'مصباح مكتب', Kettle: 'غلاية', Bookshelf: 'رف كتب', Rug: 'سجادة', Armchair: 'كرسي', Mirror: 'مرآة', Clock: 'ساعة', Vase: 'مزهرية', Stool: 'مقعد', Blanket: 'بطانية', North: 'الشمال', South: 'الجنوب', East: 'الشرق', West: 'الغرب', Coast: 'الساحل' };
const columns = (a: boolean): ColumnOrGroup<Row>[] => {
  const tr = (k: 'product' | 'region') => (a ? { value: (r: Row) => AR_NAMES[r[k]] ?? r[k] } : {});
  const h = (k: keyof typeof H) => H[k][a ? 1 : 0];
  return [
    { id: 'product', header: h('product'), flex: 1, ...tr('product') },
    { id: 'id', header: h('id'), width: 110 },
    { id: 'region', header: h('region'), width: 120, ...tr('region') },
    { id: 'qty', header: h('qty'), type: 'number', width: 120, aggFunc: 'sum' },
    { id: 'price', header: h('price'), type: 'number', width: 130, numberFormat: { style: 'currency', currency: 'EUR' } },
    { id: 'trend', header: h('trend'), type: 'sparkline', width: 160 },
    { id: 'shipped', header: h('shipped'), type: 'day', width: 130 },
  ];
};
const g = grouping({});
const grid = createGrid<Row>(document.getElementById('grid')!, {
  rows,
  getRowId: (r) => r.id,
  messages: en,
  locale: 'en-GB',
  label: 'Shipments',
  features: [g, sparklines()],
  columns: columns(false),
});
const note = document.getElementById('note')!;
note.textContent = `${rows.length.toLocaleString('en')} rows · made-up data`;
const q = document.getElementById('q') as HTMLInputElement;
q.addEventListener('input', () => grid.kernel.dispatch({ type: 'quick.set', text: q.value }, 'user'));
const api = () => g.api(grid)!;
(window as unknown as { demo: unknown }).demo = {
  ready: true,
  group: (by: string[]) => api().setBy(by),
  arabic() {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    document.getElementById('title')!.textContent = 'الشحنات';
    q.placeholder = 'بحث';
    note.textContent = '200.000 صف · بيانات مختلقة';
    grid.update({ messages: ar, locale: 'ar-DZ', direction: 'rtl', numerals: 'locale', columns: columns(true) });
  },
  openFirst() {
    const d = grid.kernel.rows.displayed;
    grid.kernel.dispatch({ type: 'rows.expand', rows: [d.keyAt(d.index(0)!)!], expanded: true }, 'user');
  },
  dark: () => (document.documentElement.dataset['theme'] = 'dark'),
};
