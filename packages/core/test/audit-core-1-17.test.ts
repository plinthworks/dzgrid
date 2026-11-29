// The 1.17.0 core and security audits (fix-117): each finding a test that failed before its fix. Made-up rows;
// expectations written by hand.
import { describe, it, expect } from 'vitest';
import {
  clientRows, createColumnModel, createKernel, dataKey, localeCtx, numberCodecWith, readNumber, resolveColumns,
  type ColumnDef, type ResolvedColumn,
} from '@dzgrid/core';
import { createRowStore } from '@dzgrid/core/internal';
import { createEdits, type SaveRequest } from '@dzgrid/core/edit';
import { importRows } from '@dzgrid/core/import';
import { pasteText } from '@dzgrid/core/range';
import { restoreState } from '@dzgrid/core/state';
import { csvRows, toCsv } from '@dzgrid/core/csv';
import { sheetNameOf } from '@dzgrid/core/xlsx';
import { groupShape } from '@dzgrid/core/grouping';
import { pivotShape } from '@dzgrid/core/pivot';
import { autoColumns } from '@dzgrid/core/auto-columns';

type Row = Record<string, unknown> & { id: string };
const EN = localeCtx({ locale: 'en-US', timeZone: 'UTC' });
const many = (n: number, from = 0): Row[] => Array.from({ length: n }, (_, i) => ({ id: `r${from + i}`, v: i }));

describe('a transaction adding 300 000 rows (H1)', () => {
  it('at a place: inserted there, nothing thrown', () => {
    const s = createRowStore<Row>((r) => r.id);
    s.replaceAll([{ id: 'a' }, { id: 'b' }]);
    s.apply({ add: many(300_000), addAt: 1 });
    const ids = s.snapshot.ids;
    expect([ids.length, ids[0], ids[1], ids[300_000], ids[300_001]]).toEqual([300_002, 'a', 'r0', 'r299999', 'b']);
    expect(s.snapshot.lookup('b')).toBe(300_001);
  });

  it('with a removal: appended after the rows kept', () => {
    const s = createRowStore<Row>((r) => r.id);
    s.replaceAll([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    s.apply({ remove: ['b'], add: many(300_000) });
    const ids = s.snapshot.ids;
    expect([ids.length, ids[0], ids[1], ids[2], ids[300_001]]).toEqual([300_002, 'a', 'c', 'r0', 'r299999']);
  });
});

describe('a gesture of 200 000 cells is sent (M3)', () => {
  it('one save request with every change', () => {
    const rows = Array.from({ length: 40_000 }, (_, i) => ({ id: `r${i}`, a: 0, b: 0, c: 0, d: 0, e: 0 }));
    const defs: ColumnDef<Row>[] = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, type: 'number', editable: true }));
    const columns = createColumnModel<Row>(defs);
    const model = clientRows<Row>({ rows, getRowId: (r) => r.id, columns, ctx: EN });
    const kernel = createKernel<Row>({ rows: model, columns });
    const reqs: SaveRequest<Row>[] = [];
    const edits = createEdits<Row>(kernel, { ctx: () => EN, save: (req) => new Promise<void>(() => void reqs.push(req)) });
    const cells = rows.flatMap((r) => ['a', 'b', 'c', 'd', 'e'].map((column) => ({ key: dataKey(r.id)!, column, input: { value: 7 } })));
    expect(() => edits.commit(cells)).not.toThrow();
    expect(reqs).toHaveLength(1);
    expect(reqs[0]!.changes).toHaveLength(200_000);
  });
});

describe('an invalid numberFormat (M1)', () => {
  it('told at the column\'s numberFormat and replaced by the plain format; the column kept', () => {
    const r = resolveColumns<Row>([
      { id: 'n', type: 'number', numberFormat: { style: 'currency' } },
      { id: 'm', type: 'number', numberFormat: { minimumFractionDigits: 4, maximumFractionDigits: 1 } },
      { id: 'ok', type: 'number', numberFormat: { style: 'currency', currency: 'EUR' } },
    ]);
    expect(r.columns.map((c) => c.id)).toEqual(['n', 'm', 'ok']);
    expect(r.problems).toEqual([
      { code: 'invalid-column', severity: 'warning', path: 'columns[0].numberFormat' },
      { code: 'invalid-column', severity: 'warning', path: 'columns[1].numberFormat' },
    ]);
    expect(r.columns[0]!.codec.format(1234.5, EN)).toBe('1,234.5');
    expect(r.columns[2]!.codec.format(5, EN)).toBe('€5.00');
  });

  it('a search on the grid no longer throws', () => {
    const columns = createColumnModel<Row>([{ id: 'n', type: 'number', numberFormat: { style: 'currency' } }]);
    const model = clientRows<Row>({ rows: [{ id: 'a', n: 5 }], getRowId: (r) => r.id, columns, ctx: EN });
    const kernel = createKernel<Row>({ rows: model, columns });
    expect(() => kernel.dispatch({ type: 'quick.set', text: '5' }, 'host')).not.toThrow();
  });
});

describe('an import with a non-finite number under a day column (M2)', () => {
  const col = createColumnModel<Row>([{ id: 'd', type: 'day' }, { id: 't' }]).visible() as readonly ResolvedColumn<Row>[];
  it('that cell refused and told; the rest read', () => {
    const r = importRows([['d', 't'], [NaN, 'x'], [Infinity, 'y'], [45_658, 'z']], col, EN);
    expect(r.rows).toEqual([{ t: 'x' }, { t: 'y' }, { d: '2025-01-01', t: 'z' }]);
    expect(r.problems).toEqual([
      { code: 'import-cell', severity: 'warning', path: 'rows[0].d', detail: 'day' },
      { code: 'import-cell', severity: 'warning', path: 'rows[1].d', detail: 'day' },
    ]);
  });
});

describe('Indian grouping (M4)', () => {
  for (const locale of ['en-IN', 'hi-IN']) {
    it(`${locale}: the grid's own display reads back`, () => {
      const ctx = localeCtx({ locale, timeZone: 'UTC' });
      const codec = numberCodecWith();
      for (const v of [1234567.5, 100000, 12345678901, -98765432.25]) expect(codec.parse(codec.format(v, ctx), ctx)).toBe(v);
      expect(readNumber('12,34,567.5', ctx)).toBe(1234567.5);
      expect(readNumber('1,00,000', ctx)).toBe(100000);
      // Western threes stay readable; a shape neither writes is refused.
      expect(readNumber('1,234,567', ctx)).toBe(1234567);
      expect(readNumber('1,2,34,567', ctx)).toBeNull();
      expect(readNumber('12,34,56', ctx)).toBeNull();
      expect(readNumber('123,45,678', ctx)).toBeNull();
    });
  }

  it('en-US still refuses the Indian shape', () => {
    expect(readNumber('12,34,567', EN)).toBeNull();
  });
});

describe('long white space in number text (security M1)', () => {
  const text = '1' + ' '.repeat(100_000) + 'x';
  const N = createColumnModel<Row>([{ id: 'n', type: 'number' }]).visible()[0] as ResolvedColumn<unknown>;

  it('readNumber: refused at once', () => {
    const t = performance.now();
    expect(readNumber(text, EN)).toBeNull();
    expect(readNumber('5' + ' '.repeat(100_000) + '%', EN)).toBe(0.05);
    expect(performance.now() - t).toBeLessThan(200);
  });

  it('pasteText: left as is at once; a trailing currency still removed', () => {
    const t = performance.now();
    expect(pasteText(text, N)).toBe(text);
    expect(pasteText('5' + ' '.repeat(100_000) + '€', N)).toBe('5');
    expect(performance.now() - t).toBeLessThan(200);
    expect(pasteText('12,5 € ', N)).toBe('12,5');
    expect(pasteText('12,5EUR', N)).toBe('12,5');
    expect(pasteText('12,5 abc', N)).toBe('12,5 abc');
  });
});

describe('a deeply nested filter in a state (security L1)', () => {
  it('restoreState refuses that filter and does not throw', () => {
    const columns = createColumnModel<Row>([{ id: 'name' }]);
    const model = clientRows<Row>({ rows: [{ id: 'a', name: 'x' }], getRowId: (r) => r.id, columns, ctx: EN });
    const kernel = createKernel<Row>({ rows: model, columns });
    let x: unknown = 1;
    for (let i = 0; i < 4_000; i++) x = [x];
    let ps: unknown;
    expect(() => (ps = restoreState(kernel, { v: 1, filter: { name: { type: 'text', x } } }))).not.toThrow();
    expect(ps).toEqual([{ code: 'state-field', severity: 'warning', path: 'filter.name' }]);
  });
});

describe('a server group\'s count total in CSV (security L3)', () => {
  it('a text where a count belongs gets the formula guard', () => {
    const defs: ColumnDef<Row>[] = [{ id: 'g' }, { id: 'c', aggFunc: 'count' }];
    const columns = createColumnModel<Row>(defs);
    const model = clientRows<Row>({ rows: [{ id: 'a', g: 'x', c: 'p' }], getRowId: (r) => r.id, columns, ctx: EN, shape: groupShape<Row>({ by: ['g'] }) });
    const kernel = createKernel<Row>({ rows: model, columns });
    const all = csvRows(model, 'all', kernel.selection)!;
    // A server's answer stands in for the browser's count: the group node's aggs replaced.
    const rows = Object.create(all.rows, {
      nodeAt: { value: (i: never) => { const n = all.rows.nodeAt(i); return n.kind === 'group' ? { ...n, aggs: { c: '=HYPERLINK("http://x")' } } : n; } },
    });
    const csv = toCsv({ rows, at: all.at, columns, ctx: EN }, { bom: false });
    expect(csv.split('\r\n')[1]).toBe('1,x,"\'=HYPERLINK(""http://x"")"');
  });
});

describe('prototype keys in a column\'s field or id (security L4)', () => {
  it('refused by resolveColumns even with a value function', () => {
    const value = (): unknown => 1;
    const r = resolveColumns<Row>([{ id: 'x', value, field: '__proto__.polluted' }, { id: '__proto__', value }, { id: 'y', value, field: 'a.constructor' }, { id: 'ok', value, field: 'a.b' }]);
    expect(r.columns.map((c) => c.id)).toEqual(['ok']);
    expect(r.problems).toEqual([
      { code: 'invalid-field-path', severity: 'error', path: 'columns[0].field' },
      { code: 'invalid-field-path', severity: 'error', path: 'columns[1].field' },
      { code: 'invalid-field-path', severity: 'error', path: 'columns[2].field' },
    ]);
  });

  it('importRows never writes through one, even from a column not checked', () => {
    const col = { id: 'x', type: 'text', def: { id: 'x', field: '__proto__.polluted' }, codec: resolveColumns<Row>([{ id: 't' }]).columns[0]!.codec } as unknown as ResolvedColumn<Row>; // a column resolveColumns would refuse, made by hand
    const r = importRows([['x'], ['bad']], [col], EN);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(r.rows).toEqual([]);
    // Its header matches no column it may write: the file has none (file-import.md 7).
    expect(r.problems).toEqual([{ code: 'import-file', severity: 'warning', path: 'file', detail: 'header' }]);
  });
});

describe('a sheet name of many quotes (same regex shape)', () => {
  it('trimmed at once', () => {
    const t = performance.now();
    expect(sheetNameOf("'" .repeat(100_000) + 'x')).toBe('x');
    expect(sheetNameOf('x' + "'".repeat(100_000) + 'y')).toBe('x');
    expect(sheetNameOf("a'b''")).toBe("a'b");
    expect(performance.now() - t).toBeLessThan(200);
  });
});

describe('a pivot sub-total of a label holding $ (L4)', () => {
  it('the label as written', () => {
    type P = { id: string; g: string; t: string; m: string; v: number };
    const defs: ColumnDef<P>[] = [{ id: 'g' }, { id: 't' }, { id: 'm' }, { id: 'v', type: 'number', aggFunc: 'sum' }];
    const columns = createColumnModel<P>(defs);
    const shape = pivotShape<P>({ by: ['g'], columns: ['t', 'm'], subtotals: true });
    clientRows<P>({ rows: [{ id: 'a', g: 'G', t: '$$', m: 'Jan', v: 1 }, { id: 'b', g: 'G', t: 'A$&B', m: 'Jan', v: 2 }], getRowId: (r) => r.id, columns, ctx: EN, shape });
    const heads = shape.generated().columns.map((c) => c.header);
    expect(heads).toContain('Σ $$');
    expect(heads).toContain('Σ A$&B');
  });
});

describe('autoColumns with a null merge entry (L9)', () => {
  it('told and left out', () => {
    const r = autoColumns<Row>([{ id: 'a', x: 1 }], { merge: { full: null } as never }); // null where a merge entry belongs: the wrong input under test
    expect(r.columns.map((c) => c.id)).toEqual(['id', 'x']);
    expect(r.problems).toEqual([{ code: 'invalid-setting', severity: 'warning', path: 'autoColumns.merge.full' }]);
  });
});
