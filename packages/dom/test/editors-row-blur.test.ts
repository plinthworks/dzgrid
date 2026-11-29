// Audit M1: the row editor's blur timer belongs to the row that armed it. Tab past the last field keeps the row and
// opens the next one; when that row is not mounted yet (frames held), the old row's blur must not close it.
// Expectations written by hand.
import { describe, it, expect, afterEach } from 'vitest';
import { rowEditor } from '../src/editors-row.js';
import { EN_FORMS } from '../src/locales/en-forms.js';
import { BASE, EDIT, EDITORS, cleanup, ed, join, rowsOf, tick } from './support-editors.js';

afterEach(cleanup);

describe('row editor: Tab to a next row that waits for its paint', () => {
  it('the next row opens on its first field once painted; the old row\'s blur does not close it', async () => {
    const queue: FrameRequestCallback[] = [];
    const raf = { requestAnimationFrame: (f: FrameRequestCallback) => queue.push(f), cancelAnimationFrame: () => {} };
    const flush = () => { for (let i = 0; queue.length && i < 20; i++) queue.shift()!(0); };
    const t = ed({ raf, block: 160, rows: rowsOf(60), options: { row: rowEditor }, settings: { messages: join(BASE.en, EDIT.en, EDITORS.en, EN_FORMS) } as never }); // the bundles joined
    flush();
    // The last row mounted: its next one is outside the window.
    let last = 0;
    while (t.row(`r${last + 1}`)) last++;
    expect(last).toBeGreaterThan(2);
    const id = `r${last}`;
    t.at(id, 'q');
    t.key('F2');
    expect(t.cell(id, 'q')!.contains(document.activeElement)).toBe(true);
    t.key('Tab');
    const next = `r${last + 1}`;
    expect(t.cell(next, 'name')).toBeNull();
    await tick();
    flush();
    expect(t.of('editingStopped')).toHaveLength(1);
    expect(t.cell(next, 'name')!.contains(document.activeElement)).toBe(true);
    expect(t.row(next)!.hasAttribute('data-dzg-row-editing')).toBe(true);
  });
});
