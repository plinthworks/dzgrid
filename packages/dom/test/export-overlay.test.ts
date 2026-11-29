// Every export reads a data cell through the edit overlay (csv-export.md, pdf-export.md 35): an edit committed and not
// yet handed back by the host is in the file, as on the screen. Audit H1. Expectations written by hand.
import { describe, it, expect, afterEach } from 'vitest';
import { CompressionStream as NodeCompression } from 'node:stream/web';
import { BUNDLES, cleanup, read, xmake, type R } from './support-export.js';
import { EN_EDIT } from '../src/locales/en-edit.js';
import { csvExport, type CsvExportOptions } from '../src/export.js';
import { edit } from '../src/edit.js';
import { readXlsx } from '../../../conformance/runner/xlsx-read.js';
import { readPdf, texts } from '../../core/test/support/pdf-read.js';

afterEach(() => {
  cleanup();
  delete (window as { CompressionStream?: unknown }).CompressionStream;
});

const edited = () => {
  const delivered: { blob?: Blob }[] = [];
  const f = csvExport({ canExport: true, xlsx: true, pdf: true, deliver: (d) => void delivered.push(d), loadRun: () => import('../src/export/run/index.js') } as CsvExportOptions);
  const e = edit<R>();
  const t = xmake({ feature: f, features: [e, f], columns: [{ id: 'name', header: 'Name' }, { id: 'n', header: 'N', type: 'number', editable: true }], rows: [{ id: 'r0', name: 'a', n: 0 }, { id: 'r1', name: 'b', n: 1 }], settings: { messages: { locale: BUNDLES.en.locale, text: { ...BUNDLES.en.text, ...EN_EDIT.text } } } });
  e.api(t.g)!.commit([{ key: t.key('r0'), column: 'n', input: { value: 999 } }]);
  return { ...t, last: async () => new Uint8Array(await delivered.at(-1)!.blob!.arrayBuffer()) };
};

describe('exports read through the edit overlay', () => {
  it('CSV writes the edited value', async () => {
    const t = edited();
    expect(await t.feature.run('displayed')).toBe('done');
    expect((await read(new Blob([await t.last()]))).text).toContain('a,999\r\nb,1');
  });

  it('Excel writes the edited value', async () => {
    (window as { CompressionStream?: unknown }).CompressionStream = NodeCompression;
    const t = edited();
    expect(await t.feature.run('displayed', { format: 'xlsx' })).toBe('done');
    const s = readXlsx(await t.last());
    expect([s.cells['B2'], s.cells['B3']]).toEqual([999, 1]);
  });

  it('PDF writes the edited value', async () => {
    const t = edited();
    expect(await t.feature.run('displayed', { format: 'pdf' })).toBe('done');
    const all = readPdf(await t.last()).pages.flatMap(texts);
    expect(all.slice(0, 6)).toEqual(['Name', 'N', 'a', '999', 'b', '1']);
  });
});
