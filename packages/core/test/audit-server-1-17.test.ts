import { describe, expect, it } from 'vitest';
import { createColumnModel, intentFor, localeCtx, type DisplayIndex, type ModelEnv } from '@dzgrid/core';
import { infiniteRows, type InfiniteModel, type InfiniteOptions } from '@dzgrid/core/infinite';
import { serverSideRows, type ServerSideModel } from '@dzgrid/core/server-side';
import { fakeSource, type Call } from './support/fake-source.js';

/**
 * The 2026-12-01 audit of the server row models (second pass): a stale block whose re-ask fails, a hard-failed block
 * waiting in the queue, answers asked before a refresh, block ids past a level's range, a refresh half failed, a null
 * patch, negative positions, Ctrl+Q on AZERTY. Expectations written by hand from infinite-scroll.md and
 * server-side-groups.md.
 */
type Row = { id: string; name: string };
const rowsAt = (from: number, n: number): Row[] => Array.from({ length: n }, (_, j) => ({ id: `r${from + j}`, name: '' }));

function infinite(o: InfiniteOptions = {}, env: Partial<ModelEnv<Row>> = {}) {
  const fake = fakeSource();
  const model = infiniteRows<Row>(fake.source, { blockSize: 10, maxBlocks: 10, ahead: 0, ...o }).create({
    getRowId: (r) => r.id,
    columns: createColumnModel<Row>([{ id: 'name' }]),
    ctx: localeCtx({ locale: 'en-US' }),
    abort: fake.abort,
    ...env,
  }) as InfiniteModel<Row>;
  const answer = (c: Call, extra: { total?: number; rows?: Row[] } = {}) =>
    c.resolve({ rows: extra.rows ?? rowsAt(c.req.page!.offset, c.req.page!.size), total: extra.total ?? 100 });
  const ids = (from: number, to: number) => {
    const d = model.displayed;
    const out: string[] = [];
    for (let i = from; i <= to && i < d.count; i++) {
      const n = d.nodeAt(i as DisplayIndex);
      out.push(n.kind === 'data' ? (n.data as Row).id : n.kind === 'loading' && n.failed ? '!' : '…');
    }
    return out.join(' ');
  };
  return { fake, model, answer, ids };
}

describe('H1: a stale block whose re-ask fails is not asked again on every paint', () => {
  it('infinite: the block fails (its rows say so, Retry), later paints ask nothing, Retry asks it again', () => {
    const { fake, model, answer, ids } = infinite();
    answer(fake.calls[0]!);
    model.want(0, 19);
    answer(fake.calls.at(-1)!); // blocks 0 and 1 held
    model.want(0, 9);
    model.invalidate();
    answer(fake.calls.at(-1)!); // block 0 fresh, block 1 stale
    const before = fake.calls.length;
    model.want(10, 19); // block 1 shown: asked again once
    expect(fake.calls.length).toBe(before + 1);
    fake.calls.at(-1)!.reject(new Error('500'));
    for (let i = 0; i < 5; i++) model.want(10, 19);
    expect(fake.calls.length).toBe(before + 1);
    expect(ids(10, 12)).toBe('! ! !');
    expect(model.status.phase).toBe('idle');
    expect(model.diagnostics.blocks.failed).toBe(1);
    model.invalidate();
    expect(fake.calls.length).toBe(before + 2);
    expect(fake.calls.at(-1)!.req.page!.index).toBe(1);
  });

  it('server-side (flat): the same', () => {
    const fake = fakeSource();
    const model = serverSideRows<Row>(fake.source, { blockSize: 10, maxBlocks: 10, ahead: 0 }).create({
      getRowId: (r) => r.id,
      columns: createColumnModel<Row>([{ id: 'name' }]),
      ctx: localeCtx({ locale: 'en-US' }),
      abort: fake.abort,
    }) as ServerSideModel<Row>;
    const answer = (c: Call) => c.resolve({ rows: rowsAt(c.req.page!.offset, 10), total: 100 });
    answer(fake.calls[0]!);
    model.want(0, 19);
    answer(fake.calls.at(-1)!);
    model.want(0, 9);
    model.invalidate();
    answer(fake.calls.at(-1)!);
    const before = fake.calls.length;
    model.want(10, 19);
    expect(fake.calls.length).toBe(before + 1);
    fake.calls.at(-1)!.reject(new Error('500'));
    for (let i = 0; i < 5; i++) model.want(10, 19);
    expect(fake.calls.length).toBe(before + 1);
    const n = model.displayed.nodeAt(11 as DisplayIndex);
    expect(n.kind === 'loading' && n.failed).toBe(true);
  });
});

describe('L2: a refresh half failed stays an error until Retry', () => {
  it('the other block answering does not end the error', () => {
    const { fake, model, answer } = infinite();
    answer(fake.calls[0]!);
    model.want(0, 19);
    answer(fake.calls.at(-1)!);
    model.invalidate();
    const [a, b] = fake.calls.slice(-2);
    expect([a!.req.page!.index, b!.req.page!.index].sort()).toEqual([0, 1]);
    a!.reject(new Error('500'));
    expect(model.status.phase).toBe('error');
    answer(b!);
    expect(model.status.phase).toBe('error');
    model.invalidate();
    expect(model.status.phase).toBe('loading');
    for (const c of fake.calls.slice(-2)) answer(c);
    expect(model.status.phase).toBe('idle');
  });
});

describe('M1: a block failed hard while it waits in the queue', () => {
  it('later want() calls do not throw', () => {
    const { fake, model, answer } = infinite({ concurrency: 1 });
    const withExtra = (c: Call, extra: string) => answer(c, { rows: [...rowsAt(c.req.page!.offset, 9), { id: extra, name: '' }] });
    answer(fake.calls[0]!);
    model.want(0, 29);
    answer(fake.calls.at(-1)!);
    answer(fake.calls.at(-1)!); // blocks 0, 1, 2 held
    model.want(30, 39);
    withExtra(fake.calls.at(-1)!, 'r15'); // r15 seen again: block 1 let go (the first time)
    model.want(0, 29);
    answer(fake.calls.at(-1)!); // block 1 back
    model.invalidate(); // 0 asked, 1 and 2 wait
    withExtra(fake.calls.at(-1)!, 'r15'); // the second time: block 1 fails hard, still in the queue
    expect(() => model.want(50, 59)).not.toThrow();
    expect(() => model.want(0, 9)).not.toThrow();
    expect(() => model.want(70, 79)).not.toThrow();
  });
});

describe('M2: an answer to a request sent before a refresh is not taken as fresh', () => {
  it('the block ahead, asked before an add, is asked again: no row goes missing', () => {
    const { fake, model, answer, ids } = infinite({ ahead: 1 });
    answer(fake.calls[0]!);
    model.want(0, 9);
    const ahead = fake.calls[1]!;
    expect(ahead.req.page!.index).toBe(1);
    model.applyTransaction({ add: [{ id: 'new', name: '' }] });
    const again = fake.calls.at(-1)!;
    expect(again.req.page!.index).toBe(0);
    answer(ahead); // before the add: r10..r19
    answer(again, { rows: [{ id: 'new', name: '' }, ...rowsAt(0, 9)], total: 101 });
    const n = fake.calls.length;
    model.want(0, 19);
    const re = fake.calls.slice(n).find((c) => c.req.page!.index === 1);
    expect(re).toBeDefined();
    answer(re!, { rows: rowsAt(9, 10), total: 101 });
    expect(ids(0, 19)).toBe('new r0 r1 r2 r3 r4 r5 r6 r7 r8 r9 r10 r11 r12 r13 r14 r15 r16 r17 r18');
  });
});

describe('M3: a level longer than its block range', () => {
  const big = (total: number) => {
    const fake = fakeSource({ reply: (req) => ({ rows: rowsAt(req.page!.offset, 100), total }) });
    const changes: string[] = [];
    const model = serverSideRows<Row>(fake.source, { blockSize: 100 }).create({
      getRowId: (r) => r.id,
      columns: createColumnModel<Row>([{ id: 'name' }]),
      ctx: localeCtx({ locale: 'en-US' }),
      abort: fake.abort,
    }) as ServerSideModel<Row>;
    model.subscribe((c) => changes.push(...(c.told ?? []).map((p) => `${p.code} ${p.path}`)));
    return { fake, model, changes };
  };

  it('300 000 000 rows at 100 a block: the block past 2^21 is asked and shown, nothing throws', () => {
    const { fake, model } = big(300_000_000);
    model.want(0, 30);
    const at = 2 ** 21 * 100 + 500; // 209 715 700
    expect(() => model.want(at, at + 30)).not.toThrow();
    expect(fake.calls.some((c) => c.req.page!.offset === 209_715_700)).toBe(true);
    const n = model.displayed.nodeAt(at as DisplayIndex);
    expect(n.kind === 'data' && (n.data as Row).id).toBe('r209715700');
  });

  it('a total past what block ids can hold is cut, and told (no value)', () => {
    const { model, changes } = big(1e15);
    model.want(0, 30);
    expect(model.displayed.count).toBe(6_710_886_400); // 2^26 blocks of 100
    expect(changes).toContain('invalid-page-response response.total');
    const last = model.displayed.count - 1;
    expect(() => model.want(last - 30, last)).not.toThrow();
  });
});

describe('L3, L4: bad input on a block list', () => {
  it('a null patch entry is a problem, not a throw', () => {
    const { fake, model, answer } = infinite();
    answer(fake.calls[0]!);
    // null: bad input from a host without types
    const r = model.applyTransaction({ patch: [null as never] });
    expect(r.problems.map((p) => `${p.code} ${p.path}`)).toEqual(['invalid-row-id patch[0]']);
  });

  it('negative positions ask no block at a negative offset', () => {
    const { fake, model, answer } = infinite();
    answer(fake.calls[0]!);
    model.want(-15, 15);
    model.want(Number.NaN, 5);
    expect(fake.calls.every((c) => c.req.page!.offset >= 0)).toBe(true);
  });
});

describe('L1: select all is the typed A', () => {
  const key = (k: string, code: string, m: { ctrlKey?: boolean; metaKey?: boolean } = {}) =>
    ({ key: k, code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...m });
  it('Ctrl+Q on AZERTY (key q at KeyA) is not select all; Ctrl+A on AZERTY (key a at KeyQ) is', () => {
    expect(intentFor(key('q', 'KeyA', { ctrlKey: true }), { dir: 'ltr', owner: 'cell', mac: false })).toBeNull();
    expect(intentFor(key('a', 'KeyQ', { ctrlKey: true }), { dir: 'ltr', owner: 'cell', mac: false })).toEqual({ kind: 'selectAll' });
    expect(intentFor(key('a', 'KeyQ', { metaKey: true }), { dir: 'ltr', owner: 'cell', mac: true })).toEqual({ kind: 'selectAll' });
  });
});
